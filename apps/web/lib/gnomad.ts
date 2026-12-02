import type { Job, GnomadSample } from "./api";
export const sampleName = (kind: string) =>
  kind === "exome" ? "Экзомы — кодирующие участки" : "Полные геномы";
export function frequency(af: number, locale = "ru-RU") {
  if (af === 0) return "0%";
  if (af * 100 < 0.000001) return `${(af * 100).toExponential(2)}%`;
  return `${new Intl.NumberFormat(locale, { maximumSignificantDigits: 4 }).format(af * 100)}%`;
}
export function frequencySummary(
  job: Pick<Job, "gnomad_status" | "gnomad">,
  locale = "ru-RU",
) {
  if (!job.gnomad_status || ["pending", "fetching"].includes(job.gnomad_status))
    return {
      title: "Частота загружается",
      detail: "Запрос популяционных данных gnomAD.",
    };
  if (job.gnomad_status === "not_found")
    return {
      title: "Запись не найдена",
      detail:
        "В выбранном наборе gnomAD v4 частота для этой замены не получена.",
    };
  if (job.gnomad_status === "unsupported")
    return {
      title: "Отдельный тип данных",
      detail: "Митохондриальные варианты требуют другого набора gnomAD.",
    };
  if (job.gnomad_status === "failed")
    return {
      title: "Частота недоступна",
      detail: "Запрос можно повторить в разделе gnomAD.",
    };
  const samples = job.gnomad?.samples ?? [];
  // Report the higher frequency among passing callsets; never add overlapping cohorts.
  const passing = samples
    .filter((s) => s.an > 0 && s.af !== null && s.filters.length === 0)
    .sort((a, b) => b.af! - a.af!);
  const selected: GnomadSample | undefined = passing[0];
  if (!selected) {
    const zero = samples.find(
      (s) => s.an > 0 && s.ac === 0 && s.filters.every((f) => f === "AC0"),
    );
    if (zero)
      return {
        title: "ALT не наблюдался после фильтрации",
        detail: `0 копий ALT среди ${zero.an.toLocaleString(locale)} проверенных копий · ${sampleName(zero.kind)}.`,
      };
    return {
      title: "Частота требует проверки",
      detail: samples.some((s) => s.filters.length > 0)
        ? "В записи есть фильтры качества. Подробности — в gnomAD."
        : "Нет достаточных данных о числе проверенных копий.",
    };
  }
  return {
    title:
      selected.ac === 0
        ? "ALT не наблюдался в выборке"
        : `${frequency(selected.af!, locale)} · ${selected.af! < 0.001 ? "редкий в этой выборке" : "частота в выборке"}`,
    detail: `Копии ALT: ${selected.ac.toLocaleString(locale)} из ${selected.an.toLocaleString(locale)} проверенных копий · ${sampleName(selected.kind)}.`,
    selected,
  };
}
