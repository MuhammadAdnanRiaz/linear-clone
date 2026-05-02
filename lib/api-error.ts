import { NextResponse } from "next/server";

export type ErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_INPUT"
  | "CONFLICT"
  | "STALE_VERSION"
  | "RATE_LIMITED"
  | "SERVER_ERROR";

export function apiError(code: ErrorCode, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export const Errors = {
  unauthorized: () => apiError("UNAUTHORIZED", "Authentication required", 401),
  forbidden: () => apiError("FORBIDDEN", "Access denied", 403),
  notFound: (resource = "Resource") => apiError("NOT_FOUND", `${resource} not found`, 404),
  invalidInput: (msg = "Invalid input") => apiError("INVALID_INPUT", msg, 400),
  conflict: (msg: string) => apiError("CONFLICT", msg, 409),
  staleVersion: () => apiError("STALE_VERSION", "Concurrent update detected, please retry", 409),
  rateLimited: () => apiError("RATE_LIMITED", "Too many requests", 429),
  serverError: () => apiError("SERVER_ERROR", "Internal server error", 500),
};
