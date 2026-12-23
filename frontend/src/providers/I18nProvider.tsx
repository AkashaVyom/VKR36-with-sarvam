"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { LocaleCode } from "@/types";
import en from "@/messages/en.json";
import te from "@/messages/te.json";
import hi from "@/messages/hi.json";

const MESSAGES: Record<LocaleCode, typeof en> = { en, te, hi };
const STORAGE_KEY = "vkr36_locale_preference";

interface I18nContextValue {
  locale: LocaleCode;
  setLocale: (locale: LocaleCode) => void;
  t: (path: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "en",
  setLocale: () => {},
  t: (path, fallback) => fallback ?? path,
});

function resolveKey(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === "string" ? current : undefined;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as LocaleCode | null;
    if (saved === "en" || saved === "te" || saved === "hi") {
      setLocaleState(saved);
      document.documentElement.lang = saved;
    }
  }, []);

  const setLocale = (next: LocaleCode) => {
    setLocaleState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.lang = next;
  };

  const t = (path: string, fallback?: string): string => {
    const activeDict = MESSAGES[locale] as unknown as Record<string, unknown>;
    const enDict = MESSAGES.en as unknown as Record<string, unknown>;
    return resolveKey(activeDict, path) ?? resolveKey(enDict, path) ?? fallback ?? path;
  };

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

