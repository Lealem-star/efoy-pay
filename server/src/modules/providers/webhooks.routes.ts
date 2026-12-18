import { Router } from "express";
import { processAddisPayCallback } from "../orders/digital-payment.service.js";
import { AppError } from "../../utils/appError.js";

export const webhooksRouter = Router();

async function handleAddisPayWebhook(
  kind: "success" | "error" | "webhook",
  body: unknown,
  ip: string | null
) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("Webhook payload must be a JSON object", 400, "VALIDATION_ERROR");
  }
  return processAddisPayCallback(body as Record<string, unknown>, kind, ip);
}

webhooksRouter.post("/addispay/success", async (req, res, next) => {
  try {
    const result = await handleAddisPayWebhook("success", req.body, req.ip ?? null);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

webhooksRouter.post("/addispay/error", async (req, res, next) => {
  try {
    const result = await handleAddisPayWebhook("error", req.body, req.ip ?? null);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

webhooksRouter.post("/addispay", async (req, res, next) => {
  try {
    const result = await handleAddisPayWebhook("webhook", req.body, req.ip ?? null);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});
