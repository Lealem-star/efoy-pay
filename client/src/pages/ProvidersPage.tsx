import { Check, CreditCard, Minus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { adminService } from "../services/adminService";
import type { AdminPaymentProvider } from "../types/admin";
import {
  extractErrorMessage,
  formatEtbFromSantim,
  formatNumber,
} from "../utils/format";

function Flag({ supported }: { supported: boolean }) {
  return supported ? (
    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
      <Check className="h-3.5 w-3.5" /> Enabled
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-slate-400">
      <Minus className="h-3.5 w-3.5" /> Disabled
    </span>
  );
}

export function ProvidersPage() {
  const [providers, setProviders] = useState<AdminPaymentProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProviders = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await adminService.getPaymentProviders();
      setProviders(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load payment providers."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
        Manage payment channel capabilities, authorization readiness, and default timeout policies across the platform.
      </div>

      {error && <ErrorBanner message={error} onRetry={loadProviders} />}

      {loading ? (
        <LoadingState message="Loading payment provider capabilities..." />
      ) : providers.length === 0 ? (
        <EmptyState
          title="No payment providers available"
          description="Configured payment providers will appear here once enabled."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {providers.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B2239] text-[#F59E0B]">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B2239]">{p.name}</h3>
                    <p className="font-mono text-[11px] text-slate-500">{p.code}</p>
                  </div>
                </div>
                <StatusBadge status={p.isActive ? "ACTIVE" : "INACTIVE"} />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs tabular-nums">
                <div>
                  <p className="text-slate-400">Successful Volume</p>
                  <p className="font-bold text-[#0B2239]">
                    {formatEtbFromSantim(p.successfulVolumeSantim)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Attempts / Success</p>
                  <p className="font-bold text-[#0B2239]">
                    {formatNumber(p.totalAttempts)} / {formatNumber(p.successfulAttempts)}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Dynamic QR</span>
                  <Flag supported={p.supportsQr} />
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">USSD / Prompt Push</span>
                  <Flag supported={p.supportsUssdPush} />
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payout Rail</span>
                  <Flag supported={p.supportsPayout} />
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Automated Refund</span>
                  <Flag supported={p.supportsRefund} />
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1.5">
                  <span className="text-slate-500">Default Expiry</span>
                  <span className="font-mono font-semibold text-slate-700">
                    {p.defaultExpirySeconds}s
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
