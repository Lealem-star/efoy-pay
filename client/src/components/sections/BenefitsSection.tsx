import { CheckCircle2, ShieldCheck } from "lucide-react";
import { useLanguage } from "../../i18n/LanguageProvider";
import { SectionHeading } from "../ui/SectionHeading";

export function BenefitsSection() {
  const { t } = useLanguage();

  return (
    <section className="border-t border-[#E2E8F0] bg-white py-16 sm:py-24">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-7">
          <SectionHeading
            eyebrow={t.benefits.eyebrow}
            heading={t.benefits.heading}
          />

          <ul className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {t.benefits.list.map((benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] px-4 py-3.5 text-sm font-medium text-[#17202A]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F2A900]" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#101D2C] p-6 text-white sm:p-8">
            <div className="flex items-center gap-2.5 text-[#F2A900]">
              <ShieldCheck className="h-5 w-5" />
              <h3 className="text-sm font-bold uppercase tracking-wider">
                {t.benefits.previewTitle}
              </h3>
            </div>

            <div className="mt-6 space-y-3.5">
              {t.benefits.previewItems.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-4 rounded-xl border border-white/12 bg-white/6 px-4 py-3.5 text-xs sm:text-sm"
                >
                  <span className="text-slate-300">{row.label}</span>
                  <span className="font-bold text-[#F2A900] text-right">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
