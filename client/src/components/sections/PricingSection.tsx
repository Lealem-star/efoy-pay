import { Info } from "lucide-react";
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
          {/* Illustrative Pricing Card */}
          <div className="rounded-2xl border-2 border-[#101D2C] bg-white p-6 sm:p-8 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2A900]/15 px-3 py-1 text-xs font-bold text-[#9c6b00]">
                <Info className="h-3.5 w-3.5" />
                {t.pricing.exampleLabel}
              </span>
              <span className="text-2xl font-extrabold text-[#101D2C] tabular-nums">
                1.5%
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
                      isLast || isTotal ? "font-bold text-[#101D2C]" : "text-[#64748B]"
                    }`}
                  >
                    <span>{row.label}</span>
                    <span
                      className={`tabular-nums ${
                        isLast ? "text-emerald-700" : isTotal ? "text-[#101D2C]" : ""
                      }`}
                    >
                      {row.value}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detailed breakdown */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7">
            {t.pricing.details.map((item) => (
              <article
                key={item.title}
                className="rounded-xl border border-[#E2E8F0] bg-white p-6"
              >
                <h3 className="text-sm font-bold text-[#101D2C]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  {item.text}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
