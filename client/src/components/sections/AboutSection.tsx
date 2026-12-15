import { Compass, Eye, Shield } from "lucide-react";
import { useLanguage } from "../../i18n/LanguageProvider";
import { SectionHeading } from "../ui/SectionHeading";

const PILLAR_ICONS = [
  <Compass key="m" className="h-5 w-5" />,
  <Eye key="v" className="h-5 w-5" />,
  <Shield key="c" className="h-5 w-5" />,
];

export function AboutSection() {
  const { t } = useLanguage();

  return (
    <section id="about" className="bg-[#F5F7FA] py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={t.about.eyebrow}
              heading={t.about.heading}
              subheading={t.about.intro}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 lg:col-span-7">
            {t.about.pillars.map((pillar, idx) => (
              <article
                key={pillar.label}
                className="rounded-xl border border-[#E2E8F0] bg-white p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#101D2C] text-[#F2A900]">
                  {PILLAR_ICONS[idx]}
                </div>
                <h3 className="mt-4 text-sm font-bold text-[#101D2C]">
                  {pillar.label}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  {pillar.text}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
