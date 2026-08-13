/**
 * API Client
 *
 * A lightweight fetch wrapper with error handling and query param serialization.
 */

import { API_CONFIG } from '$lib/api/config';
import type { ApiError } from '$lib/data/api-types';

export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: ApiError
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

/**
 * Accepted query-param value types. Arrays expand into repeated params
 * (?type=A&type=B); undefined/null/'' are dropped. Concrete param interfaces
 * (e.g. OccurrenceQueryParams) are assignable here without an index signature,
 * so callers keep their precise types and `tsc` stays clean.
 */
export type QueryParamValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ReadonlyArray<string | number | boolean>;

export type QueryParams = Record<string, QueryParamValue>;

/**
 * Builds a URL with query parameters, filtering out undefined/null values.
 *
 * `API_CONFIG.BASE_URL` has two legal shapes and both have to work here:
 *
 *   - absolute (`http://host`) — production build
 *   - relative (`/api`)        — dev, the Vite proxy prefix (see api/config.ts)
 *
 * `new URL('/occurrences/', '/api')` throws `Invalid base URL`: a relative
 * string is not a legal base. And even with an origin, `new URL('/occurrences/',
 * 'http://host/api')` would DROP the `/api` prefix, because an endpoint
 * starting with "/" replaces the base's whole path. So the relative case is
 * concatenated by hand and anchored to the page origin — which also keeps the
 * request same-origin, the entire point of the proxy.
 */
function buildUrl(endpoint: string, params?: QueryParams): string {
  const base = API_CONFIG.BASE_URL;
  const isAbsolute = /^https?:\/\//i.test(base);
  const url = isAbsolute
    ? new URL(endpoint, base)
    : new URL(`${base.replace(/\/$/, '')}${endpoint}`, location.origin);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      // Arrays become repeated params (e.g. ?type=A&type=B) for multi-select.
      if (Array.isArray(value)) {
        value.forEach((v) => {
          if (v !== undefined && v !== null && v !== '') {
            url.searchParams.append(key, String(v));
          }
        });
      } else {
        url.searchParams.append(key, String(value));
      }
    });
  }

  return url.toString();
}

/**
 * Generic fetch wrapper with timeout and error handling
 */
async function request<T>(
  endpoint: string,
  options?: RequestInit & { params?: QueryParams }
): Promise<T> {
  const { params, ...fetchOptions } = options || {};
  const url = buildUrl(endpoint, params);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.TIMEOUT);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...fetchOptions?.headers,
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errorData: ApiError | undefined;
      try {
        errorData = await response.json();
      } catch {
        // Response body might not be JSON
      }

      throw new ApiClientError(
        errorData?.error || `HTTP ${response.status}: ${response.statusText}`,
        response.status,
        errorData
      );
    }

    return response.json();
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof ApiClientError) {
      throw error;
    }

    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        throw new ApiClientError('Request timeout', 408);
      }
      throw new ApiClientError(error.message, 0);
    }

    throw new ApiClientError('Unknown error occurred', 0);
  }
}

/**
 * API Client methods
 */
// A params object is acceptable as long as *every* one of its own values is a
// serializable QueryParamValue. Expressed as a self-referential mapped-type
// constraint (`P extends QueryParamsOf<P>`) it accepts the concrete query
// interfaces (OccurrenceQueryParams, …) — which have no index signature — while
// still rejecting non-serializable values. This is what lets us drop the
// `Record<string, unknown>` and the index-signature workaround on the types.
type QueryParamsOf<P> = { [K in keyof P]: QueryParamValue };

export const apiClient = {
  get: <T, P extends QueryParamsOf<P> = QueryParams>(endpoint: string, params?: P) =>
    request<T>(endpoint, { method: 'GET', params: params as QueryParams | undefined }),

  post: <T, P extends QueryParamsOf<P> = QueryParams>(
    endpoint: string,
    body?: unknown,
    params?: P
  ) =>
    request<T>(endpoint, {
      method: 'POST',
      params: params as QueryParams | undefined,
      body: body ? JSON.stringify(body) : undefined,
    }),
};
