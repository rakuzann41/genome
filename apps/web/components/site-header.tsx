import { getI18n } from "@/lib/i18n-server";
import Link from "next/link";
import { Dna } from "lucide-react";
import { LanguagePicker } from "./language-picker";

export async function SiteHeader({ dark = false }: { dark?: boolean }) {
  const { t: tr } = await getI18n();
  return (
    <header className={`site-header ${dark ? "header-dark" : ""}`}>
      <div className="container header-inner">
        <Link
          className="wordmark"
          href="/"
          aria-label={tr("Genome, на главную")}
        >
          <Dna size={27} strokeWidth={1.5} aria-hidden="true" />
          <span>genome</span>
        </Link>
        <nav aria-label={tr("Основная навигация")}>
          <Link href="/lab">{tr("Лаборатория")}</Link>
          <Link href="/#approach" className="desktop-link">
            {tr("Как это работает")}
          </Link>
        </nav>
        <LanguagePicker />
      </div>
    </header>
  );
}
