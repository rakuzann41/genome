use serde_json::{Value, json};

pub fn clarifications() -> Value {
    json!({
     "alleles":"REF — исходная буква ДНК, ALT — альтернативная; gnomAD считает копии букв в проверенных участках ДНК.",
     "missense":"Аминокислоты — составные части белка; missense означает замену одной такой части.",
     "contexts":"Наследственная классификация, роль в опухоли и клиническая значимость описывают разные контексты оценки одного варианта.",
     "rna":"RNA-seq сигнал описывает активность РНК в выбранном канале; максимальная абсолютная разница показывает величину различия профилей, средняя — их среднюю разницу."
    })
}
pub fn clarifications_for(job: &Value) -> Value {
    let mut defs = clarifications();
    if job["vep"]["record"]["most_severe_consequence"] != "missense_variant" {
        defs.as_object_mut().unwrap().remove("missense");
    }
    if !job["predictions"]["conditions"]
        .as_array()
        .is_some_and(|a| !a.is_empty())
    {
        defs.as_object_mut().unwrap().remove("rna");
    }
    if !job["clinvar"]["records"].as_array().is_some_and(|rs| {
        rs.iter().any(|r| {
            r["classifications"]
                .as_array()
                .is_some_and(|cs| !cs.is_empty())
        })
    }) {
        defs.as_object_mut().unwrap().remove("contexts");
    }
    defs
}
fn status(v: &Value) -> &str {
    match v.as_str().unwrap_or("нет данных") {
        "failed" => "ошибка запроса",
        "pending" => "в очереди",
        "fetching" => "запрос выполняется",
        "completed" => "готово",
        "not_found" => "запись не найдена",
        "predicting" => "расчёт выполняется",
        other => other,
    }
}
fn label(s: &str) -> &str {
    match s {
        "Pathogenic" => "оценён как связанный с заболеванием",
        "Likely pathogenic" => "вероятно связан с заболеванием по оценке источника",
        "Benign" => "доброкачественный",
        "Likely benign" => "вероятно доброкачественный",
        "Uncertain significance" => "значение пока не определено",
        "Conflicting classifications of pathogenicity" => "оценки организаций расходятся",
        "Oncogenic" => "оценён как способствующий развитию опухоли",
        "Likely oncogenic" => "оценён как вероятно способствующий развитию опухоли",
        "Tier I - Strong" => "Tier I — сильные доказательства клинической значимости",
        "Tier II - Potential" => "Tier II — потенциальная клиническая значимость",
        _ => s,
    }
}
fn number(v: &Value) -> String {
    v.as_f64()
        .map(|n| {
            if n.abs() != 0.0 && n.abs() < 0.0001 {
                format!("{n:.2e}")
            } else {
                format!("{n:.4}")
            }
        })
        .unwrap_or_else(|| "нет данных".into())
}

