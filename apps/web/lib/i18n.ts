import messages from "./messages.json";

export type Locale = "ru" | "kk" | "en";
export const localeTags = { ru: "ru-RU", kk: "kk-KZ", en: "en-US" };
export const languageNames = { ru: "Русский", kk: "Қазақша", en: "English" };
export const isLocale = (value: unknown): value is Locale =>
  value === "ru" || value === "kk" || value === "en";

const catalog = new Map<string, { en: string; kk: string }>(
  messages.map(([source, en, kk]) => [source, { en, kk }]),
);
for (const [source, en, kk] of messages) {
  if (!catalog.has(source.trim()))
    catalog.set(source.trim(), { en: en.trim(), kk: kk.trim() });
  const stem = source.trim().replace(/[.!?]$/, "");
  if (!catalog.has(stem))
    catalog.set(stem, {
      en: en.trim().replace(/[.!?]$/, ""),
      kk: kk.trim().replace(/[.!?]$/, ""),
    });
}
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patterns = messages
  .filter(([source]) => source.includes("{{"))
  .sort(
    (a, b) =>
      b[0].replace(/\{\{\d+\}\}/g, "").length -
      a[0].replace(/\{\{\d+\}\}/g, "").length,
  )
  .map(([source, en, kk]) => ({
    slots: [...source.matchAll(/\{\{(\d+)\}\}/g)].map((match) =>
      Number(match[1]),
    ),
    expression: new RegExp(
      "^" +
        source
          .trim()
          .split(/\{\{\d+\}\}/)
          .map(escape)
          .join(source.startsWith("Строка ") ? "(\\d+)" : "([\\s\\S]+?)") +
        "$",
      "u",
    ),
    en: en.trim(),
    kk: kk.trim(),
  }));

/** Source-language message IDs keep the Russian copy readable in the views. */
export function translator(locale: Locale) {
  function translate<T>(value: T, depth = 0): T {
    if (
      typeof value !== "string" ||
      locale === "ru" ||
      !/[А-Яа-яЁё]/u.test(value)
    )
      return value;
    const exact = catalog.get(value);
    if (exact) return exact[locale] as T;
    if (depth > 16) return value;
    const trimmed = value.trim();
    if (trimmed !== value)
      return value.replace(trimmed, String(translate(trimmed, depth + 1))) as T;
    for (const pattern of patterns) {
      const match = pattern.expression.exec(value);
      if (match)
        return pattern[locale].replace(/\{\{(\d+)\}\}/g, (_, index) =>
          String(
            translate(
              match[pattern.slots.indexOf(Number(index)) + 1],
              depth + 1,
            ),
          ),
        ) as T;
    }
    // Saved assistant paragraphs consist of known, data-grounded sentences.
    const sentences = value.split(/(?<=[.!?])\s+(?=[А-ЯЁA-Z])/u);
    if (sentences.length > 1)
      return sentences
        .map((sentence) => translate(sentence, depth + 1))
        .join(" ") as T;
    const parts = value.split(/(; | · )/u);
    if (parts.length > 1)
      return parts.map((part) => translate(part, depth + 1)).join("") as T;
    const separator = value.indexOf(": ");
    if (separator > 0)
      return `${translate(value.slice(0, separator), depth + 1)}: ${translate(value.slice(separator + 2), depth + 1)}` as T;
    if (/[.!?]$/.test(value)) {
      const stem = value.slice(0, -1);
      const translated = translate(stem, depth + 1);
      if (translated !== stem) return (translated + value.at(-1)) as T;
    }
    return value;
  }
  return translate;
}
