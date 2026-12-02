"use client";
import { useI18n } from "@/components/locale-provider";

import type { Job } from "@/lib/api";
import { frequency, frequencySummary, sampleName } from "@/lib/gnomad";
export function GnomadResults({
  job,
  onRetry,
}: {
  job: Job;
  onRetry: () => void;
}) {
  const { t: tr, localeTag } = useI18n();
  const summary = frequencySummary(job, localeTag),
    data = job.gnomad;
  return (
    <section className="gnomad-section" aria-label={tr("Данные gnomAD")}>
      <h2>{tr("Как часто встречается вариант")}</h2>
      <p className="gnomad-verdict">{tr(summary.title)}</p>
      <p>{tr(summary.detail)}</p>
      {job.gnomad_status === "failed" && (
        <div className="error-message" role="alert">
          <p>{tr(job.gnomad_error)}</p>
          <button className="inline-link" onClick={onRetry}>
            {tr("Повторить запрос gnomAD")}
          </button>
        </div>
      )}
      {data && data.samples.length > 0 && (
        <>
          <div
            className="table-scroll"
            role="region"
            aria-label={tr("Частоты gnomAD")}
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>{tr("Выборка")}</th>
                  <th>{tr("Частота ALT")}</th>
                  <th>{tr("Копии ALT / проверенные копии")}</th>
                  <th>{tr("Качество")}</th>
                </tr>
              </thead>
              <tbody>
                {data.samples.map((s) => (
                  <tr key={s.kind}>
                    <th scope="row">{tr(sampleName(s.kind))}</th>
                    <td>
                      {tr(
                        s.af === null
                          ? "Нет данных"
                          : frequency(s.af, localeTag),
                      )}
                    </td>
                    <td>
                      {tr(s.ac.toLocaleString(localeTag))} /{tr(" ")}
                      {tr(s.an.toLocaleString(localeTag))}
                    </td>
                    <td>
                      {tr(s.filters.length ? s.filters.join(", ") : "PASS")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="plot-note">
            {tr(
              "Частота — доля копий изменённой буквы (ALT): число таких копий делится на число проверенных копий ДНК. Например, 2 из 1 000 — это 0,2%. Экзомы и геномы показаны отдельно.",
            )}
          </p>
        </>
      )}
      <p className="plot-note">
        {tr(
          "В сводке используется большая частота среди выборок без фильтров качества. Подпись «редкий» означает частоту ниже 0,1% в указанной выборке. Это общая частота по её участникам; состав групп и происхождение участников можно изучить в gnomAD.",
        )}
      </p>
      {data && (
        <p className="plot-note">
          {tr(data.source)} · {tr(data.dataset)} · {tr(data.assembly)} ·{" "}
          {tr(data.variant_id)}
          {tr(". Получено ")}
          {tr(data.retrieved_at)} UTC.
        </p>
      )}
      {data?.url && (
        <a
          className="inline-link"
          href={data.url}
          target="_blank"
          rel="noreferrer"
        >
          {tr("Открыть вариант в gnomAD")}
        </a>
      )}
    </section>
  );
}
