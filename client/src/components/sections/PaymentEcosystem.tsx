import { Building2, CreditCard, Smartphone, Wallet } from "lucide-react";
import { useLanguage } from "../../i18n/LanguageProvider";
import { SectionHeading } from "../ui/SectionHeading";

const CHANNEL_ICONS = [
  <Smartphone key="tb" className="h-5 w-5" />,
  <Building2 key="cbe" className="h-5 w-5" />,
  <Wallet key="mp" className="h-5 w-5" />,
  <CreditCard key="bc" className="h-5 w-5" />,
];

export function PaymentEcosystem() {
  const { t } = useLanguage();

  return (
    <section className="border-b border-[#E2E8F0] bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t.ecosystem.eyebrow}
          heading={t.ecosystem.heading}
          subheading={t.ecosystem.description}
          centered
        />

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {t.ecosystem.channels.map((ch, idx) => (
            <article
              key={ch.name}
              className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F5F7FA]/60 p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#101D2C] text-[#F2A900]">
                    {CHANNEL_ICONS[idx]}
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    {ch.category}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-[#101D2C]">{ch.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  {ch.description}
                </p>
              </div>
              <div className="mt-5 border-t border-[#E2E8F0] pt-3">
                <span className="inline-block rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-[#9c6b00] border border-amber-200/70">
                  {ch.status}
                </span>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-8 text-center text-xs text-[#64748B]">
          {t.ecosystem.footnote}
        </p>
      </div>
    </section>
  );
}
