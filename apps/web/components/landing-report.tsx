import { getI18n } from "@/lib/i18n-server";
import Link from "next/link";
import example from "@/lib/braf-example.json";

const names: Record<string, string> = {
  "CL:0000047": "Нейральная стволовая клетка",
  "CL:0000115": "Эндотелиальная клетка",
};

export async function LandingReport({
  expanded = false,
}: {
  expanded?: boolean;
}) {
  const { t: tr, localeTag } = await getI18n();
  const sample = example.gnomad.samples[0];
  const prediction = example.predictions;
  const conditions = expanded
    ? prediction.conditions
    : prediction.conditions.slice(0, 1);
  const max = Math.max(
    ...prediction.conditions.flatMap((c) => [...c.reference, ...c.alternate]),
    1,
  );
  const binCount = prediction.conditions[0].reference.length;
  const binWidth = (prediction.end_0based - prediction.start_0based) / binCount;
  // Use both alleles and both conditions to keep the same focus and scale.
  const signalBins = Array.from(
    { length: binCount },
    (_, index) => index,
  ).filter((index) =>
    prediction.conditions.some(
      (c) => Math.max(c.reference[index], c.alternate[index]) > max * 0.01,
    ),
  );
  const focusStart = Math.max(0, (signalBins[0] ?? 0) - 8);
  const focusEnd = Math.min(binCount, (signalBins.at(-1) ?? binCount - 1) + 9);
  const focusStartPosition =
    prediction.start_0based + focusStart * binWidth + 1;
  const focusEndPosition = prediction.start_0based + focusEnd * binWidth;
  const path = (
    values: number[],
    start = focusStart,
    end = focusEnd,
    baseline = 190,
    height = 140,
  ) =>
    values
      .slice(start, end)
      .map(
        (value, index) =>
          `${index ? "L" : "M"}${48 + ((index + 0.5) / (end - start)) * 804},${baseline - (value / max) * height}`,
      )
      .join(" ");
  const marker =
    48 +
    ((prediction.position_1based - 1 - prediction.start_0based) /
      (prediction.end_0based - prediction.start_0based)) *
      804;

  return (
    <article className="landing-report" aria-labelledby="example-title">
      <header className="example-heading">
        <div>
          <p>{tr("Пример готового отчёта")}</p>
          <h3 id="example-title">BRAF V600E</h3>
        </div>
        <p>GRCh38 · chr7:140 753 336 · A → T</p>
      </header>
      <dl className="example-facts">
        <div>
          <dt>{tr("Что затрагивает")}</dt>
          <dd>{tr("Белок BRAF")}</dd>
          <dd className="example-detail">
            {tr("Замена аминокислоты в позиции 600.")}
          </dd>
          <dd>
            <a href="https://www.ensembl.org/Homo_sapiens/Variation/Explore?v=rs113488022">
              Ensembl VEP
            </a>
          </dd>
        </div>
        <div>
          <dt>{tr("Как часто встречается")}</dt>
          <dd>
            {tr(
              (sample.af * 100).toLocaleString(localeTag, {
                maximumSignificantDigits: 4,
              }),
            )}
            %
          </dd>
          <dd className="example-detail">
            {tr(
              `В экзомной выборке — ${sample.ac} копии ALT из ${sample.an.toLocaleString(localeTag)} проверенных.`,
            )}
          </dd>
          <dd>
            <a href={example.gnomad.url}>gnomAD v4</a>
          </dd>
        </div>
        <div>
          <dt>{tr("Что уже известно")}</dt>
          <dd>{tr("Оценки расходятся")}</dd>
          <dd className="example-detail">
            {tr(
              "Для наследственного варианта. В опухолевом контексте опубликована оценка «онкогенный».",
            )}
          </dd>
          <dd>
            <a href={example.clinvar.records[0].url}>ClinVar</a>
          </dd>
        </div>
      </dl>
      <div className="example-model-heading">
        <div>
          <h4>{tr("Сравнение предсказанной активности РНК")}</h4>
          <p>{tr("AlphaGenome 2 · исходная и изменённая ДНК")}</p>
        </div>
        <div className="example-legend">
          <span>{tr("Исходная")}</span>
          <span>{tr("Изменённая")}</span>
        </div>
      </div>
      {conditions.map((condition) => (
        <figure className="example-plot" key={condition.condition}>
          <figcaption>{tr(names[condition.condition])}</figcaption>
          <svg
            viewBox="0 0 900 245"
            role="img"
            aria-label={tr(
              `Увеличенный участок предсказанного RNA-seq сигнала REF и ALT, ${names[condition.condition]}`,
            )}
          >
            <text x="48" y="22">
              {tr("Участок с сигналом · RNA-seq")}
            </text>
            <path className="example-axis" d="M48 40 V190 H852" />
            <text x="12" y="194">
              0
            </text>
            <text x="10" y="55">
              {tr(max.toPrecision(2))}
            </text>
            <path className="example-ref" d={path(condition.reference)} />
            <path className="example-alt" d={path(condition.alternate)} />
            <text x="48" y="218">
              {tr(focusStartPosition.toLocaleString(localeTag))}
            </text>
            <text x="450" y="238" textAnchor="middle">
              {tr("Позиция в хромосоме 7 · GRCh38")}
            </text>
            <text x="852" y="218" textAnchor="end">
              {tr(focusEndPosition.toLocaleString(localeTag))}
            </text>
          </svg>
          <div className="example-window">
            <p>{tr("Полное окно · рамкой выделен увеличенный участок")}</p>
            <svg
              viewBox="0 0 900 105"
              role="img"
              aria-label={tr(
                "Полное окно предсказания, увеличенный участок слева и положение замены A на T",
              )}
            >
              <rect
                className="example-focus-range"
                x={48 + (focusStart / binCount) * 804}
                y="30"
                width={((focusEnd - focusStart) / binCount) * 804}
                height="36"
                rx="3"
              />
              <path className="example-axis" d="M48 64 H852" />
              <path
                className="example-ref"
                d={path(condition.reference, 0, binCount, 64, 30)}
              />
              <path
                className="example-alt"
                d={path(condition.alternate, 0, binCount, 64, 30)}
              />
              <path className="example-marker" d={`M${marker} 25 V68`} />
              <text x={marker} y="18" textAnchor="middle">
                {tr("Замена A → T")}
              </text>
              <text x="48" y="94">
                {tr((prediction.start_0based + 1).toLocaleString(localeTag))}
              </text>
              <text x="852" y="94" textAnchor="end">
                {tr(prediction.end_0based.toLocaleString(localeTag))}
              </text>
            </svg>
          </div>
          <p>
            {tr(
              "Линии почти совпадают в показанном канале. Максимальная разница на исходном разрешении — ",
            )}
            {tr(condition.max_abs_delta.toPrecision(3))}
            {tr(" ")}
            {tr("единицы сигнала.")}
          </p>
        </figure>
      ))}
      <footer className="example-footer">
        <p>
          {tr("Сохранённый результат от 2 декабря 2026 · ")}
          {tr(binCount)} {tr(" интервалов в исходном окне.")}
        </p>
        {!expanded && (
          <Link className="inline-link" href="/example">
            {tr("Открыть полный пример ")}
            <span aria-hidden="true">↗</span>
          </Link>
        )}
      </footer>
      {expanded && (
        <details className="example-method">
          <summary>{tr("Источники и параметры анализа")}</summary>
          <p>
            VEP · {tr(example.vep.transcript.transcript_id)} ·{tr(" ")}
            {tr(example.vep.transcript.hgvsp)}
          </p>
          {example.clinvar.records[0].classifications.map((c) => (
            <p key={c.kind}>
              {tr(c.kind)} · {tr(c.description)} · {tr(c.review_status)}
            </p>
          ))}
          <p>
            gnomAD · {tr(example.gnomad.dataset)} ·{" "}
            {tr(example.gnomad.variant_id)} {tr(" · получено ")}
            {tr(example.gnomad.retrieved_at)} UTC.
          </p>
          <p>
            {tr(
              "Увеличенный участок охватывает интервалы с сигналом выше 1% общего максимума REF и ALT в двух клеточных условиях, с отступом 8 интервалов по краям. Оба вида используют исходные средние значения и общую шкалу сигнала.",
            )}
          </p>
          <p>
            AlphaGenome · SDK {tr(prediction.sdk)} ·{" "}
            {tr(prediction.model_version)} {tr(" · окно ")}
            {tr(prediction.end_0based - prediction.start_0based)}{" "}
            {tr(" нуклеотида ·")}
            {tr(" ")}
            {tr(prediction.aggregation)} · {tr(prediction.created_at)}.
          </p>
          <p>
            <a href="https://deepmind.google/science/alphagenome/">
              {tr("Описание AlphaGenome")}
            </a>
          </p>
        </details>
      )}
    </article>
  );
}
