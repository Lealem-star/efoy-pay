export type RoleCode = "SUPER_ADMIN" | "OWNER" | "CASHIER";
export type MerchantStatus = "PENDING_REVIEW" | "ACTIVE" | "SUSPENDED" | "REJECTED";
export type OrderStatus =
  | "DRAFT"
  | "AWAITING_PAYMENT"
  | "PENDING"
  | "PAID"
  | "CANCELLED"
  | "FAILED"
  | "EXPIRED"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED";
export type PaymentAttemptStatus =
  | "PENDING"
  | "AWAITING_CUSTOMER_AUTHORIZATION"
  | "PROCESSING"
  | "SUCCESSFUL"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED"
  | "UNKNOWN_RECONCILIATION_REQUIRED";
export type PaymentChannel = "QR" | "USSD_PUSH" | "CASH";
export type ProviderCode = "TELEBIRR" | "CBE_BIRR" | "MPESA" | "AWASH" | "CASH";
export type SettlementStatus = "OPEN" | "PROCESSING" | "RECONCILED" | "DISCREPANCY";
export type CommissionTierScope = "BRANCH_OVERRIDE" | "MERCHANT" | "INDUSTRY" | "GLOBAL";
export type CommissionFeeType = "PERCENTAGE" | "FIXED" | "HYBRID";
export type IndustryCode =
  | "RESTAURANT_CAFE"
  | "HOSPITAL_CLINIC"
  | "PHARMACY"
  | "SCHOOL_COLLEGE"
  | "RETAIL_MINIMARKET";

