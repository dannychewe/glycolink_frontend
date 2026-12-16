"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useApolloClient } from "@apollo/client";
import type { ApolloClient } from "@apollo/client";
import {
  MY_PATIENT_PROFILE_QUERY,
  MY_PROVIDER_PROFILE_QUERY,
  LOGIN_MUTATION,
  LOGOUT_MUTATION,
  ME_QUERY,
  POST_LOGIN_REDIRECT_QUERY,
  REQUEST_PASSWORD_RESET_MUTATION,
  REGISTER_MUTATION,
  RESET_PASSWORD_MUTATION,
  RESEND_VERIFICATION_MUTATION,
  VERIFY_EMAIL_MUTATION,
} from "@/lib/auth/graphql";
import {
  cacheStoredUser,
  clearCachedCredentials,
  getSessionIdentity,
  getStoredTokens,
  getStoredUser,
  setStoredTokens,
  subscribeToAuthChanges,
} from "@/lib/auth/storage";
import { getGraphQLErrorCode, getGraphQLErrorMessage, refreshSessionTokens } from "@/lib/auth/session";

function cacheUser(user: AuthUser) {
  cacheStoredUser(user);
}

function getCachedUser(): AuthUser | null {
  return getStoredUser<AuthUser>();
}

export type AuthRole =
  | "CLIENT"
  | "PATIENT"
  | "STANDARD_USER"
  | "CONSULTANT"
  | "ADMIN"
  | string;

export type AuthAccountType = "PATIENT" | "CONSULTANT" | "ADMIN" | "UNKNOWN" | string;

export type AuthUser = {
  id: string;
  email: string;
  fullName?: string | null;
  primaryRole: AuthRole;
  accountType?: AuthAccountType | null;
  isStaff?: boolean | null;
  isSuperuser?: boolean | null;
  isVerified: boolean;
  clinicRoles?: string[] | null;
  clinicPermissions?: string[] | null;
  clinicAccess?: {
    roles?: string[] | null;
    permissions?: string[] | null;
    memberships?: Array<{
      scope?: string | null;
      id?: string | null;
      tenantId?: string | null;
      tenantName?: string | null;
      organizationId?: string | null;
      organizationName?: string | null;
      role?: string | null;
      status?: string | null;
    }> | null;
  } | null;
};

type PatientProfile = {
  id: string;
  source: string | null;
  status: string | null;
  onboardingStatus?: string | null;
  profileComplete?: boolean | null;
  primaryClinic?: { id: string; name: string } | null;
  invitedByClinic?: { id: string; name: string } | null;
  assignedConsultant?: { id: string; displayName: string; specialty: string } | null;
};

type ProviderProfile = {
  id: string;
  lifecycleStatus: string | null;
  verificationStatus: string | null;
};

type PostLoginRedirect = {
  route: string;
  reason: string;
  accountType: string | null;
};

type AuthStatus = "loading" | "authenticated" | "anonymous";

type RegisterInput = {
  email: string;
  password: string;
  fullName: string;
  accountType: "CLIENT" | "CONSULTANT";
};

type RegisterResult = {
  user: AuthUser;
  verificationRequired: boolean;
  verificationToken?: string | null;
};

type ResendVerificationResult = {
  success: boolean;
  verificationToken?: string | null;
};

type RequestPasswordResetResult = {
  success: boolean;
  resetToken?: string | null;
};

type ResetPasswordResult = {
  success: boolean;
};

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  patientProfile: PatientProfile | null;
  providerProfile: ProviderProfile | null;
  postLoginRedirect: PostLoginRedirect | null;
  isAuthenticated: boolean;
  login: (input: { email: string; password: string }) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<RegisterResult>;
  verifyEmail: (token: string) => Promise<AuthUser | null>;
  resendVerification: (email: string) => Promise<ResendVerificationResult>;
  requestPasswordReset: (email: string) => Promise<RequestPasswordResetResult>;
  resetPassword: (token: string, newPassword: string) => Promise<ResetPasswordResult>;
  logout: () => Promise<void>;
  bootstrapSession: () => Promise<AuthUser | null>;
  getDefaultAuthenticatedRoute: () => string;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function isPatientRole(role?: string | null) {
  return role === "CLIENT" || role === "PATIENT" || role === "patient" || role === "STANDARD_USER";
}

