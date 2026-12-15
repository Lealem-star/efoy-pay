import type { ReactNode } from "react";

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: ReactNode;
  accent?: "navy" | "gold" | "emerald" | "slate";
}

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  accent = "navy",
}: StatCardProps) {
  const iconStyle = {
    navy: "bg-[#0B2239]/10 text-[#0B2239]",
    gold: "bg-[#F59E0B]/15 text-[#D97706]",
    emerald: "bg-emerald-50 text-emerald-700",
    slate: "bg-slate-100 text-slate-700",
  }[accent];

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:border-slate-300">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-[#0B2239] tabular-nums">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 truncate text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconStyle}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
