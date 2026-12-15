"use client";

import {
  clearCachedCredentials,
  getCredentialRevision,
  getRefreshToken,
  setStoredTokens,
  type AuthTokens,
} from "@/lib/auth/storage";

type GraphQLErrorLike = {
  message?: unknown;
  extensions?: {
    code?: unknown;
  };
};

type RefreshTokensResponse = {
  data?: {
    refreshToken?: {
      token: string;
      refreshToken: string;
      refreshExpiresIn?: number | null;
    };
  };
  errors?: Array<{
    message?: string;
    extensions?: {
      code?: string;
    };
  }>;
};

function isInvalidRefreshCredential(payload: RefreshTokensResponse) {
  return (
    payload.errors?.some((error) => {
      const code = error.extensions?.code?.toUpperCase() ?? "";
      const message = error.message?.toLowerCase() ?? "";

      return (
        code.includes("TOKEN") &&
        (code.includes("INVALID") || code.includes("EXPIRED") || code.includes("REVOKED"))
      ) || /invalid refresh token|refresh token (is )?expired|refresh token.*(invalid|revoked)|session.*(revoked|expired|not found)/i.test(message);
    }) ?? false
  );
}

let refreshPromise: Promise<AuthTokens | null> | null = null;

export function getGraphqlEndpoint() {
  return process.env.NEXT_PUBLIC_GRAPHQL_ENDPOINT ?? "http://localhost:8000/graphql/";
}

export function getGraphQLErrorCode(error: unknown) {
  const graphQLError = (error as { graphQLErrors?: GraphQLErrorLike[] } | null)?.graphQLErrors?.[0];
  const code = graphQLError?.extensions?.code;

  return typeof code === "string" ? code : undefined;
}

function cleanErrorMessage(message: unknown) {
  if (typeof message !== "string") return undefined;
  const trimmed = message.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function getGraphQLErrorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  const errorLike = error as
    | {
        graphQLErrors?: GraphQLErrorLike[];
        errors?: GraphQLErrorLike[];
        networkError?: {
          result?: {
            errors?: GraphQLErrorLike[];
          };
        };
        message?: unknown;
      }
    | null;

  return (
    cleanErrorMessage(errorLike?.graphQLErrors?.[0]?.message) ??
    cleanErrorMessage(errorLike?.errors?.[0]?.message) ??
    cleanErrorMessage(errorLike?.networkError?.result?.errors?.[0]?.message) ??
    cleanErrorMessage(errorLike?.message) ??
    fallback
  );
}

export function shouldRefreshFromGraphQLErrors(errors?: readonly GraphQLErrorLike[]) {
  return (
    errors?.some((error) => {
      const code = typeof error.extensions?.code === "string" ? error.extensions.code : undefined;
      const message = typeof error.message === "string" ? error.message.toLowerCase() : "";
      return (
        code === "AUTH_TOKEN_EXPIRED" ||
        code === "AUTH_TOKEN_INVALID" ||
        code === "AUTH_SESSION_REVOKED" ||
        code === "UNAUTHENTICATED" ||
        code === "AUTHENTICATION_FAILED" ||
        (message.includes("token") && (message.includes("expired") || message.includes("invalid"))) ||
        message.includes("signature has expired")
      );
    }) ?? false
  );
}

async function requestTokenRefresh() {
  const refreshToken = getRefreshToken();
  const revision = getCredentialRevision();

  if (!refreshToken) {
    clearCachedCredentials();
    return null;
  }

  try {
    const response = await fetch(getGraphqlEndpoint(), {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: `
          mutation Refresh($refreshToken: String!) {
            refreshToken(refreshToken: $refreshToken) {
              token
              refreshToken
              refreshExpiresIn
            }
          }
        `,
        variables: {
          refreshToken,
        },
      }),
    });

    // A temporary API outage does not mean the refresh credential is invalid.
    // Keep it so the next authenticated request can retry the refresh.
    if (response.status >= 500 || response.status === 429) {
      throw new Error("Session refresh is temporarily unavailable.");
    }

    if (!response.ok) {
      clearCachedCredentials();
      return null;
    }

    const payload = (await response.json()) as RefreshTokensResponse;
    const nextTokens = payload.data?.refreshToken;

    // A logout or new login may have replaced this session while refresh was in flight.
    if (revision !== getCredentialRevision() || getRefreshToken() !== refreshToken) {
      return null;
    }

    if (payload.errors?.length) {
      if (isInvalidRefreshCredential(payload)) {
        clearCachedCredentials();
        return null;
      }

      throw new Error("Session refresh failed temporarily.");
    }

    if (!nextTokens) {
      throw new Error("Session refresh returned no tokens.");
    }

    setStoredTokens({
      token: nextTokens.token,
      refreshToken: nextTokens.refreshToken,
      refreshExpiresIn: nextTokens.refreshExpiresIn ?? null,
    }, { preserveSessionIdentity: true });
    return {
      token: nextTokens.token,
      refreshToken: nextTokens.refreshToken,
      refreshExpiresIn: nextTokens.refreshExpiresIn ?? null,
    };
  } catch (error) {
    // Fetch failures and unreadable server responses are transient failures.
    // Leave the current credentials intact; Apollo surfaces the error and a
    // later request can try again. Invalid credentials are cleared above.
    throw error;
  }
}

export async function refreshSessionTokens() {
  if (!refreshPromise) {
    refreshPromise = requestTokenRefresh().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}
