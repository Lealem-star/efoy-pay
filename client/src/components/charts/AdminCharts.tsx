import { useState } from "react";
import type { OverviewStatusDist, OverviewTrendPoint } from "../../types/admin";
import { formatEtbFromSantim, formatNumber } from "../../utils/format";
import { EmptyState } from "../ui/DataState";

export function VolumeTrendChart({ data }: { data: OverviewTrendPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <EmptyState
        title="No successful transactions in range"
        description="Daily volume bars will populate automatically as verified transactions settle."
      />
    );
  }

  const volumes = data.map((d) => Number(BigInt(d.volumeSantim)) / 100);
  const maxVal = Math.max(...volumes, 1);

  const width = 620;
  const height = 220;
  const padX = 48;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padX - 16;
  const plotH = height - padTop - padBottom;
  const barStep = plotW / data.length;
  const barW = Math.min(34, Math.max(8, barStep * 0.56));

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="relative">
      {hovered && (
        <div className="mb-2 flex items-center justify-between rounded-lg bg-[#0B2239]/5 px-3 py-1.5 text-xs">
          <span className="font-semibold text-[#0B2239]">{hovered.date}</span>
          <span className="tabular-nums font-semibold text-[#0B2239]">
            {formatEtbFromSantim(hovered.volumeSantim)} ({hovered.transactionCount} tx)
          </span>
        </div>
      )}
      <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full overflow-visible">
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          const labelVal = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padX}
                x2={width - 16}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px]"
              >
                {labelVal >= 1000 ? `${(labelVal / 1000).toFixed(1)}k` : labelVal}
              </text>
            </g>
          );
        })}

        {data.map((pt, idx) => {
          const val = volumes[idx];
          const barH = Math.max(val > 0 ? 3 : 0, (val / maxVal) * plotH);
          const x = padX + idx * barStep + (barStep - barW) / 2;
          const y = padTop + plotH - barH;
          const isHovered = hoveredIdx === idx;
          const showLabel =
            data.length <= 10 || idx === 0 || idx === data.length - 1 || idx % Math.ceil(data.length / 6) === 0;

          return (
            <g
              key={pt.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={4}
                fill={isHovered ? "#F59E0B" : "#0B2239"}
              />
              {showLabel && (
                <text
                  x={x + barW / 2}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px]"
                >
                  {pt.date.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function RevenueTrendChart({ data }: { data: OverviewTrendPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <EmptyState
        title="No commission revenue in range"
        description="Commission revenue reflects customer-paid platform fees posted to the ledger."
      />
    );
  }

  const values = data.map((d) => Number(BigInt(d.revenueSantim)) / 100);
  const maxVal = Math.max(...values, 1);

  const width = 620;
  const height = 220;
  const padX = 48;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padX - 16;
  const plotH = height - padTop - padBottom;

  const coords = data.map((_, idx) => {
    const x =
      data.length === 1
        ? padX + plotW / 2
        : padX + (idx / (data.length - 1)) * plotW;
    const y = padTop + plotH - (values[idx] / maxVal) * plotH;
    return { x, y };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaPath =
    coords.length > 0
      ? `M ${coords[0].x},${padTop + plotH} ` +
        coords.map((c) => `L ${c.x},${c.y}`).join(" ") +
        ` L ${coords[coords.length - 1].x},${padTop + plotH} Z`
      : "";

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="relative">
      {hovered && (
        <div className="mb-2 flex items-center justify-between rounded-lg bg-amber-50 px-3 py-1.5 text-xs">
          <span className="font-semibold text-amber-900">{hovered.date}</span>
          <span className="tabular-nums font-semibold text-[#D97706]">
            {formatEtbFromSantim(hovered.revenueSantim)}
          </span>
        </div>
      )}
      <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full overflow-visible">
        <defs>
          <linearGradient id="efoyGoldArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          const labelVal = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padX}
                x2={width - 16}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px]"
              >
                {labelVal >= 1000 ? `${(labelVal / 1000).toFixed(1)}k` : labelVal}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#efoyGoldArea)" />}
        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke="#D97706"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={polyline}
          />
        )}

        {coords.map((c, idx) => {
          const pt = data[idx];
          const showLabel =
            data.length <= 10 || idx === 0 || idx === data.length - 1 || idx % Math.ceil(data.length / 6) === 0;
          return (
            <g
              key={pt.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={c.x}
                cy={c.y}
                r={hoveredIdx === idx ? 5.5 : 3.5}
                fill="#F59E0B"
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
              {showLabel && (
                <text
                  x={c.x}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px]"
                >
                  {pt.date.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const STATUS_COLORS: Record<string, string> = {
  SUCCESSFUL: "#10B981",
  PENDING: "#F59E0B",
  AWAITING_CUSTOMER_AUTHORIZATION: "#FBBF24",
  PROCESSING: "#0EA5E9",
  FAILED: "#EF4444",
  EXPIRED: "#94A3B8",
  CANCELLED: "#64748B",
  UNKNOWN_RECONCILIATION_REQUIRED: "#EA580C",
};

export function PaymentStatusDistributionChart({
  items,
}: {
  items: OverviewStatusDist[];
}) {
  const totalCount = items.reduce((acc, i) => acc + i.count, 0);

  if (totalCount === 0) {
    return (
      <EmptyState
        title="No payment attempts recorded"
        description="Status breakdown appears once digital or cash payment attempts are initiated."
      />
    );
  }

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative flex shrink-0 items-center justify-center">
        <svg viewBox="0 0 148 148" className="h-36 w-36 -rotate-90">
          {items.map((item) => {
            const fraction = item.count / totalCount;
            const dash = fraction * circumference;
            const strokeDasharray = `${dash} ${circumference - dash}`;
            const strokeDashoffset = -offset;
            offset += dash;
            return (
              <circle
                key={item.status}
                cx="74"
                cy="74"
                r={radius}
                fill="transparent"
                stroke={STATUS_COLORS[item.status] ?? "#0B2239"}
                strokeWidth="18"
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
              />
            );
          })}
        </svg>
        <div className="absolute text-center">
          <p className="text-xl font-bold text-[#0B2239] tabular-nums">
            {formatNumber(totalCount)}
          </p>
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
            Attempts
          </p>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {items.map((item) => {
          const pct = Math.round((item.count / totalCount) * 100);
          return (
            <div
              key={item.status}
              className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-1.5 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: STATUS_COLORS[item.status] ?? "#0B2239" }}
                />
                <span className="truncate font-medium text-slate-700">
                  {item.status.replace(/_/g, " ")}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0 tabular-nums">
                <span className="font-semibold text-[#0B2239]">
                  {item.count} ({pct}%)
                </span>
                <span className="hidden text-slate-500 sm:inline">
                  {formatEtbFromSantim(item.volumeSantim)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
