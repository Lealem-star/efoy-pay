import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/appError.js";
import {
  type NormalizedProviderPaymentStatus,
  type PaymentGatewayAdapter,
  type PayoutGatewayAdapter,
  type ProviderStatusResult,
  type QrInitiationInput,
  type RefundGatewayAdapter,
  type UssdPushInitiationInput,
  UnconfiguredAddisPayAdapter,
} from "./provider.interfaces.js";

export interface AddisPayAdapterConfig {
  baseUrl: string;
  apiKey: string;
  securitySignature?: string;
  publicBaseUrl?: string;
  redirectUrl?: string;
  sessionExpiredSeconds?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Converts integer ETB santim (100 santim = 1 ETB) to a decimal ETB number
 * for AddisPay's JSON payload without cumulative binary floating-point drift.
 */
export function santimToEtbNumber(santim: bigint): number {
  const whole = Number(santim / 100n);
  const rem = Number(santim % 100n);
  return Number(`${whole}.${String(rem).padStart(2, "0")}`);
}

export function santimToEtbFixedString(santim: bigint): string {
  const whole = santim / 100n;
  const rem = (santim % 100n).toString().padStart(2, "0");
  return `${whole}.${rem}`;
}

/**
 * Parses a decimal ETB numeric or string amount returned by AddisPay into exact integer santim.
 */
export function parseEtbToSantim(raw: unknown): bigint | null {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    const num = Number(text);
    if (!Number.isFinite(num) || num < 0) return null;
    return BigInt(Math.round(num * 100));
  }
  const [wholePart, fracPart = ""] = text.split(".");
  return BigInt(wholePart) * 100n + BigInt(fracPart.padEnd(2, "0"));
}

/**
 * Maps Efoy Pay internal ProviderCode to AddisPay v2 `payment_provider` slug
 * (`telebirr`, `cbe`, `mpesa`, `awash`) per devportal.addispay.et docs.
 */
export function toAddisPayPaymentProvider(providerCode: string): string {
  switch (providerCode.toUpperCase()) {
    case "TELEBIRR":
      return "telebirr";
    case "CBE_BIRR":
      return "cbe";
    case "MPESA":
      return "mpesa";
    case "AWASH":
      return "awash";
    default:
      return providerCode.toLowerCase();
  }
}

/**
 * Normalizes a customer phone (`+251...` / `09...`) to `251...` or preserves bank account digits.
 */
export function formatAddisPayAccountNumber(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const phoneFormatted = formatAddisPayPhone(trimmed);
  if (phoneFormatted) return phoneFormatted;
  return trimmed.replace(/\s+/g, "");
}

/**
 * Formats an Ethiopian E.164 phone (`+2519...`) or local `09...` into AddisPay's `251...` format.
 */
export function formatAddisPayPhone(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("251") && digits.length === 12) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `251${digits.slice(1)}`;
  if ((digits.startsWith("9") || digits.startsWith("7")) && digits.length === 9) {
    return `251${digits}`;
  }
  return undefined;
}

export function normalizeAddisPayStatus(raw: unknown): NormalizedProviderPaymentStatus {
  const val = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (!val) return "UNKNOWN";
  if (["success", "succeeded", "completed", "paid", "settled"].includes(val)) {
    return "SUCCESSFUL";
  }
  if (["failed", "failure", "declined", "error", "rejected"].includes(val)) {
    return "FAILED";
  }
  if (["expired", "timeout", "timed_out"].includes(val)) {
    return "EXPIRED";
  }
  if (["cancelled", "canceled"].includes(val)) {
    return "CANCELLED";
  }
  if (["pending", "processing", "initiated", "created", "in_progress", "awaiting"].includes(val)) {
    return "PENDING";
  }
  return "UNKNOWN";
}

/**
 * Verifies AddisPay C2B callback signature per official docs (`devportal.addispay.et/docs/callback`):
 * expected signature = `${securitySignature}${session_uuid}` compared timing-safely.
 */
