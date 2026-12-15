import { Eye, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { DateRangeBar } from "../components/ui/DateRangeBar";
import { ModalDrawer } from "../components/ui/ModalDrawer";
import { PaginationBar } from "../components/ui/PaginationBar";
import { StatusBadge } from "../components/ui/StatusBadge";
import { adminService } from "../services/adminService";
import type { AdminOrder, AdminOrderDetail } from "../types/admin";
import {
  extractErrorMessage,
  formatDateTime,
  formatEtbFromSantim,
} from "../utils/format";

export function OrdersPage() {
  const [searchParams] = useSearchParams();
  const [range, setRange] = useState({ from: "", to: "" });
  const [status, setStatus] = useState("");
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [items, setItems] = useState<AdminOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detail, setDetail] = useState<AdminOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    const pQ = searchParams.get("q");
    if (pQ !== null) setQ(pQ);
  }, [searchParams]);

  const loadOrders = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await adminService.getOrders({
        ...(status ? { status } : {}),
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(range.from ? { from: range.from } : {}),
        ...(range.to ? { to: range.to } : {}),
        page,
        pageSize,
      });
      setItems(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load orders."));
    } finally {
      setLoading(false);
    }
  }, [status, q, range.from, range.to, page]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openDetail = async (orderId: string) => {
    setDetailLoading(true);
    try {
      const d = await adminService.getOrderDetail(orderId);
      setDetail(d);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load order breakdown."));
    } finally {
      setDetailLoading(false);
    }
  };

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
            onRefresh={loadOrders}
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
              placeholder="Reference code or merchant..."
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
            <option value="">All Order Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="AWAITING_PAYMENT">Awaiting Payment</option>
            <option value="PAID">Paid</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="EXPIRED">Expired</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadOrders} />}

      {loading ? (
        <LoadingState message="Loading platform orders..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No orders recorded"
          description="POS orders across merchants will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {/* Mobile Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {items.map((o) => (
              <div key={o.id} className="space-y-2 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-[#0B2239]">{o.referenceCode}</p>
                    <p className="truncate font-semibold text-slate-700">
                      {o.merchant.displayName} · {o.branch.name}
                    </p>
                  </div>
                  <StatusBadge status={o.status} />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Cashier: {o.cashier.fullName}</span>
                  <span className="text-sm font-bold text-[#0B2239] tabular-nums">
                    {formatEtbFromSantim(o.totalPayableSantim)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    #{o.orderNumber} · {formatDateTime(o.createdAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openDetail(o.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-[#0B2239] hover:bg-slate-100"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Merchant / Branch</th>
                  <th className="px-4 py-3 font-semibold">Cashier</th>
                  <th className="px-4 py-3 text-right font-semibold">Base / Tax / Fee</th>
                  <th className="px-4 py-3 text-right font-semibold">Total Payable</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono font-bold text-[#0B2239]">{o.referenceCode}</p>
                      <p className="text-[11px] text-slate-400">
                        #{o.orderNumber} · {formatDateTime(o.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{o.merchant.displayName}</p>
                      <p className="text-[11px] text-slate-500">{o.branch.name}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{o.cashier.fullName}</td>
                    <td className="px-4 py-3 text-right text-[11px] text-slate-500 tabular-nums">
                      {formatEtbFromSantim(o.baseAmountSantim, false)} /{" "}
                      {formatEtbFromSantim(o.taxSantim, false)} /{" "}
                      {formatEtbFromSantim(o.feeAmountSantim, false)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#0B2239] tabular-nums">
                      {formatEtbFromSantim(o.totalPayableSantim)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(o.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#0B2239] hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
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
        open={Boolean(detail) || detailLoading}
        title={`Order ${detail?.referenceCode ?? ""}`}
        subtitle={detail ? `${detail.merchant.displayName} · ${detail.branch.name}` : ""}
        onClose={() => setDetail(null)}
      >
        {detailLoading ? (
          <LoadingState message="Loading order details..." />
        ) : detail ? (
          <div className="space-y-5 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-slate-500">Customer Total Payable</p>
                <p className="mt-1 text-xl font-bold text-[#0B2239] tabular-nums">
                  {formatEtbFromSantim(detail.totalPayableSantim)}
                </p>
              </div>
              <StatusBadge status={detail.status} />
            </div>

            <div>
              <h4 className="mb-2 font-bold text-[#0B2239]">
                Line Items ({detail.items.length})
              </h4>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {detail.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-3.5 py-2.5"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{item.itemName}</p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {item.quantity} × {formatEtbFromSantim(item.unitPriceSantim)}
                      </p>
                    </div>
                    <span className="font-semibold text-[#0B2239] tabular-nums">
                      {formatEtbFromSantim(item.lineTotalSantim)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 p-4 tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatEtbFromSantim(detail.subtotalSantim)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Discount</span>
                <span>-{formatEtbFromSantim(detail.discountSantim)}</span>
              </div>
              <div className="flex justify-between font-semibold text-[#0B2239]">
                <span>Eligible Base</span>
                <span>{formatEtbFromSantim(detail.baseAmountSantim)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Tax</span>
                <span>{formatEtbFromSantim(detail.taxSantim)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Customer Commission Fee</span>
                <span>{formatEtbFromSantim(detail.feeAmountSantim)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Cashier Tip (Separate)</span>
                <span>{formatEtbFromSantim(detail.tipAmountSantim)}</span>
              </div>
            </div>

            {detail.commissionSnapshot && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                <p className="font-bold text-amber-900">
                  Locked Commission Snapshot ({detail.commissionSnapshot.appliedScope})
                </p>
                <p className="mt-1 text-amber-800 tabular-nums">
                  Platform: {formatEtbFromSantim(detail.commissionSnapshot.platformFeeSantim)} ·
                  Provider: {formatEtbFromSantim(detail.commissionSnapshot.providerFeeSantim)} ·
                  Charged To: {detail.commissionSnapshot.chargedTo}
                </p>
              </div>
            )}
          </div>
        ) : null}
      </ModalDrawer>
    </div>
  );
}
