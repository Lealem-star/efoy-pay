import type { ReactNode } from "react";
import { siteConfig } from "../../config/site";

export type StoreBadgeAppearance = "dark" | "light";
export type StoreBadgeSize = "xs" | "sm" | "md";

interface AppStoreBadgesProps {
  appearance?: StoreBadgeAppearance;
  size?: StoreBadgeSize;
  onUnavailableClick?: (store: "appStore" | "playStore") => void;
  showDirectDownload?: boolean;
  showStatusBadge?: boolean;
  comingSoonLabel?: string;
  className?: string;
}

function AppleLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.79-.96 2.84 1.04.08 2.08-.52 2.72-1.3z" />
    </svg>
  );
}

function GooglePlayLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="#00D2FF"
        d="M3.61 1.814L13.793 12 3.61 22.186a1.75 1.75 0 0 1-.46-1.19V3.004c0-.465.174-.888.46-1.19z"
      />
      <path
        fill="#00F076"
        d="M17.213 8.58l-3.42 3.42L3.61 1.814c.385-.404.996-.515 1.544-.195l12.059 6.961z"
      />
      <path
        fill="#FF3A44"
        d="M17.213 15.42L5.154 22.381c-.548.32-1.159.209-1.544-.195L13.793 12l3.42 3.42z"
      />
      <path
        fill="#FFC900"
        d="M20.89 10.71c.97.56.97 2.02 0 2.58l-3.677 2.13L13.793 12l3.42-3.42 3.677 2.13z"
      />
    </svg>
  );
}

function DirectDownloadLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H5zm8 4v5.586l2.293-2.293 1.414 1.414L12 16.414l-4.707-4.707 1.414-1.414L11 12.586V7h2z" />
    </svg>
  );
}

export function AppStoreBadges({
  appearance = "dark",
  size = "md",
  onUnavailableClick,
  showDirectDownload = true,
  showStatusBadge = false,
  comingSoonLabel = "Soon",
  className = "",
}: AppStoreBadgesProps) {
  const isDark = appearance === "dark";
  const isXs = size === "xs";
  const isSm = size === "sm";

  const badgeSurface = isDark
    ? "bg-[#0B0F17] text-white border border-white/20 hover:bg-[#161E2E] hover:border-white/35 shadow-sm"
    : "bg-white text-[#111827] border border-[#1E293B]/25 hover:border-[#111827] hover:bg-[#F8FAFC] shadow-xs";

  const subtitleClass = isDark
    ? isXs
      ? "text-[7.5px] font-medium leading-none text-slate-300"
      : isSm
        ? "text-[9px] font-medium leading-none text-slate-300"
        : "text-[10px] font-medium leading-none text-slate-300"
    : isXs
      ? "text-[7.5px] font-medium leading-none text-[#475569]"
      : isSm
        ? "text-[9px] font-medium leading-none text-[#475569]"
        : "text-[10px] font-medium leading-none text-[#475569]";

  const titleClass = isXs
    ? "mt-0.5 text-[11px] font-bold leading-none tracking-tight"
    : isSm
      ? "mt-0.5 text-[14px] font-bold leading-tight tracking-tight"
      : "mt-0.5 text-[16px] font-bold leading-tight tracking-tight";

  const paddingClass = isXs
    ? "px-2.5 py-1.5 rounded-lg"
    : isSm
      ? "px-3.5 py-2 rounded-[10px] min-w-[144px]"
      : "px-4 py-2.5 rounded-xl min-w-[164px]";

  const iconClass = isXs
    ? "h-4 w-4 shrink-0"
    : isSm
      ? "h-5 w-5 shrink-0"
      : "h-6 w-6 shrink-0";

  const statusPillClass = isDark
    ? "ml-auto rounded bg-white/12 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#F2A900]"
    : "ml-auto rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-600";

  const renderBadge = ({
    key,
    href,
    store,
    icon,
    eyebrow,
    label,
  }: {
    key: string;
    href: string;
    store: "appStore" | "playStore";
    icon: ReactNode;
    eyebrow: string;
    label: string;
  }) => {
    const inner = (
      <>
        {icon}
        <span className="flex flex-col text-left">
          <span className={subtitleClass}>{eyebrow}</span>
          <span className={titleClass}>{label}</span>
        </span>
        {showStatusBadge && !href && (
          <span className={statusPillClass}>{comingSoonLabel}</span>
        )}
      </>
    );

    const baseClasses = `inline-flex items-center gap-2.5 transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2A900] focus-visible:ring-offset-2 ${paddingClass} ${badgeSurface}`;

    if (href) {
      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={baseClasses}
        >
          {inner}
        </a>
      );
    }

    return (
      <button
        key={key}
        type="button"
        onClick={() => onUnavailableClick?.(store)}
        className={baseClasses}
      >
        {inner}
      </button>
    );
  };

  return (
    <div className={`flex flex-wrap items-center ${isXs ? "gap-2" : "gap-3"} ${className}`}>
      {renderBadge({
        key: "app-store",
        href: siteConfig.appStoreUrl,
        store: "appStore",
        icon: <AppleLogo className={iconClass} />,
        eyebrow: "Download on the",
        label: "App Store",
      })}

      {renderBadge({
        key: "play-store",
        href: siteConfig.googlePlayUrl,
        store: "playStore",
        icon: <GooglePlayLogo className={iconClass} />,
        eyebrow: "Get it on",
        label: "Play Store",
      })}

      {showDirectDownload && siteConfig.androidDownloadUrl && (
        <a
          href={siteConfig.androidDownloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-2.5 transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2A900] focus-visible:ring-offset-2 ${paddingClass} ${badgeSurface}`}
        >
          <DirectDownloadLogo className={iconClass} />
          <span className="flex flex-col text-left">
            <span className={subtitleClass}>Get for FREE</span>
            <span className={titleClass}>Download</span>
          </span>
        </a>
      )}
    </div>
  );
}
