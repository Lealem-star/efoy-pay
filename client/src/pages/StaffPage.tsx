import { Search, Shield } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { PaginationBar } from "../components/ui/PaginationBar";
import { StatusBadge } from "../components/ui/StatusBadge";
import { adminService } from "../services/adminService";
import type { AdminStaffUser } from "../types/admin";
import { extractErrorMessage, formatDateTime } from "../utils/format";

export function StaffPage() {
  const [tab, setTab] = useState<"users" | "rbac">("users");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [users, setUsers] = useState<AdminStaffUser[]>([]);
  const [rolePermissions, setRolePermissions] = useState<Record<string, string[]>>({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStaff = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await adminService.getStaff({
        ...(role ? { role } : {}),
        ...(status ? { status } : {}),
        ...(q.trim() ? { q: q.trim() } : {}),
        page,
        pageSize,
      });
      setUsers(res.data);
      setRolePermissions(res.rolePermissions);
      setTotal(res.meta.total);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load platform users and RBAC matrix."));
    } finally {
      setLoading(false);
    }
  }, [role, status, q, page]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid w-full grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`rounded-md px-3 py-1.5 text-center text-xs font-semibold transition sm:px-3.5 ${
              tab === "users"
                ? "bg-[#0B2239] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Platform Accounts & Staff
          </button>
          <button
            type="button"
            onClick={() => setTab("rbac")}
            className={`rounded-md px-3 py-1.5 text-center text-xs font-semibold transition sm:px-3.5 ${
              tab === "rbac"
                ? "bg-[#0B2239] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Role Permission Matrix
          </button>
        </div>

        {tab === "users" && (
          <div className="grid w-full grid-cols-1 gap-2 text-xs sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 sm:w-auto"
            >
              <option value="">All Roles</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              <option value="OWNER">OWNER</option>
              <option value="CASHIER">CASHIER</option>
            </select>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 sm:w-auto"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="LOCKED">LOCKED</option>
              <option value="PENDING_ACTIVATION">PENDING_ACTIVATION</option>
            </select>
            <div className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 sm:w-56">
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Name, email, phone..."
                className="w-full min-w-0 bg-transparent outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadStaff} />}

      {loading ? (
        <LoadingState message="Loading access directory..." />
      ) : tab === "users" ? (
        users.length === 0 ? (
          <EmptyState
            title="No users match filters"
            description="Adjust role or status filters to inspect platform accounts."
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            {/* Mobile stacked cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {users.map((u) => (
                <div key={u.id} className="space-y-2 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#0B2239]">{u.fullName}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {u.email ?? u.phone}
                      </p>
                    </div>
                    <StatusBadge status={u.status} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                    <span className="rounded bg-[#0B2239]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0B2239]">
                      {u.role}
                    </span>
                    <span className="text-[11px] text-slate-600 truncate">
                      {u.merchant?.displayName ?? "Enqopa Platform"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                    <span>
                      {u._count.branchAssignments} branches · {u._count.sessions} active sessions
                    </span>
                    <span>{formatDateTime(u.lastLoginAt)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">User</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Merchant</th>
                    <th className="px-4 py-3 font-semibold">Branches / Sessions</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Last Login</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#0B2239]">{u.fullName}</p>
                        <p className="text-[11px] text-slate-500">
                          {u.email ?? u.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-[#0B2239]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0B2239]">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {u.merchant?.displayName ?? "Enqopa Platform"}
                      </td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums">
                        {u._count.branchAssignments} branches · {u._count.sessions} active sessions
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={u.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateTime(u.lastLoginAt)}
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
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {Object.entries(rolePermissions).map(([roleName, perms]) => (
            <div
              key={roleName}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Shield className="h-4 w-4 text-[#F59E0B]" />
                <h3 className="text-sm font-bold text-[#0B2239]">{roleName}</h3>
                <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  {perms.length}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {perms.map((p) => (
                  <span
                    key={p}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
