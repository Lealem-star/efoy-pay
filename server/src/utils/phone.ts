import { AppError } from "./appError.js";

/**
 * Normalizes Ethiopian mobile phone numbers (09XXXXXXXX, 07XXXXXXXX, +2519XXXXXXXX, 2517XXXXXXXX)
 * into canonical E.164 format (+2519XXXXXXXX / +2517XXXXXXXX).
 */
export function normalizeEthiopianPhone(raw: string): string {
  const digits = raw.replace(/[\s\-()]/g, "");
  let national: string;

  if (digits.startsWith("+251")) {
    national = digits.slice(4);
  } else if (digits.startsWith("251")) {
    national = digits.slice(3);
  } else if (digits.startsWith("0")) {
    national = digits.slice(1);
  } else {
    national = digits;
  }

  if (!/^[79]\d{8}$/.test(national)) {
    throw new AppError(
      "Phone number must be a valid Ethiopian mobile number (09XXXXXXXX or 07XXXXXXXX)",
      400,
      "VALIDATION_ERROR"
    );
  }

  return `+251${national}`;
}

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length < 6) return "****";
  return `${clean.slice(0, 5)}****${clean.slice(-3)}`;
}
