import type { ReactNode } from "react";

interface PhoneFrameProps {
  children: ReactNode;
  variant?: "hero-side" | "hero-center" | "showcase" | "gallery";
  darkScreen?: boolean;
  className?: string;
}

export function PhoneFrame({
  children,
  variant = "showcase",
  darkScreen = false,
  className = "",
}: PhoneFrameProps) {
  const sizeClasses = {
    "hero-side": "w-[205px] sm:w-[224px] rounded-[28px] p-[7px]",
    "hero-center": "w-[min(238px,76vw)] sm:w-[262px] rounded-[32px] p-[8px]",
    showcase: "w-[min(290px,84vw)] sm:w-[310px] rounded-[36px] p-[9px]",
    gallery: "w-[min(248px,74vw)] sm:w-[264px] rounded-[30px] p-[8px]",
  }[variant];

  const screenRadius = {
    "hero-side": "rounded-[22px]",
    "hero-center": "rounded-[25px]",
    showcase: "rounded-[28px]",
    gallery: "rounded-[23px]",
  }[variant];

  return (
    <div
      className={`relative select-none bg-[#0A131E] ring-1 ring-white/15 shadow-[0_24px_60px_-15px_rgba(16,29,44,0.45)] ${sizeClasses} ${className}`}
    >
      {/* Subtle metallic side buttons */}
      <div className="pointer-events-none absolute -right-[2px] top-20 h-9 w-[2px] rounded-r bg-slate-500/50" />
      <div className="pointer-events-none absolute -left-[2px] top-16 h-7 w-[2px] rounded-l bg-slate-500/50" />
      <div className="pointer-events-none absolute -left-[2px] top-26 h-10 w-[2px] rounded-l bg-slate-500/50" />

      {/* Inner Display */}
      <div
        className={`relative flex flex-col overflow-hidden ${screenRadius} ${
          darkScreen ? "bg-[#0F1B29] text-white" : "bg-[#F5F7FA] text-[#17202A]"
        }`}
      >
        {/* Status Bar + Camera Cutout */}
        <div
          className={`flex items-center justify-between px-4 pt-2 pb-1 text-[9px] font-semibold ${
            darkScreen ? "text-slate-300" : "text-[#17202A]"
          }`}
        >
          <span>12:14</span>
          <div className="h-2.5 w-12 rounded-full bg-[#0A131E] ring-1 ring-white/10" />
          <div className="flex items-center gap-1 text-[8px]">
            <span>4G</span>
            <span className="inline-block h-2 w-3.5 rounded-[2px] border border-current p-[1px]">
              <span className="block h-full w-3/4 bg-[#059669]" />
            </span>
          </div>
        </div>

        {/* Screen Body */}
        <div className="flex-1 overflow-hidden">{children}</div>

        {/* Android/Mobile Nav Indicator */}
        <div
          className={`flex items-center justify-center py-1.5 ${
            darkScreen ? "bg-[#0F1B29]" : "bg-white/90"
          }`}
        >
          <span
            className={`h-1 w-16 rounded-full ${
              darkScreen ? "bg-white/25" : "bg-slate-300"
            }`}
          />
        </div>
      </div>
    </div>
  );
}
