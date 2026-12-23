import { API_PREFIX, type ApiErrorBody, type ApiResponse } from '@memorymap/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ApiErrorBody['details'] = undefined,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const networkError = () =>
  new ApiError(0, 'NETWORK_ERROR', 'MemoryMap could not be reached. Check your connection.');

/** Unwraps the response envelope, turning every failure into an ApiError. */
export function unwrap<T>(status: number, body: unknown): T {
  const response = body as ApiResponse<T> | null;
  if (response?.success) return response.data;
  if (response?.error) {
    throw new ApiError(status, response.error.code, response.error.message, response.error.details);
  }
  throw new ApiError(status, 'UNEXPECTED_RESPONSE', 'The server gave an unexpected answer');
}

export type Query = Record<string, string | number | undefined>;

export function toQueryString(query: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      method,
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch {
    throw networkError();
  }
  return unwrap<T>(response.status, await response.json().catch(() => null));
}

export const api = {
  get: <T>(path: string, query: Query = {}) => request<T>('GET', path + toQueryString(query)),
  post: <T>(path: string, body: unknown = {}) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

export const imageUrl = (photoId: string, variant: 'thumbnail' | 'preview') =>
  `${API_PREFIX}/photos/${photoId}/${variant}`;

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Something went wrong';
