"use client";
import { useI18n } from "@/components/locale-provider";

import { useState } from "react";
import { api, type Job } from "@/lib/api";
import { plainExplanation } from "@/lib/explanation";
export function ResultAssistant({ job }: { job: Job }) {
  const { t: tr } = useI18n();
  const [open, setOpen] = useState(false),
    [text, setText] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const ready =
    job.status === "failed" ||
    (job.status === "completed" &&
      ["completed", "failed"].includes(job.science_status) &&
      ["found", "not_found", "failed"].includes(job.clinvar_status) &&
      ["found", "not_found", "unsupported", "failed"].includes(
        job.gnomad_status,
      ));
  async function explain() {
    setOpen(true);
    if (text || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ text: string; revision?: string }>(
        `/jobs/${job.id}/explain`,
        { method: "POST" },
      );
      if (
        result.revision &&
        job.explanation_revision &&
        result.revision !== job.explanation_revision
      )
        throw new Error(
          "Результат обновился. Обновите страницу и откройте объяснение повторно.",
        );
      setText(result.text);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Не удалось получить объяснение.",
      );
    } finally {
      setBusy(false);
    }
  }
  const headings = new Set([
    "Вариант и VEP",
    "Что известно в ClinVar",
    "Частота в gnomAD",
    "Сравнение AlphaGenome",
    "Общая картина",
  ]);
  return (
    <section
      className="result-assistant"
      aria-label={tr("Ассистент по всему результату")}
    >
      <div className="assistant-action">
        <button
          className="button"
          disabled={!ready || busy}
          onClick={() => void explain()}
        >
          {tr(busy ? "Готовим объяснение…" : "Объяснить весь результат")}
        </button>
        <p>
          {tr(
            ready
              ? "VEP, ClinVar, gnomAD и AlphaGenome — простым языком."
              : "Объяснение будет доступно после завершения запросов к источникам.",
          )}
        </p>
      </div>
      {open && (
        <aside
          className="explanation-panel"
          aria-label={tr("Объяснение результата")}
        >
          <div className="prediction-heading">
            <h3>{tr("Объяснение всего результата")}</h3>
            <button className="inline-link" onClick={() => setOpen(false)}>
              {tr("Закрыть")}
            </button>
          </div>
          {busy ? (
            <p role="status">
              {tr("Сопоставляем сохранённые результаты четырёх источников…")}
            </p>
          ) : error ? (
            <>
              <p role="alert">{tr(error)}</p>
              <button className="inline-link" onClick={() => void explain()}>
                {tr("Повторить")}
              </button>
            </>
          ) : (
            <div className="explanation-text">
              {plainExplanation(text)
                .split(/\n\s*\n/)
                .map((block, i) => {
                  const [first, ...rest] = block.trim().split("\n");
                  return (
                    <div key={i}>
                      {headings.has(first.trim().replace(/:$/, "")) ? (
                        <>
                          <h4>{tr(first.trim().replace(/:$/, ""))}</h4>
                          <p>{tr(rest.join("\n"))}</p>
                        </>
                      ) : (
                        <p>{tr(block)}</p>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
          <p className="plot-note">
            {tr(
              "На основе текущих сохранённых данных VEP, ClinVar, gnomAD и AlphaGenome.",
            )}
          </p>
        </aside>
      )}
    </section>
  );
}
