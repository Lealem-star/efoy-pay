import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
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

export function AppGallerySection() {
  const { t } = useLanguage();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [focusedIndex, setFocusedIndex] = useState(2);

  const screens = t.mobileShowcase.screens;

  function scrollByCard(direction: -1 | 1) {
    const next = Math.min(
      screens.length - 1,
      Math.max(0, focusedIndex + direction)
    );
    setFocusedIndex(next);
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: direction * 290,
        behavior: "smooth",
      });
    }
  }

  return (
    <section id="app-gallery" className="bg-[#101D2C] py-16 text-white sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            eyebrow={t.appGallery.eyebrow}
            heading={t.appGallery.heading}
            subheading={t.appGallery.subheading}
            dark
          />

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label={t.appGallery.prevLabel}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-[#F2A900] hover:text-[#101D2C]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label={t.appGallery.nextLabel}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-[#F2A900] hover:text-[#101D2C]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Horizontal Navigable Smartphone Showcase */}
        <div
          ref={scrollRef}
          className="mt-12 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-6"
        >
          {screens.map((item, idx) => {
            const focused = idx === focusedIndex;
            return (
              <div
                key={item.id}
                onClick={() => setFocusedIndex(idx)}
                className={`snap-center shrink-0 cursor-pointer rounded-3xl border p-4 transition ${
                  focused
                    ? "border-[#F2A900] bg-white/10"
                    : "border-white/10 bg-white/[0.03] hover:border-white/30"
                }`}
              >
                <PhoneFrame
                  variant="gallery"
                  darkScreen={DARK_SCREENS.has(item.id)}
                >
                  <EfoyMobileScreen screen={item.id} compact />
                </PhoneFrame>
                <div className="mt-4 px-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#F2A900]">
                      0{idx + 1}
                    </span>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                      {item.tag}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-white">
                    {item.title}
                  </h3>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
