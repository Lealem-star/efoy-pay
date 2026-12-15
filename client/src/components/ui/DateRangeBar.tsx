import { Calendar, RefreshCw } from "lucide-react";

interface DateRangeBarProps {
  from: string;
  to: string;
  onChange: (next: { from: string; to: string }) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export function DateRangeBar({
  from,
  to,
  onChange,
  onRefresh,
  isRefreshing = false,
}: DateRangeBarProps) {
  const today = isoDaysAgo(0);

  const presets = [
    { label: "Today", from: today, to: today },
    { label: "7D", from: isoDaysAgo(6), to: today },
    { label: "30D", from: isoDaysAgo(29), to: today },
    { label: "90D", from: isoDaysAgo(89), to: today },
    { label: "All Time", from: "", to: "" },
  ];

  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <div className="flex flex-wrap rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
        {presets.map((p) => {
          const active = from === p.from && to === p.to;
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => onChange({ from: p.from, to: p.to })}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-[#0B2239] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-xs max-w-full">
        <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <input
          type="date"
          aria-label="From date"
          value={from}
          onChange={(e) => onChange({ from: e.target.value, to })}
          className="min-w-0 bg-transparent text-xs text-slate-700 outline-none"
        />
        <span className="text-slate-400">to</span>
        <input
          type="date"
          aria-label="To date"
          value={to}
          onChange={(e) => onChange({ from, to: e.target.value })}
          className="min-w-0 bg-transparent text-xs text-slate-700 outline-none"
        />
      </div>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      )}
    </div>
  );
}
