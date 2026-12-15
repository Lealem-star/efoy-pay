import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Landmark,
  Percent,
  Store,
  Wallet,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  PaymentStatusDistributionChart,
  RevenueTrendChart,
  VolumeTrendChart,
} from "../components/charts/AdminCharts";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { DateRangeBar } from "../components/ui/DateRangeBar";
import { StatCard } from "../components/ui/StatCard";
import { StatusBadge } from "../components/ui/StatusBadge";
import { adminService } from "../services/adminService";
import type { AdminOverviewResponse } from "../types/admin";
import {
  extractErrorMessage,
  formatDateTime,
  formatEtbFromSantim,
  formatNumber,
  formatShortDate,
} from "../utils/format";

export function OverviewPage() {
  const [range, setRange] = useState<{ from: string; to: string }>({
    from: "",
    to: "",
  });
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await adminService.getOverview({
        ...(range.from ? { from: range.from } : {}),
        ...(range.to ? { to: range.to } : {}),
      });
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load dashboard overview."));
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleMerchantDecision = async (
    merchantId: string,
    status: "ACTIVE" | "REJECTED"
  ) => {
    setActionBusyId(merchantId);
    try {
      await adminService.updateMerchantStatus(
        merchantId,
        status,
        status === "ACTIVE" ? "Approved from Super Admin Overview" : "Rejected from Overview"
      );
      await loadOverview();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update merchant approval status."));
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-[#0B2239]">
            Platform Financial & Operational Overview
          </h2>
          <p className="text-xs text-slate-500">
            Real-time multi-tenant volume, merchant approvals, and settlement status.
          </p>
        </div>
        <DateRangeBar
          from={range.from}
          to={range.to}
          onChange={setRange}
          onRefresh={loadOverview}
          isRefreshing={loading}
        />
      </div>

      {error && <ErrorBanner message={error} onRetry={loadOverview} />}

      {loading && !data ? (
        <LoadingState />
      ) : data ? (
        <>
          {/* 6 KPI Statistics Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              title="Total Transaction Volume"
              value={formatEtbFromSantim(data.stats.totalTransactionVolumeSantim)}
              subtitle="Confirmed customer payment volume"
              icon={<Wallet className="h-5 w-5" />}
              accent="navy"
            />
            <StatCard
              title="Successful Transactions"
              value={formatNumber(data.stats.successfulTransactionsCount)}
              subtitle={`${formatNumber(data.stats.totalTransactionsCount)} total payment attempts`}
              icon={<CheckCircle2 className="h-5 w-5" />}
              accent="emerald"
            />
            <StatCard
              title="Commission Revenue"
              value={formatEtbFromSantim(data.stats.commissionRevenueSantim)}
              subtitle="Platform fee ledger net credits"
              icon={<Percent className="h-5 w-5" />}
              accent="gold"
            />
            <StatCard
              title="Pending Settlements"
              value={formatEtbFromSantim(data.stats.pendingSettlementsSantim)}
              subtitle={`${formatNumber(data.stats.pendingSettlementsCount)} open / processing batches`}
              icon={<Landmark className="h-5 w-5" />}
              accent="slate"
            />
            <StatCard
              title="Active Merchants"
              value={formatNumber(data.stats.activeMerchantsCount)}
              subtitle={`${formatNumber(data.stats.pendingApprovalsCount)} pending approval · ${formatNumber(data.stats.totalMerchantsCount)} total`}
              icon={<Store className="h-5 w-5" />}
              accent="navy"
            />
            <StatCard
              title="Active Branches"
              value={formatNumber(data.stats.activeBranchesCount)}
              subtitle="Operating POS locations nationwide"
              icon={<Building2 className="h-5 w-5" />}
              accent="gold"
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#0B2239]">
                    Transaction Volume Trends
                  </h3>
                  <p className="text-xs text-slate-500">
                    Daily successful gross payment volume (ETB)
                  </p>
                </div>
              </div>
              <VolumeTrendChart data={data.trends} />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#0B2239]">
                    Revenue Trends
                  </h3>
                  <p className="text-xs text-slate-500">
                    Daily customer-paid Efoy Pay platform fees (ETB)
                  </p>
                </div>
              </div>
              <RevenueTrendChart data={data.trends} />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0B2239]">
                  Payment Status Distribution
                </h3>
                <p className="text-xs text-slate-500">
                  Real payment attempt outcomes across selected range
                </p>
              </div>
              <Link
                to="/admin/transactions"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B2239] hover:text-[#D97706]"
              >
                Inspect all <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <PaymentStatusDistributionChart items={data.paymentStatusDistribution} />
          </div>

          {/* 4 Operational Data Tables */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Pending Merchant Approvals */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#F59E0B]" />
                  <h3 className="text-sm font-bold text-[#0B2239]">
                    Pending Merchant Approvals
                  </h3>
                </div>
                <Link
                  to="/admin/merchants?status=PENDING_REVIEW"
                  className="text-xs font-semibold text-[#0B2239] hover:text-[#D97706]"
                >
                  View Queue
                </Link>
              </div>
              <div className="p-4">
                {data.pendingMerchantApprovals.length === 0 ? (
                  <EmptyState
                    title="No pending approvals"
                    description="All merchant onboarding applications have been reviewed."
                  />
                ) : (
                  <>
                    <div className="space-y-3 md:hidden">
                      {data.pendingMerchantApprovals.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-xl border border-slate-200 p-3.5 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#0B2239]">{m.displayName}</p>
                              <p className="text-[11px] text-slate-500">{m.primaryPhone}</p>
                            </div>
                            <span className="shrink-0 text-[11px] text-slate-400">
                              {formatShortDate(m.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] text-slate-600">{m.industry.name}</p>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={actionBusyId === m.id}
                              onClick={() => handleMerchantDecision(m.id, "ACTIVE")}
                              className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={actionBusyId === m.id}
                              onClick={() => handleMerchantDecision(m.id, "REJECTED")}
                              className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                            <th className="pb-2 font-semibold">Merchant</th>
                            <th className="pb-2 font-semibold">Industry</th>
                            <th className="pb-2 font-semibold">Submitted</th>
                            <th className="pb-2 text-right font-semibold">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.pendingMerchantApprovals.map((m) => (
                            <tr key={m.id} className="hover:bg-slate-50/60">
                              <td className="py-3 pr-2">
                                <p className="font-semibold text-[#0B2239]">
                                  {m.displayName}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {m.primaryPhone}
                                </p>
                              </td>
                              <td className="py-3 pr-2 text-slate-600">{m.industry.name}</td>
                              <td className="py-3 pr-2 text-slate-500">
                                {formatShortDate(m.createdAt)}
                              </td>
                              <td className="py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={actionBusyId === m.id}
                                    onClick={() => handleMerchantDecision(m.id, "ACTIVE")}
                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                  >
                                    <CheckCircle2 className="h-3 w-3" />
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={actionBusyId === m.id}
                                    onClick={() => handleMerchantDecision(m.id, "REJECTED")}
                                    className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                  >
                                    <XCircle className="h-3 w-3" />
                                    Reject
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Recent Transactions */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h3 className="text-sm font-bold text-[#0B2239]">
                  Recent Transactions
                </h3>
                <Link
                  to="/admin/transactions"
                  className="text-xs font-semibold text-[#0B2239] hover:text-[#D97706]"
                >
                  All Transactions
                </Link>
              </div>
              <div className="p-4">
                {data.recentTransactions.length === 0 ? (
                  <EmptyState
                    title="No recent transactions"
                    description="Transactions appear here once orders receive cash or digital payments."
                  />
                ) : (
                  <>
                    <div className="space-y-2.5 md:hidden">
                      {data.recentTransactions.map((tx) => (
                        <div key={tx.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-mono font-bold text-[#0B2239]">{tx.order.referenceCode}</p>
                              <p className="truncate font-medium text-slate-700">
                                {tx.merchant.displayName} · {tx.branch.name}
                              </p>
                            </div>
                            <StatusBadge status={tx.status} />
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                            <span>{tx.provider.name} · {tx.channel}</span>
                            <span className="font-bold text-[#0B2239] tabular-nums">
                              {formatEtbFromSantim(tx.amountRequestedSantim)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                            <th className="pb-2 font-semibold">Order Ref</th>
                            <th className="pb-2 font-semibold">Merchant</th>
                            <th className="pb-2 font-semibold">Method</th>
                            <th className="pb-2 text-right font-semibold">Amount</th>
                            <th className="pb-2 text-right font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.recentTransactions.map((tx) => (
                            <tr key={tx.id} className="hover:bg-slate-50/60">
                              <td className="py-2.5 pr-2">
                                <p className="font-mono font-semibold text-[#0B2239]">
                                  {tx.order.referenceCode}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {formatDateTime(tx.createdAt)}
                                </p>
                              </td>
                              <td className="py-2.5 pr-2">
                                <p className="font-medium text-slate-800">
                                  {tx.merchant.displayName}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {tx.branch.name}
                                </p>
                              </td>
                              <td className="py-2.5 pr-2 text-slate-600">
                                {tx.provider.name} · {tx.channel}
                              </td>
                              <td className="py-2.5 pr-2 text-right font-semibold text-[#0B2239] tabular-nums">
                                {formatEtbFromSantim(tx.amountRequestedSantim)}
                              </td>
                              <td className="py-2.5 text-right">
                                <StatusBadge status={tx.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Recent Merchant Registrations */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h3 className="text-sm font-bold text-[#0B2239]">
                  Recent Merchant Registrations
                </h3>
                <Link
                  to="/admin/merchants"
                  className="text-xs font-semibold text-[#0B2239] hover:text-[#D97706]"
                >
                  Manage Merchants
                </Link>
              </div>
              <div className="p-4">
                {data.recentMerchantRegistrations.length === 0 ? (
                  <EmptyState
                    title="No merchants registered"
                    description="Newly registered businesses appear here."
                  />
                ) : (
                  <>
                    <div className="space-y-2.5 md:hidden">
                      {data.recentMerchantRegistrations.map((m) => (
                        <div key={m.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#0B2239]">{m.displayName}</p>
                              <p className="text-[11px] text-slate-500">{m.industry.name}</p>
                            </div>
                            <StatusBadge status={m.status} />
                          </div>
                          <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                            {m._count?.branches ?? 0} branches · {m._count?.users ?? 0} users · {formatShortDate(m.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                            <th className="pb-2 font-semibold">Business</th>
                            <th className="pb-2 font-semibold">Industry</th>
                            <th className="pb-2 font-semibold">Scale</th>
                            <th className="pb-2 text-right font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.recentMerchantRegistrations.map((m) => (
                            <tr key={m.id} className="hover:bg-slate-50/60">
                              <td className="py-2.5 pr-2">
                                <p className="font-semibold text-[#0B2239]">
                                  {m.displayName}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {formatShortDate(m.createdAt)}
                                </p>
                              </td>
                              <td className="py-2.5 pr-2 text-slate-600">{m.industry.name}</td>
                              <td className="py-2.5 pr-2 text-slate-600 tabular-nums">
                                {m._count?.branches ?? 0} branches · {m._count?.users ?? 0} users
                              </td>
                              <td className="py-2.5 text-right">
                                <StatusBadge status={m.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Recent Settlements */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h3 className="text-sm font-bold text-[#0B2239]">
                  Recent Settlements
                </h3>
                <Link
                  to="/admin/settlements"
                  className="text-xs font-semibold text-[#0B2239] hover:text-[#D97706]"
                >
                  View Settlements
                </Link>
              </div>
              <div className="p-4">
                {data.recentSettlements.length === 0 ? (
                  <EmptyState
                    title="No settlement batches recorded"
                    description="Provider clearing and reconciliation batches will appear here once generated."
                  />
                ) : (
                  <>
                    <div className="space-y-2.5 md:hidden">
                      {data.recentSettlements.map((s) => (
                        <div key={s.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-mono font-bold text-[#0B2239]">{s.batchRef}</p>
                              <p className="truncate text-[11px] text-slate-500">
                                {s.merchant?.displayName ?? "Platform Batch"}
                              </p>
                            </div>
                            <StatusBadge status={s.status} />
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                            <span>{s.provider.name}</span>
                            <span className="font-bold text-[#0B2239] tabular-nums">
                              {formatEtbFromSantim(s.netSettledSantim)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                            <th className="pb-2 font-semibold">Batch Ref</th>
                            <th className="pb-2 font-semibold">Provider</th>
                            <th className="pb-2 text-right font-semibold">Net Settled</th>
                            <th className="pb-2 text-right font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.recentSettlements.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50/60">
                              <td className="py-2.5 pr-2">
                                <p className="font-mono font-semibold text-[#0B2239]">
                                  {s.batchRef}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {s.merchant?.displayName ?? "Platform Batch"}
                                </p>
                              </td>
                              <td className="py-2.5 pr-2 text-slate-600">{s.provider.name}</td>
                              <td className="py-2.5 pr-2 text-right font-semibold text-[#0B2239] tabular-nums">
                                {formatEtbFromSantim(s.netSettledSantim)}
                              </td>
                              <td className="py-2.5 text-right">
                                <StatusBadge status={s.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
