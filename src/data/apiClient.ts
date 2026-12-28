/**
 * JSON client for the cloud API. The session lives in an HttpOnly cookie that scripts cannot read;
 * the readable XSRF-TOKEN cookie next to it only proves requests come from this site.
 */
export interface CookieJar {
  read(): string;
  write(cookie: string): void;
}

export type ApiResult =
  | { readonly ok: true; readonly body: unknown }
  /** Status 0 means no usable answer arrived. */
  | { readonly ok: false; readonly status: number; readonly code: string; readonly details?: unknown };

export interface ApiClientOptions {
  readonly baseUrl: string;
  readonly fetch?: typeof fetch;
  readonly cookies?: CookieJar;
  readonly hostname?: string;
  readonly timeoutMs?: number;
}

export interface RequestOptions {
  /** Anonymous requests neither send nor receive cookies. */
  readonly anonymous?: boolean;
  readonly cache?: RequestCache;
  readonly timeoutMs?: number;
}

export type ApiClient = ReturnType<typeof createApiClient>;

const XSRF = 'XSRF-TOKEN';
const unreachable = { ok: false, status: 0, code: 'UNREACHABLE' } as const;

const documentCookies: CookieJar = {
  read: () => typeof document === 'undefined' ? '' : document.cookie,
  write: cookie => { document.cookie = cookie; },
};

export function createApiClient({
  baseUrl, fetch: send = (...args) => globalThis.fetch(...args), cookies = documentCookies,
  hostname = globalThis.location?.hostname ?? '', timeoutMs = 30_000,
}: ApiClientOptions) {
  const root = baseUrl.replace(/\/+$/, '');
  const listeners = new Set<() => void>();

  function xsrfToken(): string | null {
    const entry = cookies.read().split('; ').find(cookie => cookie.startsWith(`${XSRF}=`));
    return entry ? decodeURIComponent(entry.slice(XSRF.length + 1)) : null;
  }

  function forgetSession() {
    // The cookie may belong to this host or to a parent domain shared with the API.
    const labels = hostname.split('.');
    const domains = labels.slice(0, -1).map((_, index) => `; Domain=.${labels.slice(index).join('.')}`);
    for (const domain of ['', ...domains]) cookies.write(`${XSRF}=; Max-Age=0; Path=/${domain}`);
  }

  async function refreshXsrf(): Promise<boolean> {
    try {
      return (await send(`${root}/sanctum/csrf-cookie`, {
        credentials: 'include', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs),
      })).ok;
    } catch {
      return false;
    }
  }

  async function attempt(method: string, path: string, body: unknown,
    { anonymous = false, cache, timeoutMs: limit = timeoutMs }: RequestOptions): Promise<ApiResult> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const token = anonymous || method === 'GET' ? null : xsrfToken();
    if (token) headers['X-XSRF-TOKEN'] = token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    try {
      const response = await send(`${root}/api/v1${path}`, {
        method, headers, credentials: anonymous ? 'omit' : 'include',
        body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(limit),
        ...(cache ? { cache } : {}),
      });
      if (response.status === 204) return { ok: true, body: null };
      const json: unknown = await response.json().catch(() => undefined);
      if (response.ok) return json === undefined ? unreachable : { ok: true, body: json };
      const error = (json as { error?: { code?: unknown; details?: unknown } } | undefined)?.error;
      return { ok: false, status: response.status, code: typeof error?.code === 'string' ? error.code : 'UNKNOWN',
        details: error?.details };
    } catch {
      return unreachable;
    }
  }

  return {
    mayHaveSession: () => xsrfToken() !== null,
    forgetSession,
    onSessionLost(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    async request(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<ApiResult> {
      const { anonymous = false } = options;
      const guarded = !anonymous && method !== 'GET';
      if (guarded && !xsrfToken() && !await refreshXsrf()) return unreachable;
      let result = await attempt(method, path, body, options);
      // A 419 is refused before any work is done, so repeating it once is safe. Nothing else is repeated.
      if (guarded && !result.ok && result.status === 419) {
        if (!await refreshXsrf()) return unreachable;
        result = await attempt(method, path, body, options);
      }
      if (!anonymous && !result.ok && result.code === 'UNAUTHENTICATED') {
        forgetSession();
        listeners.forEach(listener => listener());
      }
      return result;
    },
  };
}
