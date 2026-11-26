"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { isLang, translate, type Lang, type TKey } from "@/lib/i18n";

const KEY = "qm-lang";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function readSaved(): string {
  try {
    const v = window.localStorage.getItem(KEY);
    return isLang(v) ? v : "unset";
  } catch {
    return "unset";
  }
}

// "pending" = server render / before hydration; "unset" = first visit; otherwise the saved language.
const serverSnapshot = () => "pending";

type Ctx = {
  lang: Lang;
  status: "pending" | "unset" | "set";
  setLang: (lang: Lang) => void;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<Ctx | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const saved = useSyncExternalStore(subscribe, readSaved, serverSnapshot);
  const lang: Lang = isLang(saved) ? saved : "en";
  const status: Ctx["status"] = saved === "pending" ? "pending" : saved === "unset" ? "unset" : "set";

  const setLang = useCallback((next: Lang) => {
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      // Private mode: the choice still applies for this visit through the listeners below.
    }
    listeners.forEach((cb) => cb());
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en-IN" : `${lang}-IN`;
  }, [lang]);

  const value = useMemo<Ctx>(
    () => ({ lang, status, setLang, t: (key, vars) => translate(lang, key, vars) }),
    [lang, status, setLang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang(): Ctx {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLang must be used inside LanguageProvider");
  return ctx;
}
