const STYLE_MAP: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  SUCCESSFUL: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  RECONCILED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  SENT: "bg-emerald-50 text-emerald-700 border-emerald-200",

  PENDING_REVIEW: "bg-amber-50 text-amber-800 border-amber-200",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  AWAITING_PAYMENT: "bg-amber-50 text-amber-800 border-amber-200",
  AWAITING_CUSTOMER_AUTHORIZATION: "bg-amber-50 text-amber-800 border-amber-200",
  OPEN: "bg-amber-50 text-amber-800 border-amber-200",
  PROCESSING: "bg-sky-50 text-sky-700 border-sky-200",
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  QUEUED: "bg-slate-100 text-slate-700 border-slate-200",

  SUSPENDED: "bg-rose-50 text-rose-700 border-rose-200",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  DISCREPANCY: "bg-rose-50 text-rose-700 border-rose-200",
  UNKNOWN_RECONCILIATION_REQUIRED: "bg-orange-50 text-orange-800 border-orange-200",
  INACTIVE: "bg-slate-100 text-slate-600 border-slate-200",
  EXPIRED: "bg-slate-100 text-slate-600 border-slate-200",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200",
};

export function StatusBadge({ status }: { status: string }) {
  const cls =
    STYLE_MAP[status] ?? "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${cls}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {status.replace(/_/g, " ")}
    </span>
  );
}
