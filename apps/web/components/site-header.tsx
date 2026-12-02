import Link from "next/link";
import { Dna } from "lucide-react";

export function SiteHeader({ dark = false }: { dark?: boolean }) {
  return (
    <header className={`site-header ${dark ? "header-dark" : ""}`}>
      <div className="container header-inner">
        <Link className="wordmark" href="/" aria-label="Genome, на главную">
          <Dna size={27} strokeWidth={1.5} aria-hidden="true" />
          <span>genome</span>
        </Link>
        <nav aria-label="Основная навигация">
          <Link href="/lab">Лаборатория</Link>
          <Link href="/#approach" className="desktop-link">
            Как это работает
          </Link>
        </nav>
        <span className="header-note">Исследование генома</span>
      </div>
    </header>
  );
}
