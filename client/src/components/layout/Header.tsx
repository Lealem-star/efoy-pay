import { Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { siteConfig } from "../../config/site";
import { useLanguage } from "../../i18n/LanguageProvider";
import { LinkButton } from "../ui/Button";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MobileNavigation } from "./MobileNavigation";

const SECTION_IDS = [
  "home",
  "how-it-works",
  "solutions",
  "features",
  "pricing",
  "about",
] as const;

export function Header({
  onMerchantLoginClick,
}: {
  onMerchantLoginClick: () => void;
}) {
  const { t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>("home");

  const navLinks = [
    { id: "home", label: t.nav.home, href: "#home" },
    { id: "how-it-works", label: t.nav.howItWorks, href: "#how-it-works" },
    { id: "solutions", label: t.nav.solutions, href: "#solutions" },
    { id: "features", label: t.nav.features, href: "#features" },
    { id: "pricing", label: t.nav.pricing, href: "#pricing" },
    { id: "about", label: t.nav.about, href: "#about" },
  ];

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin: "-35% 0px -55% 0px" }
    );

    for (const id of SECTION_IDS) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a
            href="#home"
            className="flex shrink-0 items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101D2C] rounded-lg"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#101D2C] text-base font-extrabold text-[#F2A900]">
              E
            </div>
            <span className="text-base font-extrabold tracking-tight text-[#101D2C]">
              {siteConfig.brandName}
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 lg:flex"
          >
            {navLinks.map((item) => {
              const active = activeId === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className={`relative py-1 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101D2C] rounded ${
                    active
                      ? "text-[#101D2C] font-semibold"
                      : "text-[#64748B] hover:text-[#17202A]"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[19px] h-0.5 bg-[#F2A900]" />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <LanguageSwitcher />

            {siteConfig.merchantLoginUrl ? (
              <LinkButton
                to={siteConfig.merchantLoginUrl}
                variant="ghost"
                size="sm"
              >
                {t.nav.merchantLogin}
              </LinkButton>
            ) : (
              <button
                type="button"
                onClick={onMerchantLoginClick}
                className="rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#17202A] transition hover:border-[#101D2C] hover:bg-[#F5F7FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101D2C]"
              >
                {t.nav.merchantLogin}
              </button>
            )}

            <LinkButton
              to={siteConfig.registrationPath}
              variant="primary"
              size="sm"
            >
              {t.nav.becomeMerchant}
            </LinkButton>
          </div>

          <div className="flex items-center gap-2.5 lg:hidden">
            <LanguageSwitcher compact />
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t.nav.menuLabel}
              className="rounded-lg border border-[#E2E8F0] p-2 text-[#101D2C] hover:bg-[#F5F7FA]"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <MobileNavigation
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        navLinks={navLinks}
        activeId={activeId}
        onMerchantLoginClick={onMerchantLoginClick}
      />
    </>
  );
}
