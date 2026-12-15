import { X } from "lucide-react";
import { LinkButton } from "../ui/Button";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useLanguage } from "../../i18n/LanguageProvider";
import { siteConfig } from "../../config/site";

interface NavLinkItem {
  id: string;
  label: string;
  href: string;
}

interface MobileNavigationProps {
  open: boolean;
  onClose: () => void;
  navLinks: NavLinkItem[];
  activeId: string;
  onMerchantLoginClick: () => void;
}

export function MobileNavigation({
  open,
  onClose,
  navLinks,
  activeId,
  onMerchantLoginClick,
}: MobileNavigationProps) {
  const { t } = useLanguage();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
      <div
        className="fixed inset-0 bg-[#101D2C]/55 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="fixed inset-y-0 right-0 flex w-full max-w-xs flex-col bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#101D2C] font-extrabold text-[#F2A900]">
              E
            </div>
            <span className="text-sm font-bold tracking-wide text-[#101D2C]">
              {siteConfig.brandName}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.nav.menuLabel}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#17202A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-5 flex-1 space-y-1">
          {navLinks.map((item) => {
            const active = activeId === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={onClose}
                className={`block rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#101D2C] text-white"
                    : "text-[#17202A] hover:bg-[#F5F7FA]"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-[#E2E8F0] pt-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">
              {t.footer.language}
            </span>
            <LanguageSwitcher compact />
          </div>

          {siteConfig.merchantLoginUrl ? (
            <LinkButton
              to={siteConfig.merchantLoginUrl}
              variant="ghost"
              size="md"
              className="w-full"
            >
              {t.nav.merchantLogin}
            </LinkButton>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onMerchantLoginClick();
              }}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#17202A] hover:border-[#101D2C]"
            >
              {t.nav.merchantLogin}
            </button>
          )}

          <LinkButton
            to={siteConfig.registrationPath}
            variant="primary"
            size="md"
            className="w-full"
          >
            {t.nav.becomeMerchant}
          </LinkButton>
        </div>
      </div>
    </div>
  );
}
