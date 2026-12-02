"use client";
import { variantLabel, type Job } from "@/lib/api";
import { AnalysisDna } from "./analysis-dna";

function conditionName(id: string, fallback: string) {
  return (
    {
      "CL:0000047": "Нейральная стволовая клетка",
      "CL:0000115": "Эндотелиальная клетка",
    }[id] ?? fallback
  );
}

export function PredictionResults({
  job,
  onRetry,
}: {
  job: Job;
  onRetry: () => void;
}) {
  const data = job.predictions;
  const sharedMax = Math.max(
    0.000001,
    ...(data?.conditions.flatMap((c) => [...c.reference, ...c.alternate]) ??
      []),
  );
  return (
    <section className="prediction-section" aria-labelledby="prediction-title">
      {data && (
        <div className="result-meaning">
          <h2>Сводка анализа</h2>
          <p>
            Сравнение предсказанного RNA-seq сигнала для референсной (REF) и
            альтернативной (ALT) последовательностей ДНК.
          </p>
          <dl className="report-facts">
            <div>
              <dt>Исследуемый вариант</dt>
              <dd>
                {variantLabel(job.variant)} · {data.assembly}
              </dd>
              <dd className="report-detail">
                REF и ALT получены из загруженного VCF.
              </dd>
            </div>
            <div>
              <dt>Метод</dt>
              <dd>
                {data.model} · {data.output.replace("_", "-")} ·{" "}
                {data.conditions.length} клеточных условия
              </dd>
              <dd className="report-detail">
                Окно{" "}
                {(data.end_0based - data.start_0based).toLocaleString("ru-RU")}{" "}
                нуклеотидов; сравнение одного канала для REF и ALT в каждом
                условии.
              </dd>
            </div>
          </dl>
          <div
            className="table-scroll report-table-scroll"
            role="region"
            aria-label="Количественные показатели RNA-seq"
            tabIndex={0}
          >
            <table className="report-table">
              <caption>Количественные показатели</caption>
              <thead>
                <tr>
                  <th scope="col">Клеточное условие</th>
                  <th scope="col">Макс. |ALT − REF|</th>
                  <th scope="col">Среднее ALT − REF</th>
                </tr>
              </thead>
              <tbody>
                {data.conditions.map((c) => (
                  <tr key={c.condition}>
                    <th scope="row">{conditionName(c.condition, c.name)}</th>
                    <td className="numeric">
                      {c.max_abs_delta.toPrecision(4)}
                    </td>
                    <td className="numeric">{c.mean_delta.toPrecision(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="report-detail">
            Значения в единицах модельного сигнала, рассчитаны на исходном
            разрешении.
          </p>
          <div className="report-interpretation">
            <div>
              <h3>Интерпретация</h3>
              <p>
                Показатели описывают величину и направление изменения
                предсказанного RNA-seq сигнала. Близкие линии REF и ALT
                соответствуют сходным предсказаниям в выбранном канале.
              </p>
            </div>
            <div>
              <h3>Клеточный контекст</h3>
              <p>
                Каждое клеточное условие представлено отдельным профилем.
                Сопоставление профилей помогает исследовать, как одна замена
                отражается на предсказанной активности РНК в разных типах
                клеток.
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="prediction-heading">
        <div>
          <h2 id="prediction-title">Исходная и изменённая ДНК</h2>
          <p>Модельный RNA-seq сигнал · AlphaGenome 2</p>
        </div>
      </div>
      {!data &&
        (job.science_status === "pending" ||
          job.science_status === "predicting") && (
          <AnalysisDna
            refBase={job.variant.ref}
            altBase={job.variant.alt}
            stage={
              job.status !== "completed"
                ? "Проверяем REF и получаем аннотацию VEP"
                : job.science_status === "predicting"
                  ? "Получаем предсказания AlphaGenome для REF и ALT"
                  : "Предсказания в очереди"
            }
          />
        )}
      {job.science_status === "failed" && (
        <div className="error-message">
          <p>{job.science_error}</p>
          <button className="inline-link" onClick={onRetry}>
            Повторить анализ
          </button>
        </div>
      )}
      {data && (
        <>
          <div className="plot-legend">
            <span className="ref-key">Исходная последовательность (REF)</span>
            <span className="alt-key">
              Изменённая последовательность (ALT, пунктир)
            </span>
          </div>
          <p className="plot-note">
            {data.assembly}: {data.start_0based + 1}–{data.end_0based}. Обе
            линии на одинаковых координатах и шкале. Показан выбранный канал
            RNA-seq, усреднение внутри {data.conditions[0]?.reference.length}{" "}
            геномных интервалов.
          </p>
          {data.conditions.map((c) => {
            const max = sharedMax;
            const path = (values: number[]) =>
              values
                .map(
                  (v, i) =>
                    `${i ? "L" : "M"}${60 + (i / (values.length - 1)) * 800},${230 - (v / max) * 190}`,
                )
                .join(" ");
            const marker =
              60 +
              ((data.position_1based - 1 - data.start_0based) /
                (data.end_0based - data.start_0based)) *
                800;
            return (
              <figure className="prediction-plot" key={c.condition}>
                <figcaption>
                  <h3>{conditionName(c.condition, c.name)}</h3>
                  <p>
                    {c.condition} · {c.metadata.imputation_mode || c.mode} ·
                    strand: {c.metadata.strand || "см. метаданные"}
                  </p>
                </figcaption>
                <svg
                  viewBox="0 0 900 280"
                  role="img"
                  aria-label={`REF и ALT RNA-seq в ${c.name}`}
                >
                  <line
                    className="plot-axis"
                    x1="60"
                    x2="860"
                    y1="230"
                    y2="230"
                  />
                  <line
                    className="variant-marker"
                    x1={marker}
                    x2={marker}
                    y1="30"
                    y2="230"
                  />
                  <text className="plot-label" x={marker + 6} y="25">
                    Вариант
                  </text>
                  <text className="plot-label" x="8" y="45">
                    {max.toPrecision(3)}
                  </text>
                  <text className="plot-label" x="36" y="232">
                    0
                  </text>
                  <path className="plot-ref" d={path(c.reference)} />
                  <path className="plot-alt" d={path(c.alternate)} />
                  <text className="plot-label" x="60" y="265">
                    {data.start_0based + 1}
                  </text>
                  <text className="plot-label" textAnchor="end" x="860" y="265">
                    {data.end_0based}
                  </text>
                </svg>
                <div className="difference-track">
                  <p className="plot-note">
                    Разница ALT − REF по усреднённым интервалам. Отдельная
                    увеличенная шкала, чтобы видеть небольшие изменения.
                    Усреднение сглаживает пики: они могут быть ниже максимума на
                    исходном разрешении.
                  </p>
                  <svg
                    viewBox="0 0 900 150"
                    role="img"
                    aria-label={`Разница ALT минус REF в ${c.name}`}
                  >
                    <line
                      className="plot-axis"
                      x1="60"
                      x2="860"
                      y1="75"
                      y2="75"
                    />
                    {(() => {
                      const delta = c.alternate.map(
                        (v, i) => v - c.reference[i],
                      );
                      const peak = Math.max(...delta.map(Math.abs), 1e-12);
                      return (
                        <>
                          <text className="plot-label" x="8" y="20">
                            ±{peak.toPrecision(2)}
                          </text>
                          <path
                            className="plot-ref"
                            d={delta
                              .map(
                                (v, i) =>
                                  `${i ? "L" : "M"}${60 + (i / (delta.length - 1)) * 800},${75 - (v / peak) * 50}`,
                              )
                              .join(" ")}
                          />
                        </>
                      );
                    })()}
                  </svg>
                </div>
                <p className="plot-note">
                  Макс. |ALT − REF| на исходном разрешении:{" "}
                  {c.max_abs_delta.toPrecision(4)}. Средняя разница:{" "}
                  {c.mean_delta.toPrecision(4)}.
                </p>
                <details>
                  <summary>Метаданные канала и модель</summary>
                  <p className="plot-note">
                    {data.model} / SDK {data.sdk}. Разрешение исходного трека:{" "}
                    {c.native_resolution} bp. Тип канала: {c.mode}.
                  </p>
                  <pre>{JSON.stringify(c.metadata, null, 2)}</pre>
                </details>
              </figure>
            );
          })}
          <p className="plot-note">
            Метаданные каждого канала содержат сведения о клеточном условии,
            разрешении и нормализации сигнала.
          </p>
        </>
      )}
    </section>
  );
}
