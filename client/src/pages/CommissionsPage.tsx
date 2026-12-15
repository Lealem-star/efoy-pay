import { Plus, Power } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { ModalDrawer } from "../components/ui/ModalDrawer";
import { StatusBadge } from "../components/ui/StatusBadge";
import { adminService } from "../services/adminService";
import type {
  AdminCommissionRule,
  CommissionFeeType,
  CommissionTierScope,
  IndustryCode,
  ProviderCode,
} from "../types/admin";
import {
  extractErrorMessage,
  formatBps,
  formatDateTime,
  formatEtbFromSantim,
} from "../utils/format";

export function CommissionsPage() {
  const [rules, setRules] = useState<AdminCommissionRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scope, setScope] = useState<CommissionTierScope>("GLOBAL");
  const [industryCode, setIndustryCode] = useState<IndustryCode>("RESTAURANT_CAFE");
  const [merchantId, setMerchantId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [providerCode, setProviderCode] = useState<ProviderCode | "">("");
  const [feeType, setFeeType] = useState<CommissionFeeType>("HYBRID");
  const [platformPctBps, setPlatformPctBps] = useState("100");
  const [platformFixedSantim, setPlatformFixedSantim] = useState("0");
  const [providerPctBps, setProviderPctBps] = useState("50");
  const [providerFixedSantim, setProviderFixedSantim] = useState("0");
  const [minTotalFeeSantim, setMinTotalFeeSantim] = useState("0");
  const [maxTotalFeeSantim, setMaxTotalFeeSantim] = useState("");

  const loadRules = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await adminService.getCommissionRules();
      setRules(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load commission rules."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const toggleActive = async (rule: AdminCommissionRule) => {
    try {
      await adminService.updateCommissionRule(rule.id, { isActive: !rule.isActive });
      await loadRules();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update commission rule."));
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await adminService.createCommissionRule({
        scope,
        ...(scope === "INDUSTRY" ? { industryCode } : {}),
        ...(scope === "MERCHANT" || scope === "BRANCH_OVERRIDE"
          ? { merchantId: merchantId.trim() }
          : {}),
        ...(scope === "BRANCH_OVERRIDE" ? { branchId: branchId.trim() } : {}),
        ...(providerCode ? { providerCode } : {}),
        feeType,
        platformPercentageBps: Number.parseInt(platformPctBps, 10) || 0,
        platformFixedSantim: platformFixedSantim.trim() || "0",
        providerPercentageBps: Number.parseInt(providerPctBps, 10) || 0,
        providerFixedSantim: providerFixedSantim.trim() || "0",
        minTotalFeeSantim: minTotalFeeSantim.trim() || "0",
        maxTotalFeeSantim: maxTotalFeeSantim.trim() ? maxTotalFeeSantim.trim() : null,
      });
      setCreateOpen(false);
      await loadRules();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to create commission rule."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-bold text-[#0B2239]">
            Pricing Hierarchy: BRANCH_OVERRIDE → MERCHANT → INDUSTRY → GLOBAL
          </h2>
          <p className="text-xs text-slate-500">
            All platform and provider fees are charged to the customer on top of eligible order proceeds.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#0B2239] shadow-xs hover:bg-[#D97706] hover:text-white sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          New Commission Rule
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadRules} />}

      {loading ? (
        <LoadingState message="Loading commission pricing rules..." />
      ) : rules.length === 0 ? (
        <EmptyState
          title="No commission rules defined"
          description="Create a GLOBAL, INDUSTRY, MERCHANT, or BRANCH_OVERRIDE pricing rule."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {/* Mobile stacked cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {rules.map((r) => (
              <div key={r.id} className="space-y-2.5 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-[#0B2239]">{r.scope}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {r.branch
                        ? `${r.merchant?.displayName} / ${r.branch.name}`
                        : r.merchant
                          ? r.merchant.displayName
                          : r.industry
                            ? r.industry.name
                            : "Platform Global Default"}
                    </p>
                  </div>
                  <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} />
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 tabular-nums">
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Platform Fee</p>
                    <p className="font-semibold text-slate-800">
                      {formatBps(r.platformPercentageBps)} +{" "}
                      {formatEtbFromSantim(r.platformFixedSantim)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Provider Fee</p>
                    <p className="font-semibold text-slate-700">
                      {formatBps(r.providerPercentageBps)} +{" "}
                      {formatEtbFromSantim(r.providerFixedSantim)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Provider</p>
                    <p className="text-slate-700">
                      {r.provider?.name ?? "All Digital Providers"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Type / Cap</p>
                    <p className="font-mono text-[11px] text-slate-700">
                      {r.feeType} ({formatEtbFromSantim(r.minTotalFeeSantim)} /{" "}
                      {r.maxTotalFeeSantim ? formatEtbFromSantim(r.maxTotalFeeSantim) : "No cap"})
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] text-slate-400">
                    {formatDateTime(r.createdAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleActive(r)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Power className="h-3.5 w-3.5" />
                    {r.isActive ? "Disable" : "Enable"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Scope & Target</th>
                  <th className="px-4 py-3 font-semibold">Provider</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 text-right font-semibold">Platform Fee</th>
                  <th className="px-4 py-3 text-right font-semibold">Provider Fee</th>
                  <th className="px-4 py-3 text-right font-semibold">Min / Max Cap</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {rules.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0B2239]">{r.scope}</p>
                      <p className="text-[11px] text-slate-500">
                        {r.branch
                          ? `${r.merchant?.displayName} / ${r.branch.name}`
                          : r.merchant
                            ? r.merchant.displayName
                            : r.industry
                              ? r.industry.name
                              : "Platform Global Default"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {r.provider?.name ?? "All Digital Providers"}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                      {r.feeType}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-800">
                      {formatBps(r.platformPercentageBps)} +{" "}
                      {formatEtbFromSantim(r.platformFixedSantim)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {formatBps(r.providerPercentageBps)} +{" "}
                      {formatEtbFromSantim(r.providerFixedSantim)}
                    </td>
                    <td className="px-4 py-3 text-right text-[11px] text-slate-600">
                      {formatEtbFromSantim(r.minTotalFeeSantim)} /{" "}
                      {r.maxTotalFeeSantim ? formatEtbFromSantim(r.maxTotalFeeSantim) : "No cap"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} />
                      <p className="mt-1 text-[10px] text-slate-400">
                        {formatDateTime(r.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleActive(r)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Power className="h-3.5 w-3.5" />
                        {r.isActive ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ModalDrawer
        open={createOpen}
        title="Create Commission Rule"
        subtitle="Values in santim (100 santim = 1.00 ETB) and basis points (100 bps = 1.00%)."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700">Tier Scope</label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as CommissionTierScope)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-[#0B2239]"
            >
              <option value="GLOBAL">GLOBAL</option>
              <option value="INDUSTRY">INDUSTRY</option>
              <option value="MERCHANT">MERCHANT</option>
              <option value="BRANCH_OVERRIDE">BRANCH_OVERRIDE</option>
            </select>
          </div>

          {scope === "INDUSTRY" && (
            <div>
              <label className="block font-semibold text-slate-700">Industry</label>
              <select
                value={industryCode}
                onChange={(e) => setIndustryCode(e.target.value as IndustryCode)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
              >
                <option value="RESTAURANT_CAFE">RESTAURANT_CAFE</option>
                <option value="HOSPITAL_CLINIC">HOSPITAL_CLINIC</option>
                <option value="PHARMACY">PHARMACY</option>
                <option value="SCHOOL_COLLEGE">SCHOOL_COLLEGE</option>
                <option value="RETAIL_MINIMARKET">RETAIL_MINIMARKET</option>
              </select>
            </div>
          )}

          {(scope === "MERCHANT" || scope === "BRANCH_OVERRIDE") && (
            <div>
              <label className="block font-semibold text-slate-700">Merchant ID</label>
              <input
                type="text"
                required
                value={merchantId}
                onChange={(e) => setMerchantId(e.target.value)}
                placeholder="Enter merchant ID"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
              />
            </div>
          )}

          {scope === "BRANCH_OVERRIDE" && (
            <div>
              <label className="block font-semibold text-slate-700">Branch ID</label>
              <input
                type="text"
                required
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                placeholder="Enter branch ID"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700">Provider (Optional)</label>
              <select
                value={providerCode}
                onChange={(e) => setProviderCode(e.target.value as ProviderCode | "")}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
              >
                <option value="">All Digital Providers</option>
                <option value="TELEBIRR">TELEBIRR</option>
                <option value="CBE_BIRR">CBE_BIRR</option>
                <option value="MPESA">MPESA</option>
                <option value="AWASH">AWASH</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Fee Type</label>
              <select
                value={feeType}
                onChange={(e) => setFeeType(e.target.value as CommissionFeeType)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
              >
                <option value="HYBRID">HYBRID</option>
                <option value="PERCENTAGE">PERCENTAGE</option>
                <option value="FIXED">FIXED</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700">
                Platform % (bps)
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                value={platformPctBps}
                onChange={(e) => setPlatformPctBps(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                Platform Fixed (santim)
              </label>
              <input
                type="text"
                pattern="\d+"
                value={platformFixedSantim}
                onChange={(e) => setPlatformFixedSantim(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                Provider % (bps)
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                value={providerPctBps}
                onChange={(e) => setProviderPctBps(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                Provider Fixed (santim)
              </label>
              <input
                type="text"
                pattern="\d+"
                value={providerFixedSantim}
                onChange={(e) => setProviderFixedSantim(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                Min Total Fee (santim)
              </label>
              <input
                type="text"
                pattern="\d+"
                value={minTotalFeeSantim}
                onChange={(e) => setMinTotalFeeSantim(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                Max Total Fee (santim, optional)
              </label>
              <input
                type="text"
                pattern="\d*"
                value={maxTotalFeeSantim}
                onChange={(e) => setMaxTotalFeeSantim(e.target.value)}
                placeholder="Empty = no cap"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-[#0B2239] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#13314F] disabled:opacity-60"
          >
            {saving ? "Saving Rule..." : "Save Commission Rule"}
          </button>
        </form>
      </ModalDrawer>
    </div>
  );
}
