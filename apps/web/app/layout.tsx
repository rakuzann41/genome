import { getI18n } from "@/lib/i18n-server";
import type { Metadata } from "next";
import "./globals.css";
import { LocaleProvider } from "@/components/locale-provider";

export async function generateMetadata(): Promise<Metadata> {
  const { t: tr } = await getI18n();
  return {
    title: {
      default: tr("Genome — пространство для изучения ДНК"),
      template: "%s | Genome",
    },
    description: tr(
      "Лаборатория генетических вариантов. От файла VCF к пониманию работы генома.",
    ),
    robots: { index: false, follow: false },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { t: tr, locale } = await getI18n();
  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <head>
        {locale === "kk" && (
          <link
            rel="preload"
            href="/fonts/manrope-cyrillic-ext.woff2"
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
          />
        )}
        <link
          rel="preload"
          href="/fonts/manrope-cyrillic.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/manrope-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <LocaleProvider initialLocale={locale}>
          <a className="skip-link" href="#main">
            {tr("К содержимому")}
          </a>
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
