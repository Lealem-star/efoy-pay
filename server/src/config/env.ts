import "dotenv/config";

export type NodeEnv = "development" | "test" | "production";

export type AddisPayEnvironment = "uat" | "production";

export interface EnvConfig {
  nodeEnv: NodeEnv;
  port: number;
  corsOrigins: string[];
  databaseUrl: string | undefined;
  dbSslCaPath: string | undefined;
  jwtAccessSecret: string | undefined;
  jwtRefreshSecret: string | undefined;
  otpPepper: string | undefined;
  accessTokenTtlMin: number;
  refreshTokenTtlDays: number;
  addisPayEnv: AddisPayEnvironment;
  addisPayBaseUrl: string;
  addisPayApiKey: string | undefined;
  addisPaySecuritySignature: string | undefined;
  addisPayPublicBaseUrl: string | undefined;
  addisPayRedirectUrl: string | undefined;
  addisPaySessionExpiredSeconds: number;
  smtpHost: string | undefined;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string | undefined;
  smtpPass: string | undefined;
  smtpFrom: string | undefined;
}

function parseNodeEnv(raw: string | undefined): NodeEnv {
  if (raw === "production" || raw === "test") {
    return raw;
  }
  return "development";
}

function parsePositiveInt(raw: string | undefined, fallback: number, name: string): number {
  if (!raw || raw.trim() === "") return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid ${name} environment variable`);
  }
  return parsed;
}

function parsePort(raw: string | undefined): number {
  const port = parsePositiveInt(raw, 4000, "PORT");
  if (port > 65535) {
    throw new Error("Invalid PORT environment variable");
  }
  return port;
}

function parseCorsOrigins(raw: string | undefined): string[] {
  if (!raw || raw.trim() === "") {
    return ["http://localhost:5173"];
  }
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

function normalizeOptionalString(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function parseAddisPayEnv(raw: string | undefined): AddisPayEnvironment {
  if (raw?.trim().toLowerCase() === "production" || raw?.trim().toLowerCase() === "prod") {
    return "production";
  }
  return "uat";
}

function defaultAddisPayBaseUrl(mode: AddisPayEnvironment): string {
  return mode === "production" ? "https://api.addispay.et" : "https://uat.api.addispay.et";
}

function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, "");
}

export const env: EnvConfig = (() => {
  const addisPayEnv = parseAddisPayEnv(process.env.ADDISPAY_ENV);
  const rawBaseUrl = normalizeOptionalString(process.env.ADDISPAY_BASE_URL);
  return {
    nodeEnv: parseNodeEnv(process.env.NODE_ENV),
    port: parsePort(process.env.PORT),
    corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN),
    databaseUrl: normalizeOptionalString(process.env.DATABASE_URL),
    dbSslCaPath: normalizeOptionalString(process.env.DB_SSL_CA_PATH),
    jwtAccessSecret: normalizeOptionalString(process.env.JWT_ACCESS_SECRET),
    jwtRefreshSecret: normalizeOptionalString(process.env.JWT_REFRESH_SECRET),
    otpPepper: normalizeOptionalString(process.env.OTP_PEPPER),
    accessTokenTtlMin: parsePositiveInt(
      process.env.ACCESS_TOKEN_TTL_MIN,
      15,
      "ACCESS_TOKEN_TTL_MIN"
    ),
    refreshTokenTtlDays: parsePositiveInt(
      process.env.REFRESH_TOKEN_TTL_DAYS,
      14,
      "REFRESH_TOKEN_TTL_DAYS"
    ),
    addisPayEnv,
    addisPayBaseUrl: stripTrailingSlashes(rawBaseUrl ?? defaultAddisPayBaseUrl(addisPayEnv)),
    addisPayApiKey: normalizeOptionalString(process.env.ADDISPAY_API_KEY),
    addisPaySecuritySignature: normalizeOptionalString(process.env.ADDISPAY_SECURITY_SIGNATURE),
    addisPayPublicBaseUrl: normalizeOptionalString(process.env.ADDISPAY_PUBLIC_BASE_URL)
      ? stripTrailingSlashes(normalizeOptionalString(process.env.ADDISPAY_PUBLIC_BASE_URL)!)
      : undefined,
    addisPayRedirectUrl: normalizeOptionalString(process.env.ADDISPAY_REDIRECT_URL),
    addisPaySessionExpiredSeconds: parsePositiveInt(
      process.env.ADDISPAY_SESSION_EXPIRED_SECONDS,
      900,
      "ADDISPAY_SESSION_EXPIRED_SECONDS"
    ),
    smtpHost: normalizeOptionalString(process.env.SMTP_HOST),
    smtpPort: parsePositiveInt(process.env.SMTP_PORT, 587, "SMTP_PORT"),
    smtpSecure: process.env.SMTP_SECURE?.trim().toLowerCase() === "true",
    smtpUser: normalizeOptionalString(process.env.SMTP_USER),
    smtpPass: normalizeOptionalString(process.env.SMTP_PASS),
    smtpFrom: normalizeOptionalString(process.env.SMTP_FROM),
  };
})();

export function requireAuthSecrets(
  source: Pick<
    EnvConfig,
    "nodeEnv" | "jwtAccessSecret" | "jwtRefreshSecret" | "otpPepper"
  > = env
): {
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  otpPepper: string;
} {
  const access = source.jwtAccessSecret?.trim();
  const refresh = source.jwtRefreshSecret?.trim();
  const pepper = source.otpPepper?.trim();

  if (!access || !refresh || !pepper) {
    throw new Error(
      "Authentication secrets (JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, OTP_PEPPER) are not configured."
    );
  }

  if (source.nodeEnv === "production") {
    if (access.length < 32 || refresh.length < 32 || pepper.length < 32) {
      throw new Error(
        "Production authentication secrets must each be at least 32 characters long."
      );
    }
    if (access === refresh) {
      throw new Error("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct in production.");
    }
  }

  return {
    jwtAccessSecret: access,
    jwtRefreshSecret: refresh,
    otpPepper: pepper,
  };
}

export function validateProductionConfig(
  config: Pick<
    EnvConfig,
    | "nodeEnv"
    | "databaseUrl"
    | "corsOrigins"
    | "jwtAccessSecret"
    | "jwtRefreshSecret"
    | "otpPepper"
  > = env
): void {
  if (config.nodeEnv !== "production") {
    return;
  }
  if (!config.databaseUrl) {
    throw new Error("DATABASE_URL is required in production.");
  }
  if (config.corsOrigins.length === 0 || config.corsOrigins.includes("*")) {
    throw new Error("CORS_ORIGIN must specify explicit origins (no wildcard '*') in production.");
  }
  requireAuthSecrets(config);
}
