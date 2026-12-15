import { createApp } from "./app.js";
import { env, validateProductionConfig } from "./config/env.js";
import { disconnectPrisma } from "./config/prisma.js";

validateProductionConfig();
const app = createApp();

const server = app.listen(env.port, () => {
  console.info(
    `Efoy Pay API listening on http://localhost:${env.port}${env.apiPrefix} (${env.nodeEnv})`
  );
});

async function shutdown(signal: string): Promise<void> {
  console.info(`Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
