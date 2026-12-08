/**
 * Provider-independent HTTP transport prepared for a future hosted API.
 * It is not selected by the app in V2.3; browser-local-demo remains active.
 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type HttpTransportOptions = {
  baseUrl: string;
  getAccessToken?: () => string | null | Promise<string | null>;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  credentials?: RequestCredentials;
};

export class NetworkHttpError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'NetworkHttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type HttpRequestOptions = {
  method?: HttpMethod;
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

function normaliseBaseUrl(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) throw new Error('A remote API base URL is required.');
  const parsed = new URL(trimmed);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('The API base URL must use HTTP or HTTPS.');
  if (parsed.username || parsed.password) throw new Error('Credentials must not be embedded in the API URL.');
  return trimmed;
}

function joinPath(baseUrl: string, path: string): string {
  if (!path.startsWith('/')) throw new Error('API paths must start with /.');
  if (path.startsWith('//') || path.includes('..') || path.includes('\\')) throw new Error('Unsafe API path.');
  return `${baseUrl}${path}`;
}

export function createHttpTransport(options: HttpTransportOptions) {
  const baseUrl = normaliseBaseUrl(options.baseUrl);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = Math.max(1000, options.timeoutMs ?? 15000);

  async function request<T>(path: string, requestOptions: HttpRequestOptions = {}): Promise<T> {
    const url = new URL(joinPath(baseUrl, path));
    Object.entries(requestOptions.query ?? {}).forEach(([key, value]) => {
      if (value !== null && value !== undefined) url.searchParams.set(key, String(value));
    });

    const token = await options.getAccessToken?.();
    const headers = new Headers(requestOptions.headers ?? {});
    headers.set('Accept', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (requestOptions.body !== undefined) headers.set('Content-Type', 'application/json');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(new Error('Request timed out.')), timeoutMs);
    const abortFromCaller = () => controller.abort(requestOptions.signal?.reason);
    if (requestOptions.signal?.aborted) controller.abort(requestOptions.signal.reason);
    else requestOptions.signal?.addEventListener('abort', abortFromCaller, { once: true });

    try {
      const response = await fetchImpl(url.toString(), {
        method: requestOptions.method ?? 'GET',
        headers,
        body: requestOptions.body === undefined ? undefined : JSON.stringify(requestOptions.body),
        credentials: options.credentials ?? 'include',
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') ?? '';
      const payload: unknown = response.status === 204
        ? undefined
        : contentType.includes('application/json')
          ? await response.json().catch(() => undefined)
          : await response.text().catch(() => undefined);

      if (!response.ok) {
        const record = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
        const message = typeof record.message === 'string' ? record.message : `Request failed with status ${response.status}.`;
        const code = typeof record.code === 'string' ? record.code : undefined;
        throw new NetworkHttpError(message, response.status, code, payload);
      }
      return payload as T;
    } catch (error) {
      if (error instanceof NetworkHttpError) throw error;
      if (controller.signal.aborted) throw new NetworkHttpError('The request was cancelled or timed out.', 408, 'REQUEST_ABORTED');
      throw new NetworkHttpError(error instanceof Error ? error.message : 'Network request failed.', 0, 'NETWORK_ERROR');
    } finally {
      clearTimeout(timeout);
      requestOptions.signal?.removeEventListener('abort', abortFromCaller);
    }
  }

  return {
    request,
    get<T>(path: string, query?: HttpRequestOptions['query']): Promise<T> { return request<T>(path, { method: 'GET', query }); },
    post<T>(path: string, body?: unknown): Promise<T> { return request<T>(path, { method: 'POST', body }); },
    patch<T>(path: string, body?: unknown): Promise<T> { return request<T>(path, { method: 'PATCH', body }); },
    put<T>(path: string, body?: unknown): Promise<T> { return request<T>(path, { method: 'PUT', body }); },
    delete<T>(path: string): Promise<T> { return request<T>(path, { method: 'DELETE' }); },
    getBaseUrl(): string { return baseUrl; },
  };
}

export type NetworkHttpTransport = ReturnType<typeof createHttpTransport>;
