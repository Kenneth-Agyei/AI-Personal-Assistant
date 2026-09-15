// Shared types, utilities, and constants

export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export interface AppError {
  message: string;
  code: string;
  statusCode: number;
}

export function createAppError(
  message: string,
  code: string,
  statusCode = 500
): AppError {
  return { message, code, statusCode };
}

export interface LogEntry {
  level: "info" | "warn" | "error" | "debug";
  message: string;
  timestamp: string;
  meta?: Record<string, unknown>;
}
