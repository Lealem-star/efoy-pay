import {
  CheckCircle2,
  Database,
  FileCheck2,
  KeyRound,
  Lock,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { useLanguage } from "../../i18n/LanguageProvider";
import { SectionHeading } from "../ui/SectionHeading";

const SECURITY_ICONS = [
  <ShieldCheck key="pa" className="h-5 w-5" />,
  <KeyRound key="zp" className="h-5 w-5" />,
  <CheckCircle2 key="vs" className="h-5 w-5" />,
  <Lock key="mc" className="h-5 w-5" />,
  <FileCheck2 key="tr" className="h-5 w-5" />,
  <Database key="cp" className="h-5 w-5" />,
  <Scale key="fd" className="h-5 w-5" />,
];

export function SecuritySection() {
  const { t } = useLanguage();

  return (
    <section className="bg-[#101D2C] py-16 text-white sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t.security.eyebrow}
          heading={t.security.heading}
          subheading={t.security.subheading}
          dark
        />

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {t.security.items.map((item, idx) => (
            <article
              key={item.title}
              className="rounded-xl border border-white/12 bg-white/5 p-6"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F2A900] text-[#101D2C]">
                {SECURITY_ICONS[idx]}
              </div>
              <h3 className="mt-4 text-sm font-bold text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {item.text}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
