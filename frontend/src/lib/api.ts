declare global {
  interface Window {
    __AYUNTRA_BOOTSTRAP__?: {
      restUrl?: string;
      siteUrl?: string;
      nonce?: string;
    };
  }
}

const API_BASE = window.__AYUNTRA_BOOTSTRAP__?.restUrl?.replace(/\/$/, '') || '/wp-json/ayuntra/v1';

const TOKEN_KEY = 'ayuntra_auth_token';
const CART_TOKEN_KEY = 'ayuntra_cart_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getCartToken(): string {
  let token = localStorage.getItem(CART_TOKEN_KEY);
  if (!token) {
    token = crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : `${Date.now()}${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(CART_TOKEN_KEY, token);
  }
  return token;
}

export interface ApiMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<{ data: T; meta?: ApiMeta }> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAuthToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (window.__AYUNTRA_BOOTSTRAP__?.nonce) {
    headers.set('X-WP-Nonce', window.__AYUNTRA_BOOTSTRAP__.nonce);
  }
  headers.set('X-Ayuntra-Cart-Token', getCartToken());

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) throw new ApiError('http_error', `Request failed (${res.status})`, res.status);
    return { data: (await res.text()) as unknown as T };
  }

  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new ApiError(
      json.error?.code || 'request_failed',
      json.error?.message || `Request failed (${res.status})`,
      res.status,
    );
  }
  return { data: json.data as T, meta: json.meta as ApiMeta | undefined };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

/** Splits multi-line or bullet-separated short descriptions into crisp list points. */
export function parseShortDescriptionList(raw?: string | null): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const rawLines = trimmed.includes('\n')
    ? trimmed.split(/\r?\n/)
    : trimmed.split(/(?=[✓✔•])|(?:\s*[|]\s*)/);
  return rawLines
    .map((line) => line.replace(/^[\s✓✔•\-*]+/, '').trim())
    .filter(Boolean);
}
