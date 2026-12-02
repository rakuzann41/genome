"use client";
import { useI18n } from "@/components/locale-provider";

import type { Job } from "@/lib/api";
import { classificationCopy, conditionLabel } from "@/lib/clinvar-terms";
const reviews: Record<string, string> = {
  "reviewed by expert panel": "Проверено экспертной группой",
  "practice guideline": "Оценка представлена в практическом руководстве",
  "criteria provided, multiple submitters, no conflicts":
    "Несколько организаций, оценки согласуются",
  "criteria provided, conflicting classifications":
    "Организации представили разные оценки",
  "criteria provided, single submitter": "Оценку предоставила одна организация",
  "criteria provided, multiple submitters":
    "Оценки предоставили несколько организаций",
  "no assertion criteria provided": "Критерии оценки не представлены",
};
export function ClinvarResults({
  job,
  onRetry,
}: {
  job: Job;
  onRetry: () => void;
}) {
  const { t: tr } = useI18n();
  if (!job.clinvar_status || job.status === "failed") return null;
  const data = job.clinvar;
  return (
    <section className="clinvar-section" aria-labelledby="clinvar-title">
      <div className="prediction-heading">
        <div>
          <h2 id="clinvar-title">{tr("ClinVar: сведения о варианте")}</h2>
          <p>{tr("Что известно о выбранной замене · NCBI")}</p>
        </div>
        <a
          className="inline-link"
          href="https://www.ncbi.nlm.nih.gov/clinvar/"
          target="_blank"
          rel="noreferrer"
        >
          {tr("О базе ClinVar")}
        </a>
      </div>
      {["pending", "fetching"].includes(job.clinvar_status) && (
        <p role="status">
          {tr(
            job.status === "completed"
              ? "Получаем сведения ClinVar…"
              : "Поиск ClinVar начнётся после проверки варианта по GRCh38.",
          )}
        </p>
      )}
      {job.clinvar_status === "failed" && (
        <div className="error-message" role="alert">
          <p>{tr(job.clinvar_error)}</p>
          <button className="inline-link" onClick={onRetry}>
            {tr("Повторить запрос ClinVar")}
          </button>
        </div>
      )}
      {job.clinvar_status === "not_found" && (
        <p>
          {tr(
            "Для точной замены REF → ALT в сборке GRCh38 запись ClinVar не найдена.",
          )}
        </p>
      )}
      {job.clinvar_status === "found" &&
        data?.records.map((record) => {
          const gene = record.title.match(/\(([^():]+)\):c\./)?.[1];
          return (
            <article key={record.id} className="clinvar-record">
              <div className="clinvar-record-heading">
                <h3>{tr(gene ? `Ген ${gene}` : "Запись варианта")}</h3>
                <a
                  className="inline-link"
                  href={record.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr(record.accession)} ↗
                </a>
              </div>
              {record.classifications.length > 1 && (
                <p className="clinvar-context-note">
                  {tr(
                    "Один вариант рассматривается в нескольких контекстах. Смысл каждой оценки приведён ниже.",
                  )}
                </p>
              )}
              {record.classifications.length === 0 && (
                <p>
                  {tr(
                    "Запись найдена; классификация в сводке ClinVar не представлена.",
                  )}
                </p>
              )}
              {record.classifications.map((c) => {
                const copy = classificationCopy(c.kind, c.description);
                return (
                  <div key={c.kind} className="clinvar-classification">
                    <h4>{tr(copy.title)}</h4>
                    <div className="clinvar-assessment">
                      <p className="clinvar-description">{tr(copy.value)}</p>
                      <p className="clinvar-meaning">{tr(copy.explanation)}</p>
                      {c.conditions.length > 0 && (
                        <p className="clinvar-condition-preview">
                          {tr("В записи: ")}
                          {tr(conditionLabel(c.conditions[0]))}
                          {tr(
                            c.conditions.length > 1
                              ? ` и ещё ${c.conditions.length - 1}`
                              : "",
                          )}
                          .
                        </p>
                      )}
                      <details className="clinvar-details">
                        <summary>
                          {tr("Доказательства и связанные состояния")}
                          {tr(
                            c.conditions.length > 0
                              ? ` (${c.conditions.length})`
                              : "",
                          )}
                        </summary>
                        <dl className="clinvar-facts">
                          <div>
                            <dt>{tr("Кто оценивал")}</dt>
                            <dd>
                              {tr(
                                c.review_status
                                  ? reviews[c.review_status] || c.review_status
                                  : "Не указано в сводке",
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt>{tr("Последняя оценка")}</dt>
                            <dd>
                              {tr(
                                c.last_evaluated
                                  ? c.last_evaluated
                                      .slice(0, 10)
                                      .replaceAll("/", "-")
                                  : "Дата не указана",
                              )}
                            </dd>
                          </div>
                        </dl>
                        {c.conditions.length > 0 && (
                          <div className="clinvar-conditions">
                            <p>
                              {tr(
                                "Состояния, перечисленные в этой категории записи ClinVar",
                              )}
                            </p>
                            <ul>
                              {c.conditions.map((original, i) => (
                                <li key={i}>
                                  {tr(conditionLabel(original))}
                                  {conditionLabel(original) !== original && (
                                    <span className="clinvar-source-term">
                                      {tr(" ")}— {tr(original)}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <p className="clinvar-original">
                          {tr("Исходная оценка: ")}
                          {tr(c.description)}
                          {tr(". Статус проверки:")}
                          {tr(" ")}
                          {tr(c.review_status || "не указан")}.
                        </p>
                      </details>
                    </div>
                  </div>
                );
              })}
              <details className="clinvar-provenance">
                <summary>{tr("Обозначение варианта и источник")}</summary>
                <p>{tr(record.title)}</p>
                <p>
                  {tr("Точное сопоставление: ")}
                  {tr(data.query_spdi)}.
                </p>
                <p>
                  {tr("Данные получены:")}
                  {tr(" ")}
                  {tr(data.retrieved_at.slice(0, 19).replace("T", " "))} UTC ·
                  {tr(" ")}
                  {tr(data.source)}.
                </p>
                <a
                  className="inline-link"
                  href={record.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr("Открыть полную запись NCBI ClinVar")}
                </a>
                <p>
                  <a
                    className="inline-link"
                    href="https://www.ncbi.nlm.nih.gov/clinvar/docs/clinsig/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {tr("Как ClinVar определяет категории оценки")}
                  </a>
                </p>
              </details>
            </article>
          );
        })}
    </section>
  );
}
