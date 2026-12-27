/**
 * Typed client-side fetch wrapper.
 *
 * All API routes return the { success, data } | { success, message } envelope.
 * `api()` unwraps it: returns `data` on success, throws an Error with the
 * server message on failure (so React Query surfaces it and toasts can show it).
 */

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function api<T = unknown>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    credentials: "same-origin",
  });

  let body: any = null;
  try {
    body = await res.json();
  } catch {
    // non-JSON response
  }

  if (!res.ok || (body && body.success === false)) {
    const message = body?.message ?? `Request failed (${res.status})`;
    throw new ApiError(message, res.status, body?.errors);
  }
  return (body?.data ?? body) as T;
}

/** Convenience helpers. */
export const apiGet = <T>(path: string) => api<T>(path);
export const apiPost = <T>(path: string, data?: unknown) =>
  api<T>(path, { method: "POST", body: data ? JSON.stringify(data) : undefined });
export const apiPatch = <T>(path: string, data?: unknown) =>
  api<T>(path, { method: "PATCH", body: data ? JSON.stringify(data) : undefined });
export const apiDelete = <T>(path: string) => api<T>(path, { method: "DELETE" });