export function verifyAddisPayC2bSignature(
  receivedSignature: string | undefined,
  sessionUuid: string | undefined,
  securitySignature: string | undefined
): boolean {
  if (!receivedSignature || !sessionUuid || !securitySignature) {
    return false;
  }
  const expected = `${securitySignature.trim()}${sessionUuid.trim()}`;
  const a = Buffer.from(receivedSignature.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export class AddisPayHostedAdapter
  implements PaymentGatewayAdapter, PayoutGatewayAdapter, RefundGatewayAdapter
{
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly publicBaseUrl?: string;
  private readonly redirectUrl: string;
  private readonly sessionExpiredSeconds: number;
  private readonly fetchFn: typeof fetch;
  private readonly unconfiguredFallback = new UnconfiguredAddisPayAdapter();

  constructor(config: AddisPayAdapterConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.apiKey = config.apiKey;
    this.publicBaseUrl = config.publicBaseUrl?.replace(/\/+$/, "");
    this.redirectUrl =
      config.redirectUrl?.trim() ||
      (env.corsOrigins[0] ? `${env.corsOrigins[0].replace(/\/+$/, "")}/payment/return` : "https://addispay.et/");
    this.sessionExpiredSeconds = config.sessionExpiredSeconds ?? env.addisPaySessionExpiredSeconds;
    this.fetchFn = config.fetchImpl ?? fetch;
  }

  private buildCreateOrderPayload(input: {
    txRef: string;
    orderReferenceCode: string;
    amountSantim: bigint;
    expiresInSeconds: number;
    customerPhone?: string | null;
    customerName?: string | null;
    customerEmail?: string | null;
    description?: string;
  }) {
    const amountEtb = santimToEtbNumber(input.amountSantim);
    const nameParts = (input.customerName?.trim() || "Efoy Customer").split(/\s+/);
    const firstName = nameParts[0] || "Efoy";
    const lastName = nameParts.slice(1).join(" ") || "Customer";
    const formattedPhone = formatAddisPayPhone(input.customerPhone);
    const expirySeconds = String(
      Math.max(input.expiresInSeconds || 0, this.sessionExpiredSeconds, 300)
    );

    const apiPrefix = env.apiPrefix.startsWith("/") ? env.apiPrefix : `/${env.apiPrefix}`;
    const successCallbackUrl = this.publicBaseUrl
      ? `${this.publicBaseUrl}${apiPrefix}/webhooks/addispay/success`
      : "";
    const errorCallbackUrl = this.publicBaseUrl
      ? `${this.publicBaseUrl}${apiPrefix}/webhooks/addispay/error`
      : "";

    const data: Record<string, unknown> = {
      redirect_url: this.redirectUrl,
      success_callback_url: successCallbackUrl,
      error_callback_url: errorCallbackUrl,
      order_reason: `Efoy Pay ${input.orderReferenceCode}`,
      currency: "ETB",
      email: input.customerEmail?.trim() || "payments@efoypay.et",
      first_name: firstName,
      last_name: lastName,
      order_detail: {
        amount: amountEtb,
        description: input.description?.trim() || `Order ${input.orderReferenceCode}`,
      },
      session_expired: expirySeconds,
      total_amount: amountEtb,
      tx_ref: input.txRef,
      nonce: input.txRef,
    };

    if (formattedPhone) {
      data.phone_number = formattedPhone;
      data.account_number = formattedPhone;
    }

    return {
      data,
      message: "Efoy Pay Hosted Checkout",
    };
  }

  private async createHostedOrder(input: {
    txRef: string;
    orderReferenceCode: string;
    amountSantim: bigint;
    expiresInSeconds: number;
    customerPhone?: string | null;
    customerName?: string | null;
    customerEmail?: string | null;
    description?: string;
  }): Promise<{
    providerIntentRef: string;
    checkoutUrl: string;
    qrPayload: string;
    txRef: string;
  }> {
    const url = `${this.baseUrl}/checkout-api/v2/create-order`;
    const payload = this.buildCreateOrderPayload(input);

    let response: Response;
    try {
      response = await this.fetchFn(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Auth: this.apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      throw new AppError(
        `Unable to reach AddisPay gateway: ${err instanceof Error ? err.message : "Network error"}`,
        502,
        "GATEWAY_UNREACHABLE"
      );
    }

    const rawText = await response.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      const msg =
        (parsed?.message as string | undefined) ||
        rawText.slice(0, 200) ||
        `AddisPay rejected order creation (${response.status})`;
      throw new AppError(msg, 502, "GATEWAY_ORDER_FAILED");
    }

    const dataObj =
      (parsed?.data as Record<string, unknown> | undefined) ?? parsed ?? {};
    const uuid = String(dataObj.uuid ?? "").trim();
    const rawCheckoutUrl = String(dataObj.checkout_url ?? "").trim();

    if (!uuid || !rawCheckoutUrl) {
      throw new AppError(
        "AddisPay response missing checkout_url or uuid",
        502,
        "GATEWAY_INVALID_RESPONSE"
      );
    }

    const checkoutUrl = rawCheckoutUrl.includes(uuid)
      ? rawCheckoutUrl
      : rawCheckoutUrl.endsWith("/")
        ? `${rawCheckoutUrl}${uuid}`
        : `${rawCheckoutUrl}/${uuid}`;

    return {
      providerIntentRef: uuid,
      checkoutUrl,
      qrPayload: checkoutUrl,
      txRef: input.txRef,
    };
  }

  async initiateQr(input: QrInitiationInput) {
    return this.createHostedOrder({
      txRef: input.idempotencyKey,
      orderReferenceCode: input.orderReferenceCode,
      amountSantim: input.amountSantim,
      expiresInSeconds: input.expiresInSeconds,
      customerPhone: input.customerPhone,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      description: input.description,
    });
  }

  async initiateUssdPush(input: UssdPushInitiationInput): Promise<{
    providerIntentRef: string;
    checkoutUrl: string;
    qrPayload: string;
    txRef: string;
    immediateResult?: ProviderStatusResult;
  }> {
    const accountNumber = formatAddisPayAccountNumber(
      input.customerAccount ?? input.customerPhone
    );
    if (!accountNumber) {
      throw new AppError(
        "Customer phone number or bank account number is required for direct payment push",
        400,
        "VALIDATION_ERROR"
      );
    }

    // Step 1: Create order session on AddisPay to obtain `uuid`
    const created = await this.createHostedOrder({
      txRef: input.idempotencyKey,
      orderReferenceCode: input.orderReferenceCode,
      amountSantim: input.amountSantim,
      expiresInSeconds: input.expiresInSeconds,
      customerPhone: input.customerPhone ?? accountNumber,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      description: input.description,
    });

    // Step 2: Trigger AddisPay direct USSD/SMS PIN push on customer's account
    const initiateUrl = `${this.baseUrl}/checkout-api/v2/payment/initiate-payment`;
    const amountEtb = santimToEtbNumber(input.amountSantim);
    const paymentProvider = toAddisPayPaymentProvider(input.providerCode);

    let initResponse: Response;
    try {
      initResponse = await this.fetchFn(initiateUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Auth: this.apiKey,
        },
        body: JSON.stringify({
          uuid: created.providerIntentRef,
          account_number: accountNumber,
          total_amount: amountEtb,
          payment_provider: paymentProvider,
        }),
        signal: AbortSignal.timeout(45_000),
      });
    } catch {
      // create-order already created a valid AddisPay session; return pending so
      // POS & check-status polling can track customer PIN entry without double-charging.
      return {
        ...created,
        immediateResult: {
          status: "PENDING",
          rawStatus: "PUSH_SENT_AWAITING_CONFIRMATION",
          rawMessage: "Waiting for customer PIN confirmation on provider prompt.",
        },
      };
    }

    const rawText = await initResponse.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = null;
    }

    if (!initResponse.ok) {
      const msg =
        (parsed?.message as string | undefined) ||
        rawText.slice(0, 200) ||
        `AddisPay rejected payment initiation (${initResponse.status})`;
      throw new AppError(msg, 400, "GATEWAY_PUSH_FAILED");
    }

    const dataObj = (parsed?.data as Record<string, unknown> | undefined) ?? parsed ?? {};
    const normalized = normalizeAddisPayStatus(
      dataObj.status ?? parsed?.status ?? "pending"
    );

    if (normalized === "FAILED" || normalized === "CANCELLED" || normalized === "EXPIRED") {
      const msg =
        (parsed?.message as string | undefined) ||
        `Customer payment ${normalized.toLowerCase()} on ${paymentProvider}`;
      throw new AppError(msg, 400, "GATEWAY_PUSH_FAILED");
    }

    const providerTxRef =
      typeof dataObj.addispay_transaction_id === "string" &&
      dataObj.addispay_transaction_id.trim()
        ? dataObj.addispay_transaction_id.trim()
        : null;
    const thirdPartyRef =
      typeof dataObj.third_party_ref_number === "string" &&
      dataObj.third_party_ref_number.trim()
        ? dataObj.third_party_ref_number.trim()
        : null;

    return {
      ...created,
      immediateResult: {
        status: normalized === "UNKNOWN" ? "PENDING" : normalized,
        providerTxRef,
        thirdPartyRef,
        amountSantim: parseEtbToSantim(dataObj.total_amount),
        totalAmountSantim: parseEtbToSantim(dataObj.total_amount),
        rawStatus: String(dataObj.status ?? parsed?.status ?? "pending"),
        rawMessage: typeof parsed?.message === "string" ? parsed.message : null,
      },
    };
  }

  async queryPaymentStatus(providerIntentRef: string): Promise<ProviderStatusResult> {
    const uuid = encodeURIComponent(providerIntentRef.trim());
    const url = `${this.baseUrl}/checkout-api/v2/transaction/check-status?uuid=${uuid}`;

    let response: Response;
    try {
      response = await this.fetchFn(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Auth: this.apiKey,
        },
        signal: AbortSignal.timeout(12_000),
      });
    } catch (err) {
      throw new AppError(
        `Unable to reach AddisPay status check: ${err instanceof Error ? err.message : "Network error"}`,
        502,
        "GATEWAY_UNREACHABLE"
      );
    }

    const rawText = await response.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = null;
    }

    const apiStatusCode = Number(parsed?.status_code ?? response.status);
    const dataObj = parsed?.data as Record<string, unknown> | null | undefined;
    const message = typeof parsed?.message === "string" ? parsed.message : undefined;

    // AddisPay status_code 311 means session transaction not yet completed by customer.
    if (apiStatusCode === 311 || (!dataObj && response.status === 400 && message?.includes("311"))) {
      return {
        status: "PENDING",
        rawStatus: "311_NOT_COMPLETED",
        rawMessage: message ?? "Waiting for customer authorization on AddisPay checkout",
      };
    }

    if (!response.ok || !dataObj) {
      if (response.status === 404) {
        return {
          status: "PENDING",
          rawStatus: "NOT_FOUND_YET",
          rawMessage: message ?? "Session not settled yet",
        };
      }
      throw new AppError(
        message || `AddisPay status query failed (${response.status})`,
        502,
        "GATEWAY_STATUS_FAILED"
      );
    }

    const normalized = normalizeAddisPayStatus(dataObj.status ?? dataObj.payment_status);
    const providerTxRef =
      typeof dataObj.transaction_id === "string" && dataObj.transaction_id.trim()
        ? dataObj.transaction_id.trim()
        : null;
    const thirdPartyRef =
      typeof dataObj.third_party_transaction_ref === "string" &&
      dataObj.third_party_transaction_ref.trim()
        ? dataObj.third_party_transaction_ref.trim()
        : null;
    const amountSantim = parseEtbToSantim(dataObj.deposit_created ?? dataObj.amount);
    const totalAmountSantim = parseEtbToSantim(dataObj.deposited_amount ?? dataObj.total_amount);
    const providerFeeSantim = parseEtbToSantim(dataObj.commission_paid ?? dataObj.transaction_fee);

    return {
      status: normalized,
      providerTxRef,
      thirdPartyRef,
      amountSantim,
      totalAmountSantim,
      providerFeeSantim,
      rawStatus: String(dataObj.status ?? ""),
      rawMessage: message ?? null,
    };
  }

  async initiatePayout(input: {
    withdrawalId: string;
    destinationType: string;
    destinationAccount: string;
    amountSantim: bigint;
    idempotencyKey: string;
    customerName?: string | null;
    orderReason?: string | null;
  }): Promise<{ providerPayoutRef: string; status?: "COMPLETED" | "PROCESSING"; rawMessage?: string | null }> {
    const destUpper = input.destinationType.toUpperCase();
    if (destUpper !== "TELEBIRR" && destUpper !== "CBE_BIRR" && destUpper !== "MPESA") {
      throw new AppError(
        `AddisPay direct-b2c payouts support Telebirr, CBE Birr, and M-Pesa wallets (${input.destinationType} is unsupported)`,
        400,
        "UNSUPPORTED_PAYOUT_DESTINATION"
      );
    }

    const phone = formatAddisPayPhone(input.destinationAccount);
    if (!phone) {
      throw new AppError(
        "Valid Ethiopian mobile number (09.../07.../+251...) is required for AddisPay B2C payout",
        400,
        "VALIDATION_ERROR"
      );
    }

    const paymentMethod = toAddisPayPaymentProvider(destUpper);
    const totalAmount = santimToEtbFixedString(input.amountSantim);
    const returnUrl =
      this.redirectUrl ??
      (this.publicBaseUrl ? `${this.publicBaseUrl}/payment/return` : "https://efoypay.com/payment/return");

    const payload = {
      data: {
        cancel_url: returnUrl,
        success_url: returnUrl,
        error_url: returnUrl,
        order_reason: input.orderReason?.trim() || "Cashier tip withdrawal",
        currency: "ETB",
        customer_name: input.customerName?.trim() || "Efoy Pay Cashier",
        phone_number: phone,
        nonce: `payout${Date.now()}${crypto.randomBytes(3).toString("hex")}`,
        payment_method: paymentMethod,
        total_amount: totalAmount,
        tx_ref: input.idempotencyKey,
      },
      message: "Efoy Pay cashier tip payout",
    };

    const url = `${this.baseUrl}/checkout-api/v1/payment/direct-b2c`;
    let response: Response;
    try {
      response = await this.fetchFn(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Auth: this.apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(45_000),
      });
    } catch {
      throw new AppError(
        "Timed out waiting for AddisPay payout response",
        504,
        "GATEWAY_TIMEOUT"
      );
    }

    const rawText = await response.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = null;
    }

    const statusCode =
      typeof parsed?.status_code === "number" ? parsed.status_code : null;
    const msg =
      (typeof parsed?.details === "string" && parsed.details.trim()) ||
      (typeof parsed?.message === "string" && parsed.message.trim()) ||
      rawText.slice(0, 220) ||
      `AddisPay B2C payout failed (${response.status})`;

    // Official AddisPay direct-b2c docs return status_code 913 on success.
    if (!response.ok || (statusCode !== null && statusCode !== 913 && statusCode !== 200)) {
      const httpStatus = response.status === 401 || response.status === 403 ? 502 : 400;
      throw new AppError(msg, httpStatus, "GATEWAY_PAYOUT_FAILED");
    }

    const dataObj =
      parsed?.data && typeof parsed.data === "object"
        ? (parsed.data as Record<string, unknown>)
        : null;
    const providerPayoutRef =
      (typeof dataObj?.id === "string" && dataObj.id.trim()) ||
      (typeof parsed?.tx_ref === "string" && parsed.tx_ref.trim()) ||
      `b2c-${input.idempotencyKey}`;

    return {
      providerPayoutRef,
      status: "COMPLETED",
      rawMessage: typeof parsed?.message === "string" ? parsed.message : null,
    };
  }

  initiateRefund(): Promise<never> {
    return this.unconfiguredFallback.initiateRefund();
  }
}

