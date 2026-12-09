"use client";
import { useI18n } from "@/components/locale-provider";

import { variantLabel, type Job } from "@/lib/api";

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
  const { t: tr, localeTag } = useI18n();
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
          <h2>{tr("Сводка анализа")}</h2>
          {data.target ? (
            <p>
              {tr("РНК-профиль гена")} {data.target.symbol} ·{" "}
              {data.target.transcript_id}.
              {tr(
                " Показатели рассчитаны по экзонам этого транскрипта в пределах окна. Графики показывают окружающий участок на цепи гена.",
              )}
            </p>
          ) : (
            <p>
              {tr(
                "Архивный расчёт по всему участку ДНК. Канал не выбирался по цепи гена; эти показатели нельзя приписывать экспрессии BRAF. Для анализа гена нужен новый расчёт.",
              )}
            </p>
          )}
          <p>
            {tr(
              "Сравнение предсказанного RNA-seq сигнала для референсной (REF) и альтернативной (ALT) последовательностей ДНК.",
            )}
          </p>
          <dl className="report-facts">
            <div>
              <dt>{tr("Исследуемый вариант")}</dt>
              <dd>
                {tr(variantLabel(job.variant))} · {tr(data.assembly)}
              </dd>
              <dd className="report-detail">
                {tr("REF и ALT получены из загруженного VCF.")}
              </dd>
            </div>
            <div>
              <dt>{tr("Метод")}</dt>
              <dd>
                {tr(data.model)} · {tr(data.output.replace("_", "-"))} ·
                {tr(" ")}
                {tr(data.conditions.length)} {tr(" клеточных условия")}
              </dd>
              <dd className="report-detail">
                {tr("Окно")}
                {tr(" ")}
                {tr(
                  (data.end_0based - data.start_0based).toLocaleString(
                    localeTag,
                  ),
                )}
                {tr(" ")}
                {tr(
                  "нуклеотидов; сравнение одного канала для REF и ALT в каждом условии.",
                )}
              </dd>
            </div>
          </dl>
          <div
            className="table-scroll report-table-scroll"
            role="region"
            aria-label={tr("Количественные показатели RNA-seq")}
            tabIndex={0}
          >
            <table className="report-table">
              <caption>{tr("Количественные показатели")}</caption>
              <thead>
                <tr>
                  <th scope="col">{tr("Клеточное условие")}</th>
                  <th scope="col">{tr("Макс. |ALT − REF|")}</th>
                  <th scope="col">{tr("Среднее ALT − REF")}</th>
                  {data.target && (
                    <th scope="col">
                      {tr("Изменение суммарного сигнала экзонов")}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.conditions.map((c) => (
                  <tr key={c.condition}>
                    <th scope="row">
                      {tr(conditionName(c.condition, c.name))}
                    </th>
                    <td className="numeric">
                      {tr(
                        (
                          c.gene_metrics?.max_abs_delta ?? c.max_abs_delta
                        ).toPrecision(4),
                      )}
                    </td>
                    <td className="numeric">
                      {tr(
                        (
                          c.gene_metrics?.mean_delta ?? c.mean_delta
                        ).toPrecision(4),
                      )}
                    </td>
                    {data.target && (
                      <td className="numeric">
                        {c.gene_metrics?.relative_change_percent == null
                          ? tr("Не определено при нулевом REF")
                          : `${c.gene_metrics.relative_change_percent.toPrecision(3)} %`}
                        <br />
                        {tr("Охвачено экзонных оснований: ")}
                        {c.gene_metrics?.covered_bases}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="report-detail">
            {tr(
              "Значения в единицах модельного сигнала, рассчитаны на исходном разрешении.",
            )}
          </p>
          <div className="report-interpretation">
            <div>
              <h3>{tr("Интерпретация")}</h3>
              <p>
                {tr(
                  "Показатели описывают величину и направление изменения предсказанного RNA-seq сигнала. Близкие линии REF и ALT соответствуют сходным предсказаниям в выбранном канале. Малое изменение РНК не исключает изменения активности белка. Для BRAF V600E онкогенное значение оценивается по опубликованным сведениям.",
                )}
              </p>
            </div>
            <div>
              <h3>{tr("Клеточный контекст")}</h3>
              <p>
                {tr(
                  "Каждое клеточное условие представлено отдельным профилем. Сравнивайте REF и ALT внутри каждого условия. Высоты сигналов разных условий зависят также от протокола RNA-seq.",
                )}
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="prediction-heading">
        <div>
          <h2 id="prediction-title">{tr("Исходная и изменённая ДНК")}</h2>
          <p>{tr("Модельный RNA-seq сигнал · AlphaGenome 2")}</p>
        </div>
      </div>
      {job.science_status === "failed" && (
        <div className="error-message">
          <p>{tr(job.science_error)}</p>
          <button className="inline-link" onClick={onRetry}>
            {tr("Повторить анализ")}
          </button>
        </div>
      )}
      {data && (
        <>
          <div className="plot-legend">
            <span className="ref-key">
              {tr("Исходная последовательность (REF)")}
            </span>
            <span className="alt-key">
              {tr("Изменённая последовательность (ALT, пунктир)")}
            </span>
          </div>
          <p className="plot-note">
            {tr(data.assembly)}: {tr(data.start_0based + 1)}–
            {tr(data.end_0based)}
            {tr(
              ". Обе линии на одинаковых координатах и шкале. Показан выбранный канал RNA-seq, усреднение внутри ",
            )}
            {tr(data.conditions[0]?.reference.length)}
            {tr(" ")}
            {tr("геномных интервалов.")}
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
                  <h3>{tr(conditionName(c.condition, c.name))}</h3>
                  <p>
                    {tr(c.condition)} ·{" "}
                    {tr(c.metadata.imputation_mode || c.mode)} · strand:{" "}
                    {tr(c.metadata.strand || "см. метаданные")}
                  </p>
                </figcaption>
                <svg
                  viewBox="0 0 900 280"
                  role="img"
                  aria-label={tr(`REF и ALT RNA-seq в ${c.name}`)}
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
                    {tr("Вариант")}
                  </text>
                  <text className="plot-label" x="8" y="45">
                    {tr(max.toPrecision(3))}
                  </text>
                  <text className="plot-label" x="36" y="232">
                    0
                  </text>
                  <path className="plot-ref" d={path(c.reference)} />
                  <path className="plot-alt" d={path(c.alternate)} />
                  <text className="plot-label" x="60" y="265">
                    {tr(data.start_0based + 1)}
                  </text>
                  <text className="plot-label" textAnchor="end" x="860" y="265">
                    {tr(data.end_0based)}
                  </text>
                </svg>
                <div className="difference-track">
                  <p className="plot-note">
                    {tr(
                      "Разница ALT − REF по усреднённым интервалам. Отдельная увеличенная шкала, чтобы видеть небольшие изменения. Усреднение сглаживает пики: они могут быть ниже максимума на исходном разрешении.",
                    )}
                  </p>
                  <svg
                    viewBox="0 0 900 150"
                    role="img"
                    aria-label={tr(`Разница ALT минус REF в ${c.name}`)}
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
                            ±{tr(peak.toPrecision(2))}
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
                  {tr("Макс. |ALT − REF| на исходном разрешении:")}
                  {tr(" ")}
                  {tr(c.max_abs_delta.toPrecision(4))}
                  {tr(". Средняя разница:")}
                  {tr(" ")}
                  {tr(c.mean_delta.toPrecision(4))}.
                </p>
                <details>
                  <summary>{tr("Метаданные канала и модель")}</summary>
                  <p className="plot-note">
                    {tr(data.model)} / SDK {tr(data.sdk)}
                    {tr(". Разрешение исходного трека:")}
                    {tr(" ")}
                    {tr(c.native_resolution)} {tr(" bp. Тип канала: ")}
                    {tr(c.mode)}.
                  </p>
                  <pre>{tr(JSON.stringify(c.metadata, null, 2))}</pre>
                </details>
              </figure>
            );
          })}
          <p className="plot-note">
            {tr(
              "Метаданные каждого канала содержат сведения о клеточном условии, разрешении и нормализации сигнала.",
            )}
          </p>
        </>
      )}
    </section>
  );
}
