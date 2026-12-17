import { ArrowRight, Smartphone } from "lucide-react";
import { useLanguage } from "../../i18n/LanguageProvider";
import { EfoyMobileScreen } from "../mobile-showcase/EfoyMobileScreens";
import { PhoneFrame } from "../mobile-showcase/PhoneFrame";
import { Button, LinkButton } from "../ui/Button";

export function HeroSection({
  onBecomeMerchantClick,
}: {
  onBecomeMerchantClick: () => void;
}) {
  const { t } = useLanguage();

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-[#101D2C] text-white"
    >
      {/* Subtle architectural grid highlight */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_25%,rgba(242,169,0,0.12),transparent_48%)]" />

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
        {/* Left Copy */}
        <div className="min-w-0 lg:col-span-5">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#F2A900]">
            <Smartphone className="h-3.5 w-3.5" />
            {t.hero.eyebrow}
          </p>

          <h1 className="mt-5 text-3xl font-extrabold leading-[1.14] tracking-tight text-white sm:text-5xl">
            {t.hero.headline}
          </h1>

          <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-[17px]">
            {t.hero.description}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={onBecomeMerchantClick}
            >
              {t.hero.primaryCta}
              <ArrowRight className="h-4 w-4" />
            </Button>

            <LinkButton to="#mobile-pos" variant="outlineLight" size="lg">
              {t.hero.secondaryCta}
            </LinkButton>
          </div>

          <p className="mt-7 border-t border-white/12 pt-5 text-xs font-semibold tracking-wide text-[#F2A900] sm:text-sm">
            {t.hero.supportingMessage}
          </p>
        </div>

        {/* Right 3-Phone Layered Mobile POS Showcase */}
        <div className="min-w-0 lg:col-span-7">
          {/* Desktop / Tablet layered composition */}
          <div className="hidden md:flex items-center justify-center relative py-4">
            {/* Phone 1: Login */}
            <div className="-mr-8 -rotate-6 translate-y-4 transition-transform duration-300 hover:z-30 hover:rotate-0 hover:scale-[1.03]">
              <PhoneFrame variant="hero-side">
                <EfoyMobileScreen screen="login" compact />
              </PhoneFrame>
              <p className="mt-2.5 text-center text-[11px] font-semibold text-slate-300">
                {t.hero.phoneCaptions.login}
              </p>
            </div>

            {/* Phone 2: POS Dashboard (Center Hero) */}
            <div className="relative z-20 -translate-y-2 transition-transform duration-300 hover:scale-[1.03]">
              <PhoneFrame
                variant="hero-center"
                className="ring-2 ring-[#F2A900]/45"
              >
                <EfoyMobileScreen screen="posHome" />
              </PhoneFrame>
              <p className="mt-2.5 text-center text-xs font-bold text-[#F2A900]">
                {t.hero.phoneCaptions.pos}
              </p>
            </div>

            {/* Phone 3: Payment Workflow */}
            <div className="-ml-8 rotate-6 translate-y-4 transition-transform duration-300 hover:z-30 hover:rotate-0 hover:scale-[1.03]">
              <PhoneFrame variant="hero-side" darkScreen>
                <EfoyMobileScreen screen="paymentRequest" compact />
              </PhoneFrame>
              <p className="mt-2.5 text-center text-[11px] font-semibold text-slate-300">
                {t.hero.phoneCaptions.payment}
              </p>
            </div>
          </div>

          {/* Mobile Horizontal Scrollable Trio */}
          <div className="flex md:hidden snap-x snap-mandatory gap-4 overflow-x-auto pb-3">
            <div className="snap-center shrink-0">
              <PhoneFrame variant="hero-center">
                <EfoyMobileScreen screen="posHome" compact />
              </PhoneFrame>
              <p className="mt-2 text-center text-xs font-bold text-[#F2A900]">
                {t.hero.phoneCaptions.pos}
              </p>
            </div>
            <div className="snap-center shrink-0">
              <PhoneFrame variant="hero-center" darkScreen>
                <EfoyMobileScreen screen="paymentRequest" compact />
              </PhoneFrame>
              <p className="mt-2 text-center text-xs font-semibold text-slate-200">
                {t.hero.phoneCaptions.payment}
              </p>
            </div>
            <div className="snap-center shrink-0">
              <PhoneFrame variant="hero-center">
                <EfoyMobileScreen screen="login" compact />
              </PhoneFrame>
              <p className="mt-2 text-center text-xs font-semibold text-slate-200">
                {t.hero.phoneCaptions.login}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
