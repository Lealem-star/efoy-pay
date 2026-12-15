import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/appError.js";

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.path}`, 404, "NOT_FOUND"));
}
