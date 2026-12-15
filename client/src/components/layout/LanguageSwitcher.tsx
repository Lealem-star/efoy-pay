import { Globe } from "lucide-react";
import { useLanguage } from "../../i18n/LanguageProvider";

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language selector"
      className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-0.5 text-xs font-semibold"
    >
      {!compact && <Globe className="ml-2 mr-1 h-3.5 w-3.5 text-[#64748B]" />}
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={`rounded-md px-2.5 py-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101D2C] ${
          lang === "en"
            ? "bg-[#101D2C] text-white"
            : "text-[#64748B] hover:text-[#17202A]"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("am")}
        aria-pressed={lang === "am"}
        className={`rounded-md px-2.5 py-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101D2C] ${
          lang === "am"
            ? "bg-[#101D2C] text-white"
            : "text-[#64748B] hover:text-[#17202A]"
        }`}
      >
        አማ
      </button>
    </div>
  );
}
