import "server-only";
import { cookies } from "next/headers";
import { isLocale, localeTags, translator } from "./i18n";

export async function getI18n() {
  const value = (await cookies()).get("genome-language")?.value;
  const locale = isLocale(value) ? value : "ru";
  return { locale, localeTag: localeTags[locale], t: translator(locale) };
}
