import educationImg from "../../assets/images/industry-education.jpg";
import healthcareImg from "../../assets/images/industry-healthcare.jpg";
import restaurantsImg from "../../assets/images/industry-restaurants.jpg";
import retailImg from "../../assets/images/industry-retail.jpg";
import { useLanguage } from "../../i18n/LanguageProvider";
import { IndustryCard } from "../ui/IndustryCard";
import { SectionHeading } from "../ui/SectionHeading";

const INDUSTRY_IMAGES = [
  restaurantsImg,
  healthcareImg,
  educationImg,
  retailImg,
];

export function IndustrySolutions() {
  const { t } = useLanguage();

  return (
    <section
      id="solutions"
      className="border-y border-[#E2E8F0] bg-white py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t.industries.eyebrow}
          heading={t.industries.heading}
          subheading={t.industries.subheading}
        />

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {t.industries.cards.map((card, idx) => (
            <IndustryCard
              key={card.title}
              imageSrc={INDUSTRY_IMAGES[idx]}
              imageAlt={card.title}
              tag={card.tag}
              title={card.title}
              description={card.description}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
