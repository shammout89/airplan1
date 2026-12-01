'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Lang } from '../../lib/i18n';
import { DEFAULT_LANG } from '../../lib/i18n';

type Ctx = { lang: Lang; setLang: (l: Lang) => void };
const LanguageContext = createContext<Ctx>({ lang: DEFAULT_LANG, setLang: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try { const saved = typeof window !== 'undefined' ? window.localStorage.getItem('aeroplan.lang') : null; if (saved === 'ar' || saved === 'en') return saved; } catch {}
    return DEFAULT_LANG;
  });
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
