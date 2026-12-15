import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFoundHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { apiV1Router } from "./routes/index.js";
import { AppError } from "./utils/appError.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  if (env.nodeEnv === "production") {
    app.set("trust proxy", 1);
  }
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError("Origin not allowed by CORS policy", 403, "CORS_FORBIDDEN"));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key", "X-Device-Id"],
    })
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(requestLogger);

  app.use(env.apiPrefix, apiV1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