function normalizeAccountType(value?: string | null): AuthAccountType {
  if (!value) return "UNKNOWN";
  if (value === "CLIENT" || value === "patient") return "PATIENT";
  if (value === "consultant") return "CONSULTANT";
  if (value === "platform_admin" || value === "super_admin") return "ADMIN";
  return value;
}

function roleToAccountType(role?: string | null): AuthAccountType {
  if (role === "ADMIN" || role === "platform_admin" || role === "super_admin") return "ADMIN";
  if (role === "CONSULTANT" || role === "consultant") return "CONSULTANT";
  if (isPatientRole(role)) return "PATIENT";
  return "UNKNOWN";
}

export function getUserAccountType(user?: AuthUser | null): AuthAccountType {
  if (!user) return "UNKNOWN";

  if (isSystemAdminUser(user)) {
    return "ADMIN";
  }

  const normalized = normalizeAccountType(user.accountType);
  if (normalized !== "UNKNOWN") {
    return normalized;
  }

  return roleToAccountType(user.primaryRole);
}

function withResolvedAccountType(user: AuthUser): AuthUser {
  return {
    ...user,
    accountType: getUserAccountType(user),
  };
}

export function getUserAudienceValues(user?: AuthUser | null): string[] {
  if (!user) return [];

  const values = new Set<string>();
  values.add(user.primaryRole);

  if (user.accountType) {
    values.add(user.accountType);
  }

  const accountType = getUserAccountType(user);
  values.add(accountType);

  if (accountType === "PATIENT") {
    values.add("CLIENT");
    values.add("PATIENT");
    values.add("STANDARD_USER");
  }

  if (isSystemAdminUser(user)) {
    values.add("ADMIN");
    values.add("platform_admin");
    values.add("SYSTEM_ADMIN");
  }

  return Array.from(values);
}

export function isSystemAdminUser(user?: AuthUser | null) {
  return user?.primaryRole === "platform_admin" || user?.isSuperuser === true;
}

function isRouteAllowedForAccountType(route: string, accountType: AuthAccountType) {
  if (route.startsWith("/patient")) {
    return accountType === "PATIENT";
  }

  if (route.startsWith("/consultant")) {
    return accountType === "CONSULTANT";
  }

  if (route.startsWith("/admin")) {
    return accountType === "ADMIN";
  }

  return true;
}

function fallbackRouteForAccountType(accountType: AuthAccountType) {
  if (accountType === "ADMIN") {
    return "/";
  }

  if (accountType === "CONSULTANT") {
    return "/consultant/dashboard";
  }

  if (accountType === "PATIENT") {
    return "/patient/dashboard";
  }

  return "/";
}

function isLikelyAuthFailure(error: unknown) {
  const code = getGraphQLErrorCode(error);
  if (
    code === "AUTH_TOKEN_INVALID" ||
    code === "AUTH_TOKEN_EXPIRED" ||
    code === "AUTH_SESSION_REVOKED" ||
    code === "AUTH_USER_INACTIVE" ||
    code === "UNAUTHENTICATED" ||
    code === "AUTHENTICATION_FAILED"
  ) {
    return true;
  }

  const message = (
    (error as { graphQLErrors?: Array<{ message?: unknown }> } | null)?.graphQLErrors?.[0]
      ?.message ?? ""
  )
    .toString()
    .toLowerCase();

  return (
    (message.includes("token") && (message.includes("expired") || message.includes("invalid"))) ||
    message.includes("signature has expired")
  );
}

async function fetchPostLoginRedirect(client: ApolloClient<object>) {
  const result = await client.query<{
    postLoginRedirect: PostLoginRedirect | null;
  }>({
    query: POST_LOGIN_REDIRECT_QUERY,
    fetchPolicy: "network-only",
  });

  return result.data.postLoginRedirect;
}

