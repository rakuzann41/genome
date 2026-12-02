const contexts: Record<string, { title: string; explanation: string }> = {
  germline: {
    title: "Наследственные заболевания",
    explanation:
      "Оценка связи варианта с заболеваниями в наследственном контексте.",
  },
  oncogenicity: {
    title: "Роль в развитии опухоли",
    explanation: "Оценка того, способствует ли вариант развитию опухоли.",
  },
  somatic_impact: {
    title: "Значение в онкологии",
    explanation:
      "Оценка значимости варианта для диагностики, прогноза или выбора лечения в определённых опухолевых контекстах.",
  },
};
export function classificationCopy(kind: string, description: string) {
  const context = contexts[kind] ?? {
    title: kind,
    explanation: "Формулировка оценки приведена из ClinVar.",
  };
  let value = description,
    explanation = context.explanation;
  if (kind === "germline") {
    const labels: Record<string, string> = {
      Pathogenic: "Связан с заболеванием",
      "Likely pathogenic": "Вероятно связан с заболеванием",
      Benign: "Доброкачественный вариант",
      "Likely benign": "Вероятно доброкачественный вариант",
      "Uncertain significance": "Значение пока не определено",
      "Conflicting classifications of pathogenicity": "Оценки расходятся",
    };
    value = labels[description] ?? description;
    if (description === "Conflicting classifications of pathogenicity")
      explanation =
        "Представившие данные организации по-разному оценили связь варианта с наследственными заболеваниями.";
    if (description === "Uncertain significance")
      explanation =
        "Опубликованных данных пока недостаточно для однозначной классификации связи с заболеванием.";
  } else if (kind === "oncogenicity") {
    const labels: Record<string, string> = {
      Oncogenic: "Оценён как способствующий развитию опухоли",
      "Likely oncogenic": "Вероятно способствует развитию опухоли",
      Benign: "Доброкачественный в опухолевом контексте",
      "Likely benign": "Вероятно доброкачественный в опухолевом контексте",
      "Uncertain significance": "Роль пока не определена",
    };
    value = labels[description] ?? description;
    if (description === "Oncogenic")
      explanation =
        "Термин «онкогенный» описывает роль этой замены в опухолевом процессе по оценке, представленной в ClinVar.";
  } else if (kind === "somatic_impact") {
    const labels: Record<string, string> = {
      "Tier I - Strong": "Высокая клиническая значимость",
      "Tier II - Potential": "Потенциальная клиническая значимость",
      "Tier III - Unknown": "Клиническая значимость пока не определена",
      "Tier IV - Benign/Likely benign":
        "Доброкачественный или вероятно доброкачественный вариант",
    };
    value = labels[description] ?? description;
    if (description === "Tier I - Strong")
      explanation =
        "Tier I — категория сильных доказательств значимости для диагностики, прогноза или выбора лечения в определённых опухолевых контекстах.";
  }
  return { ...context, value, explanation };
}
export function conditionLabel(original: string) {
  const names: Record<string, string> = {
    Neoplasm: "Новообразование (опухоль)",
    Melanoma: "Меланома",
    "not provided": "Состояние не указано",
    "not specified": "Состояние не уточнено",
    "Vascular malformation": "Нарушение формирования сосудов",
    "Cardiovascular phenotype": "Особенности сердечно-сосудистой системы",
    "BRAF-related glioma susceptibility":
      "Предрасположенность к глиоме, связанная с BRAF",
    "Diffuse midline glioma, H3 K27M-mutant":
      "Диффузная глиома средней линии, H3 K27M-мутантная",
    Ganglioglioma: "Ганглиоглиома",
  };
  return names[original] ?? original;
}
