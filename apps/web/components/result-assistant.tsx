"use client";
import { useState } from "react";
import { api, type Job } from "@/lib/api";
import { plainExplanation } from "@/lib/explanation";
export function ResultAssistant({ job }: { job: Job }) {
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
      aria-label="Ассистент по всему результату"
    >
      <div className="assistant-action">
        <button
          className="button"
          disabled={!ready || busy}
          onClick={() => void explain()}
        >
          {busy ? "Готовим объяснение…" : "Объяснить весь результат"}
        </button>
        <p>
          {ready
            ? "VEP, ClinVar, gnomAD и AlphaGenome — простым языком."
            : "Объяснение будет доступно после завершения запросов к источникам."}
        </p>
      </div>
      {open && (
        <aside className="explanation-panel" aria-label="Объяснение результата">
          <div className="prediction-heading">
            <h3>Объяснение всего результата</h3>
            <button className="inline-link" onClick={() => setOpen(false)}>
              Закрыть
            </button>
          </div>
          {busy ? (
            <p role="status">
              Сопоставляем сохранённые результаты четырёх источников…
            </p>
          ) : error ? (
            <>
              <p role="alert">{error}</p>
              <button className="inline-link" onClick={() => void explain()}>
                Повторить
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
                          <h4>{first.trim().replace(/:$/, "")}</h4>
                          <p>{rest.join("\n")}</p>
                        </>
                      ) : (
                        <p>{block}</p>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
          <p className="plot-note">
            На основе текущих сохранённых данных VEP, ClinVar, gnomAD и
            AlphaGenome.
          </p>
        </aside>
      )}
    </section>
  );
}
