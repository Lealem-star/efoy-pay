import "dotenv/config";
import { env } from "../config/env.js";
import { buildPoolConfig, disconnectPrisma, getPrismaClient } from "../config/prisma.js";
import { redactSecrets } from "./redact.js";

async function verifyDatabaseConnection(): Promise<void> {
  if (!env.databaseUrl) {
    console.warn(
      "DATABASE_URL is not configured yet in services/api/.env.\n" +
        "Set DATABASE_URL=\"mysql://USERNAME:PASSWORD@HOST:4000/DBNAME?sslaccept=strict\" before verifying TiDB Cloud connectivity."
    );
    process.exitCode = 1;
    return;
  }

  const poolConfig = buildPoolConfig(env.databaseUrl, env.dbSslCaPath);
  const sslEnabled = Boolean(poolConfig.ssl);

  console.info(
    `Testing TiDB Cloud / MySQL connectivity to ${poolConfig.host}:${poolConfig.port} ` +
      `(database: ${poolConfig.database ?? "(none)"}, ssl: ${sslEnabled ? "enabled" : "disabled"})...`
  );

  const prisma = getPrismaClient();
  if (!prisma) {
    console.error("Failed to initialize Prisma client.");
    process.exitCode = 1;
    return;
  }

  try {
    await prisma.$queryRawUnsafe("SELECT 1 AS ok");
    console.info("Database connection verified successfully.");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Database connection failed: ${redactSecrets(message)}`);
    process.exitCode = 1;
  } finally {
    await disconnectPrisma();
  }
}

void verifyDatabaseConnection();
