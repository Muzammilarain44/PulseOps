/**
 * Central HTTP client for the PulseOps API.
 *
 * Token storage (documented trade-off): the backend issues JSON tokens and
 * has no HttpOnly-cookie flow, so the access token is kept in memory only
 * and the refresh token in localStorage. That means a successful XSS attack
 * could read the refresh token; the mitigations are the short access-token
 * lifetime, refresh-token rotation/revocation on the backend, and React's
 * default output escaping. Migrating the backend to HttpOnly cookies is
 * the recommended future hardening step.
 */

const BASE = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000').replace(/\/$/, '');
const REFRESH_KEY = 'pulseops.refreshToken';

let accessToken: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;
let onAuthLost: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}
export function getRefreshToken(): string | null {
  try { return localStorage.getItem(REFRESH_KEY); } catch { return null; }
}
export function setRefreshToken(token: string | null) {
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  } catch { /* storage unavailable */ }
}
export function setOnAuthLost(handler: (() => void) | null) {
  onAuthLost = handler;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function parseError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.detail === 'string') return body.detail;
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) {
      return body.detail.map((d: { msg: string }) => d.msg).join(' ');
    }
  } catch { /* non-JSON error body */ }
  return `Request failed (${res.status}). Please try again.`;
}

/** Refresh the access token once, even under concurrent 401s. */
export function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  const refreshToken = getRefreshToken();
  if (!refreshToken) return Promise.resolve(false);
  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) throw new Error('refresh failed');
      const tokens = await res.json();
      setAccessToken(tokens.access_token);
      setRefreshToken(tokens.refresh_token);
      return true;
    } catch {
      setAccessToken(null);
      setRefreshToken(null);
      onAuthLost?.();
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean; // default true
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true } = options;

  const doFetch = () => fetch(`${BASE}/api/v1${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(auth && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let res: Response;
  try {
    res = await doFetch();
  } catch {
    throw new ApiError(0, 'Cannot reach the PulseOps server. Check that the backend is running and VITE_API_BASE_URL is correct.');
  }

  if (res.status === 401 && auth && getRefreshToken()) {
    if (await refreshAccessToken()) {
      try { res = await doFetch(); } catch {
        throw new ApiError(0, 'Cannot reach the PulseOps server.');
      }
    }
  }
  if (!res.ok) throw new ApiError(res.status, await parseError(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
