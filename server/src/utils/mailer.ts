import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { AppError } from "./appError.js";

export interface EmailRecoveryPayload {
  to: string;
  fullName: string;
  code: string;
  expiresInMinutes: number;
}

export type EmailRecoverySender = (payload: EmailRecoveryPayload) => Promise<void>;

function readSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim() || env.smtpHost;
  const rawPort = process.env.SMTP_PORT?.trim();
  const port = rawPort ? Number.parseInt(rawPort, 10) || 587 : env.smtpPort;
  const rawSecure = process.env.SMTP_SECURE?.trim().toLowerCase();
  const secure =
    rawSecure === "true" ? true : rawSecure === "false" ? false : env.smtpSecure;
  const user = process.env.SMTP_USER?.trim() || env.smtpUser;
  const pass = process.env.SMTP_PASS?.trim() || env.smtpPass;
  const from = process.env.SMTP_FROM?.trim() || env.smtpFrom || user;
  return { host, port, secure, user, pass, from };
}

export function isEmailConfigured(): boolean {
  const cfg = readSmtpConfig();
  return Boolean(cfg.host && cfg.user && cfg.pass);
}

export async function sendRecoveryCodeEmail(payload: EmailRecoveryPayload): Promise<void> {
  const cfg = readSmtpConfig();
  if (!cfg.host || !cfg.user || !cfg.pass) {
    throw new AppError(
      "Email recovery is not configured yet (SMTP_HOST, SMTP_USER, SMTP_PASS required).",
      501,
      "EMAIL_NOT_CONFIGURED"
    );
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });

  const safeName = payload.fullName.trim() || "Efoy Pay User";
  const escapedName = safeName
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
  const textBody = [
    `Hello ${safeName},`,
    "",
    `Your Efoy Pay account recovery verification code is: ${payload.code}`,
    "",
    `This code expires in ${payload.expiresInMinutes} minutes. Do not share it with anyone.`,
    "",
    "If you did not request a password or PIN reset, please ignore this email.",
    "— Enqopa Technologies PLC (Efoy Pay)",
  ].join("\n");

  const htmlBody = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="margin:0 0 12px;color:#0B2239;">Efoy Pay Account Recovery</h2>
      <p style="color:#334155;font-size:14px;">Hello ${escapedName},</p>
      <p style="color:#334155;font-size:14px;">Use the verification code below to reset your PIN or password:</p>
      <div style="margin:20px 0;padding:16px;background:#F5F7FA;border-radius:10px;text-align:center;font-size:28px;font-weight:800;letter-spacing:6px;color:#0B2239;">
        ${payload.code}
      </div>
      <p style="color:#64748B;font-size:12.5px;">This code expires in ${payload.expiresInMinutes} minutes. Never share this code with anyone.</p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: cfg.from,
      to: payload.to,
      subject: "Efoy Pay — Account Recovery Code",
      text: textBody,
      html: htmlBody,
    });
  } catch {
    throw new AppError(
      "Unable to deliver recovery email right now. Please try again later.",
      502,
      "EMAIL_DELIVERY_FAILED"
    );
  }
}
