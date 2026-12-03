import "dotenv/config";

export type NodeEnv = "development" | "test" | "production";

export interface EnvConfig {
  nodeEnv: NodeEnv;
  port: number;
  apiPrefix: string;
  corsOrigins: string[];
  databaseUrl: string | undefined;
  dbSslCaPath: string | undefined;
}

function parseNodeEnv(raw: string | undefined): NodeEnv {
  if (raw === "production" || raw === "test") {
    return raw;
  }
  return "development";
}

function parsePort(raw: string | undefined): number {
  if (!raw) return 4000;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`Invalid PORT environment variable: ${raw}`);
  }
  return parsed;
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

export const env: EnvConfig = {
  nodeEnv: parseNodeEnv(process.env.NODE_ENV),
  port: parsePort(process.env.PORT),
  apiPrefix: normalizeOptionalString(process.env.API_PREFIX) ?? "/api/v1",
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN),
  databaseUrl: normalizeOptionalString(process.env.DATABASE_URL),
  dbSslCaPath: normalizeOptionalString(process.env.DB_SSL_CA_PATH),
};
