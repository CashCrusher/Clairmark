'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Locale } from './config';
import { formatMessage, type TranslateVars, type Translator } from './format';
import clientEn from './dict/client-en.json';
import clientHe from './dict/client-he.json';

const CLIENT_DICTS: Record<'en' | 'he', Record<string, string>> = {
  en: clientEn as Record<string, string>,
  he: clientHe as Record<string, string>,
};

interface I18nContextValue {
  locale: Locale;
  t: Translator;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  t: (key, vars) => formatMessage('en', key, vars),
});

export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  dictionary?: Record<string, string>;
  children: ReactNode;
}) {
  const value = useMemo<I18nContextValue>(() => {
    const t: Translator = (key, vars) => {
      if (locale === 'fr') return formatMessage('fr', key, vars);
      const translated = CLIENT_DICTS[locale][key];
      return formatMessage(locale, typeof translated === 'string' && translated.trim() ? translated : key, vars);
    };
    return { locale, t };
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(I18nContext).locale;
}

export function useT(): Translator {
  return useContext(I18nContext).t;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export type { TranslateVars };