export interface AuthUser {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  role: RoleCode;
  merchantId: string | null;
  status: string;
  preferredLanguage?: string;
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  user: AuthUser;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface OverviewTrendPoint {
  date: string;
  volumeSantim: string;
  transactionCount: number;
  revenueSantim: string;
}

export interface OverviewStatusDist {
  status: PaymentAttemptStatus;
  count: number;
  volumeSantim: string;
}

export interface AdminTransaction {
  id: string;
  orderId: string;
  merchantId?: string;
  branchId?: string;
  channel: PaymentChannel;
  idempotencyKey?: string;
  customerPhoneMasked?: string | null;
  amountRequestedSantim: string;
  status: PaymentAttemptStatus;
  providerTxRef: string | null;
  failureCode?: string | null;
  failureReason?: string | null;
  confirmedAt: string | null;
  createdAt: string;
  order: { referenceCode: string; orderNumber: number; status?: OrderStatus };
  merchant: { id: string; displayName: string };
  branch: { id: string; name: string; code?: string };
  provider: { code: ProviderCode; name: string };
}

export interface AdminMerchant {
  id: string;
  businessName: string;
  displayName: string;
  tinNumber: string | null;
  tradeLicenseNo: string | null;
  primaryPhone: string;
  primaryEmail: string | null;
  status: MerchantStatus;
  tippingEnabled: boolean;
  taxRateBps: number;
  maxDiscountBps: number;
  approvedAt: string | null;
  createdAt: string;
  industry: { code: IndustryCode; name: string };
  _count?: { branches: number; users: number };
  branches?: Array<{
    id: string;
    name: string;
    code: string;
    city: string | null;
    status: string;
  }>;
  wallets?: Array<{
    id: string;
    walletType: string;
    currency: string;
  }>;
}

export interface AdminSettlement {
  id: string;
  batchRef: string;
  periodStart: string;
  periodEnd: string;
  grossSantim: string;
  providerFeeSantim: string;
  netSettledSantim: string;
  status: SettlementStatus;
  settledAt: string | null;
  createdAt: string;
  merchant: { id: string; displayName: string } | null;
  provider: { code: ProviderCode; name: string };
  _count?: { items: number };
}

export interface AdminOverviewResponse {
  stats: {
    totalTransactionVolumeSantim: string;
    successfulTransactionsCount: number;
    totalTransactionsCount: number;
    commissionRevenueSantim: string;
    pendingSettlementsCount: number;
    pendingSettlementsSantim: string;
    activeMerchantsCount: number;
    pendingApprovalsCount: number;
    totalMerchantsCount: number;
    activeBranchesCount: number;
  };
  trends: OverviewTrendPoint[];
  paymentStatusDistribution: OverviewStatusDist[];
  recentTransactions: AdminTransaction[];
  recentMerchantRegistrations: AdminMerchant[];
  pendingMerchantApprovals: AdminMerchant[];
  recentSettlements: AdminSettlement[];
}

export interface AdminOrder {
  id: string;
  orderNumber: number;
  referenceCode: string;
  subtotalSantim: string;
  discountSantim: string;
  taxSantim: string;
  baseAmountSantim: string;
  feeAmountSantim: string;
  tipAmountSantim: string;
  totalPayableSantim: string;
  status: OrderStatus;
  settledProviderCode: ProviderCode | null;
  isOneTimeSale: boolean;
  confirmedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  merchant: { id: string; displayName: string };
  branch: { id: string; name: string; code: string };
  cashier: { id: string; fullName: string };
  _count?: { items: number };
}

export interface AdminOrderDetail extends AdminOrder {
  items: Array<{
    id: string;
    itemName: string;
    unitPriceSantim: string;
    quantity: number;
    lineTotalSantim: string;
  }>;
  commissionSnapshot: {
    id: string;
    appliedScope: CommissionTierScope;
    feeType: CommissionFeeType;
    baseAmountSantim: string;
    platformFeeSantim: string;
    providerFeeSantim: string;
    totalFeeSantim: string;
    chargedTo: string;
  } | null;
  paymentAttempts: Array<{
    id: string;
    channel: PaymentChannel;
    status: PaymentAttemptStatus;
    amountRequestedSantim: string;
    providerTxRef: string | null;
    confirmedAt: string | null;
    createdAt: string;
    provider: { code: ProviderCode; name: string };
  }>;
}

export interface AdminLedgerAccount {
  ledgerAccountId: string;
  scopeKey: string;
  accountType: string;
  normalBalance: "DEBIT" | "CREDIT";
  currency: string;
  merchantId?: string | null;
  merchantName?: string | null;
  userName?: string | null;
  providerCode?: string | null;
  totalDebitSantim: string;
  totalCreditSantim: string;
  balanceSantim: string;
}

export interface AdminLedgerJournal {
  id: string;
  journalRef: string;
  journalType: string;
  description: string;
  merchantId: string | null;
  orderId: string | null;
  postedAt: string;
  merchant?: { displayName: string } | null;
  entries: Array<{
    id: string;
    ledgerAccountId: string;
    direction: "DEBIT" | "CREDIT";
    amountSantim: string;
    ledgerAccount?: { scopeKey: string; accountType: string };
  }>;
}

export interface AdminCommissionRule {
  id: string;
  scope: CommissionTierScope;
  feeType: CommissionFeeType;
  platformPercentageBps: number;
  platformFixedSantim: string;
  providerPercentageBps: number;
  providerFixedSantim: string;
  minTotalFeeSantim: string;
  maxTotalFeeSantim: string | null;
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  createdAt: string;
  industry: { code: IndustryCode; name: string } | null;
  provider: { code: ProviderCode; name: string } | null;
  merchant: { id: string; displayName: string } | null;
  branch: { id: string; name: string; code: string } | null;
}

export interface AdminTipRecord {
  id: string;
  amountSantim: string;
  status: string;
  confirmedAt: string | null;
  createdAt: string;
  order: { id: string; referenceCode: string };
  merchant: { id: string; displayName: string };
  branch: { id: string; name: string };
  cashier: { id: string; fullName: string };
}

export interface AdminPaymentProvider {
  id: string;
  code: ProviderCode;
  name: string;
  supportsQr: boolean;
  supportsUssdPush: boolean;
  supportsPayout: boolean;
  supportsRefund: boolean;
  defaultExpirySeconds: number;
  isActive: boolean;
  totalAttempts: number;
  successfulAttempts: number;
  successfulVolumeSantim: string;
}

export interface AdminStaffUser {
  id: string;
  merchantId: string | null;
  role: RoleCode;
  fullName: string;
  phone: string;
  email: string | null;
  status: string;
  preferredLanguage: string;
  lastLoginAt: string | null;
  lockedUntil: string | null;
  createdAt: string;
  merchant: { id: string; displayName: string } | null;
  _count: { branchAssignments: number; sessions: number };
}

export interface AdminIndustry {
  id: string;
  code: IndustryCode;
  name: string;
  defaultTippingEnabled: boolean;
  allowedMetadataKeys: unknown;
  isActive: boolean;
  updatedAt: string;
}

export interface AdminAuditLog {
  id: string;
  merchantId: string | null;
  actorUserId: string | null;
  actorRole: RoleCode | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata: unknown;
  ipAddress: string | null;
  createdAt: string;
  actorUser?: { fullName: string; email: string | null } | null;
  merchant?: { displayName: string } | null;
}

export interface AdminNotificationsPayload {
  alertCount: number;
  alerts: Array<{
    id: string;
    severity: "warning" | "info" | "danger";
    title: string;
    route: string;
  }>;
  smsLogs: Array<{
    id: string;
    recipientPhone: string;
    channel: string;
    templateKey: string;
    status: string;
    createdAt: string;
    merchant: { displayName: string } | null;
  }>;
}
