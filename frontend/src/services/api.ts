const TOKEN_KEY = 'voxpath_token';

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
export const API_BASE = `${RAW_BASE.replace(/\/$/, '')}/api`;

export function resolveAssetUrl(path: string): string {
  if (!path) return path;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return RAW_BASE ? `${RAW_BASE.replace(/\/$/, '')}${path}` : path;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

export interface ApiRequestOptions extends RequestInit {
  timeoutMs?: number;
  retries?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { timeoutMs = 15000, retries, ...fetchOptions } = options;
  const method = (fetchOptions.method || 'GET').toUpperCase();
  const maxRetries = retries !== undefined ? retries : method === 'GET' ? 2 : 0;

  const token = getStoredToken();
  const headers = new Headers(fetchOptions.headers || {});
  if (!(fetchOptions.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response | null = null;
  let lastNetworkError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      response = await fetch(`${API_BASE}${path}`, {
        ...fetchOptions,
        headers,
        signal: fetchOptions.signal || controller.signal,
      });
      window.clearTimeout(timer);

      if (
        (response.status === 502 || response.status === 503 || response.status === 504) &&
        attempt < maxRetries
      ) {
        await sleep(500 * Math.pow(2, attempt));
        continue;
      }
      break;
    } catch (err) {
      window.clearTimeout(timer);
      lastNetworkError = err;
      if (attempt < maxRetries) {
        await sleep(500 * Math.pow(2, attempt));
        continue;
      }
    }
  }

  if (!response) {
    const aborted =
      lastNetworkError instanceof DOMException && lastNetworkError.name === 'AbortError';
    throw new ApiError(
      aborted
        ? 'Request timed out while waiting for the VOXPATH server.'
        : 'Unable to reach the VOXPATH server. Check your connection or ensure the backend is running.',
      0
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    let msg = `Request failed (${response.status})`;
    if (data && typeof data === 'object' && 'detail' in data) {
      const detail = (data as { detail: unknown }).detail;
      if (typeof detail === 'string') {
        msg = detail;
      } else if (detail && typeof detail === 'object' && 'message' in detail) {
        msg = String((detail as { message: unknown }).message);
      }
    }
    throw new ApiError(msg, response.status, (data as { detail?: unknown })?.detail ?? data);
  }

  return data as T;
}
