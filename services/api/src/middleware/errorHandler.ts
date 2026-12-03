import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";
import { redactSecrets } from "../utils/redact.js";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const isAppError = err instanceof AppError;
  const statusCode = isAppError ? err.statusCode : 500;
  const code = isAppError ? err.code : "INTERNAL_SERVER_ERROR";

  const rawMessage = err instanceof Error ? err.message : "An unexpected error occurred";
  const safeMessage = redactSecrets(rawMessage);

  if (statusCode >= 500) {
    console.error(`[ERROR] ${code}: ${safeMessage}`);
  }

  const responseMessage =
    env.nodeEnv === "production" && !isAppError
      ? "Internal server error"
      : safeMessage;

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message: responseMessage,
    },
  });
}
