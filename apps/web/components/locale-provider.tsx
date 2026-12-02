"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  useEffect,
  useTransition,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { type Locale, localeTags, translator } from "@/lib/i18n";

const LocaleContext = createContext({
  locale: "ru" as Locale,
  localeTag: "ru-RU",
  t: translator("ru"),
  setLocale: (_locale: Locale) => {},
  pending: false,
});

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: ReactNode;
}) {
  const [locale, updateLocale] = useState(initialLocale);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  useEffect(() => updateLocale(initialLocale), [initialLocale]);
  const t = useMemo(() => translator(locale), [locale]);
  function setLocale(next: Locale) {
    if (next === locale) return;
    document.cookie = `genome-language=${next}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    document.documentElement.lang = next;
    updateLocale(next);
    startTransition(() => router.refresh());
  }
  return (
    <LocaleContext.Provider
      value={{ locale, localeTag: localeTags[locale], t, setLocale, pending }}
    >
      {children}
    </LocaleContext.Provider>
  );
}

export const useI18n = () => useContext(LocaleContext);
