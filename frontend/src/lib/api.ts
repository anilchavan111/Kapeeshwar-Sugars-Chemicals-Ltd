export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let accessToken: string | null = localStorage.getItem('kscl_access_token');
let activeFactoryId: string | null = localStorage.getItem('kscl_factory_id');
let activeSeasonId: string | null = localStorage.getItem('kscl_season_id');

export function setAuthTokens(token: string | null) {
  accessToken = token;
  if (token) localStorage.setItem('kscl_access_token', token);
  else localStorage.removeItem('kscl_access_token');
}

export function setOrgHeaders(factoryId: string | null, seasonId: string | null) {
  activeFactoryId = factoryId;
  activeSeasonId = seasonId;
  if (factoryId) localStorage.setItem('kscl_factory_id', factoryId);
  else localStorage.removeItem('kscl_factory_id');
  if (seasonId) localStorage.setItem('kscl_season_id', seasonId);
  else localStorage.removeItem('kscl_season_id');
}

export function getStoredOrgHeaders() {
  return { factoryId: activeFactoryId, seasonId: activeSeasonId };
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function rawFetch<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  if (activeFactoryId) {
    headers.set('x-factory-id', activeFactoryId);
  }
  if (activeSeasonId) {
    headers.set('x-season-id', activeSeasonId);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && retry && !path.startsWith('/auth/login') && !path.startsWith('/auth/refresh')) {
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refreshRes.ok) {
      const refreshJson = (await refreshRes.json()) as { data: { accessToken: string } };
      setAuthTokens(refreshJson.data.accessToken);
      return rawFetch<T>(path, init, false);
    } else {
      setAuthTokens(null);
    }
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = json?.error;
    throw new ApiError(err?.message ?? `Request failed (${res.status})`, res.status, err?.code ?? 'ERROR', err?.details);
  }

  return json as T;
}

export const api = {
  get: <T>(path: string) => rawFetch<{ success: true; data: T }>(path).then((r) => r.data),
  post: <T>(path: string, body?: unknown) =>
    rawFetch<{ success: true; data: T }>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }).then((r) => r.data),
  patch: <T>(path: string, body?: unknown) =>
    rawFetch<{ success: true; data: T }>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }).then((r) => r.data),
};
