"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import { languageNames, type Locale } from "@/lib/i18n";
import { useI18n } from "./locale-provider";
import { LanguageDna } from "./language-dna";

const languages: Locale[] = ["ru", "kk", "en"];
const labels = { ru: "RU", kk: "ҚАЗ", en: "EN" };
const menuNames = {
  ru: "Выбрать язык",
  kk: "Тілді таңдау",
  en: "Choose language",
};

export function LanguagePicker() {
  const { locale, setLocale, pending } = useI18n();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const items = () =>
    Array.from(
      root.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitemradio"]',
      ) ?? [],
    );

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      trigger.current?.focus();
      event.preventDefault();
    }
    if (event.key === "Tab") setOpen(false);
    const index = items().indexOf(document.activeElement as HTMLButtonElement);
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      const target =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? 2
            : index < 0
              ? languages.indexOf(locale)
              : (index + (event.key === "ArrowDown" ? 1 : 2)) % 3;
      requestAnimationFrame(() => items()[target]?.focus());
    }
  }

  return (
    <div
      className="language-picker"
      ref={root}
      data-open={open}
      onKeyDown={keyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOpen(false);
      }}
    >
      <button
        className="language-trigger"
        type="button"
        ref={trigger}
        aria-label={`${menuNames[locale]} · ${languageNames[locale]}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-busy={pending}
        onClick={() => setOpen((value) => !value)}
      >
        <LanguageDna open={open} />
        <span>{labels[locale]}</span>
        <ChevronDown
          className="language-chevron"
          size={13}
          aria-hidden="true"
        />
      </button>
      <div
        className="language-menu"
        id={id}
        role="menu"
        aria-label={menuNames[locale]}
        aria-hidden={!open}
        inert={!open}
      >
        {languages.map((language, index) => (
          <button
            key={language}
            role="menuitemradio"
            aria-checked={locale === language}
            lang={language}
            type="button"
            style={{
              transitionDelay: open
                ? `${30 + index * 30}ms`
                : `${(2 - index) * 15}ms`,
            }}
            onClick={() => {
              setLocale(language);
              setOpen(false);
              trigger.current?.focus();
            }}
          >
            <span>{languageNames[language]}</span>
            {locale === language && <Check size={15} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  );
}
