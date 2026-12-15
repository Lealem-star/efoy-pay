import { describe, expect, it } from "vitest";
import { UnconfiguredAddisPayAdapter } from "../src/modules/providers/provider.interfaces.js";
import { AppError } from "../src/utils/appError.js";
import { hashSecret, verifySecret } from "../src/utils/crypto.js";
import { maskPhone, normalizeEthiopianPhone } from "../src/utils/phone.js";
import { assertStrongPassword, assertValidPinFormat } from "../src/utils/validate.js";

describe("Validation, Crypto & Provider Boundary", () => {
  it("normalizes valid Ethiopian mobile numbers (09/07/+251) and rejects invalid formats", () => {
    expect(normalizeEthiopianPhone("0934551781")).toBe("+251934551781");
    expect(normalizeEthiopianPhone("0722399868")).toBe("+251722399868");
    expect(normalizeEthiopianPhone("+251 918-767-362")).toBe("+251918767362");
    expect(maskPhone("+251934551781")).toBe("+2519****781");

    expect(() => normalizeEthiopianPhone("0812345678")).toThrow(AppError);
    expect(() => normalizeEthiopianPhone("09123")).toThrow(AppError);
  });

  it("rejects weak or non-numeric PINs and weak passwords", () => {
    expect(() => assertValidPinFormat("1234")).toThrow(AppError);
    expect(() => assertValidPinFormat("000000")).toThrow(AppError);
    expect(() => assertValidPinFormat("12ab")).toThrow(AppError);
    expect(() => assertValidPinFormat("839204")).not.toThrow();

    expect(() => assertStrongPassword("short1A")).toThrow(AppError);
    expect(() => assertStrongPassword("alllowercase123")).toThrow(AppError);
    expect(() => assertStrongPassword("ValidPass2026!")).not.toThrow();
  });

  it("hashes and verifies secrets using Argon2id", async () => {
    const hash = await hashSecret("839204");
    expect(hash.startsWith("argon2id$")).toBe(true);
    expect(await verifySecret("839204", hash)).toBe(true);
    expect(await verifySecret("999999", hash)).toBe(false);
  });

  it("enforces unconfigured provider boundary for undocumented AddisPay capabilities", async () => {
    const adapter = new UnconfiguredAddisPayAdapter();
    await expect(adapter.initiateQr()).rejects.toMatchObject({
      code: "PROVIDER_NOT_CONFIGURED",
      statusCode: 501,
    });
    await expect(adapter.initiateUssdPush()).rejects.toMatchObject({
      code: "PROVIDER_NOT_CONFIGURED",
      statusCode: 501,
    });
    await expect(adapter.initiatePayout()).rejects.toMatchObject({
      code: "CAPABILITY_NOT_VERIFIED",
      statusCode: 501,
    });
    await expect(adapter.initiateRefund()).rejects.toMatchObject({
      code: "CAPABILITY_NOT_VERIFIED",
      statusCode: 501,
    });
  });
});
