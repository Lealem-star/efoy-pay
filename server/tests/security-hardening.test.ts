import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { requireAuthSecrets, validateProductionConfig, type EnvConfig } from "../src/config/env.js";
import { redactSecrets } from "../src/utils/redact.js";

describe("Security Hardening: Secrets, Redaction & Mass-Assignment Guardrails", () => {
  const app = createApp();

  it("fails closed when production secrets, DATABASE_URL, or CORS origins are missing or weak", () => {
    const baseProd: EnvConfig = {
      nodeEnv: "production",
      port: 4000,
      apiPrefix: "/api/v1",
      corsOrigins: ["https://admin.efoypay.et"],
      databaseUrl: "mysql://u:p@host:4000/db?sslaccept=strict",
      dbSslCaPath: undefined,
      jwtAccessSecret: "a".repeat(32),
      jwtRefreshSecret: "b".repeat(32),
      otpPepper: "c".repeat(32),
      accessTokenTtlMin: 15,
      refreshTokenTtlDays: 14,
    };

    expect(() => validateProductionConfig(baseProd)).not.toThrow();

    expect(() =>
      validateProductionConfig({ ...baseProd, databaseUrl: undefined })
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      validateProductionConfig({ ...baseProd, corsOrigins: ["*"] })
    ).toThrow(/CORS_ORIGIN/);

    expect(() =>
      validateProductionConfig({ ...baseProd, jwtAccessSecret: "short-secret" })
    ).toThrow(/32 characters/);

    expect(() =>
      validateProductionConfig({
        ...baseProd,
        jwtAccessSecret: "x".repeat(32),
        jwtRefreshSecret: "x".repeat(32),
      })
    ).toThrow(/distinct/);

    expect(() =>
      requireAuthSecrets({
        nodeEnv: "production",
        jwtAccessSecret: undefined,
        jwtRefreshSecret: "b".repeat(32),
        otpPepper: "c".repeat(32),
      })
    ).toThrow(/JWT_ACCESS_SECRET|not configured/);
  });

  it("redacts database passwords and Bearer JWTs from error/log strings", () => {
    const raw =
      "Failed connecting to mysql://root:SuperSecret99@db.example:4000/app with Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig";
    const safe = redactSecrets(raw);

    expect(safe).not.toContain("SuperSecret99");
    expect(safe).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(safe).toContain("mysql://***:***@db.example:4000/app");
    expect(safe).toContain("Bearer ***");
  });

  it("rejects unexpected mass-assignment properties on public auth and registration payloads", async () => {
    const regExtra = await request(app).post("/api/v1/merchants/register").send({
      businessName: "Test",
      displayName: "Test",
      industryCode: "RETAIL_MINIMARKET",
      primaryPhone: "0911223344",
      ownerFullName: "Owner",
      ownerPassword: "StrongPassword123",
      status: "ACTIVE", // Attempted mass-assignment privilege escalation
    });
    expect(regExtra.status).toBe(400);
    expect(regExtra.body.error.code).toBe("VALIDATION_ERROR");

    const loginExtra = await request(app).post("/api/v1/auth/login").send({
      identifier: "0911223344",
      secret: "StrongPassword123",
      platform: "WEB",
      role: "SUPER_ADMIN",
    });
    expect(loginExtra.status).toBe(400);
    expect(loginExtra.body.error.code).toBe("VALIDATION_ERROR");
  });
});
