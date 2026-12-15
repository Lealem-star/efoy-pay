import { Eye, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { DateRangeBar } from "../components/ui/DateRangeBar";
import { ModalDrawer } from "../components/ui/ModalDrawer";
import { PaginationBar } from "../components/ui/PaginationBar";
import { StatusBadge } from "../components/ui/StatusBadge";
import { adminService } from "../services/adminService";
import type { AdminTransaction } from "../types/admin";
import {
  extractErrorMessage,
  formatDateTime,
  formatEtbFromSantim,
} from "../utils/format";

export function TransactionsPage() {
  const [searchParams] = useSearchParams();
  const [range, setRange] = useState({ from: "", to: "" });
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [channel, setChannel] = useState("");
  const [providerCode, setProviderCode] = useState("");
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [items, setItems] = useState<AdminTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AdminTransaction | null>(null);

  useEffect(() => {
    const pStatus = searchParams.get("status");
    const pQ = searchParams.get("q");
    if (pStatus !== null) setStatus(pStatus);
    if (pQ !== null) setQ(pQ);
  }, [searchParams]);

  const loadData = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await adminService.getTransactions({
        ...(status ? { status } : {}),
        ...(channel ? { channel } : {}),
        ...(providerCode ? { providerCode } : {}),
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(range.from ? { from: range.from } : {}),
        ...(range.to ? { to: range.to } : {}),
        page,
        pageSize,
      });
      setItems(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load transactions."));
    } finally {
      setLoading(false);
    }
  }, [status, channel, providerCode, q, range.from, range.to, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <DateRangeBar
            from={range.from}
            to={range.to}
            onChange={(next) => {
              setRange(next);
              setPage(1);
            }}
            onRefresh={loadData}
            isRefreshing={loading}
          />
          <div className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 sm:w-64">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Order ref, provider tx ref..."
              className="w-full bg-transparent text-xs outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 text-xs sm:flex sm:flex-wrap">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700 outline-none sm:w-auto sm:py-1.5"
          >
            <option value="">All Statuses</option>
            <option value="SUCCESSFUL">Successful</option>
            <option value="PENDING">Pending</option>
            <option value="AWAITING_CUSTOMER_AUTHORIZATION">Awaiting Authorization</option>
            <option value="PROCESSING">Processing</option>
            <option value="FAILED">Failed</option>
            <option value="EXPIRED">Expired</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="UNKNOWN_RECONCILIATION_REQUIRED">Unknown / Reconciliation</option>
          </select>

          <select
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700 outline-none sm:w-auto sm:py-1.5"
          >
            <option value="">All Channels</option>
            <option value="CASH">Cash</option>
            <option value="QR">QR</option>
            <option value="USSD_PUSH">USSD Push</option>
          </select>

          <select
            value={providerCode}
            onChange={(e) => {
              setProviderCode(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700 outline-none sm:w-auto sm:py-1.5"
          >
            <option value="">All Providers</option>
            <option value="CASH">Cash</option>
            <option value="TELEBIRR">Telebirr</option>
            <option value="CBE_BIRR">CBE Birr</option>
            <option value="MPESA">M-Pesa</option>
            <option value="AWASH">Awash</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <LoadingState message="Loading payment attempts..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="No payment attempts match the active date range or filter criteria."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {/* Mobile Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {items.map((tx) => (
              <div key={tx.id} className="space-y-2 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-[#0B2239]">
                      {tx.order.referenceCode}
                    </p>
                    <p className="truncate font-semibold text-slate-700">
                      {tx.merchant.displayName} · {tx.branch.name}
                    </p>
                  </div>
                  <StatusBadge status={tx.status} />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {tx.provider.name} · <span className="font-mono">{tx.channel}</span>
                  </span>
                  <span className="text-sm font-bold text-[#0B2239] tabular-nums">
                    {formatEtbFromSantim(tx.amountRequestedSantim)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    {formatDateTime(tx.createdAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelected(tx)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-[#0B2239] hover:bg-slate-100"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order Ref</th>
                  <th className="px-4 py-3 font-semibold">Merchant / Branch</th>
                  <th className="px-4 py-3 font-semibold">Provider & Channel</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-4 py-3 text-right font-semibold">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono font-bold text-[#0B2239]">
                        {tx.order.referenceCode}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {tx.providerTxRef ?? tx.id}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{tx.merchant.displayName}</p>
                      <p className="text-[11px] text-slate-500">{tx.branch.name}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {tx.provider.name} · <span className="font-mono">{tx.channel}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#0B2239] tabular-nums">
                      {formatEtbFromSantim(tx.amountRequestedSantim)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(tx)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#0B2239] hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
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

      <ModalDrawer
        open={Boolean(selected)}
        title={`Transaction ${selected?.order.referenceCode ?? ""}`}
        subtitle={`Attempt ID: ${selected?.id ?? ""}`}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-slate-500">Amount Requested</p>
                <p className="mt-1 text-xl font-bold text-[#0B2239] tabular-nums">
                  {formatEtbFromSantim(selected.amountRequestedSantim)}
                </p>
              </div>
              <StatusBadge status={selected.status} />
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4">
              <div>
                <dt className="text-slate-400">Merchant</dt>
                <dd className="font-semibold text-slate-800">
                  {selected.merchant.displayName}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Branch</dt>
                <dd className="font-semibold text-slate-800">{selected.branch.name}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Provider / Channel</dt>
                <dd className="font-semibold text-slate-800">
                  {selected.provider.name} ({selected.channel})
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Customer Masked Phone</dt>
                <dd className="font-mono text-slate-800">
                  {selected.customerPhoneMasked ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Provider Reference</dt>
                <dd className="font-mono text-slate-800">
                  {selected.providerTxRef ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Confirmed At</dt>
                <dd className="text-slate-800">{formatDateTime(selected.confirmedAt)}</dd>
              </div>
              {selected.failureReason && (
                <div className="col-span-2 rounded-lg bg-rose-50 p-2.5 text-rose-700">
                  <strong>Failure ({selected.failureCode}):</strong> {selected.failureReason}
                </div>
              )}
            </dl>
          </div>
        )}
      </ModalDrawer>
    </div>
  );
}
