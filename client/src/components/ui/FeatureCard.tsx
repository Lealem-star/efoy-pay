import type { ReactNode } from "react";

interface FeatureCardProps {
  icon: ReactNode;
  title: string;
  description: string;
}

export function FeatureCard({ icon, title, description }: FeatureCardProps) {
  return (
    <article className="rounded-xl border border-[#E2E8F0] bg-white p-6 transition hover:border-[#101D2C]/25">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#101D2C] text-[#F2A900]">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-bold text-[#101D2C]">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{description}</p>
    </article>
  );
}
