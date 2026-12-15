import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { DateRangeBar } from "../components/ui/DateRangeBar";
import { PaginationBar } from "../components/ui/PaginationBar";
import { StatCard } from "../components/ui/StatCard";
import { StatusBadge } from "../components/ui/StatusBadge";
import { adminService } from "../services/adminService";
import type { AdminSettlement } from "../types/admin";
import {
  extractErrorMessage,
  formatEtbFromSantim,
  formatShortDate,
} from "../utils/format";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";

export function SettlementsPage() {
  const [searchParams] = useSearchParams();
  const [range, setRange] = useState({ from: "", to: "" });
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [providerCode, setProviderCode] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [items, setItems] = useState<AdminSettlement[]>([]);
  const [summary, setSummary] = useState<
    Array<{
      status: string;
      count: number;
      grossSantim: string;
      providerFeeSantim: string;
      netSettledSantim: string;
    }>
  >([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSettlements = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await adminService.getSettlements({
        ...(status ? { status } : {}),
        ...(providerCode ? { providerCode } : {}),
        ...(range.from ? { from: range.from } : {}),
        ...(range.to ? { to: range.to } : {}),
        page,
        pageSize,
      });
      setItems(res.data);
      setSummary(res.summary);
      setTotal(res.meta.total);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load settlements."));
    } finally {
      setLoading(false);
    }
  }, [status, providerCode, range.from, range.to, page]);

  useEffect(() => {
    loadSettlements();
  }, [loadSettlements]);

  const openCount = summary.find((s) => s.status === "OPEN")?.count ?? 0;
  const reconciledNet = summary.find((s) => s.status === "RECONCILED")?.netSettledSantim ?? "0";
  const discrepancyCount = summary.find((s) => s.status === "DISCREPANCY")?.count ?? 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Open Settlement Batches"
          value={String(openCount)}
          subtitle="Awaiting provider confirmation"
          icon={<Clock className="h-5 w-5" />}
          accent="gold"
        />
        <StatCard
          title="Reconciled Net Settled"
          value={formatEtbFromSantim(reconciledNet)}
          subtitle="Matched against bank / provider files"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          title="Discrepancy Batches"
          value={String(discrepancyCount)}
          subtitle="Requires manual reconciliation"
          icon={<AlertCircle className="h-5 w-5" />}
          accent="navy"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <DateRangeBar
          from={range.from}
          to={range.to}
          onChange={(next) => {
            setRange(next);
            setPage(1);
          }}
          onRefresh={loadSettlements}
          isRefreshing={loading}
        />
        <div className="grid w-full grid-cols-1 gap-2 text-xs sm:flex sm:w-auto">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 sm:w-auto"
          >
            <option value="">All Statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="PROCESSING">PROCESSING</option>
            <option value="RECONCILED">RECONCILED</option>
            <option value="DISCREPANCY">DISCREPANCY</option>
          </select>
          <select
            value={providerCode}
            onChange={(e) => {
              setProviderCode(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 sm:w-auto"
          >
            <option value="">All Providers</option>
            <option value="TELEBIRR">TELEBIRR</option>
            <option value="CBE_BIRR">CBE_BIRR</option>
            <option value="MPESA">MPESA</option>
            <option value="AWASH">AWASH</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadSettlements} />}

      {loading ? (
        <LoadingState message="Loading settlement batches..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No settlement batches"
          description="Settlement reconciliation batches appear once AddisPay provider settlement sync runs."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {/* Mobile stacked cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {items.map((s) => (
              <div key={s.id} className="space-y-2.5 p-4 text-xs tabular-nums">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-mono font-bold text-[#0B2239]">{s.batchRef}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {s.merchant?.displayName ?? "Platform Aggregate"} · {s.provider.name}
                    </p>
                  </div>
                  <StatusBadge status={s.status} />
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px]">
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Gross</p>
                    <p className="font-semibold text-slate-700">
                      {formatEtbFromSantim(s.grossSantim)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Prov. Fee</p>
                    <p className="text-slate-600">
                      {formatEtbFromSantim(s.providerFeeSantim)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Net Settled</p>
                    <p className="font-bold text-[#0B2239]">
                      {formatEtbFromSantim(s.netSettledSantim)}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400">
                  Period: {formatShortDate(s.periodStart)} – {formatShortDate(s.periodEnd)}
                </p>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Batch Ref</th>
                  <th className="px-4 py-3 font-semibold">Provider</th>
                  <th className="px-4 py-3 font-semibold">Merchant</th>
                  <th className="px-4 py-3 font-semibold">Period</th>
                  <th className="px-4 py-3 text-right font-semibold">Gross</th>
                  <th className="px-4 py-3 text-right font-semibold">Provider Fee</th>
                  <th className="px-4 py-3 text-right font-semibold">Net Settled</th>
                  <th className="px-4 py-3 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {items.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-[#0B2239]">
                      {s.batchRef}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{s.provider.name}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {s.merchant?.displayName ?? "Platform Aggregate"}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatShortDate(s.periodStart)} – {formatShortDate(s.periodEnd)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      {formatEtbFromSantim(s.grossSantim)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500">
                      {formatEtbFromSantim(s.providerFeeSantim)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#0B2239]">
                      {formatEtbFromSantim(s.netSettledSantim)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <StatusBadge status={s.status} />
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
        </div>
      )}
    </div>
  );
}