async function fetchAuthenticatedUser(client: ApolloClient<object>) {
  const result = await client.query<{
    me: AuthUser | null;
  }>({
    query: ME_QUERY,
    fetchPolicy: "network-only",
  });

  return result.data.me;
}

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const client = useApolloClient();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [patientProfile, setPatientProfile] = useState<PatientProfile | null>(null);
  const [providerProfile, setProviderProfile] = useState<ProviderProfile | null>(null);
  const [postLoginRedirect, setPostLoginRedirect] = useState<PostLoginRedirect | null>(null);

  const resetSessionState = useCallback(() => {
    setUser(null);
    setPatientProfile(null);
    setProviderProfile(null);
    setPostLoginRedirect(null);
    setStatus("anonymous");
  }, []);

  const bootstrapSession = useCallback(async () => {
    const sessionIdentity = getSessionIdentity();
    const tokens = getStoredTokens();

    if (!tokens) {
      resetSessionState();
      return null;
    }

    setStatus("loading");

    try {
      const activeTokens = tokens.token ? tokens : await refreshSessionTokens();

      if (sessionIdentity !== getSessionIdentity()) {
        return null;
      }

      if (!activeTokens) {
        resetSessionState();
        return null;
      }

      const currentUser = await fetchAuthenticatedUser(client);

      if (sessionIdentity !== getSessionIdentity()) {
        return null;
      }

      if (!currentUser) {
        resetSessionState();
        return null;
      }

      const normalizedUser = withResolvedAccountType(currentUser);
      setUser(normalizedUser);

      if (normalizedUser.isVerified) {
        const accountType = getUserAccountType(normalizedUser);

        if (accountType === "PATIENT") {
          try {
            const profileResult = await client.query<{
              myPatientProfile: PatientProfile | null;
            }>({ query: MY_PATIENT_PROFILE_QUERY, fetchPolicy: "network-only" });
            setPatientProfile(profileResult.data.myPatientProfile);
          } catch {
            setPatientProfile(null);
          }
          setProviderProfile(null);
        } else if (accountType === "CONSULTANT") {
          try {
            const profileResult = await client.query<{
              myProviderProfile: ProviderProfile | null;
            }>({ query: MY_PROVIDER_PROFILE_QUERY, fetchPolicy: "network-only" });
            setProviderProfile(profileResult.data.myProviderProfile);
          } catch {
            setProviderProfile(null);
          }
          setPatientProfile(null);
        } else {
          setPatientProfile(null);
          setProviderProfile(null);
        }

        try {
          const redirect = await fetchPostLoginRedirect(client);
          setPostLoginRedirect(redirect);
        } catch {
          setPostLoginRedirect(null);
        }
      } else {
        setPatientProfile(null);
        setProviderProfile(null);
        setPostLoginRedirect(null);
      }

      setStatus("authenticated");
      cacheUser(normalizedUser);
      return normalizedUser;
    } catch (error) {
      if (sessionIdentity !== getSessionIdentity()) {
        return null;
      }
      const code = getGraphQLErrorCode(error);
      if (isLikelyAuthFailure(error) || code === "AUTH_USER_INACTIVE") {
        clearCachedCredentials();
        resetSessionState();
        return null;
      }
      // Network error — restore from cache so a hard refresh doesn't log the user out
      const cached = getCachedUser();
      if (cached) {
        const normalizedCachedUser = withResolvedAccountType(cached);
        setUser(normalizedCachedUser);
        setStatus("authenticated");
        cacheUser(normalizedCachedUser);
        return normalizedCachedUser;
      }
      resetSessionState();
      return null;
    }
  }, [client, resetSessionState]);

  useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  useEffect(() => {
    return subscribeToAuthChanges(() => {
      if (!getStoredTokens()) {
        resetSessionState();
      }
    });
  }, [resetSessionState]);

  const login = useCallback(
    async ({ email, password }: { email: string; password: string }) => {
      // The login request is explicitly unauthenticated. Keep the current
      // session until credentials succeed, then replace only this window's
      // credentials and Apollo cache.
      const result = await client.mutate<{
        login: {
          token: string;
          refreshToken: string;
          user: AuthUser;
        };
      }>({
        mutation: LOGIN_MUTATION,
        variables: { email, password },
        context: { skipAuth: true, skipAuthRefresh: true },
      });

      const payload = result.data?.login;

      if (!payload) {
        throw new Error("Login response was empty.");
      }

      clearCachedCredentials();
      resetSessionState();
      await client.clearStore();

      setStoredTokens({
        token: payload.token,
        refreshToken: payload.refreshToken,
        refreshExpiresIn: null,
      });

      let currentUser: AuthUser | null;
      try {
        currentUser = await fetchAuthenticatedUser(client);
      } catch (error) {
        clearCachedCredentials();
        resetSessionState();
        await client.clearStore();
        throw error;
      }

      if (!currentUser) {
        clearCachedCredentials();
        resetSessionState();
        throw new Error("Login succeeded but current user could not be loaded.");
      }

      const normalizedUser = withResolvedAccountType(currentUser);
      setUser(normalizedUser);
      setStatus("authenticated");
      cacheUser(normalizedUser);

      if (normalizedUser.isVerified) {
        const accountType = getUserAccountType(normalizedUser);

        if (accountType === "PATIENT") {
          try {
            const profileResult = await client.query<{
              myPatientProfile: PatientProfile | null;
            }>({ query: MY_PATIENT_PROFILE_QUERY, fetchPolicy: "network-only" });
            setPatientProfile(profileResult.data.myPatientProfile);
          } catch {
            setPatientProfile(null);
          }
          setProviderProfile(null);
        } else if (accountType === "CONSULTANT") {
          try {
            const profileResult = await client.query<{
              myProviderProfile: ProviderProfile | null;
            }>({ query: MY_PROVIDER_PROFILE_QUERY, fetchPolicy: "network-only" });
            setProviderProfile(profileResult.data.myProviderProfile);
          } catch {
            setProviderProfile(null);
          }
          setPatientProfile(null);
        } else {
          setPatientProfile(null);
          setProviderProfile(null);
        }

        try {
          const redirect = await fetchPostLoginRedirect(client);
          setPostLoginRedirect(redirect);
        } catch {
          setPostLoginRedirect(null);
        }
      }

      return normalizedUser;
    },
    [client, resetSessionState],
  );

  const register = useCallback(
    async ({ email, password, fullName, accountType }: RegisterInput) => {
      const result = await client.mutate<{
        register: RegisterResult;
      }>({
        mutation: REGISTER_MUTATION,
        variables: {
          email,
          password,
          fullName,
          accountType,
        },
        context: { skipAuth: true, skipAuthRefresh: true },
      });

      const payload = result.data?.register;

      if (!payload) {
        throw new Error("Registration response was empty.");
      }

      return payload;
    },
    [client],
  );

  const verifyEmail = useCallback(
    async (token: string) => {
      const result = await client.mutate<{
        verify: {
          user: AuthUser | null;
        };
      }>({
        mutation: VERIFY_EMAIL_MUTATION,
        variables: { token },
        context: { skipAuth: true, skipAuthRefresh: true },
      });

      const verifiedUser = result.data?.verify?.user ?? null;

      if (verifiedUser && user?.id === verifiedUser.id) {
        const normalizedUser = withResolvedAccountType(verifiedUser);
        setUser(normalizedUser);
        cacheUser(normalizedUser);
        await bootstrapSession();
      }

      return verifiedUser;
    },
    [bootstrapSession, client, user?.id],
  );

  const resendVerification = useCallback(
    async (email: string) => {
      const result = await client.mutate<{
        resendVerification: ResendVerificationResult;
      }>({
        mutation: RESEND_VERIFICATION_MUTATION,
        variables: { email },
        context: { skipAuth: true, skipAuthRefresh: true },
      });

      return result.data?.resendVerification ?? { success: false };
    },
    [client],
  );

  const logout = useCallback(async () => {
    const tokens = getStoredTokens();

    // Invalidate locally first. Any in-flight token refresh will see the
    // credential revision change and cannot restore the account being signed out.
    clearCachedCredentials();
    resetSessionState();
    try {
      await client.clearStore();
    } catch {
      // The browser session must still be cleared if Apollo cache cleanup fails.
    }

    try {
      if (tokens?.refreshToken) {
        await client.mutate({
          mutation: LOGOUT_MUTATION,
          variables: {
            refreshToken: tokens.refreshToken,
          },
          context: { skipAuth: true, skipAuthRefresh: true },
        });
      }
    } catch {
      // Clear the local session even if the backend session has already expired.
    } finally {
      clearCachedCredentials();
      try {
        await client.clearStore();
      } catch {
        // Local credentials are already removed.
      }
      resetSessionState();
    }
  }, [client, resetSessionState]);

  const requestPasswordReset = useCallback(
    async (email: string) => {
      const result = await client.mutate<{
        requestPasswordReset: RequestPasswordResetResult;
      }>({
        mutation: REQUEST_PASSWORD_RESET_MUTATION,
        variables: { email },
        context: { skipAuth: true, skipAuthRefresh: true },
      });

      return result.data?.requestPasswordReset ?? { success: false };
    },
    [client],
  );

  const resetPassword = useCallback(
    async (token: string, newPassword: string) => {
      const result = await client.mutate<{
        resetPassword: ResetPasswordResult;
      }>({
        mutation: RESET_PASSWORD_MUTATION,
        variables: { token, newPassword },
        context: { skipAuth: true, skipAuthRefresh: true },
      });

      return result.data?.resetPassword ?? { success: false };
    },
    [client],
  );

  const getDefaultAuthenticatedRoute = useCallback(() => {
    if (!user) {
      return "/";
    }

    if (!user.isVerified) {
      return `/verify-email?email=${encodeURIComponent(user.email)}`;
    }

    if (isSystemAdminUser(user)) {
      return "/admin";
    }

    const accountType = getUserAccountType(user);

    if (accountType === "PATIENT") {
      if (
        postLoginRedirect?.reason === "PATIENT_PROFILE_INCOMPLETE" ||
        postLoginRedirect?.reason === "PATIENT_ONBOARDING" ||
        postLoginRedirect?.reason === "PROFILE_MISSING"
      ) {
        return "/patient/onboarding";
      }
      if (postLoginRedirect?.reason === "BASELINE_PCQ_REQUIRED") {
        return "/patient/pcq/baseline";
      }
    }

    if (postLoginRedirect?.reason === "PROVIDER_ONBOARDING" && accountType === "CONSULTANT") {
      return "/consultant/onboarding";
    }

    if (
      postLoginRedirect?.route &&
      (!postLoginRedirect.route.startsWith("/admin") || isSystemAdminUser(user)) &&
      isRouteAllowedForAccountType(postLoginRedirect.route, accountType)
    ) {
      return postLoginRedirect.route;
    }

    return fallbackRouteForAccountType(accountType);
  }, [postLoginRedirect?.reason, postLoginRedirect?.route, user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      patientProfile,
      providerProfile,
      postLoginRedirect,
      isAuthenticated: status === "authenticated" && !!user,
      login,
      register,
      verifyEmail,
      resendVerification,
      requestPasswordReset,
      resetPassword,
      logout,
      bootstrapSession,
      getDefaultAuthenticatedRoute,
    }),
    [
      bootstrapSession,
      getDefaultAuthenticatedRoute,
      login,
      logout,
      patientProfile,
      postLoginRedirect,
      providerProfile,
      requestPasswordReset,
      register,
      resetPassword,
      resendVerification,
      status,
      user,
      verifyEmail,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }

  return context;
}

export { getGraphQLErrorCode, getGraphQLErrorMessage };
