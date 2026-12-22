const BASE_PREFIX = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ??
  BASE_PREFIX;
const TOKEN_KEY = "chandan_dj_auth_token";

export function assetUrl(path: string): string {
  const clean = path.replace(/^\/+/, "");
  return `${BASE_PREFIX}/${clean}`;
}

export function storageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith(`${BASE_PREFIX}/`)) return url;
  if (url.startsWith("/")) return `${BASE_PREFIX}${url}`;
  return `${BASE_PREFIX}/${url}`;
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const isFormData = options.body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) ?? {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    setAuthToken(null);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data as { message?: string }).message ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}
