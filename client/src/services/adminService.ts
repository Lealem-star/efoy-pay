import type {
  AdminAuditLog,
  AdminCommissionRule,
  AdminIndustry,
  AdminLedgerAccount,
  AdminLedgerJournal,
  AdminMerchant,
  AdminNotificationsPayload,
  AdminOrder,
  AdminOrderDetail,
  AdminOverviewResponse,
  AdminPaymentProvider,
  AdminSettlement,
  AdminStaffUser,
  AdminTipRecord,
  AdminTransaction,
  AuthUser,
  CommissionFeeType,
  CommissionTierScope,
  IndustryCode,
  LoginResult,
  MerchantStatus,
  PageMeta,
  ProviderCode,
} from "../types/admin";
import { apiClient } from "./apiClient";

export interface DateRangeParams {
  from?: string;
  to?: string;
}

export const adminService = {
  async login(identifier: string, secret: string): Promise<LoginResult> {
    const res = await apiClient.post<{ success: boolean; data: LoginResult }>("/auth/login", {
      identifier,
      secret,
      platform: "WEB",
    });
    return res.data.data;
  },

  async me(): Promise<AuthUser> {
    const res = await apiClient.get<{ success: boolean; data: AuthUser }>("/auth/me");
    return res.data.data;
  },

  async logout(): Promise<void> {
    await apiClient.post("/auth/logout");
  },

  async getOverview(params: DateRangeParams): Promise<AdminOverviewResponse> {
    const res = await apiClient.get<{ success: boolean; data: AdminOverviewResponse }>(
      "/admin/overview",
      { params }
    );
    return res.data.data;
  },

  async getMerchants(params: {
    status?: string;
    q?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ data: AdminMerchant[]; meta: PageMeta }> {
    const res = await apiClient.get<{ success: boolean; data: AdminMerchant[]; meta: PageMeta }>(
      "/admin/merchants",
      { params }
    );
    return { data: res.data.data, meta: res.data.meta };
  },

  async getMerchantDetail(merchantId: string): Promise<AdminMerchant> {
    const res = await apiClient.get<{ success: boolean; data: AdminMerchant }>(
      `/admin/merchants/${merchantId}`
    );
    return res.data.data;
  },

  async updateMerchantStatus(
    merchantId: string,
    status: Extract<MerchantStatus, "ACTIVE" | "SUSPENDED" | "REJECTED">,
    reason?: string
  ): Promise<AdminMerchant> {
    const res = await apiClient.patch<{ success: boolean; data: AdminMerchant }>(
      `/admin/merchants/${merchantId}/status`,
      { status, ...(reason?.trim() ? { reason: reason.trim() } : {}) }
    );
    return res.data.data;
  },

  async getTransactions(params: {
    status?: string;
    channel?: string;
    providerCode?: string;
    merchantId?: string;
    from?: string;
    to?: string;
    q?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ data: AdminTransaction[]; meta: PageMeta }> {
    const res = await apiClient.get<{
      success: boolean;
      data: AdminTransaction[];
      meta: PageMeta;
    }>("/admin/transactions", { params });
    return { data: res.data.data, meta: res.data.meta };
  },

  async getOrders(params: {
    status?: string;
    settledProviderCode?: string;
    merchantId?: string;
    from?: string;
    to?: string;
    q?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ data: AdminOrder[]; meta: PageMeta }> {
    const res = await apiClient.get<{ success: boolean; data: AdminOrder[]; meta: PageMeta }>(
      "/admin/orders",
      { params }
    );
    return { data: res.data.data, meta: res.data.meta };
  },

  async getOrderDetail(orderId: string): Promise<AdminOrderDetail> {
    const res = await apiClient.get<{ success: boolean; data: AdminOrderDetail }>(
      `/admin/orders/${orderId}`
    );
    return res.data.data;
  },

  async getLedgerAccounts(params: { merchantId?: string; accountType?: string }): Promise<
    AdminLedgerAccount[]
  > {
    const res = await apiClient.get<{ success: boolean; data: AdminLedgerAccount[] }>(
      "/admin/ledger/accounts",
      { params }
    );
    return res.data.data;
  },

  async getLedgerJournals(params: {
    merchantId?: string;
    journalType?: string;
    from?: string;
    to?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ data: AdminLedgerJournal[]; meta: PageMeta }> {
    const res = await apiClient.get<{
      success: boolean;
      data: AdminLedgerJournal[];
      meta: PageMeta;
    }>("/admin/ledger/journals", { params });
    return { data: res.data.data, meta: res.data.meta };
  },

  async getCommissionRules(): Promise<AdminCommissionRule[]> {
    const res = await apiClient.get<{ success: boolean; data: AdminCommissionRule[] }>(
      "/admin/commission-rules"
    );
    return res.data.data;
  },

  async createCommissionRule(payload: {
    scope: CommissionTierScope;
    merchantId?: string;
    branchId?: string;
    industryCode?: IndustryCode;
    providerCode?: ProviderCode;
    feeType: CommissionFeeType;
    platformPercentageBps: number;
    platformFixedSantim: string;
    providerPercentageBps: number;
    providerFixedSantim: string;
    minTotalFeeSantim: string;
    maxTotalFeeSantim?: string | null;
  }): Promise<AdminCommissionRule> {
    const res = await apiClient.post<{ success: boolean; data: AdminCommissionRule }>(
      "/admin/commission-rules",
      payload
    );
    return res.data.data;
  },

  async updateCommissionRule(
    ruleId: string,
    payload: { isActive?: boolean; effectiveTo?: string | null }
  ): Promise<AdminCommissionRule> {
    const res = await apiClient.patch<{ success: boolean; data: AdminCommissionRule }>(
      `/admin/commission-rules/${ruleId}`,
      payload
    );
    return res.data.data;
  },

  async getSettlements(params: {
    status?: string;
    providerCode?: string;
    merchantId?: string;
    from?: string;
    to?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{
    data: AdminSettlement[];
    summary: Array<{
      status: string;
      count: number;
      grossSantim: string;
      providerFeeSantim: string;
      netSettledSantim: string;
    }>;
    meta: PageMeta;
  }> {
    const res = await apiClient.get<{
      success: boolean;
      data: AdminSettlement[];
      summary: Array<{
        status: string;
        count: number;
        grossSantim: string;
        providerFeeSantim: string;
        netSettledSantim: string;
      }>;
      meta: PageMeta;
    }>("/admin/settlements", { params });
    return { data: res.data.data, summary: res.data.summary, meta: res.data.meta };
  },

  async getTips(params: {
    status?: string;
    from?: string;
    to?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{
    data: AdminTipRecord[];
    cashierWallets: Array<{
      ledgerAccountId: string;
      cashierName: string;
      merchantName: string;
      availableSantim: string;
      totalEarnedSantim: string;
    }>;
    meta: PageMeta;
  }> {
    const res = await apiClient.get<{
      success: boolean;
      data: AdminTipRecord[];
      cashierWallets: Array<{
        ledgerAccountId: string;
        cashierName: string;
        merchantName: string;
        availableSantim: string;
        totalEarnedSantim: string;
      }>;
      meta: PageMeta;
    }>("/admin/tips", { params });
    return { data: res.data.data, cashierWallets: res.data.cashierWallets, meta: res.data.meta };
  },

  async getPaymentProviders(): Promise<AdminPaymentProvider[]> {
    const res = await apiClient.get<{ success: boolean; data: AdminPaymentProvider[] }>(
      "/admin/payment-providers"
    );
    return res.data.data;
  },

  async getStaff(params: {
    role?: string;
    status?: string;
    q?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{
    data: AdminStaffUser[];
    rolePermissions: Record<string, string[]>;
    meta: PageMeta;
  }> {
    const res = await apiClient.get<{
      success: boolean;
      data: AdminStaffUser[];
      rolePermissions: Record<string, string[]>;
      meta: PageMeta;
    }>("/admin/staff", { params });
    return {
      data: res.data.data,
      rolePermissions: res.data.rolePermissions,
      meta: res.data.meta,
    };
  },

  async getReports(params: DateRangeParams): Promise<{
    byMerchant: Array<{
      merchantId: string;
      displayName: string;
      industryName: string;
      status: string;
      orderCount: number;
      paidOrderCount: number;
      grossSalesSantim: string;
      taxSantim: string;
      feeSantim: string;
      tipSantim: string;
    }>;
    byProvider: Array<{
      providerCode: ProviderCode;
      providerName: string;
      attemptCount: number;
      successfulCount: number;
      successfulVolumeSantim: string;
    }>;
    ledgerSummary: Array<{
      accountType: string;
      normalBalance: string;
      totalSantim: string;
    }>;
  }> {
    const res = await apiClient.get("/admin/reports", { params });
    return res.data.data;
  },

  async getAuditLogs(params: {
    merchantId?: string;
    action?: string;
    entityType?: string;
    q?: string;
    from?: string;
    to?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ data: AdminAuditLog[]; meta: PageMeta }> {
    const res = await apiClient.get<{ success: boolean; data: AdminAuditLog[]; meta: PageMeta }>(
      "/admin/audit-logs",
      { params }
    );
    return { data: res.data.data, meta: res.data.meta };
  },

  async getIndustries(): Promise<AdminIndustry[]> {
    const res = await apiClient.get<{ success: boolean; data: AdminIndustry[] }>(
      "/admin/industries"
    );
    return res.data.data;
  },

  async updateIndustry(
    code: IndustryCode,
    payload: { defaultTippingEnabled?: boolean; isActive?: boolean }
  ): Promise<AdminIndustry> {
    const res = await apiClient.patch<{ success: boolean; data: AdminIndustry }>(
      `/admin/industries/${code}`,
      payload
    );
    return res.data.data;
  },

  async getNotifications(): Promise<AdminNotificationsPayload> {
    const res = await apiClient.get<{ success: boolean; data: AdminNotificationsPayload }>(
      "/admin/notifications"
    );
    return res.data.data;
  },

  async searchGlobal(q: string): Promise<{
    merchants: Array<{ id: string; displayName: string; status: string }>;
    orders: Array<{
      id: string;
      referenceCode: string;
      status: string;
      totalPayableSantim: string;
    }>;
    transactions: Array<{
      id: string;
      status: string;
      amountRequestedSantim: string;
      order: { referenceCode: string };
    }>;
  }> {
    const res = await apiClient.get("/admin/search", { params: { q } });
    return res.data.data;
  },
};
