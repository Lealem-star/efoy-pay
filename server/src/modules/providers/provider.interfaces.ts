import { AppError } from "../../utils/appError.js";

/**
 * Provider adapter boundary interfaces (TECH-05).
 * Live AddisPay HTTP calls, headers, and webhook signature algorithms must NOT
 * be invented here; they will be implemented in Phase 3 once official AddisPay
 * API documentation is supplied and verified.
 */
export interface QrInitiationInput {
  orderId: string;
  amountSantim: bigint;
  idempotencyKey: string;
  expiresInSeconds: number;
}

export interface UssdPushInitiationInput {
  orderId: string;
  providerCode: string;
  customerPhone: string;
  amountSantim: bigint;
  idempotencyKey: string;
  expiresInSeconds: number;
}

export interface PaymentGatewayAdapter {
  initiateQr(input: QrInitiationInput): Promise<{ providerIntentRef: string; qrPayload: string }>;
  initiateUssdPush(input: UssdPushInitiationInput): Promise<{ providerIntentRef: string }>;
  queryPaymentStatus(providerIntentRef: string): Promise<{ status: string; providerTxRef?: string }>;
}

export interface PayoutGatewayAdapter {
  initiatePayout(input: {
    withdrawalId: string;
    destinationType: string;
    destinationAccount: string;
    amountSantim: bigint;
    idempotencyKey: string;
  }): Promise<{ providerPayoutRef: string }>;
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