export function isAddisPayConfigured(): boolean {
  const apiKey = process.env.ADDISPAY_API_KEY?.trim() || env.addisPayApiKey;
  return Boolean(apiKey && apiKey.length > 0);
}

export function getAddisPayGatewayAdapter(): AddisPayHostedAdapter | UnconfiguredAddisPayAdapter {
  const apiKey = process.env.ADDISPAY_API_KEY?.trim() || env.addisPayApiKey;
  if (!apiKey) {
    return new UnconfiguredAddisPayAdapter();
  }

  const rawEnv = process.env.ADDISPAY_ENV?.trim().toLowerCase();
  const baseUrl =
    process.env.ADDISPAY_BASE_URL?.trim() ||
    (rawEnv === "production" || rawEnv === "prod"
      ? "https://api.addispay.et"
      : env.addisPayBaseUrl);

  return new AddisPayHostedAdapter({
    baseUrl,
    apiKey,
    securitySignature:
      process.env.ADDISPAY_SECURITY_SIGNATURE?.trim() || env.addisPaySecuritySignature,
    publicBaseUrl: process.env.ADDISPAY_PUBLIC_BASE_URL?.trim() || env.addisPayPublicBaseUrl,
    redirectUrl: process.env.ADDISPAY_REDIRECT_URL?.trim() || env.addisPayRedirectUrl,
    sessionExpiredSeconds: env.addisPaySessionExpiredSeconds,
  });
}
