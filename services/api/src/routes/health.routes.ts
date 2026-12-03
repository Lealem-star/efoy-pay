import { Router } from "express";
import { getHealthStatus } from "../services/health.service.js";

export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    data: getHealthStatus(),
  });
});
