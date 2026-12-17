import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "../../i18n/LanguageProvider";
import {
  EfoyMobileScreen,
  type MobileScreenId,
} from "../mobile-showcase/EfoyMobileScreens";
import { PhoneFrame } from "../mobile-showcase/PhoneFrame";
import { Button, LinkButton } from "../ui/Button";
import { SectionHeading } from "../ui/SectionHeading";

const DARK_SCREENS = new Set<MobileScreenId>([
  "paymentRequest",
  "paymentSuccess",
]);

export function MobilePosShowcase({
  onBecomeMerchantClick,
}: {
  onBecomeMerchantClick: () => void;
}) {
  const { t } = useLanguage();
  const [selectedId, setSelectedId] = useState<MobileScreenId>("posHome");

  const screens = t.mobileShowcase.screens;
  const activeScreen =
    screens.find((s) => s.id === selectedId) ?? screens[0];

  return (
    <section
      id="mobile-pos"
      className="border-b border-[#E2E8F0] bg-white py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t.mobileShowcase.eyebrow}
          heading={t.mobileShowcase.heading}
          subheading={t.mobileShowcase.subheading}
          centered
        />

        {/* Interactive 8-screen selector tabs */}
        <div className="mt-10 flex flex-nowrap gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:justify-center sm:overflow-visible sm:pb-0">
          {screens.map((item, idx) => {
            const active = item.id === activeScreen.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "border-[#101D2C] bg-[#101D2C] text-white shadow-sm"
                    : "border-[#E2E8F0] bg-[#F5F7FA] text-[#17202A] hover:border-[#101D2C]/40 hover:bg-white"
                }`}
              >
                <span
                  className={`font-mono text-[11px] font-bold ${
                    active ? "text-[#F2A900]" : "text-[#64748B]"
                  }`}
                >
                  0{idx + 1}
                </span>
                <span>{item.title}</span>
              </button>
            );
          })}
        </div>

        {/* Large Phone Mockup + Explanatory Details */}
        <div className="mt-12 grid grid-cols-1 items-center gap-10 rounded-3xl border border-[#E2E8F0] bg-[#F5F7FA] p-6 sm:p-10 lg:grid-cols-12">
          <div className="min-w-0 flex justify-center lg:col-span-5">
            <PhoneFrame
              variant="showcase"
              darkScreen={DARK_SCREENS.has(activeScreen.id)}
            >
              <EfoyMobileScreen screen={activeScreen.id} />
            </PhoneFrame>
          </div>

          <div className="min-w-0 lg:col-span-7">
            <span className="inline-block rounded-full bg-[#101D2C] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F2A900]">
              {activeScreen.tag}
            </span>

            <h3 className="mt-4 text-2xl font-extrabold text-[#101D2C] sm:text-3xl">
              {activeScreen.title}
            </h3>

            <p className="mt-3 text-base leading-relaxed text-[#64748B]">
              {activeScreen.description}
            </p>

            <ul className="mt-6 space-y-3">
              {activeScreen.points.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm font-medium text-[#17202A]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={onBecomeMerchantClick}
              >
                {t.hero.primaryCta}
                <ArrowRight className="h-4 w-4" />
              </Button>
              <LinkButton to="#app-gallery" variant="ghost" size="lg">
                {t.appGallery.eyebrow}
              </LinkButton>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
