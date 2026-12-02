import { getI18n } from "@/lib/i18n-server";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DnaHero } from "@/components/dna-hero";
import { LandingScroll } from "@/components/landing-scroll";
import { LandingReport } from "@/components/landing-report";
import example from "@/lib/braf-example.json";

export default async function Home() {
  const { t: tr } = await getI18n();
  return (
    <div className="landing">
      <SiteHeader dark />
      <main id="main">
        <LandingScroll>
          <section className="hero" aria-labelledby="hero-title">
            <DnaHero />
            <div className="container hero-content">
              <h1 id="hero-title">
                {tr("Понять ДНК.")}
                <br />
                {tr("Увидеть больше.")}
              </h1>
              <p className="hero-description">
                {tr(
                  "Последствия замены в ДНК, её редкость и научные данные — в одном отчёте.",
                )}
              </p>
              <div className="hero-actions">
                <Link
                  className="button button-light landing-cta"
                  href="/lab?example=1"
                >
                  {tr("Исследовать пример")}
                  <ArrowUpRight
                    className="cta-arrow"
                    size={18}
                    aria-hidden="true"
                  />
                </Link>
                <Link className="text-action" href="/lab">
                  {tr("Загрузить VCF ")}
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </div>
            </div>
            <div className="container hero-caption">
              <a href="#approach">
                {tr("От одной замены к её исследованию ↓")}
              </a>
            </div>
          </section>
          <section
            className="landing-transition container"
            id="approach"
            aria-labelledby="problem-title"
          >
            <div className="transition-copy">
              <h2 id="problem-title">
                {tr("Найти изменение —")}
                <br />
                {tr("ещё не значит понять его.")}
              </h2>
              <p>
                {tr(
                  "Что затронуто? Насколько редка замена? Какие сведения уже опубликованы? Ответы находятся в разных источниках.",
                )}
              </p>
              <p>
                {tr(
                  "Genome сопоставляет их в одном отчёте — с графиками и объяснением простым языком.",
                )}
              </p>
            </div>
            <div className="transition-sequence">
              <p>{tr("BRAF V600E · замена A → T")}</p>
              <div
                className="reference-sequence"
                aria-label={tr(
                  `Исходный фрагмент ${example.sequence.reference}, замена A на T в позиции 140753336`,
                )}
              >
                {example.sequence.reference.split("").map((base, i) => (
                  <span
                    key={i}
                    className={i === 6 ? "transition-base" : undefined}
                  >
                    {i === 6 ? (
                      <>
                        <span className="base-ref-letter" aria-hidden="true">
                          {tr(base)}
                        </span>
                        <span className="base-alt-letter" aria-hidden="true">
                          {tr(example.variant.alt)}
                        </span>
                      </>
                    ) : (
                      base
                    )}
                  </span>
                ))}
              </div>
              <div className="landing-sequence-state" aria-hidden="true">
                <span className="base-ref-letter">{tr("Исходная ДНК")}</span>
                <span className="base-alt-letter">{tr("Изменённая ДНК")}</span>
              </div>
              <p>chr7:140 753 336 · GRCh38</p>
              <a href={example.sequence.source}>
                {tr("Фрагмент референса · Ensembl")}
              </a>
            </div>
          </section>
          <section
            className="landing-example container"
            aria-labelledby="report-heading"
          >
            <div className="example-intro">
              <h2 id="report-heading">
                {tr("Одна замена.")}
                <br />
                {tr("Несколько источников понимания.")}
              </h2>
              <p>
                {tr(
                  "От расположения в геноме до сравнения предсказанной активности — всё собрано рядом.",
                )}
              </p>
            </div>
            <LandingReport />
          </section>
        </LandingScroll>
        <section className="landing-close">
          <div className="container">
            <h2>{tr("Начните с одной замены.")}</h2>
            <p>
              {tr("Откройте пример или загрузите VCF.")}
              <br />
              {tr("Выберите вариант и изучите готовый отчёт.")}
            </p>
            <Link
              className="button button-light landing-cta"
              href="/lab?example=1"
            >
              {tr("Исследовать пример")}
              {tr(" ")}
              <ArrowUpRight
                className="cta-arrow"
                size={18}
                aria-hidden="true"
              />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
