import { Request, Response, NextFunction } from "express";
import { AppError } from "@ai-personal-assistant/shared";

export function errorHandler(
  err: Error | AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode = (err as AppError).statusCode ?? 500;
  const message = err.message || "Internal Server Error";
  const code = (err as AppError).code ?? "INTERNAL_ERROR";
  res.status(statusCode).json({ error: message, code });
}
