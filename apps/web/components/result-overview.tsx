import type { Job } from "@/lib/api";
import { variantLabel } from "@/lib/api";
import { frequencySummary } from "@/lib/gnomad";
import { classificationCopy } from "@/lib/clinvar-terms";
export function ResultOverview({ job }: { job: Job }) {
  const f = frequencySummary(job);
  const genes = [
    ...new Set(
      job.vep?.record.transcript_consequences
        ?.map((t) => t.gene_symbol)
        .filter(Boolean) ?? [],
    ),
  ];
  const c = job.clinvar?.records[0]?.classifications;
  const known = c?.find((c) => c.kind === "germline") ?? c?.[0];
  const consequence = job.vep?.record.most_severe_consequence;
  const consequenceLabels: Record<string, string> = {
    missense_variant: "Замена аминокислоты в белке",
    synonymous_variant: "Синонимичная замена",
    intron_variant: "Изменение во внутригeнном некодирующем участке",
    intergenic_variant: "Изменение между генами",
    splice_acceptor_variant: "Участок сплайсинга",
    splice_donor_variant: "Участок сплайсинга",
  };
  return (
    <section
      className="result-overview"
      aria-labelledby="result-overview-title"
    >
      <div className="overview-heading">
        <h2 id="result-overview-title">Краткий результат</h2>
        <p>
          {variantLabel(job.variant)} · {job.variant.assembly}
        </p>
      </div>
      <div className="overview-columns">
        <div>
          <h3>Что затронуто</h3>
          <p className="overview-value">
            {genes.length
              ? genes.slice(0, 3).join(", ")
              : consequence === "intergenic_variant"
                ? "Межгенный участок"
                : job.vep
                  ? "Ген в аннотации не указан"
                  : "Ген уточняется"}
          </p>
          <p>
            {consequence
              ? (consequenceLabels[consequence] ??
                consequence.replaceAll("_", " "))
              : job.status === "failed"
                ? "Аннотация требует повторного запроса."
                : "Проверяем расположение варианта."}
          </p>
        </div>
        <div>
          <h3>Насколько редкий</h3>
          <p className="overview-value">{f.title}</p>
          <p>{f.detail}</p>
        </div>
        <div>
          <h3>Что известно в ClinVar</h3>
          <p className="overview-value">
            {known
              ? classificationCopy(known.kind, known.description).value
              : job.clinvar_status === "not_found"
                ? "Запись не найдена"
                : job.clinvar_status === "failed"
                  ? "Сведения временно недоступны"
                  : job.clinvar_status === "found"
                    ? "Запись без классификации"
                    : "Сведения загружаются"}
          </p>
          <p>
            {known
              ? `${classificationCopy(known.kind, known.description).title}. Все категории и источники — в подробностях ниже.`
              : job.clinvar_status === "found"
                ? "Запись найдена; сводная классификация не представлена. Исходная запись доступна в подробностях."
                : job.clinvar_status === "not_found"
                  ? "Для точной замены в выбранной сборке запись не найдена."
                  : job.clinvar_status === "failed"
                    ? "Запрос можно повторить в разделе ClinVar."
                    : "Проверяем опубликованные оценки для точной замены."}
          </p>
        </div>
      </div>
    </section>
  );
}
