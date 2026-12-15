import crypto from "node:crypto";
import { promisify } from "node:util";

const argon2Async = promisify(crypto.argon2);

const ARGON2_MEMORY_KIB = 19456;
const ARGON2_PASSES = 2;
const ARGON2_PARALLELISM = 1;
const ARGON2_TAG_LENGTH = 32;

/**
 * Hashes a password or PIN using Node.js native Argon2id with a random 16-byte salt.
 * Format: argon2id$m=<mem>,t=<passes>,p=<parallelism>$<saltHex>$<hashHex>
 */
export async function hashSecret(plain: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derived = await argon2Async("argon2id", {
    message: plain,
    nonce: salt,
    parallelism: ARGON2_PARALLELISM,
    tagLength: ARGON2_TAG_LENGTH,
    memory: ARGON2_MEMORY_KIB,
    passes: ARGON2_PASSES,
  });

  return `argon2id$m=${ARGON2_MEMORY_KIB},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/**
 * Verifies a plaintext password or PIN against a stored Argon2id hash using constant-time comparison.
 */
export async function verifySecret(plain: string, encodedHash: string): Promise<boolean> {
  const parts = encodedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "argon2id") {
    return false;
  }

  const paramsMatch = /^m=(\d+),t=(\d+),p=(\d+)$/.exec(parts[1]);
  if (!paramsMatch) {
    return false;
  }

  const memory = Number.parseInt(paramsMatch[1], 10);
  const passes = Number.parseInt(paramsMatch[2], 10);
  const parallelism = Number.parseInt(paramsMatch[3], 10);
  const salt = Buffer.from(parts[2], "hex");
  const expected = Buffer.from(parts[3], "hex");

  if (salt.length === 0 || expected.length === 0) {
    return false;
  }

  const derived = await argon2Async("argon2id", {
    message: plain,
    nonce: salt,
    parallelism,
    tagLength: expected.length,
    memory,
    passes,
  });

  if (derived.length !== expected.length) {
    return false;
  }

  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(rawToken: string, pepper = ""): string {
  return crypto.createHash("sha256").update(`${pepper}:${rawToken}`).digest("hex");
}

export function generateRandomToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString("hex");
}

export function generateNumericOtp(digits = 6): string {
  const max = 10 ** digits;
  const num = crypto.randomInt(0, max);
  return String(num).padStart(digits, "0");
}
