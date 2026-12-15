import { CheckCircle2, Globe2, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { adminService } from "../services/adminService";
import type { AdminIndustry } from "../types/admin";
import { extractErrorMessage, formatDateTime } from "../utils/format";

export function SettingsPage() {
  const { user } = useAuth();
  const [industries, setIndustries] = useState<AdminIndustry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  const loadIndustries = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await adminService.getIndustries();
      setIndustries(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load industry settings."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIndustries();
  }, [loadIndustries]);

  const toggleIndustryField = async (
    ind: AdminIndustry,
    field: "defaultTippingEnabled" | "isActive"
  ) => {
    setBusyCode(ind.code);
    setError(null);
    try {
      await adminService.updateIndustry(ind.code, { [field]: !ind[field] });
      await loadIndustries();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update industry setting."));
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-[#0B2239]">
            <ShieldCheck className="h-5 w-5 text-[#F59E0B]" />
            <h3 className="text-sm font-bold">Administrator Profile</h3>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-slate-400">Full Name</dt>
              <dd className="font-semibold text-[#0B2239]">{user?.fullName}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Role</dt>
              <dd className="font-mono font-semibold text-[#D97706]">{user?.role}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-slate-400">Email</dt>
              <dd className="break-all text-slate-700">{user?.email ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Phone</dt>
              <dd className="font-mono text-slate-700">{user?.phone}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-[#0B2239]">
            <Globe2 className="h-5 w-5 text-[#F59E0B]" />
            <h3 className="text-sm font-bold">Platform Operations Policy</h3>
          </div>
          <div className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Console Status</span>
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Operational
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Settlement Currency</span>
              <span className="font-semibold text-slate-800">ETB (Ethiopian Birr)</span>
            </div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-slate-500">Pricing Model</span>
              <span className="font-semibold text-slate-800 sm:text-right">
                Customer-Paid Commission · Separated Tips
              </span>
            </div>
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadIndustries} />}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-bold text-[#0B2239]">
            Multi-Industry Tipping & Metadata Configuration
          </h3>
          <p className="text-xs text-slate-500">
            Configure default tipping policies and permitted non-sensitive metadata keys per industry.
          </p>
        </div>

        {loading ? (
          <div className="p-4">
            <LoadingState message="Loading industries..." />
          </div>
        ) : industries.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No industries seeded" />
          </div>
        ) : (
          <>
            {/* Mobile stacked cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {industries.map((ind) => (
                <div key={ind.id} className="space-y-3 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#0B2239]">{ind.name}</p>
                      <p className="truncate font-mono text-[11px] text-slate-400">{ind.code}</p>
                    </div>
                    <StatusBadge status={ind.isActive ? "ACTIVE" : "INACTIVE"} />
                  </div>

                  <div className="space-y-1.5 rounded-lg bg-slate-50 p-2.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Default Tipping</span>
                      <span
                        className={`font-semibold ${
                          ind.defaultTippingEnabled ? "text-emerald-700" : "text-slate-500"
                        }`}
                      >
                        {ind.defaultTippingEnabled ? "Enabled" : "Disabled"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Allowed Metadata: </span>
                      <span className="font-mono text-slate-700 break-words">
                        {Array.isArray(ind.allowedMetadataKeys) &&
                        ind.allowedMetadataKeys.length > 0
                          ? ind.allowedMetadataKeys.join(", ")
                          : "None"}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busyCode === ind.code}
                      onClick={() => toggleIndustryField(ind, "defaultTippingEnabled")}
                      className="rounded-lg border border-slate-200 px-2.5 py-2 text-[11px] font-semibold text-[#0B2239] hover:bg-slate-100 disabled:opacity-50"
                    >
                      Toggle Tipping
                    </button>
                    <button
                      type="button"
                      disabled={busyCode === ind.code}
                      onClick={() => toggleIndustryField(ind, "isActive")}
                      className="rounded-lg border border-slate-200 px-2.5 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      {ind.isActive ? "Disable" : "Activate"}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Industry</th>
                    <th className="px-4 py-3 font-semibold">Allowed Metadata Keys</th>
                    <th className="px-4 py-3 font-semibold">Default Tipping</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Updated</th>
                    <th className="px-4 py-3 text-right font-semibold">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {industries.map((ind) => (
                    <tr key={ind.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#0B2239]">{ind.name}</p>
                        <p className="font-mono text-[11px] text-slate-400">{ind.code}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                        {Array.isArray(ind.allowedMetadataKeys) &&
                        ind.allowedMetadataKeys.length > 0
                          ? ind.allowedMetadataKeys.join(", ")
                          : "None"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-semibold ${
                            ind.defaultTippingEnabled ? "text-emerald-700" : "text-slate-500"
                          }`}
                        >
                          {ind.defaultTippingEnabled ? "Enabled" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ind.isActive ? "ACTIVE" : "INACTIVE"} />
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateTime(ind.updatedAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            disabled={busyCode === ind.code}
                            onClick={() => toggleIndustryField(ind, "defaultTippingEnabled")}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#0B2239] hover:bg-slate-100 disabled:opacity-50"
                          >
                            Toggle Tipping
                          </button>
                          <button
                            type="button"
                            disabled={busyCode === ind.code}
                            onClick={() => toggleIndustryField(ind, "isActive")}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                          >
                            {ind.isActive ? "Disable" : "Activate"}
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
  );
}
