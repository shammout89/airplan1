'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Lang } from '../../lib/i18n';
import { DEFAULT_LANG } from '../../lib/i18n';

type Ctx = { lang: Lang; setLang: (l: Lang) => void };
const LanguageContext = createContext<Ctx>({ lang: DEFAULT_LANG, setLang: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Start from the server-rendered default so hydration matches; the saved
  // choice is applied in the effect below.
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('aeroplan.lang');
      if (saved === 'ar' || saved === 'en') setLangState(saved);
    } catch {}
  }, []);
  useEffect(() => {
    try { window.localStorage.setItem('aeroplan.lang', lang); } catch {}
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  const setLang = (l: Lang) => setLangState(l);
  return <LanguageContext.Provider value={{ lang, setLang }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
