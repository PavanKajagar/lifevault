// Client-side Google Identity Services (GSI) token manager for Google Drive storage.
// Strictly uses least-privilege `drive.file` scope (only files created by LifeVault).
// Valid tokens are cached in memory and sessionStorage (tab-scoped) with accurate expiry.

declare global {
  interface ImportMeta {
    readonly env?: Record<string, string>;
  }
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (res: {
              access_token?: string;
              expires_in?: number | string;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => { requestAccessToken: (cfg?: { prompt?: string }) => void };
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

const CLIENT_ID: string = (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';

const DRIVE_SCOPES = 'https://www.googleapis.com/auth/drive.file';
const AUTH_TIMEOUT_MS = 25_000;
const EXPIRY_BUFFER_MS = 60_000;
const TOKEN_STORAGE_KEY = 'lifevault_gdrive_access_token';
const EXPIRY_STORAGE_KEY = 'lifevault_gdrive_token_expiry';

let cachedAccessToken: string | null = null;
let tokenExpiryTime = 0;

function loadPersistedToken(): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    const savedToken = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    const savedExpiry = Number(sessionStorage.getItem(EXPIRY_STORAGE_KEY) || '0');
    if (savedToken && Number.isFinite(savedExpiry) && Date.now() < savedExpiry - EXPIRY_BUFFER_MS) {
      cachedAccessToken = savedToken;
      tokenExpiryTime = savedExpiry;
    } else if (savedToken || savedExpiry) {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(EXPIRY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
}

function persistToken(token: string, expiryMs: number): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    sessionStorage.setItem(EXPIRY_STORAGE_KEY, String(expiryMs));
  } catch {
    // Ignore storage access errors.
  }
}

function clearPersistedToken(): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(EXPIRY_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

loadPersistedToken();

export function isGoogleClientConfigured(): boolean {
  return Boolean(CLIENT_ID && !CLIENT_ID.includes('YOUR_'));
}

export const isGoogleDriveConfigured = isGoogleClientConfigured;

export async function initGoogleAuth(): Promise<void> {
  // GIS client loads via index.html; nothing extra needed.
}

export function hasValidToken(): boolean {
  if (!cachedAccessToken) {
    loadPersistedToken();
  }
  return Boolean(cachedAccessToken && Date.now() < tokenExpiryTime - EXPIRY_BUFFER_MS);
}

export const hasValidAccessToken = hasValidToken;

export function clearAccessToken(): void {
  cachedAccessToken = null;
  tokenExpiryTime = 0;
  clearPersistedToken();
}

export function signOutGoogleDrive(): void {
  const tokenToRevoke = cachedAccessToken;
  clearAccessToken();
  const gsi = window.google;
  const oauth2 = gsi?.accounts?.oauth2;
  if (tokenToRevoke && oauth2?.revoke) {
    try {
      oauth2.revoke(tokenToRevoke, () => {});
    } catch {
      // Ignore revoke errors.
    }
  }
}

export const revokeAccessToken = signOutGoogleDrive;

export async function getAccessToken(options: { interactive?: boolean } = {}): Promise<string> {
  const { interactive = false } = options;

  if (hasValidToken()) {
    return cachedAccessToken!;
  }

  if (!isGoogleClientConfigured()) {
    throw new Error('Google Drive is not configured for this build.');
  }

  const gsi = window.google;
  const oauth2 = gsi?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    throw new Error('Google Sign-In is still loading. Please try again in a moment.');
  }

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Google Drive authorization timed out. Please try again.'));
      }
    }, AUTH_TIMEOUT_MS);

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      fn();
    };

    try {
      const client = oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: DRIVE_SCOPES,
        callback: (res) => {
          if (res.error || !res.access_token) {
            finish(() =>
              reject(
                new Error(
                  res.error_description ||
                    (res.error === 'access_denied'
                      ? 'Google Drive permission was denied. Please allow access to continue.'
                      : 'Could not authorize Google Drive. Please reconnect in Settings.'),
                ),
              ),
            );
            return;
          }
          const expiresInSec = Math.max(60, Number(res.expires_in) || 3600);
          cachedAccessToken = res.access_token;
          tokenExpiryTime = Date.now() + expiresInSec * 1000;
          persistToken(cachedAccessToken, tokenExpiryTime);
          finish(() => resolve(cachedAccessToken!));
        },
        error_callback: (err) => {
          finish(() =>
            reject(
              new Error(
                err?.type === 'popup_closed'
                  ? 'Google Drive sign-in window was closed before completing.'
                  : err?.type === 'popup_failed_to_open'
                    ? 'Google Drive sign-in popup was blocked. Please allow popups or reconnect in Settings.'
                    : err?.message || 'Google Drive authorization failed. Please reconnect in Settings.',
              ),
            ),
          );
        },
      });

      client.requestAccessToken({ prompt: interactive ? '' : 'none' });
    } catch (err) {
      finish(() =>
        reject(err instanceof Error ? err : new Error('Failed to start Google Drive authorization.')),
      );
    }
  });
}

export async function fetchWorkspaceApi<T = unknown>(
  url: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(url, {
    ...init,
    headers,
  });

  if (!res.ok) {
    if (res.status === 401) {
      clearAccessToken();
      throw new Error('Your Google Drive session expired. Please reconnect in Settings.');
    }
    if (res.status === 403) {
      throw new Error('Google Drive access needs attention. Please check permissions in Settings.');
    }
    if (res.status === 404) {
      throw new Error('The requested Google Drive file or folder was not found.');
    }
    const detail = await res.text().catch(() => '');
    throw new Error(`Google Drive request failed (${res.status}): ${detail || res.statusText}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}
