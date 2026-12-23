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
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

export function formatApiError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiError) {
    if (err.code === 'timeout') return 'Request timed out. Please check your connection and try again.';
    if (err.code === 'network_error') return 'Network connection error. Please check your internet connection.';
    if (err.status >= 500) return 'Server encountered an unexpected error. Please try again shortly.';
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

const DEFAULT_TIMEOUT_MS = 15_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number; retries?: number } = {},
): Promise<{ data: T; meta?: ApiMeta }> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, retries, ...fetchOptions } = options;
  const method = (fetchOptions.method || 'GET').toUpperCase();
  const isSafeRetryable = method === 'GET' || method === 'HEAD';
  const maxRetries = typeof retries === 'number' ? retries : isSafeRetryable ? 2 : 0;

  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    if (fetchOptions.signal) {
      if (fetchOptions.signal.aborted) {
        window.clearTimeout(timer);
        throw new ApiError('aborted', 'Request was cancelled.', 0);
      }
      fetchOptions.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    const headers = new Headers(fetchOptions.headers || {});
    if (!headers.has('Content-Type') && fetchOptions.body && !(fetchOptions.body instanceof FormData)) {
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

    try {
      const res = await fetch(`${API_BASE}${path}`, {
        ...fetchOptions,
        credentials: 'include',
        headers,
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
        const hadToken = Boolean(getAuthToken());
        setAuthToken(null);
        if (hadToken || path === '/auth/me' || path.startsWith('/account/') || path.startsWith('/admin/')) {
          window.dispatchEvent(new CustomEvent('ayuntra-auth-expired'));
        }
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        if (!res.ok) {
          throw new ApiError(res.status >= 500 ? 'server_error' : 'http_error', `Request failed (${res.status})`, res.status);
        }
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
    } catch (err: unknown) {
      window.clearTimeout(timer);
      const normalized =
        err instanceof ApiError
          ? err
          : err instanceof DOMException && err.name === 'AbortError'
            ? new ApiError('timeout', 'Request timed out. Please try again.', 408)
            : new ApiError('network_error', err instanceof Error ? err.message : 'Network error', 0);

      const shouldRetry =
        attempt < maxRetries &&
        (normalized.code === 'network_error' ||
          normalized.code === 'timeout' ||
          normalized.status === 429 ||
          normalized.status >= 500);

      if (!shouldRetry) {
        throw normalized;
      }
      attempt += 1;
      await sleep(300 * attempt);
    }
  }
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

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function linkifyUrls(text: string): string {
  return text.replace(/(https?:\/\/[^\s<]+)/g, (u) => {
    const clean = u.replace(/[.,;!?]+$/, '');
    const trailing = u.slice(clean.length);
    return `<a href="${clean}" target="_blank" rel="noopener noreferrer">${clean}</a>${trailing}`;
  });
}

/** Organizes plain or semi-structured product descriptions into crisp HTML (headings, lists, paragraphs, and links). */
export function organizeDescriptionHtml(raw?: string | null): string {
  if (!raw || !raw.trim()) return '';
  const trimmed = raw.trim();
  if (/<(h[1-6]|p|ul|ol|div|br)\b/i.test(trimmed)) {
    return trimmed;
  }

  const lines = trimmed.split(/\r?\n/);
  const blocks: string[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push(`<ul>${listItems.map((li) => `<li>${li}</li>`).join('')}</ul>`);
      listItems = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }
    if (/^###\s+/.test(line)) {
      flushList();
      blocks.push(`<h3>${linkifyUrls(escapeHtml(line.replace(/^###\s+/, '')))}</h3>`);
    } else if (/^##\s+/.test(line)) {
      flushList();
      blocks.push(`<h2>${linkifyUrls(escapeHtml(line.replace(/^##\s+/, '')))}</h2>`);
    } else if (/^(?:[-*•✓✔]|\d+\.)\s+/.test(line)) {
      const content = line.replace(/^(?:[-*•✓✔]|\d+\.)\s+/, '').trim();
      listItems.push(linkifyUrls(escapeHtml(content)));
    } else if (
      line.length <= 68 &&
      !/[.!?]$/.test(line) &&
      (/^[A-Z0-9][A-Za-z0-9\s,&–—-]+:?$/.test(line) || line.endsWith(':'))
    ) {
      flushList();
      blocks.push(`<h3>${linkifyUrls(escapeHtml(line.replace(/:$/, '')))}</h3>`);
    } else {
      flushList();
      blocks.push(`<p>${linkifyUrls(escapeHtml(line))}</p>`);
    }
  }
  flushList();
  return blocks.join('\n');
}
