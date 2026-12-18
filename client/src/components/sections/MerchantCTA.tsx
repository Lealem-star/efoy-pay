import { useLanguage } from "../../i18n/LanguageProvider";
import { AppStoreBadges } from "../ui/AppStoreBadges";

export function MerchantCTA({
  onBecomeMerchantClick,
  onContactClick,
}: {
  onBecomeMerchantClick: () => void;
  onContactClick: () => void;
}) {
  const { t } = useLanguage();

  return (
    <section className="border-t border-[#E2E8F0] bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-8 rounded-2xl bg-[#101D2C] p-8 text-white sm:p-12 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {t.cta.headline}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              {t.cta.description}
            </p>
          </div>

          <div className="flex flex-col items-start gap-3.5 sm:items-end">
            <AppStoreBadges
              appearance="light"
              onUnavailableClick={() => onBecomeMerchantClick()}
            />

            <button
              type="button"
              onClick={onContactClick}
              className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {t.cta.secondary}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
