import { useState } from "react";
import { useLanguage } from "../../i18n/LanguageProvider";
import {
  EfoyMobileScreen,
  type MobileScreenId,
} from "../mobile-showcase/EfoyMobileScreens";
import { PhoneFrame } from "../mobile-showcase/PhoneFrame";
import { SectionHeading } from "../ui/SectionHeading";

const DARK_SCREENS = new Set<MobileScreenId>([
  "paymentRequest",
  "paymentSuccess",
]);

export function HowItWorks() {
  const { t } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);

  const steps = t.howItWorks.steps;
  const currentStep = steps[activeIndex] ?? steps[0];

  return (
    <section
      id="how-it-works"
      className="border-y border-[#E2E8F0] bg-white py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t.howItWorks.eyebrow}
          heading={t.howItWorks.heading}
          subheading={t.howItWorks.subheading}
          centered
        />

        <div className="mt-14 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Interactive 5-Step List */}
          <ol className="min-w-0 space-y-3.5 lg:col-span-7">
            {steps.map((step, idx) => {
              const selected = idx === activeIndex;
              return (
                <li key={step.step}>
                  <button
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition ${
                      selected
                        ? "border-[#101D2C] bg-[#F5F7FA] shadow-sm"
                        : "border-[#E2E8F0] bg-white hover:border-[#101D2C]/35"
                    }`}
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 font-mono text-sm font-bold ${
                        selected
                          ? "border-[#F2A900] bg-[#101D2C] text-[#F2A900]"
                          : "border-[#E2E8F0] bg-[#F5F7FA] text-[#101D2C]"
                      }`}
                    >
                      {step.step}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#101D2C] sm:text-base">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#64748B] sm:text-sm">
                        {step.description}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Synchronized Live Mobile App Preview */}
          <div className="min-w-0 flex flex-col items-center lg:col-span-5">
            <PhoneFrame
              variant="showcase"
              darkScreen={DARK_SCREENS.has(currentStep.screen)}
            >
              <EfoyMobileScreen screen={currentStep.screen} />
            </PhoneFrame>
            <p className="mt-3 text-center text-xs font-bold text-[#101D2C]">
              Step {currentStep.step} — {currentStep.title}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
