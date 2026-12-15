import type { ZodType } from "zod";
import { AppError } from "./appError.js";

export function parseSchema<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue?.path.join(".");
    const msg = path ? `${path}: ${firstIssue.message}` : firstIssue?.message ?? "Invalid input";
    throw new AppError(msg, 400, "VALIDATION_ERROR");
  }
  return result.data;
}

const WEAK_PINS = new Set([
  "0000",
  "1111",
  "2222",
  "3333",
  "4444",
  "5555",
  "6666",
  "7777",
  "8888",
  "9999",
  "1234",
  "4321",
  "123456",
  "654321",
  "000000",
  "111111",
]);

export function assertValidPinFormat(pin: string): void {
  if (!/^\d{4,10}$/.test(pin)) {
    throw new AppError("PIN must be 4 to 10 numeric digits", 400, "VALIDATION_ERROR");
  }
  if (WEAK_PINS.has(pin) || /^(\d)\1+$/.test(pin)) {
    throw new AppError("Choose a less predictable PIN", 400, "VALIDATION_ERROR");
  }
}

export function assertStrongPassword(password: string): void {
  if (password.length < 10) {
    throw new AppError("Password must be at least 10 characters long", 400, "VALIDATION_ERROR");
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    throw new AppError(
      "Password must contain uppercase, lowercase, and numeric characters",
      400,
      "VALIDATION_ERROR"
    );
  }
}
