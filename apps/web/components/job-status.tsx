"use client";
import { useI18n } from "@/components/locale-provider";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type Job, variantLabel } from "@/lib/api";
import { AnalysisDna } from "./analysis-dna";
import { PredictionResults } from "./prediction-results";
import { ClinvarResults } from "./clinvar-results";
import { GnomadResults } from "./gnomad-results";
import { ResultOverview } from "./result-overview";
import { ResultAssistant } from "./result-assistant";
import { frequencySummary } from "@/lib/gnomad";

export function JobStatus({ id }: { id: string }) {
  const { t: tr, localeTag } = useI18n();
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    api<Job>(`/jobs/${encodeURIComponent(id)}`)
      .then((value) => {
        if (cancelled) return;
        setJob(value);
        setError("");
        if (
          value.status === "queued" ||
          value.status === "annotating" ||
          (value.status === "completed" &&
            (["pending", "predicting"].includes(value.science_status) ||
              ["pending", "fetching"].includes(value.clinvar_status) ||
              ["pending", "fetching"].includes(value.gnomad_status)))
        )
          timer = setTimeout(() => setAttempt((n) => n + 1), 2000);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id, attempt]);
  async function retry() {
    try {
      setError("");
      setJob(await api<Job>(`/jobs/${id}/retry`, { method: "POST" }));
      setAttempt((n) => n + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось повторить запрос.",
      );
    }
  }
  async function retryClinvar() {
    try {
      setError("");
      setJob(await api<Job>(`/jobs/${id}/clinvar/retry`, { method: "POST" }));
      setAttempt((n) => n + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось повторить запрос ClinVar.",
      );
    }
  }
  async function retryGnomad() {
    try {
      setError("");
      setJob(await api<Job>(`/jobs/${id}/gnomad/retry`, { method: "POST" }));
      setAttempt((n) => n + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось повторить запрос gnomAD.",
      );
    }
  }
  if (!job)
    return (
      <section className="job-loading">
        <h1>
          {tr(error ? "Не удалось открыть задание" : "Открываем задание")}
        </h1>
        <p role={error ? "alert" : "status"}>
          {tr(error || "Получаем данные…")}
        </p>
        {error && (
          <button className="button" onClick={() => setAttempt((n) => n + 1)}>
            {tr("Повторить загрузку")}
          </button>
        )}
      </section>
    );
  const record = job.vep?.record;
  const names = {
    queued: "В очереди",
    annotating: "Проверяем REF и запрашиваем Ensembl VEP…",
    completed: "Аннотация получена",
    failed: "Анализ не выполнен",
  };
  return (
    <>
      <Link className="back-link" href="/lab">
        {tr("В лабораторию")}
      </Link>
      <div className="job-heading">
        <h1>{tr(record ? "Результаты анализа" : "Задание сохранено")}</h1>
        <p role="status">{tr(names[job.status])}</p>
      </div>
      {error && (
        <div className="error-message" role="alert">
          <p>{tr(error)}</p>
          <button
            className="inline-link"
            onClick={() => setAttempt((n) => n + 1)}
          >
            {tr("Повторить загрузку")}
          </button>
        </div>
      )}
      {!job.predictions &&
        job.status !== "failed" &&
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
      <ResultOverview job={job} />
      <ResultAssistant
        key={
          job.explanation_revision ??
          `${job.science_revision}|${job.clinvar_status}|${job.gnomad_status}`
        }
        job={job}
      />
      <p className="result-details-intro">{tr("Подробности исследования")}</p>
      <details className="result-disclosure" data-provider="gnomad">
        <summary>
          <span>
            {tr("Частота варианта в популяционных данных")}
            <small>gnomAD</small>
          </span>
          <span>{tr(frequencySummary(job, localeTag).title)}</span>
        </summary>
        <GnomadResults job={job} onRetry={() => void retryGnomad()} />
      </details>
      <details className="result-disclosure" data-provider="clinvar">
        <summary>
          <span>
            {tr("Связь варианта с заболеваниями")}
            <small>ClinVar</small>
          </span>
          <span>
            {tr(
              job.clinvar_status === "found"
                ? new Set(
                    job.clinvar?.records.flatMap((r) =>
                      r.classifications.map((c) => c.kind),
                    ) ?? [],
                  ).size
                  ? `Категорий оценки: ${new Set(job.clinvar?.records.flatMap((r) => r.classifications.map((c) => c.kind)) ?? []).size}`
                  : "Классификация не указана"
                : job.clinvar_status === "not_found"
                  ? "Запись не найдена"
                  : job.clinvar_status === "failed"
                    ? "Запрос требует повтора"
                    : "Сведения загружаются",
            )}
          </span>
        </summary>
        <ClinvarResults job={job} onRetry={() => void retryClinvar()} />
      </details>
      {job.status !== "failed" && (
        <details
          className="result-disclosure"
          data-provider="alphagenome"
          open={!job.predictions}
        >
          <summary>
            <span>
              {tr("Предсказанное изменение активности генов")}
              <small>AlphaGenome</small>
            </span>
            <span>
              {tr(
                job.predictions
                  ? `Сравнение типов клеток: ${job.predictions.conditions.length}`
                  : job.science_status === "failed"
                    ? "Запрос требует повтора"
                    : "Анализ выполняется",
              )}
            </span>
          </summary>
          <PredictionResults
            key={job.science_revision}
            job={job}
            onRetry={() => void retry()}
          />
        </details>
      )}
      <details
        className="result-disclosure"
        data-provider="vep"
        open={job.status === "failed"}
      >
        <summary>
          <span>
            {tr("Расположение варианта и его последствия")}
            <small>Ensembl VEP</small>
          </span>
          <span>
            {tr(
              record
                ? ((
                    {
                      missense_variant: "Замена аминокислоты",
                      synonymous_variant: "Синонимичная замена",
                      intron_variant: "Участок внутри гена",
                      intergenic_variant: "Участок между генами",
                      splice_acceptor_variant: "Участок сплайсинга",
                      splice_donor_variant: "Участок сплайсинга",
                    } as Record<string, string>
                  )[record.most_severe_consequence] ??
                    "Последствие описано в подробностях")
                : names[job.status],
            )}
          </span>
        </summary>
        <div className="job-grid">
          <section className="job-details">
            <h2>{tr("Выбранный вариант")}</h2>
            <p className="variant-display">{tr(variantLabel(job.variant))}</p>
            <dl>
              <div>
                <dt>{tr("Сборка")}</dt>
                <dd>GRCh38</dd>
              </div>
              <div>
                <dt>{tr("Эталонный аллель REF")}</dt>
                <dd>
                  {tr(
                    job.reference_checked
                      ? "Проверен по Ensembl"
                      : "Ещё не подтверждён",
                  )}
                </dd>
              </div>
              <div>
                <dt>{tr("Создано")}</dt>
                <dd>
                  {tr(new Date(job.created_at).toLocaleString(localeTag))}
                </dd>
              </div>
            </dl>
            <p className="reference-note">
              {tr(
                "Аннотация VEP описывает расположение варианта и его возможные последствия для транскриптов.",
              )}
            </p>
          </section>
          <section className="job-stages">
            <h2>Ensembl VEP</h2>
            {record ? (
              <>
                <p className="variant-display">
                  {tr(record.most_severe_consequence.replaceAll("_", " "))}
                </p>
                <p>
                  {tr(
                    "Наиболее серьёзное аннотированное последствие среди транскриптов.",
                  )}
                </p>
                <a
                  className="inline-link"
                  href="https://www.ensembl.org/info/docs/tools/vep/index.html"
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr("Источник и метод")}
                </a>
              </>
            ) : job.status === "failed" ? (
              <>
                <p className="error-message" role="alert">
                  {tr(job.error)}
                </p>
                <button className="button" onClick={() => void retry()}>
                  {tr("Повторить анализ")}
                </button>
              </>
            ) : (
              <p>
                {tr(
                  "Задание выполняется на сервере. Вы можете оставить страницу открытой или вернуться позже.",
                )}
              </p>
            )}
          </section>
        </div>
        {record && (
          <section style={{ marginTop: 40 }}>
            <details className="transcript-details">
              <summary>
                {tr("Последствия для транскриптов (")}
                {tr(record.transcript_consequences?.length || 0)})
              </summary>
              {record.transcript_consequences?.length ? (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{tr("Ген")}</th>
                        <th>{tr("Транскрипт")}</th>
                        <th>{tr("Последствия")}</th>
                        <th>Impact VEP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {record.transcript_consequences.map((t) => (
                        <tr key={t.transcript_id}>
                          <td>{tr(t.gene_symbol || t.gene_id)}</td>
                          <td>
                            <a
                              href={`https://www.ensembl.org/Homo_sapiens/Transcript/Summary?t=${encodeURIComponent(t.transcript_id)}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {tr(t.transcript_id)}
                            </a>
                          </td>
                          <td>{tr(t.consequence_terms.join(", "))}</td>
                          <td>{tr(t.impact)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>
                  {tr(
                    "Перекрывающихся транскриптов не найдено. Вариант может находиться между генами.",
                  )}
                </p>
              )}
            </details>
          </section>
        )}
      </details>
      <p className="retention-note">
        {tr(
          "Задание доступно 24 часа. Сохраните адрес страницы, чтобы вернуться.",
        )}
      </p>
    </>
  );
}
