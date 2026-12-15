import { useState } from "react";
import { useLanguage } from "../../i18n/LanguageProvider";
import { FAQItem } from "../ui/FAQItem";
import { SectionHeading } from "../ui/SectionHeading";

export function FAQSection() {
  const { t } = useLanguage();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="bg-[#F5F7FA] py-16 sm:py-24">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t.faq.eyebrow}
          heading={t.faq.heading}
          centered
        />

        <div className="mt-12 space-y-3">
          {t.faq.items.map((item, idx) => (
            <FAQItem
              key={item.q}
              question={item.q}
              answer={item.a}
              isOpen={openIndex === idx}
              onToggle={() => setOpenIndex(openIndex === idx ? null : idx)}
              panelId={`faq-panel-${idx}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
