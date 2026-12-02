"use client";
import type { Job } from "@/lib/api";
import { frequency, frequencySummary, sampleName } from "@/lib/gnomad";
export function GnomadResults({
  job,
  onRetry,
}: {
  job: Job;
  onRetry: () => void;
}) {
  const summary = frequencySummary(job),
    data = job.gnomad;
  return (
    <section className="gnomad-section" aria-label="Данные gnomAD">
      <h2>Как часто встречается вариант</h2>
      <p className="gnomad-verdict">{summary.title}</p>
      <p>{summary.detail}</p>
      {job.gnomad_status === "failed" && (
        <div className="error-message" role="alert">
          <p>{job.gnomad_error}</p>
          <button className="inline-link" onClick={onRetry}>
            Повторить запрос gnomAD
          </button>
        </div>
      )}
      {data && data.samples.length > 0 && (
        <>
          <div
            className="table-scroll"
            role="region"
            aria-label="Частоты gnomAD"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>Выборка</th>
                  <th>Частота ALT</th>
                  <th>Копии ALT / проверенные копии</th>
                  <th>Качество</th>
                </tr>
              </thead>
              <tbody>
                {data.samples.map((s) => (
                  <tr key={s.kind}>
                    <th scope="row">{sampleName(s.kind)}</th>
                    <td>{s.af === null ? "Нет данных" : frequency(s.af)}</td>
                    <td>
                      {s.ac.toLocaleString("ru-RU")} /{" "}
                      {s.an.toLocaleString("ru-RU")}
                    </td>
                    <td>{s.filters.length ? s.filters.join(", ") : "PASS"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="plot-note">
            Частота — доля копий изменённой буквы (ALT): число таких копий
            делится на число проверенных копий ДНК. Например, 2 из 1 000 — это
            0,2%. Экзомы и геномы показаны отдельно.
          </p>
        </>
      )}
      <p className="plot-note">
        В сводке используется большая частота среди выборок без фильтров
        качества. Подпись «редкий» означает частоту ниже 0,1% в указанной
        выборке. Это общая частота по её участникам; состав групп и
        происхождение участников можно изучить в gnomAD.
      </p>
      {data && (
        <p className="plot-note">
          {data.source} · {data.dataset} · {data.assembly} · {data.variant_id}.
          Получено {data.retrieved_at} UTC.
        </p>
      )}
      {data?.url && (
        <a
          className="inline-link"
          href={data.url}
          target="_blank"
          rel="noreferrer"
        >
          Открыть вариант в gnomAD
        </a>
      )}
    </section>
  );
}
