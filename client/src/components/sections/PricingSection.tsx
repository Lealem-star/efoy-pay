import { CheckCircle2, Info, Sparkles } from "lucide-react";
import { useLanguage } from "../../i18n/LanguageProvider";
import { SectionHeading } from "../ui/SectionHeading";

export function PricingSection() {
  const { t } = useLanguage();

  return (
    <section
      id="pricing"
      className="border-t border-[#E2E8F0] bg-[#F5F7FA] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t.pricing.eyebrow}
          heading={t.pricing.heading}
          subheading={t.pricing.subheading}
          centered
        />

        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: Standard 1% Example + Included Capabilities */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border-2 border-[#101D2C] bg-white p-6 sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2A900]/15 px-3 py-1 text-xs font-bold text-[#9c6b00]">
                  <Info className="h-3.5 w-3.5" />
                  {t.pricing.exampleLabel}
                </span>
                <span className="text-xl font-extrabold text-[#101D2C] tabular-nums sm:text-2xl">
                  {t.pricing.rateBadge}
                </span>
              </div>

              <div className="mt-6 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0] text-sm">
                {t.pricing.exampleRows.map((row, idx) => {
                  const isLast = idx === t.pricing.exampleRows.length - 1;
                  const isTotal = idx === 2;
                  return (
                    <div
                      key={row.label}
                      className={`flex items-center justify-between py-3.5 ${
                        isLast || isTotal
                          ? "font-bold text-[#101D2C]"
                          : "text-[#64748B]"
                      }`}
                    >
                      <span>{row.label}</span>
                      <span
                        className={`tabular-nums ${
                          isLast
                            ? "text-emerald-700"
                            : isTotal
                              ? "text-[#101D2C]"
                              : ""
                        }`}
                      >
                        {row.value}
                      </span>
                    </div>
                  );
                })}
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[#64748B]">
                {t.pricing.exampleNote}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#101D2C]">
                <Sparkles className="h-4 w-4 text-[#F2A900]" />
                {t.pricing.benefitsTitle}
              </h3>
              <ul className="mt-4 space-y-3.5">
                {t.pricing.benefits.map((item) => (
                  <li key={item.title} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-xs font-bold text-[#101D2C]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                        {item.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right: 5 Flexible Commercial Tiers */}
          <div className="lg:col-span-7">
            <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-[#64748B]">
              {t.pricing.tiersTitle}
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {t.pricing.tiers.map((tier, index) => (
                <article
                  key={tier.name}
                  className={`flex flex-col justify-between rounded-xl border bg-white p-5 transition hover:border-[#101D2C]/40 ${
                    index === t.pricing.tiers.length - 1
                      ? "border-[#E2E8F0] sm:col-span-2"
                      : "border-[#E2E8F0]"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-[#101D2C]">
                        {tier.name}
                      </h4>
                      <span className="rounded-full bg-[#101D2C] px-2.5 py-0.5 text-[11px] font-bold text-[#F2A900]">
                        {tier.rate}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#64748B]">
                      {tier.text}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
