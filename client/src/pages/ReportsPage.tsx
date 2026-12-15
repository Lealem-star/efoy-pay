import { Download } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { DateRangeBar } from "../components/ui/DateRangeBar";
import { StatusBadge } from "../components/ui/StatusBadge";
import { adminService } from "../services/adminService";
import {
  downloadCsv,
  extractErrorMessage,
  formatEtbFromSantim,
  formatNumber,
} from "../utils/format";

export function ReportsPage() {
  const [range, setRange] = useState({ from: "", to: "" });
  const [report, setReport] = useState<Awaited<
    ReturnType<typeof adminService.getReports>
  > | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await adminService.getReports({
        ...(range.from ? { from: range.from } : {}),
        ...(range.to ? { to: range.to } : {}),
      });
      setReport(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to generate financial reports."));
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const exportMerchantsCsv = () => {
    if (!report) return;
    downloadCsv(
      `efoy-pay-merchant-report-${range.from || "all"}-${range.to || "now"}.csv`,
      [
        "Merchant",
        "Industry",
        "Status",
        "Total Orders",
        "Paid Orders",
        "Gross Sales (ETB)",
        "Tax (ETB)",
        "Customer Fees (ETB)",
        "Tips (ETB)",
      ],
      report.byMerchant.map((m) => [
        m.displayName,
        m.industryName,
        m.status,
        m.orderCount,
        m.paidOrderCount,
        formatEtbFromSantim(m.grossSalesSantim, false),
        formatEtbFromSantim(m.taxSantim, false),
        formatEtbFromSantim(m.feeSantim, false),
        formatEtbFromSantim(m.tipSantim, false),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <DateRangeBar
          from={range.from}
          to={range.to}
          onChange={setRange}
          onRefresh={loadReports}
          isRefreshing={loading}
        />
        <button
          type="button"
          disabled={!report || report.byMerchant.length === 0}
          onClick={exportMerchantsCsv}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B2239] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#13314F] disabled:opacity-50 sm:w-auto"
        >
          <Download className="h-3.5 w-3.5 text-[#F59E0B]" />
          Export Merchant CSV
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadReports} />}

      {loading && !report ? (
        <LoadingState message="Aggregating platform financial report..." />
      ) : report ? (
        <>
          {/* Platform Ledger Category Balances */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="mb-3 text-sm font-bold text-[#0B2239]">
              Ledger Category Summary (Live Balances)
            </h3>
            {report.ledgerSummary.length === 0 ? (
              <EmptyState
                title="No ledger balances posted yet"
                description="Account category totals will populate once transactions post."
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {report.ledgerSummary.map((row) => (
                  <div
                    key={row.accountType}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <p className="text-[11px] font-semibold text-slate-500">
                      {row.accountType}
                    </p>
                    <p className="mt-1 text-lg font-bold text-[#0B2239] tabular-nums">
                      {formatEtbFromSantim(row.totalSantim)}
                    </p>
                    <p className="text-[10px] font-mono text-slate-400">
                      Normal: {row.normalBalance}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* By Merchant Breakdown */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#0B2239]">
                Merchant Sales & Fee Breakdown
              </h3>
            </div>
            {report.byMerchant.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No merchants in database"
                  description="Merchant breakdown appears once businesses register."
                />
              </div>
            ) : (
              <>
                {/* Mobile stacked cards */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {report.byMerchant.map((m) => (
                    <div key={m.merchantId} className="space-y-2.5 p-4 text-xs tabular-nums">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#0B2239]">{m.displayName}</p>
                          <p className="truncate text-[11px] text-slate-500">
                            {m.industryName} · {formatNumber(m.paidOrderCount)}/
                            {formatNumber(m.orderCount)} orders
                          </p>
                        </div>
                        <StatusBadge status={m.status} />
                      </div>
                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px]">
                        <div>
                          <p className="text-[10px] uppercase text-slate-400">Gross Proceeds</p>
                          <p className="font-bold text-[#0B2239]">
                            {formatEtbFromSantim(m.grossSalesSantim)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase text-slate-400">Tax</p>
                          <p className="text-slate-600">{formatEtbFromSantim(m.taxSantim)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase text-slate-400">Customer Fees</p>
                          <p className="font-semibold text-[#D97706]">
                            {formatEtbFromSantim(m.feeSantim)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase text-slate-400">Cashier Tips</p>
                          <p className="font-semibold text-emerald-700">
                            {formatEtbFromSantim(m.tipSantim)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Merchant</th>
                        <th className="px-4 py-3 font-semibold">Industry</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 text-right font-semibold">Paid / Orders</th>
                        <th className="px-4 py-3 text-right font-semibold">Gross Proceeds</th>
                        <th className="px-4 py-3 text-right font-semibold">Tax</th>
                        <th className="px-4 py-3 text-right font-semibold">Customer Fees</th>
                        <th className="px-4 py-3 text-right font-semibold">Cashier Tips</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {report.byMerchant.map((m) => (
                        <tr key={m.merchantId} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-bold text-[#0B2239]">
                            {m.displayName}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{m.industryName}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={m.status} />
                          </td>
                          <td className="px-4 py-3 text-right text-slate-700">
                            {formatNumber(m.paidOrderCount)} / {formatNumber(m.orderCount)}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-[#0B2239]">
                            {formatEtbFromSantim(m.grossSalesSantim)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600">
                            {formatEtbFromSantim(m.taxSantim)}
                          </td>
                          <td className="px-4 py-3 text-right text-[#D97706] font-semibold">
                            {formatEtbFromSantim(m.feeSantim)}
                          </td>
                          <td className="px-4 py-3 text-right text-emerald-700 font-semibold">
                            {formatEtbFromSantim(m.tipSantim)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* By Provider */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#0B2239]">
                Payment Method / Provider Performance
              </h3>
            </div>
            {/* Mobile stacked cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {report.byProvider.map((p) => (
                <div key={p.providerCode} className="space-y-1.5 p-4 text-xs tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#0B2239]">{p.providerName}</p>
                      <p className="font-mono text-[11px] text-slate-400">{p.providerCode}</p>
                    </div>
                    <p className="shrink-0 font-bold text-[#0B2239]">
                      {formatEtbFromSantim(p.successfulVolumeSantim)}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Successful: <span className="font-semibold text-emerald-700">{formatNumber(p.successfulCount)}</span> / {formatNumber(p.attemptCount)} attempts
                  </p>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Provider</th>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 text-right font-semibold">Total Attempts</th>
                    <th className="px-4 py-3 text-right font-semibold">Successful</th>
                    <th className="px-4 py-3 text-right font-semibold">Volume</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {report.byProvider.map((p) => (
                    <tr key={p.providerCode}>
                      <td className="px-4 py-3 font-bold text-[#0B2239]">{p.providerName}</td>
                      <td className="px-4 py-3 font-mono text-slate-500">{p.providerCode}</td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {formatNumber(p.attemptCount)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                        {formatNumber(p.successfulCount)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#0B2239]">
                        {formatEtbFromSantim(p.successfulVolumeSantim)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
