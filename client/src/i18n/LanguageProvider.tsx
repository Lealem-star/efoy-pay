import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router";
import {
  translations,
  type SiteLang,
  type TranslationDictionary,
} from "./translations";

interface LanguageContextValue {
  lang: SiteLang;
  t: TranslationDictionary;
  setLang: (next: SiteLang) => void;
  toggleLang: () => void;
}

const LANG_STORAGE_KEY = "efoy_public_lang";

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [lang, setLangState] = useState<SiteLang>(() => {
    if (location.pathname === "/am") return "am";
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    return stored === "am" ? "am" : "en";
  });

  useEffect(() => {
    if (location.pathname === "/am" && lang !== "am") {
      setLangState("am");
      localStorage.setItem(LANG_STORAGE_KEY, "am");
    } else if (location.pathname === "/" && lang !== "en" && location.state === null) {
      // Respect explicit direct visit to / unless user switched from /am
    }
  }, [location.pathname, location.state, lang]);

  useEffect(() => {
    const isPublicRoute =
      location.pathname === "/" ||
      location.pathname === "/am" ||
      location.pathname === "/register";
    if (!isPublicRoute) return;

    const dict = translations[lang];
    document.documentElement.lang = lang;
    document.title = dict.meta.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute("content", dict.meta.description);
    }
  }, [lang, location.pathname]);

  const setLang = useCallback(
    (next: SiteLang) => {
      setLangState(next);
      localStorage.setItem(LANG_STORAGE_KEY, next);
      if (location.pathname === "/" && next === "am") {
        navigate("/am", { replace: true, state: { fromSwitch: true } });
      } else if (location.pathname === "/am" && next === "en") {
        navigate("/", { replace: true, state: { fromSwitch: true } });
      }
    },
    [location.pathname, navigate]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === "en" ? "am" : "en");
  }, [lang, setLang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      t: translations[lang],
      setLang,
      toggleLang,
    }),
    [lang, setLang, toggleLang]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
