import { Link } from "react-router";
import { siteConfig } from "../../config/site";
import { useLanguage } from "../../i18n/LanguageProvider";
import type { PublicModalKind } from "./PublicModals";

interface FooterProps {
  onOpenModal: (kind: PublicModalKind) => void;
}

export function Footer({ onOpenModal }: FooterProps) {
  const { lang, setLang, t } = useLanguage();

  return (
    <footer className="border-t border-[#E2E8F0] bg-[#101D2C] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Brand Summary */}
          <div className="lg:col-span-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F2A900] text-base font-extrabold text-[#101D2C]">
                E
              </div>
              <span className="text-base font-extrabold tracking-tight text-white">
                {siteConfig.brandName}
              </span>
            </div>
            <p className="mt-4 max-w-xs text-xs font-semibold uppercase tracking-wider text-[#F2A900]">
              {t.footer.tagline}
            </p>
          </div>

          {/* 5 link columns + Language */}
          <div className="grid grid-cols-2 gap-8 text-xs sm:grid-cols-3 lg:col-span-8 lg:grid-cols-6">
            <div>
              <h3 className="font-bold uppercase tracking-wider text-white">
                {t.footer.company}
              </h3>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <a href="#about" className="hover:text-[#F2A900]">
                    {t.footer.aboutEfoy}
                  </a>
                </li>
                <li>
                  <a href="#about" className="hover:text-[#F2A900]">
                    {t.footer.ourMission}
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-white">
                {t.footer.platform}
              </h3>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <a href="#how-it-works" className="hover:text-[#F2A900]">
                    {t.footer.howItWorks}
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-[#F2A900]">
                    {t.footer.features}
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-[#F2A900]">
                    {t.footer.pricing}
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-white">
                {t.footer.merchants}
              </h3>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <Link to={siteConfig.registrationPath} className="hover:text-[#F2A900]">
                    {t.footer.becomeMerchant}
                  </Link>
                </li>
                <li>
                  {siteConfig.merchantLoginUrl ? (
                    <a
                      href={siteConfig.merchantLoginUrl}
                      className="hover:text-[#F2A900]"
                    >
                      {t.footer.merchantLogin}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenModal("merchantLogin")}
                      className="text-left hover:text-[#F2A900]"
                    >
                      {t.footer.merchantLogin}
                    </button>
                  )}
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-white">
                {t.footer.support}
              </h3>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenModal("contact")}
                    className="text-left hover:text-[#F2A900]"
                  >
                    {t.footer.contact}
                  </button>
                </li>
                <li>
                  <a href="#faq" className="hover:text-[#F2A900]">
                    {t.footer.faqs}
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenModal("contact")}
                    className="text-left hover:text-[#F2A900]"
                  >
                    {t.footer.reportIssue}
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-white">
                {t.footer.legal}
              </h3>
              <ul className="mt-3 space-y-2.5">
                <li>
                  {siteConfig.termsUrl ? (
                    <a href={siteConfig.termsUrl} className="hover:text-[#F2A900]">
                      {t.footer.terms}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenModal("terms")}
                      className="text-left hover:text-[#F2A900]"
                    >
                      {t.footer.terms}
                    </button>
                  )}
                </li>
                <li>
                  {siteConfig.privacyPolicyUrl ? (
                    <a
                      href={siteConfig.privacyPolicyUrl}
                      className="hover:text-[#F2A900]"
                    >
                      {t.footer.privacy}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenModal("privacy")}
                      className="text-left hover:text-[#F2A900]"
                    >
                      {t.footer.privacy}
                    </button>
                  )}
                </li>
                <li>
                  {siteConfig.refundPolicyUrl ? (
                    <a
                      href={siteConfig.refundPolicyUrl}
                      className="hover:text-[#F2A900]"
                    >
                      {t.footer.refund}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenModal("refund")}
                      className="text-left hover:text-[#F2A900]"
                    >
                      {t.footer.refund}
                    </button>
                  )}
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-white">
                {t.footer.language}
              </h3>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <button
                    type="button"
                    onClick={() => setLang("en")}
                    className={`text-left hover:text-[#F2A900] ${
                      lang === "en" ? "font-bold text-[#F2A900]" : ""
                    }`}
                  >
                    English
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLang("am")}
                    className={`text-left hover:text-[#F2A900] ${
                      lang === "am" ? "font-bold text-[#F2A900]" : ""
                    }`}
                  >
                    አማ
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-slate-400 sm:flex-row">
          <p>{t.footer.copyright}</p>
          <p>{siteConfig.market}</p>
        </div>
      </div>
    </footer>
  );
}
