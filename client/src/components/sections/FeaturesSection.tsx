import {
  Activity,
  CreditCard,
  Landmark,
  Receipt,
  Send,
  Users,
} from "lucide-react";
import { useLanguage } from "../../i18n/LanguageProvider";
import { FeatureCard } from "../ui/FeatureCard";
import { SectionHeading } from "../ui/SectionHeading";

const FEATURE_ICONS = [
  <Send key="req" className="h-5 w-5" />,
  <CreditCard key="mpm" className="h-5 w-5" />,
  <Activity key="tm" className="h-5 w-5" />,
  <Users key="cm" className="h-5 w-5" />,
  <Landmark key="st" className="h-5 w-5" />,
  <Receipt key="dr" className="h-5 w-5" />,
];

export function FeaturesSection() {
  const { t } = useLanguage();

  return (
    <section id="features" className="bg-[#F5F7FA] py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t.features.eyebrow}
          heading={t.features.heading}
          subheading={t.features.subheading}
          centered
        />

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {t.features.cards.map((card, idx) => (
            <FeatureCard
              key={card.title}
              icon={FEATURE_ICONS[idx]}
              title={card.title}
              description={card.description}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
