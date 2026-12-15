import { env } from "../config/env.js";
import { isDatabaseConfigured } from "../config/prisma.js";

export interface HealthStatus {
  status: "ok";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  database: {
    provider: "mysql-tidb-cloud";
    configured: boolean;
  };
}

export function getHealthStatus(): HealthStatus {
  return {
    status: "ok",
    service: "efoy-pay-api",
    version: "0.1.0",
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    database: {
      provider: "mysql-tidb-cloud",
      configured: isDatabaseConfigured(),
    },
  };
}
