import Link from "next/link";
import { ArrowUpRight, MoveRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DnaHero } from "@/components/dna-hero";
import { CellContext, SequenceExperiment } from "@/components/genome-story";

export default function Home() {
  return (
    <div className="landing">
      <SiteHeader dark />
      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <DnaHero />
          <div className="container hero-content">
            <h1 id="hero-title">
              Понять ДНК.
              <br />
              Увидеть больше.
            </h1>
            <p className="hero-description">
              От одной буквы ДНК к вопросу о том, как работают клетки.
            </p>
            <div className="hero-actions">
              <Link className="button button-light" href="/lab?example=1">
                Открыть пример
              </Link>
              <Link className="text-action" href="/lab">
                Загрузить VCF <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="container hero-caption">
            <p>Исследовать. Сравнивать. Понимать.</p>
            <a href="#approach">История начинается с одной буквы</a>
          </div>
        </section>
        <section
          className="story-opening"
          id="approach"
          aria-labelledby="problem-title"
        >
          <div className="container">
            <div className="story-heading">
              <h2 id="problem-title">
                Найти изменение —<br />
                ещё не значит понять его.
              </h2>
              <p>
                Генетический файл показывает, где ДНК отличается от эталона. Но
                самый интересный вопрос остаётся открытым: что это отличие
                меняет?
              </p>
            </div>
            <div className="story-pair">
              <article className="story-visual sequence-card">
                <div
                  className="giant-sequence"
                  aria-label="Схема замены одной буквы ДНК"
                >
                  <div>
                    ACGT<span>A</span>CGT
                  </div>
                  <div>
                    ACGT<span>G</span>CGT
                  </div>
                </div>
                <div className="visual-caption">
                  <h3>Одна буква. Много вопросов.</h3>
                  <p>
                    Затронут ли ген? Изменится ли его активность? Одного списка
                    вариантов недостаточно.
                  </p>
                </div>
              </article>
              <article className="story-visual cells-card">
                <CellContext />
                <div className="visual-caption">
                  <h3>Контекст меняет картину.</h3>
                  <p>
                    Почти одинаковая ДНК читается клетками по-разному. Поэтому
                    эффект варианта может зависеть от типа клетки.
                  </p>
                </div>
              </article>
            </div>
            <p className="illustration-note">
              От замены в последовательности — к клеточному контексту и
              активности гена.
            </p>
          </div>
        </section>
        <section className="meaning-section" aria-labelledby="meaning-title">
          <div className="container meaning-grid">
            <div>
              <h2 id="meaning-title">
                Чтобы понять последствия,
                <br />
                нужно увидеть связи.
              </h2>
              <p>
                Часть ДНК описывает белки. Другие участки помогают управлять
                тем, где и насколько активно работают гены.
              </p>
              <p>
                Лаборатория объединяет аннотацию варианта, клеточный контекст и
                предсказания активности РНК в одном исследовании.
              </p>
            </div>
            <div
              className="gene-diagram"
              role="img"
              aria-label="Схема: регуляторный участок связан с активностью гена"
            >
              <svg viewBox="0 0 640 320">
                <path
                  className="gene-arc"
                  d="M110 208 C110 20 500 20 500 208"
                />
                <path className="gene-track" d="M35 215 H605" />
                <rect x="80" y="196" width="65" height="38" rx="4" />
                <rect
                  className="gene-body"
                  x="398"
                  y="190"
                  width="155"
                  height="50"
                  rx="4"
                />
                <path
                  className="gene-direction"
                  d="M420 166 H528 l-12 -12 M528 166 l-12 12"
                />
                <circle cx="110" cy="215" r="7" />
                <text x="55" y="276">
                  Регуляторный участок
                </text>
                <text x="447" y="276">
                  Ген
                </text>
                <text x="220" y="54">
                  Возможная связь
                </text>
              </svg>
              <p className="diagram-caption">
                Изменение может находиться далеко от гена, на который влияет.
              </p>
            </div>
          </div>
        </section>
        <section
          className="experiment-section"
          aria-labelledby="solution-title"
        >
          <div className="container experiment-grid">
            <SequenceExperiment />
            <div className="experiment-copy">
              <h2 id="solution-title">
                Превращаем сложность
                <br />в понятный эксперимент.
              </h2>
              <p>
                Выберите вариант. Сравните исходную и изменённую
                последовательности. Исследуйте, какие вопросы стоит задать
                дальше.
              </p>
              <p>
                Наша задача — связать файл, научные инструменты и объяснения в
                один исследовательский процесс.
              </p>
              <Link className="inline-link" href="/lab?example=1">
                Попробовать на примере VCF{" "}
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
        <section className="research-path" aria-labelledby="path-title">
          <div className="container">
            <div className="story-heading">
              <h2 id="path-title">
                От файла
                <br />к осмысленному вопросу.
              </h2>
              <p>
                Каждый этап отвечает на свой вопрос. Источник данных и
                предсказание модели всегда остаются различимыми.
              </p>
            </div>
            <ol className="research-rows">
              <li>
                <span>01</span>
                <div>
                  <h3>Загрузить и проверить</h3>
                  <p>VCF, сборка генома, координаты и выбор варианта.</p>
                </div>
                <strong>Уже работает</strong>
              </li>
              <li>
                <span>02</span>
                <div>
                  <h3>Добавить научный контекст</h3>
                  <p>
                    Аннотация Ensembl VEP. Предсказания AlphaGenome 2 появятся
                    после подключения ключа.
                  </p>
                </div>
                <strong>VEP подключён</strong>
              </li>
              <li>
                <span>03</span>
                <div>
                  <h3>Увидеть и разобраться</h3>
                  <p>
                    Сравнение графиков, источники и AI-помощник, объясняющий
                    результаты.
                  </p>
                </div>
                <strong>Следующий этап</strong>
              </li>
            </ol>
          </div>
        </section>
        <section className="landing-close">
          <div className="container">
            <h2>
              Большие открытия
              <br />
              начинаются с вопроса.
            </h2>
            <p>
              Начните с небольшого файла VCF.
              <br />
              Посмотрите, что можно узнать из одной замены.
            </p>
            <Link className="button button-light" href="/lab?example=1">
              Открыть лабораторию <MoveRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
