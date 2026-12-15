import fs from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "./env.js";

type MariaDbPoolConfig = Extract<
  ConstructorParameters<typeof PrismaMariaDb>[0],
  { host?: string }
>;

let prismaInstance: PrismaClient | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(env.databaseUrl);
}

/**
 * Parses DATABASE_URL into a MariaDB PoolConfig with explicit TLS/SSL
 * configuration suitable for TiDB Cloud (e.g. ?sslaccept=strict).
 * Never logs or returns raw credentials in error messages.
 */
export function buildPoolConfig(databaseUrl: string, sslCaPath?: string): MariaDbPoolConfig {
  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error("Invalid DATABASE_URL format. Expected a valid mysql:// connection string.");
  }

  if (parsed.protocol !== "mysql:") {
    throw new Error(`Unsupported DATABASE_URL protocol "${parsed.protocol}". Expected "mysql:".`);
  }

  const database = parsed.pathname.replace(/^\//, "");
  const sslAccept = parsed.searchParams.get("sslaccept");
  const sslParam = parsed.searchParams.get("ssl");
  const isLocalHost = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";

  const useStrictSsl =
    sslAccept === "strict" ||
    sslParam === "true" ||
    sslParam === "1" ||
    !isLocalHost;

  let sslConfig: MariaDbPoolConfig["ssl"];
  if (useStrictSsl) {
    const ca = sslCaPath ? fs.readFileSync(sslCaPath, "utf8") : undefined;
    sslConfig = {
      rejectUnauthorized: true,
      ...(ca ? { ca } : {}),
    };
  }

  return {
    host: parsed.hostname,
    port: parsed.port ? Number.parseInt(parsed.port, 10) : 4000,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    ...(database ? { database } : {}),
    ...(sslConfig ? { ssl: sslConfig } : {}),
    connectionLimit: 10,
    connectTimeout: 15000,
    acquireTimeout: 25000,
    idleTimeout: 45,
    keepAliveDelay: 10000,
  };
}

/**
 * Returns the lazy-initialized PrismaClient singleton, or null when
 * DATABASE_URL has not yet been configured.
 */
export function getPrismaClient(): PrismaClient | null {
  if (!env.databaseUrl) {
    return null;
  }

  if (!prismaInstance) {
    const poolConfig = buildPoolConfig(env.databaseUrl, env.dbSslCaPath);
    const adapter = new PrismaMariaDb(poolConfig);
    prismaInstance = new PrismaClient({
      adapter,
      transactionOptions: {
        maxWait: 20000,
        timeout: 45000,
      },
    });
  }

  return prismaInstance;
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}
