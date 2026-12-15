import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { DateRangeBar } from "../components/ui/DateRangeBar";
import { PaginationBar } from "../components/ui/PaginationBar";
import { adminService } from "../services/adminService";
import type { AdminAuditLog } from "../types/admin";
import { extractErrorMessage, formatDateTime } from "../utils/format";

export function AuditLogsPage() {
  const [range, setRange] = useState({ from: "", to: "" });
  const [entityType, setEntityType] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const [items, setItems] = useState<AdminAuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await adminService.getAuditLogs({
        ...(entityType ? { entityType } : {}),
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(range.from ? { from: range.from } : {}),
        ...(range.to ? { to: range.to } : {}),
        page,
        pageSize,
      });
      setItems(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load audit logs."));
    } finally {
      setLoading(false);
    }
  }, [entityType, q, range.from, range.to, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <DateRangeBar
          from={range.from}
          to={range.to}
          onChange={(next) => {
            setRange(next);
            setPage(1);
          }}
          onRefresh={loadLogs}
          isRefreshing={loading}
        />

        <div className="grid w-full grid-cols-1 gap-2 text-xs sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <select
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 sm:w-auto"
          >
            <option value="">All Entities</option>
            <option value="Merchant">Merchant</option>
            <option value="Order">Order</option>
            <option value="User">User</option>
            <option value="CommissionRule">CommissionRule</option>
            <option value="MerchantIndustry">MerchantIndustry</option>
            <option value="LedgerJournal">LedgerJournal</option>
          </select>

          <div className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 sm:w-60">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Action or entity ID..."
              className="w-full min-w-0 bg-transparent outline-none"
            />
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadLogs} />}

      {loading ? (
        <LoadingState message="Loading security and operational audit trail..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No audit events found"
          description="No audit trail entries match the active filters."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="divide-y divide-slate-100">
            {items.map((log) => {
              const open = expandedId === log.id;
              return (
                <div key={log.id} className="px-4 py-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : log.id)}
                    className="flex w-full flex-col gap-2 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <div className="flex min-w-0 items-start gap-2.5 sm:items-center sm:gap-3">
                      {open ? (
                        <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 sm:mt-0" />
                      ) : (
                        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 sm:mt-0" />
                      )}
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 font-mono font-bold text-[#0B2239] break-all">
                          <span>{log.action}</span>
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-sans text-[10px] font-semibold text-slate-600">
                            {log.entityType}:{log.entityId}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Actor: {log.actorUser?.fullName ?? "System"} (
                          {log.actorRole ?? "SYSTEM"}) · Merchant:{" "}
                          {log.merchant?.displayName ?? "Global"}
                        </p>
                      </div>
                    </div>
                    <div className="pl-6 text-[11px] text-slate-500 sm:shrink-0 sm:pl-0 sm:text-right">
                      <p>{formatDateTime(log.createdAt)}</p>
                      <p className="font-mono text-slate-400">{log.ipAddress ?? "—"}</p>
                    </div>
                  </button>
                  {open && log.metadata !== null && log.metadata !== undefined && (
                    <pre className="mt-2.5 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
                      {JSON.stringify(log.metadata, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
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
