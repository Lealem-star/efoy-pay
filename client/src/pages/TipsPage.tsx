import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { DateRangeBar } from "../components/ui/DateRangeBar";
import { PaginationBar } from "../components/ui/PaginationBar";
import { StatusBadge } from "../components/ui/StatusBadge";
import { adminService } from "../services/adminService";
import type { AdminTipRecord } from "../types/admin";
import {
  extractErrorMessage,
  formatDateTime,
  formatEtbFromSantim,
} from "../utils/format";

export function TipsPage() {
  const [range, setRange] = useState({ from: "", to: "" });
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [tips, setTips] = useState<AdminTipRecord[]>([]);
  const [wallets, setWallets] = useState<
    Array<{
      ledgerAccountId: string;
      cashierName: string;
      merchantName: string;
      availableSantim: string;
      totalEarnedSantim: string;
    }>
  >([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTips = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await adminService.getTips({
        ...(status ? { status } : {}),
        ...(range.from ? { from: range.from } : {}),
        ...(range.to ? { to: range.to } : {}),
        page,
        pageSize,
      });
      setTips(res.data);
      setWallets(res.cashierWallets);
      setTotal(res.meta.total);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load cashier tip records."));
    } finally {
      setLoading(false);
    }
  }, [status, range.from, range.to, page]);

  useEffect(() => {
    loadTips();
  }, [loadTips]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
        <strong>Accounting Separation Rule:</strong> Digital tips belong strictly to cashiers
        (<span className="font-mono">CASHIER_TIPS</span>) and are never commingled with merchant
        business revenue (<span className="font-mono">MERCHANT_PROCEEDS</span>).
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <DateRangeBar
          from={range.from}
          to={range.to}
          onChange={(next) => {
            setRange(next);
            setPage(1);
          }}
          onRefresh={loadTips}
          isRefreshing={loading}
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs sm:w-auto"
        >
          <option value="">All Tip Statuses</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="PENDING">PENDING</option>
          <option value="CANCELLED">CANCELLED</option>
          <option value="REFUNDED">REFUNDED</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadTips} />}

      {loading ? (
        <LoadingState message="Loading tip balances and entries..." />
      ) : (
        <>
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#0B2239]">
                Cashier Tip Ledger Wallets ({wallets.length})
              </h3>
            </div>
            {wallets.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No cashier tip accounts yet"
                  description="Tip ledger accounts are provisioned when cashiers receive digital tips."
                />
              </div>
            ) : (
              <>
                {/* Mobile stacked cards */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {wallets.map((w) => (
                    <div key={w.ledgerAccountId} className="space-y-2 p-4 text-xs tabular-nums">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#0B2239]">
                            {w.cashierName}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {w.merchantName}
                          </p>
                        </div>
                        <p className="shrink-0 font-bold text-emerald-700">
                          {formatEtbFromSantim(w.availableSantim)}
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Total earned: {formatEtbFromSantim(w.totalEarnedSantim)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Cashier</th>
                        <th className="px-4 py-2.5 font-semibold">Merchant</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Total Earned</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Available Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {wallets.map((w) => (
                        <tr key={w.ledgerAccountId}>
                          <td className="px-4 py-2.5 font-semibold text-[#0B2239]">
                            {w.cashierName}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{w.merchantName}</td>
                          <td className="px-4 py-2.5 text-right text-slate-600">
                            {formatEtbFromSantim(w.totalEarnedSantim)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-bold text-emerald-700">
                            {formatEtbFromSantim(w.availableSantim)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#0B2239]">Tip Records</h3>
            </div>
            {tips.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No tip records in range"
                  description="Customer digital tips will appear here once confirmed."
                />
              </div>
            ) : (
              <>
                {/* Mobile stacked cards */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {tips.map((t) => (
                    <div key={t.id} className="space-y-1.5 p-4 text-xs tabular-nums">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-mono font-bold text-[#0B2239]">
                            {t.order.referenceCode}
                          </p>
                          <p className="truncate text-[11px] font-semibold text-slate-700">
                            {t.cashier.fullName}
                          </p>
                        </div>
                        <StatusBadge status={t.status} />
                      </div>
                      <p className="truncate text-[11px] text-slate-500">
                        {t.merchant.displayName} · {t.branch.name}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(t.createdAt)}
                        </span>
                        <span className="font-bold text-[#0B2239]">
                          {formatEtbFromSantim(t.amountSantim)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Order Ref</th>
                        <th className="px-4 py-3 font-semibold">Cashier</th>
                        <th className="px-4 py-3 font-semibold">Merchant / Branch</th>
                        <th className="px-4 py-3 text-right font-semibold">Amount</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {tips.map((t) => (
                        <tr key={t.id}>
                          <td className="px-4 py-3 font-mono font-bold text-[#0B2239]">
                            {t.order.referenceCode}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-800">
                            {t.cashier.fullName}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {t.merchant.displayName} · {t.branch.name}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-[#0B2239]">
                            {formatEtbFromSantim(t.amountSantim)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={t.status} />
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {formatDateTime(t.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  page={page}
                  pageSize={pageSize}
                  total={total}
                  onPageChange={setPage}
                />
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
