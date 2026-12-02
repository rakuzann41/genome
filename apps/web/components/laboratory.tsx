"use client";
import { useI18n } from "@/components/locale-provider";

import { ChangeEvent, DragEvent, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  UploadCloud,
  FileText,
  Check,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import { api, Upload } from "@/lib/api";

const MAX_BYTES = 1_048_576;
export function Laboratory() {
  const { t: tr } = useI18n();
  const router = useRouter();
  const search = useSearchParams();
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const [upload, setUpload] = useState<Upload | null>(null);
  const [selected, setSelected] = useState(0);
  const [busy, setBusy] = useState<"checking" | "creating" | null>(null);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [retryText, setRetryText] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function validate(vcf: string, name: string) {
    setBusy("checking");
    setError("");
    setUpload(null);
    setFileName(name);
    setRetryText(vcf);
    try {
      const result = await api<Upload>("/uploads", {
        method: "POST",
        body: JSON.stringify({ vcf }),
      });
      setUpload(result);
      setSelected(0);
      setRetryText(null);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Не удалось проверить файл.",
      );
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }
  async function sample() {
    if (pending.current) return;
    pending.current = true;
    setError("");
    setBusy("checking");
    setRetryText(null);
    try {
      const response = await fetch("/examples/learning.vcf");
      if (!response.ok)
        throw new Error(
          "Пример VCF недоступен. Попробуйте загрузить его ещё раз.",
        );
      await validate(await response.text(), "learning.vcf");
    } catch (error) {
      pending.current = false;
      setError(
        error instanceof Error ? error.message : "Не удалось открыть пример.",
      );
      setBusy(null);
    }
  }
  async function file(file: File | undefined) {
    if (!file || pending.current) return;
    setError("");
    setUpload(null);
    setRetryText(null);
    setFileName(file.name);
    if (!file.name.toLowerCase().endsWith(".vcf")) {
      setError("Выберите несжатый файл с расширением .vcf.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Файл должен быть не больше 1 MiB.");
      return;
    }
    pending.current = true;
    setBusy("checking");
    try {
      await validate(await file.text(), file.name);
    } catch {
      pending.current = false;
      setBusy(null);
      setError("Не удалось прочитать файл. Выберите его ещё раз.");
    }
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length !== 1) {
      setError("Загрузите один VCF за раз.");
      return;
    }
    void file(event.dataTransfer.files[0]);
  }
  async function createJob() {
    if (!upload || pending.current) return;
    pending.current = true;
    setBusy("creating");
    setError("");
    try {
      const job = await api<{ id: string }>("/jobs", {
        method: "POST",
        body: JSON.stringify({ upload_id: upload.id, variant_index: selected }),
      });
      router.push(`/analysis/${job.id}`);
    } catch (error) {
      pending.current = false;
      setError(
        error instanceof Error ? error.message : "Не удалось создать задание.",
      );
      setBusy(null);
    }
  }
  return (
    <div className="lab-grid">
      <div className="lab-workspace">
        {!upload ? (
          <section
            className={`upload-panel ${dragging ? "is-dragging" : ""}`}
            aria-labelledby="upload-title"
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
          >
            <div className="upload-illustration">
              <UploadCloud size={36} strokeWidth={1.2} aria-hidden="true" />
            </div>
            <h2 id="upload-title">{tr("Начните с файла")}</h2>
            <p>
              {tr("Перетащите VCF сюда")}
              <br />
              {tr("или выберите его на устройстве.")}
            </p>
            <input
              ref={input}
              className="visually-hidden"
              type="file"
              accept=".vcf"
              aria-label={tr("Выбрать VCF-файл")}
              disabled={Boolean(busy)}
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                void file(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <button
              className="button"
              onClick={() => input.current?.click()}
              disabled={Boolean(busy)}
              aria-busy={busy === "checking"}
            >
              {tr(busy === "checking" ? "Проверяем файл…" : "Выбрать VCF-файл")}
            </button>
            <p className="format-note">
              {tr("GRCh38, до 1 MiB, не больше 100 вариантов")}
            </p>
            <div
              className={`sample-entry ${search.has("example") ? "sample-suggested" : ""}`}
            >
              <FileText size={21} strokeWidth={1.5} aria-hidden="true" />
              <div>
                <strong>{tr("Пока нет своего файла?")}</strong>
                <p>{tr("Попробуйте пример VCF.")}</p>
              </div>
              <button
                className="inline-link"
                onClick={() => void sample()}
                disabled={Boolean(busy)}
              >
                {tr("Открыть пример VCF ")}
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : (
          <section className="variant-panel" aria-labelledby="variants-title">
            <div className="validation-success" role="status">
              <Check size={18} aria-hidden="true" />
              <span>{tr("Структура файла проверена")}</span>
            </div>
            <div className="file-heading">
              <span className="file-name">
                <FileText size={19} aria-hidden="true" />
                {tr(fileName)}
              </span>
              <button
                className="inline-link"
                disabled={Boolean(busy)}
                onClick={() => {
                  setUpload(null);
                  setError("");
                }}
              >
                {tr("Другой файл")}
              </button>
            </div>
            <h2 id="variants-title">{tr("Выберите вариант")}</h2>
            <p>
              {tr(
                "Выберите запись для анализа. Замена уже указана в VCF: REF — исходная буква, ALT — альтернативная. Вручную менять буквы не нужно.",
              )}
            </p>
            <div
              className="table-scroll"
              role="region"
              aria-label={tr("Генетические варианты")}
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">{tr("Выбор")}</th>
                    <th scope="col">{tr("Хромосома")}</th>
                    <th scope="col">{tr("Позиция")}</th>
                    <th scope="col">{tr("Замена REF → ALT")}</th>
                  </tr>
                </thead>
                <tbody>
                  {upload.variants.map((variant, index) => (
                    <tr
                      key={index}
                      className={selected === index ? "selected-row" : ""}
                    >
                      <td>
                        <input
                          type="radio"
                          name="variant"
                          aria-label={tr(
                            `Вариант ${index + 1}: ${variant.chromosome}, ${variant.position_1based}, ${variant.ref} на ${variant.alt}`,
                          )}
                          checked={selected === index}
                          onChange={() => setSelected(index)}
                          disabled={Boolean(busy)}
                        />
                      </td>
                      <td>{tr(variant.chromosome)}</td>
                      <td className="numeric">
                        {tr(variant.position_1based.toLocaleString("en-US"))}
                      </td>
                      <td>
                        <span className="base-letter">{tr(variant.ref)}</span>
                        <span className="base-arrow">→</span>
                        <span className="base-letter">{tr(variant.alt)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="reference-note">
              {tr(
                "Сборка GRCh38. Совпадение REF с эталонным геномом ещё не проверялось.",
              )}
            </p>
            <div className="submit-row">
              <button
                className="button"
                onClick={() => void createJob()}
                disabled={Boolean(busy)}
                aria-busy={busy === "creating"}
              >
                {tr(busy === "creating" ? "Сохраняем…" : "Создать задание")}
              </button>
              <span>
                {tr("Сохраним выбранный вариант")}
                <br />
                {tr("и подготовим задание.")}
              </span>
            </div>
          </section>
        )}
        {error && (
          <div className="error-message" role="alert">
            <p>{tr(error)}</p>
            {retryText !== null && (
              <button
                className="inline-link"
                disabled={Boolean(busy)}
                onClick={() => {
                  if (!pending.current) {
                    pending.current = true;
                    void validate(retryText, fileName);
                  }
                }}
              >
                <RotateCcw size={16} aria-hidden="true" />
                {tr("Повторить проверку")}
              </button>
            )}
          </div>
        )}
      </div>
      <aside className="lab-aside">
        <h2>{tr("Что внутри VCF?")}</h2>
        <p>
          {tr(
            "Это список отличий от эталонного генома. Например, там, где в эталоне стоит A, в файле может быть G.",
          )}
        </p>
        <div
          className="base-comparison"
          aria-label={tr("Пример замены: A на G")}
        >
          <span>A</span>
          <ArrowRight size={22} strokeWidth={1.2} aria-hidden="true" />
          <span>G</span>
        </div>
        <h3>{tr("Что проверяем сейчас")}</h3>
        <p>
          {tr(
            "Формат, сборку, координаты и допустимость записей. После создания задания проверим REF по GRCh38 и получим аннотацию Ensembl VEP.",
          )}
        </p>
        <h3>{tr("Конфиденциальность данных")}</h3>
        <p>
          {tr(
            "Не загружайте персональный геном. Сохраняются только варианты, без имён образцов и генотипов. Записи доступны 24 часа.",
          )}
        </p>
        <a className="inline-link" href="/examples/learning.vcf" download>
          {tr("Скачать пример VCF")}
        </a>
      </aside>
    </div>
  );
}
