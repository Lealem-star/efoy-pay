import { AppError } from "../../utils/appError.js";

/**
 * Provider adapter boundary interfaces.
 * Hosted Checkout v2 implements official AddisPay docs (create-order + transaction/check-status).
 * Payouts & automated refunds remain fail-closed until verified against live/UAT B2C & refund credentials.
 */
export interface QrInitiationInput {
  orderId: string;
  orderReferenceCode: string;
  amountSantim: bigint;
  idempotencyKey: string;
  expiresInSeconds: number;
  customerPhone?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  description?: string;
}

export interface UssdPushInitiationInput {
  orderId: string;
  orderReferenceCode: string;
  providerCode: string;
  customerPhone?: string | null;
  customerAccount?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  amountSantim: bigint;
  idempotencyKey: string;
  expiresInSeconds: number;
  description?: string;
}

export type NormalizedProviderPaymentStatus =
  | "PENDING"
  | "SUCCESSFUL"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED"
  | "UNKNOWN";

export interface ProviderStatusResult {
  status: NormalizedProviderPaymentStatus;
  providerTxRef?: string | null;
  thirdPartyRef?: string | null;
  selectedBank?: string | null;
  amountSantim?: bigint | null;
  totalAmountSantim?: bigint | null;
  providerFeeSantim?: bigint | null;
  rawStatus?: string | null;
  rawMessage?: string | null;
}

export interface PaymentGatewayAdapter {
  initiateQr(input: QrInitiationInput): Promise<{
    providerIntentRef: string;
    qrPayload: string;
    checkoutUrl: string;
    txRef: string;
  }>;
  initiateUssdPush(input: UssdPushInitiationInput): Promise<{
    providerIntentRef: string;
    checkoutUrl?: string;
    qrPayload?: string;
    txRef?: string;
    immediateResult?: ProviderStatusResult;
  }>;
  queryPaymentStatus(providerIntentRef: string): Promise<ProviderStatusResult>;
}

export interface PayoutGatewayAdapter {
  initiatePayout(input: {
    withdrawalId: string;
    destinationType: string;
    destinationAccount: string;
    amountSantim: bigint;
    idempotencyKey: string;
    customerName?: string | null;
    orderReason?: string | null;
  }): Promise<{ providerPayoutRef: string; status?: "COMPLETED" | "PROCESSING"; rawMessage?: string | null }>;
}

export interface RefundGatewayAdapter {
  initiateRefund(input: {
    refundId: string;
    providerTxRef: string;
    amountSantim: bigint;
    idempotencyKey: string;
  }): Promise<{ providerRefundRef: string }>;
}

export class UnconfiguredAddisPayAdapter
  implements PaymentGatewayAdapter, PayoutGatewayAdapter, RefundGatewayAdapter
{
  async initiateQr(): Promise<never> {
    throw new AppError(
      "AddisPay payment gateway integration is not configured yet (scheduled for Phase 3)",
      501,
      "PROVIDER_NOT_CONFIGURED"
    );
  }

  async initiateUssdPush(): Promise<never> {
    throw new AppError(
      "AddisPay USSD push integration is not configured yet (scheduled for Phase 3)",
      501,
      "PROVIDER_NOT_CONFIGURED"
    );
  }

  async queryPaymentStatus(): Promise<never> {
    throw new AppError(
      "AddisPay payment status query is not configured yet (scheduled for Phase 3)",
      501,
      "PROVIDER_NOT_CONFIGURED"
    );
  }

  async initiatePayout(): Promise<never> {
    throw new AppError(
      "AddisPay payout capability is not verified or configured yet (scheduled for Phase 3)",
      501,
      "CAPABILITY_NOT_VERIFIED"
    );
  }

  async initiateRefund(): Promise<never> {
    throw new AppError(
      "AddisPay refund capability is not verified or configured yet (scheduled for Phase 3)",
      501,
      "CAPABILITY_NOT_VERIFIED"
    );
  }
}
