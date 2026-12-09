export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export async function apiRequest<T>(
  url: string,
  options?: {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: unknown;
    signal?: AbortSignal;
    fallbackError?: string;
  }
): Promise<T> {
  const hasBody = options?.body !== undefined;
  const response = await fetch(url, {
    method: options?.method ?? "GET",
    headers: hasBody ? { "Content-Type": "application/json" } : undefined,
    body: hasBody ? JSON.stringify(options?.body) : undefined,
    signal: options?.signal,
  });

  const payload = (await response.json().catch(() => null)) as
    | (T & ApiErrorPayload)
    | null;

  if (!response.ok) {
    throw new ApiClientError(
      response.status,
      payload?.error?.code ?? "REQUEST_FAILED",
      payload?.error?.message ?? options?.fallbackError ?? "Request failed",
      payload?.error?.details
    );
  }

  return payload as T;
}

export function apiGet<T>(url: string, fallbackError?: string): Promise<T> {
  return apiRequest<T>(url, { method: "GET", fallbackError });
}

export function apiPost<T>(
  url: string,
  body?: unknown,
  fallbackError?: string
): Promise<T> {
  return apiRequest<T>(url, { method: "POST", body, fallbackError });
}

export function apiPatch<T>(
  url: string,
  body?: unknown,
  fallbackError?: string
): Promise<T> {
  return apiRequest<T>(url, { method: "PATCH", body, fallbackError });
}

export function apiDelete<T>(
  url: string,
  body?: unknown,
  fallbackError?: string
): Promise<T> {
  return apiRequest<T>(url, { method: "DELETE", body, fallbackError });
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
