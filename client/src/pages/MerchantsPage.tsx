import { CheckCircle2, Eye, PauseCircle, Search, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { ModalDrawer } from "../components/ui/ModalDrawer";
import { PaginationBar } from "../components/ui/PaginationBar";
import { StatusBadge } from "../components/ui/StatusBadge";
import { adminService } from "../services/adminService";
import type { AdminMerchant, MerchantStatus } from "../types/admin";
import { extractErrorMessage, formatBps, formatDateTime } from "../utils/format";

const STATUS_TABS: Array<{ label: string; value: string }> = [
  { label: "All", value: "" },
  { label: "Pending Review", value: "PENDING_REVIEW" },
  { label: "Active", value: "ACTIVE" },
  { label: "Suspended", value: "SUSPENDED" },
  { label: "Rejected", value: "REJECTED" },
];

export function MerchantsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [items, setItems] = useState<AdminMerchant[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<AdminMerchant | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionReason, setActionReason] = useState("");

  useEffect(() => {
    const paramStatus = searchParams.get("status");
    const paramQ = searchParams.get("q");
    if (paramStatus !== null) setStatus(paramStatus);
    if (paramQ !== null) setQ(paramQ);
  }, [searchParams]);

  const loadMerchants = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await adminService.getMerchants({
        ...(status ? { status } : {}),
        ...(q.trim() ? { q: q.trim() } : {}),
        page,
        pageSize,
      });
      setItems(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load merchants."));
    } finally {
      setLoading(false);
    }
  }, [status, q, page]);

  useEffect(() => {
    loadMerchants();
  }, [loadMerchants]);

  const openDetail = async (merchantId: string) => {
    setDetailLoading(true);
    setActionReason("");
    try {
      const detail = await adminService.getMerchantDetail(merchantId);
      setSelected(detail);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load merchant details."));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusChange = async (
    merchantId: string,
    nextStatus: Extract<MerchantStatus, "ACTIVE" | "SUSPENDED" | "REJECTED">
  ) => {
    setActionBusy(true);
    setError(null);
    try {
      await adminService.updateMerchantStatus(merchantId, nextStatus, actionReason);
      await loadMerchants();
      const refreshed = await adminService.getMerchantDetail(merchantId);
      setSelected(refreshed);
      setActionReason("");
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update merchant status."));
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((t) => {
            const active = status === t.value;
            return (
              <button
                key={t.label}
                type="button"
                onClick={() => {
                  setStatus(t.value);
                  setPage(1);
                  const next = new URLSearchParams(searchParams);
                  if (t.value) next.set("status", t.value);
                  else next.delete("status");
                  setSearchParams(next, { replace: true });
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#0B2239] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 sm:w-72">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search business or display name..."
            className="w-full bg-transparent text-xs text-slate-800 outline-none"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadMerchants} />}

      {loading ? (
        <LoadingState message="Loading platform merchants..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No merchants found"
          description="No merchant accounts matched your selected status tab or search term."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {/* Mobile Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {items.map((m) => (
              <div key={m.id} className="space-y-2.5 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#0B2239]">{m.displayName}</p>
                    <p className="truncate text-[11px] text-slate-500">{m.businessName}</p>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                  <div>
                    <span className="text-slate-400">Industry: </span>
                    {m.industry.name}
                  </div>
                  <div className="text-right tabular-nums">
                    {m._count?.branches ?? 0} br · {m._count?.users ?? 0} staff
                  </div>
                  <div>{m.primaryPhone}</div>
                  <div className="text-right tabular-nums">
                    Tax {formatBps(m.taxRateBps)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openDetail(m.id)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0B2239] hover:bg-slate-100"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Inspect & Govern
                </button>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Merchant</th>
                  <th className="px-4 py-3 font-semibold">Industry</th>
                  <th className="px-4 py-3 font-semibold">Contact</th>
                  <th className="px-4 py-3 font-semibold">Tax / Max Disc.</th>
                  <th className="px-4 py-3 font-semibold">Branches / Staff</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0B2239]">{m.displayName}</p>
                      <p className="text-[11px] text-slate-500">{m.businessName}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{m.industry.name}</td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800">{m.primaryPhone}</p>
                      <p className="text-[11px] text-slate-400">{m.primaryEmail ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {formatBps(m.taxRateBps)} / {formatBps(m.maxDiscountBps)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {m._count?.branches ?? 0} branches · {m._count?.users ?? 0} users
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={m.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(m.id)}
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
        open={Boolean(selected) || detailLoading}
        title={selected?.displayName ?? "Merchant Details"}
        subtitle={selected ? `${selected.businessName} · ID: ${selected.id}` : ""}
        onClose={() => setSelected(null)}
      >
        {detailLoading ? (
          <LoadingState message="Loading merchant workspace..." />
        ) : selected ? (
          <div className="space-y-6 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Account Status
                </p>
                <div className="mt-1">
                  <StatusBadge status={selected.status} />
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-slate-500">Registered</p>
                <p className="font-semibold text-slate-800">
                  {formatDateTime(selected.createdAt)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4">
              <div>
                <p className="text-slate-400">Industry</p>
                <p className="font-semibold text-[#0B2239]">{selected.industry.name}</p>
              </div>
              <div>
                <p className="text-slate-400">TIN / License</p>
                <p className="font-semibold text-[#0B2239]">
                  {selected.tinNumber ?? "—"} / {selected.tradeLicenseNo ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Tipping Enabled</p>
                <p className="font-semibold text-[#0B2239]">
                  {selected.tippingEnabled ? "Yes" : "No"}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Tax / Max Discount</p>
                <p className="font-semibold text-[#0B2239] tabular-nums">
                  {formatBps(selected.taxRateBps)} / {formatBps(selected.maxDiscountBps)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-bold text-[#0B2239]">
                Branches ({selected.branches?.length ?? 0})
              </h4>
              <div className="space-y-2">
                {selected.branches?.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{b.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {b.code} {b.city ? `· ${b.city}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-bold text-[#0B2239]">
                Provisioned Wallets ({selected.wallets?.length ?? 0})
              </h4>
              {selected.wallets && selected.wallets.length > 0 ? (
                <div className="space-y-1.5">
                  {selected.wallets.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                    >
                      <span className="font-medium text-slate-700">{w.walletType}</span>
                      <span className="font-mono text-slate-500">{w.currency}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500">
                  Wallets are provisioned automatically upon merchant approval.
                </p>
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="font-bold text-[#0B2239]">Governance Decision</h4>
              <input
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Optional governance reason..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#0B2239]"
              />
              <div className="flex flex-wrap gap-2">
                {selected.status !== "ACTIVE" && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleStatusChange(selected.id, "ACTIVE")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve / Activate
                  </button>
                )}
                {selected.status === "ACTIVE" && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleStatusChange(selected.id, "SUSPENDED")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    Suspend Merchant
                  </button>
                )}
                {selected.status === "PENDING_REVIEW" && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleStatusChange(selected.id, "REJECTED")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </ModalDrawer>
    </div>
  );
}
