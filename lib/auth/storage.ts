"use client";

export type AuthTokens = {
  token: string;
  refreshToken: string;
  refreshExpiresIn?: number | null;
};

const TOKEN_KEY = "glycolink.token";
const LEGACY_ACCESS_TOKEN_KEY = "glycolink.accessToken";
const REFRESH_TOKEN_KEY = "glycolink.refreshToken";
const REFRESH_EXPIRES_IN_KEY = "glycolink.refreshExpiresIn";
const USER_CACHE_KEY = "glycolink.user";

let inMemoryTokens: AuthTokens | null = null;
let credentialRevision = 0;
let sessionIdentity = 0;
const listeners = new Set<() => void>();

function clearLegacySharedAuth() {
  if (!canUseStorage()) return;
  // Auth is tab-scoped now. Remove credentials written by older builds so a
  // newly opened window cannot silently inherit another account's session.
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_EXPIRES_IN_KEY);
  window.localStorage.removeItem(USER_CACHE_KEY);
}

function canUseStorage() {
  return typeof window !== "undefined";
}

function readTokensFromStorage(): AuthTokens | null {
  if (!canUseStorage()) {
    return inMemoryTokens;
  }

  clearLegacySharedAuth();

  const token =
    window.sessionStorage.getItem(TOKEN_KEY) ??
    window.sessionStorage.getItem(LEGACY_ACCESS_TOKEN_KEY);
  const refreshToken = window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
  const refreshExpiresRaw = window.sessionStorage.getItem(REFRESH_EXPIRES_IN_KEY);
  const refreshExpiresIn = refreshExpiresRaw ? Number.parseInt(refreshExpiresRaw, 10) : null;

  if (!token || !refreshToken) {
    return null;
  }

  return {
    token,
    refreshToken,
    refreshExpiresIn: Number.isFinite(refreshExpiresIn) ? refreshExpiresIn : null,
  };
}

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

export function getStoredTokens(): AuthTokens | null {
  if (inMemoryTokens) {
    return inMemoryTokens;
  }

  const storedTokens = readTokensFromStorage();
  inMemoryTokens = storedTokens;
  return storedTokens;
}

export function getAccessToken() {
  return getStoredTokens()?.token ?? null;
}

export function getToken() {
  return getStoredTokens()?.token ?? null;
}

export function getRefreshToken() {
  return getStoredTokens()?.refreshToken ?? null;
}

export function getCredentialRevision() {
  return credentialRevision;
}

export function getSessionIdentity() {
  return sessionIdentity;
}

export function setStoredTokens(tokens: AuthTokens, options?: { preserveSessionIdentity?: boolean }) {
  credentialRevision += 1;
  if (!options?.preserveSessionIdentity) sessionIdentity += 1;
  inMemoryTokens = tokens;

  if (canUseStorage()) {
    clearLegacySharedAuth();
    window.sessionStorage.setItem(TOKEN_KEY, tokens.token);
    window.sessionStorage.setItem(LEGACY_ACCESS_TOKEN_KEY, tokens.token);
    window.sessionStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    if (typeof tokens.refreshExpiresIn === "number") {
      window.sessionStorage.setItem(REFRESH_EXPIRES_IN_KEY, String(tokens.refreshExpiresIn));
    } else {
      window.sessionStorage.removeItem(REFRESH_EXPIRES_IN_KEY);
    }
  }

  notifyListeners();
}

export function clearStoredTokens() {
  credentialRevision += 1;
  sessionIdentity += 1;
  inMemoryTokens = null;

  if (canUseStorage()) {
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY);
    window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    window.sessionStorage.removeItem(REFRESH_EXPIRES_IN_KEY);
    clearLegacySharedAuth();
  }

  notifyListeners();
}

export function cacheStoredUser<TUser>(user: TUser) {
  if (canUseStorage()) {
    clearLegacySharedAuth();
    window.sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
  }
}

export function getStoredUser<TUser>(): TUser | null {
  if (!canUseStorage()) return null;

  try {
    clearLegacySharedAuth();
    const raw = window.sessionStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as TUser) : null;
  } catch {
    return null;
  }
}

export function clearStoredUser() {
  if (canUseStorage()) {
    window.sessionStorage.removeItem(USER_CACHE_KEY);
    window.localStorage.removeItem(USER_CACHE_KEY);
  }
}

export function clearCachedCredentials() {
  clearStoredTokens();
  clearStoredUser();
}

export function subscribeToAuthChanges(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}