pub fn render(j: &Value, v: &Value, chosen: &[String]) -> Result<String, String> {
    let defs = clarifications_for(j);
    if chosen.len() > 3 || chosen.iter().any(|id| defs.get(id).is_none()) {
        return Err("Некорректный выбор пояснений ассистента.".into());
    }
    let mut sections = Vec::new();
    let genes: std::collections::BTreeSet<&str> = j["vep"]["record"]["transcript_consequences"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|t| t["gene_symbol"].as_str())
        .collect();
    let gene = if genes.is_empty() {
        "не указаны в аннотации".into()
    } else {
        let mut names = genes.iter().take(5).copied().collect::<Vec<_>>().join(", ");
        if genes.len() > 5 {
            names.push_str(&format!(" и другие (всего {})", genes.len()));
        }
        names
    };
    let consequence = status(&j["vep"]["record"]["most_severe_consequence"]);
    let consequence = match consequence {
        "missense_variant" => "замена аминокислоты белка",
        "intron_variant" => "изменение в некодирующем участке внутри гена",
        "intergenic_variant" => "изменение между генами",
        "synonymous_variant" => "синонимичная замена",
        _ => consequence,
    };
    let vep = if j["status"] == "completed" {
        format!(
            "Замена {} → {} на {}:{}, сборка GRCh38. Гены, перечисленные VEP: {gene}. Наиболее серьёзное последствие среди транскриптов: {consequence}.",
            status(&v["ref"]),
            status(&v["alt"]),
            status(&v["chromosome"]),
            v["position_1based"]
        )
    } else {
        format!("Статус аннотации VEP: {}.", status(&j["status"]))
    };
    sections.push(("Вариант и VEP", vep));
    let mut cv = Vec::new();
    for r in j["clinvar"]["records"]
        .as_array()
        .into_iter()
        .flatten()
        .take(2)
    {
        let categories: Vec<String> = r["classifications"]
            .as_array()
            .into_iter()
            .flatten()
            .take(3)
            .map(|c| {
                let kind = match c["kind"].as_str() {
                    Some("germline") => "наследственные заболевания",
                    Some("oncogenicity") => "роль в опухоли",
                    Some("somatic_impact") => "значение в онкологии",
                    _ => "оценка",
                };
                format!("{kind}: {}", label(status(&c["description"])))
            })
            .collect();
        cv.push(format!(
            "Запись {}: {}.",
            status(&r["accession"]),
            if categories.is_empty() {
                "классификация в сводке не указана".into()
            } else {
                categories.join("; ")
            }
        ));
    }
    let cv = if cv.is_empty() {
        match j["clinvar_status"].as_str() {
            Some("not_found") => "Для точной замены запись ClinVar не найдена.".into(),
            Some("found") => "Запись найдена, классификация в сводке не указана.".into(),
            _ => format!(
                "Сведения ClinVar недоступны; статус: {}.",
                status(&j["clinvar_status"])
            ),
        }
    } else {
        cv.join(" ")
    };
    sections.push(("Что известно в ClinVar", cv));
    let samples = j["gnomad"]["samples"].as_array();
    let passing = samples
        .into_iter()
        .flatten()
        .filter(|s| {
            s["an"].as_u64().unwrap_or(0) > 0
                && s["af"].as_f64().is_some()
                && s["filters"].as_array().is_some_and(|f| f.is_empty())
        })
        .max_by(|a, b| {
            a["af"]
                .as_f64()
                .unwrap_or(0.0)
                .total_cmp(&b["af"].as_f64().unwrap_or(0.0))
        });
    let gn = if let Some(s) = passing {
        let pct = s["af"].as_f64().unwrap_or(0.0) * 100.0;
        let pct = if pct > 0.0 && pct < 0.000001 {
            format!("{pct:.2e}")
        } else {
            format!("{pct:.6}")
        };
        format!(
            "gnomAD v4, {} выборка: {} копий ALT из {} проверенных копий ДНК, частота {}%. Запись прошла фильтры качества. Показана большая частота среди доступных выборок PASS.",
            if s["kind"] == "exome" {
                "экзомная"
            } else {
                "геномная"
            },
            s["ac"],
            s["an"],
            pct.replace('.', ",")
        )
    } else if j["gnomad_status"] == "not_found" {
        "Запись gnomAD для этой замены не найдена; числовая частота не получена.".into()
    } else if j["gnomad_status"] == "unsupported" {
        "Для митохондриального варианта требуется отдельный набор данных gnomAD.".into()
    } else if let Some(s) = samples.into_iter().flatten().find(|s| {
        s["an"].as_u64().unwrap_or(0) > 0
            && s["ac"].as_u64() == Some(0)
            && s["filters"]
                .as_array()
                .is_some_and(|fs| fs.iter().all(|f| f == "AC0"))
    }) {
        format!(
            "После фильтрации ALT не наблюдался: 0 копий среди {} проверенных копий ДНК.",
            s["an"]
        )
    } else if j["gnomad_status"] == "found" {
        "В записи gnomAD есть фильтры качества или недостаточно данных о числе проверенных копий. Подробности доступны в разделе gnomAD.".into()
    } else {
        format!(
            "Частота gnomAD недоступна; статус: {}.",
            status(&j["gnomad_status"])
        )
    };
    sections.push(("Частота в gnomAD", gn));
    let ag: Vec<String> = j["predictions"]["conditions"]
        .as_array()
        .into_iter()
        .flatten()
        .take(4)
        .map(|c| {
            let name = match c["condition"].as_str() {
                Some("CL:0000047") => "нейральные стволовые клетки",
                Some("CL:0000115") => "эндотелиальные клетки",
                _ => status(&c["name"]),
            };
            format!(
                "{name}: максимальная абсолютная разница {}, средняя {}",
                number(&c["max_abs_delta"]),
                number(&c["mean_delta"])
            )
        })
        .collect();
    sections.push(("Сравнение AlphaGenome",if ag.is_empty(){format!("Предсказания AlphaGenome недоступны; статус: {}.",status(&j["science_status"]))}else{format!("Сравнение исходной и изменённой ДНК по модельному RNA-seq сигналу: {}. Значения приведены в единицах выбранного модельного канала.",ag.join("; "))}));
    sections.push(("Общая картина","VEP описывает последствие замены; ClinVar — опубликованные оценки; gnomAD — частоту наблюдений; AlphaGenome — различия модельных профилей РНК. Вместе они дают структурированное досье об одном варианте. Ссылки на записи и подробные данные находятся в соответствующих разделах результата.".into()));
    let mut out = Vec::new();
    for (title, mut text) in sections {
        for id in chosen {
            let section = match id.as_str() {
                "alleles" => "Частота в gnomAD",
                "missense" => "Вариант и VEP",
                "contexts" => "Что известно в ClinVar",
                "rna" => "Сравнение AlphaGenome",
                _ => "",
            };
            if section == title && !text.contains(defs[id].as_str().unwrap_or("")) {
                text.push(' ');
                text.push_str(defs[id].as_str().unwrap_or(""));
            }
        }
        out.push(format!("{title}\n{text}"));
    }
    Ok(out.join("\n\n"))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn grounded_text_distinguishes_missing_and_zero_and_rejects_unknown_clarifications() {
        let j = json!({"status":"failed","clinvar_status":"not_found","gnomad_status":"not_found","science_status":"failed"});
        let text = render(&j, &json!({}), &["alleles".into()]).unwrap();
        assert!(text.contains("числовая частота не получена"));
        assert!(!text.contains("частота 0"));
        assert!(render(&j, &json!({}), &["invented".into()]).is_err());
    }
    #[test]
    fn aggregate_consequence_is_not_assigned_to_first_overlapping_gene() {
        let j = json!({"status":"completed","vep":{"record":{"most_severe_consequence":"missense_variant","transcript_consequences":[{"gene_symbol":"GENE_A","consequence_terms":["intron_variant"]},{"gene_symbol":"GENE_B","consequence_terms":["missense_variant"]}]}}});
        let text = render(&j, &json!({}), &[]).unwrap();
        assert!(text.contains("GENE_A, GENE_B"));
        assert!(text.contains("среди транскриптов"));
    }
}
