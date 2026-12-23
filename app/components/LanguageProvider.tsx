'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_LANG, loadEnglishPhrases, type Lang } from '../../lib/i18n';

type Ctx = { lang: Lang; setLang: (l: Lang) => void };
const LanguageContext = createContext<Ctx>({ lang: DEFAULT_LANG, setLang: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Start from the server-rendered default so hydration matches; the saved
  // choice is applied in the effect below.
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);
  const langRequest = useRef(0);
  useEffect(() => {
    let saved: string | null = null;
    try { saved = window.localStorage.getItem('aeroplan.lang'); } catch {}
    if (saved === 'en') {
      const request = ++langRequest.current;
      void loadEnglishPhrases().then(() => {
        if (langRequest.current === request) setLangState('en');
      }).catch(() => {
        if (langRequest.current === request) setLangState('ar');
      });
    }
  }, []);
  useEffect(() => {
    try { window.localStorage.setItem('aeroplan.lang', lang); } catch {}
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  const setLang = (l: Lang) => {
    const request = ++langRequest.current;
    if (l === 'en') {
      void loadEnglishPhrases().then(() => {
        if (langRequest.current === request) setLangState('en');
      }).catch(() => {
        if (langRequest.current === request) setLangState('ar');
      });
      return;
    }
    setLangState('ar');
  };
  return <LanguageContext.Provider value={{ lang, setLang }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
