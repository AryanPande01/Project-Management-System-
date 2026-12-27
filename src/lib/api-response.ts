import { NextResponse } from "next/server";
import { ZodError } from "zod";

/**
 * Consistent API response envelope used by every route handler:
 *   success:  { success: true, data: ... }
 *   failure:  { success: false, message: "...", errors?: {...} }
 *
 * This guarantees the frontend always parses responses the same way and that
 * internal error details / stack traces never leak to clients.
 */

export type ApiSuccess<T> = { success: true; data: T };
export type ApiError = {
  success: false;
  message: string;
  errors?: Record<string, string[]>;
};

export function ok<T>(data: T, init?: number | ResponseInit) {
  const responseInit = typeof init === "number" ? { status: init } : init;
  return NextResponse.json<ApiSuccess<T>>({ success: true, data }, responseInit);
}

export function created<T>(data: T) {
  return ok(data, 201);
}

export function fail(message: string, status = 400, errors?: Record<string, string[]>) {
  return NextResponse.json<ApiError>(
    { success: false, message, ...(errors ? { errors } : {}) },
    { status },
  );
}

export const unauthorized = (message = "Authentication required") =>
  fail(message, 401);

export const forbidden = (message = "You do not have access to this resource") =>
  fail(message, 403);

export const notFound = (message = "Resource not found") => fail(message, 404);

/**
 * Wrap a route handler body so unexpected errors become sanitized 500s and
 * Zod validation errors become structured 422s. Keeps handlers terse.
 */
export async function handle(
  fn: () => Promise<Response>,
): Promise<Response> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ZodError) {
      const errors: Record<string, string[]> = {};
      for (const issue of error.issues) {
        const key = issue.path.join(".") || "_";
        (errors[key] ??= []).push(issue.message);
      }
      return fail("Validation failed", 422, errors);
    }
    if (error instanceof HttpError) {
      return fail(error.message, error.status);
    }
    // Log server-side, never expose internals to the client.
    console.error("[API_ERROR]", error);
    return fail("Something went wrong. Please try again.", 500);
  }
}

/** Throwable error that maps to a specific HTTP status inside `handle`. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}
