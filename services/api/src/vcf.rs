use crate::error::ApiError;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

pub const MAX_VCF_BYTES: usize = 1_048_576;
const MAX_RECORDS: usize = 100;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Variant {
    pub assembly: String,
    pub chromosome: String,
    pub position_1based: u32,
    #[serde(rename = "ref")]
    pub reference_allele: String,
    #[serde(rename = "alt")]
    pub alternate_allele: String,
}

pub fn parse(text: &str) -> Result<Vec<Variant>, ApiError> {
    if text.len() > MAX_VCF_BYTES {
        return Err(ApiError::too_large());
    }
    let mut lines = text.lines().enumerate();
    let Some((_, first)) = lines.next() else {
        return Err(ApiError::invalid("Файл пуст.", None));
    };
    if !matches!(
        first.trim_end_matches('\r'),
        "##fileformat=VCFv4.2"
            | "##fileformat=VCFv4.3"
            | "##fileformat=VCFv4.4"
            | "##fileformat=VCFv4.5"
    ) {
        return Err(ApiError::invalid(
            "Ожидается VCF с первой строкой ##fileformat=VCFv4.2 (или 4.3–4.5).",
            Some(1),
        ));
    }
    let mut assembly = false;
    let mut columns = None;
    let mut variants = Vec::new();
    let mut seen = HashSet::new();
    for (index, raw) in lines {
        let line_no = index + 1;
        let line = raw.trim_end_matches('\r');
        if line.is_empty() {
            continue;
        }
        let invalid = |message: &str| ApiError::invalid(message, Some(line_no));
        if columns.is_none() && line.starts_with("##") {
            if let Some(reference) = line.strip_prefix("##reference=") {
                if reference != "GRCh38" {
                    return Err(invalid(
                        "Поддерживается только явная сборка ##reference=GRCh38.",
                    ));
                }
                assembly = true;
            }
            continue;
        }
        if columns.is_none() && line.starts_with("#CHROM\t") {
            let header: Vec<_> = line.split('\t').collect();
            let expected = [
                "#CHROM", "POS", "ID", "REF", "ALT", "QUAL", "FILTER", "INFO",
            ];
            if header.len() < 8
                || header[..8] != expected
                || header.len() == 9
                || (header.len() > 8 && header[8] != "FORMAT")
            {
                return Err(invalid(
                    "Некорректный заголовок столбцов VCF. Разделитель — табуляция.",
                ));
            }
            if header.iter().any(|name| name.is_empty()) {
                return Err(invalid("Пустое имя столбца."));
            }
            if !assembly {
                return Err(invalid(
                    "Укажите ##reference=GRCh38 перед заголовком столбцов.",
                ));
            }
            columns = Some(header.len());
            continue;
        }
        let Some(column_count) = columns else {
            return Err(invalid(
                "Не найден заголовок #CHROM с восемью обязательными столбцами.",
            ));
        };
        if line.starts_with('#') {
            return Err(invalid("Заголовки должны предшествовать вариантам."));
        }
        if variants.len() >= MAX_RECORDS {
            return Err(invalid("Разрешено не более 100 вариантов за загрузку."));
        }
        let fields: Vec<_> = line.split('\t').collect();
        if fields.len() != column_count || fields.iter().any(|field| field.is_empty()) {
            return Err(invalid(
                "Число непустых полей должно совпадать с заголовком. Разделитель — табуляция.",
            ));
        }
        let chromosome = fields[0].strip_prefix("chr").unwrap_or(fields[0]);
        let length = chromosome_length(chromosome)
            .ok_or_else(|| invalid("Поддерживаются хромосомы 1–22, X, Y и MT (GRCh38)."))?;
        let position = fields[1]
            .parse::<u32>()
            .map_err(|_| invalid("Позиция должна быть положительным целым числом."))?;
        if position == 0 || position > length {
            return Err(invalid("Позиция вне границ хромосомы GRCh38."));
        }
        let is_base = |allele: &str| matches!(allele, "A" | "C" | "G" | "T");
        if !is_base(fields[3]) || !is_base(fields[4]) || fields[3] == fields[4] {
            return Err(invalid(
                "Поддерживаются только однонуклеотидные замены A/C/G/T с одним ALT, отличным от REF.",
            ));
        }
        if fields[5] != "."
            && !fields[5]
                .parse::<f64>()
                .is_ok_and(|value| value.is_finite() && value >= 0.0)
        {
            return Err(invalid(
                "QUAL должен быть неотрицательным числом или точкой.",
            ));
        }
        if !matches!(fields[6], "PASS" | ".") {
            return Err(invalid(
                "Для учебного анализа принимаются только варианты с FILTER=PASS или точкой.",
            ));
        }
        let normalized = if chromosome == "MT" || chromosome == "M" {
            "chrM".to_owned()
        } else {
            format!("chr{chromosome}")
        };
        if !seen.insert((
            normalized.clone(),
            position,
            fields[3].to_owned(),
            fields[4].to_owned(),
        )) {
            return Err(invalid("Повтор одного варианта в файле."));
        }
        variants.push(Variant {
            assembly: "GRCh38".into(),
            chromosome: normalized,
            position_1based: position,
            reference_allele: fields[3].into(),
            alternate_allele: fields[4].into(),
        });
    }
    if columns.is_none() || variants.is_empty() {
        return Err(ApiError::invalid(
            "В файле нет заголовка столбцов или вариантов для анализа.",
            None,
        ));
    }
    Ok(variants)
}

fn chromosome_length(chromosome: &str) -> Option<u32> {
    const LENGTHS: [u32; 22] = [
        248956422, 242193529, 198295559, 190214555, 181538259, 170805979, 159345973, 145138636,
        138394717, 133797422, 135086622, 133275309, 114364328, 107043718, 101991189, 90338345,
        83257441, 80373285, 58617616, 64444167, 46709983, 50818468,
    ];
    match chromosome {
        "X" => Some(156040895),
        "Y" => Some(57227415),
        "M" | "MT" => Some(16569),
        value => value
            .parse::<usize>()
            .ok()
            .filter(|&number| (1..=22).contains(&number) && number.to_string() == value)
            .map(|number| LENGTHS[number - 1]),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn file(record: &str) -> String {
        format!(
            "##fileformat=VCFv4.2\n##reference=GRCh38\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n{record}\n"
        )
    }
    #[test]
    fn normalizes_chromosome_and_keeps_only_variant() {
        let result = parse(&file("1\t123\t.\tA\tG\t.\tPASS\t.")).unwrap();
        assert_eq!(result[0].chromosome, "chr1");
        assert_eq!(result[0].position_1based, 123);
        assert_eq!(result[0].assembly, "GRCh38");
        assert_eq!(result[0].reference_allele, "A");
        assert_eq!(result[0].alternate_allele, "G");
    }
    #[test]
    fn rejects_malformed_or_unsupported_records() {
        for record in [
            "1\t0\t.\tA\tG\t.\tPASS\t.",
            "1\t123\t.\tA\tA\t.\tPASS\t.",
            "1\t123\t.\tA\tG,T\t.\tPASS\t.",
            "1\t123\t.\tAT\tG\t.\tPASS\t.",
            "1\t123\t.\tN\tG\t.\tPASS\t.",
            "1\t123\t.\tA\t<DEL>\t.\tPASS\t.",
            "25\t123\t.\tA\tG\t.\tPASS\t.",
            "1 123 . A G . PASS .",
            "1\t123\t.\tA\tG",
            "1\t9999999999\t.\tA\tG\t.\tPASS\t.",
        ] {
            assert!(parse(&file(record)).is_err(), "accepted {record}");
        }
    }
    #[test]
    fn requires_explicit_supported_assembly_and_headers() {
        let valid = file("X\t100\t.\tC\tT\t.\tPASS\t.");
        for text in [
            valid.replace("##reference=GRCh38\n", ""),
            valid.replace("GRCh38", "GRCh37"),
            valid.replace("##fileformat=VCFv4.2\n", ""),
            valid.replace("#CHROM", "#OTHER"),
        ] {
            assert!(parse(&text).is_err());
        }
    }
    #[test]
    fn fails_atomically_on_a_later_invalid_record() {
        assert!(
            parse(&file(
                "1\t123\t.\tA\tG\t.\tPASS\t.\n2\t100\t.\tA\tN\t.\tPASS\t."
            ))
            .is_err()
        );
    }
    #[test]
    fn enforces_size_count_and_no_empty_file() {
        assert!(parse(&"x".repeat(MAX_VCF_BYTES + 1)).is_err());
        assert!(parse(&file("")).is_err());
        let records = (1..=101)
            .map(|pos| format!("1\t{pos}\t.\tA\tG\t.\tPASS\t."))
            .collect::<Vec<_>>()
            .join("\n");
        assert!(parse(&file(&records)).is_err());
        let hundred = records.lines().take(100).collect::<Vec<_>>().join("\n");
        assert_eq!(parse(&file(&hundred)).unwrap().len(), 100);
    }
    #[test]
    fn discards_samples_and_rejects_duplicates() {
        let with_sample = file("1\t123\t.\tA\tG\t.\tPASS\t.\tGT\t0/1")
            .replace("FILTER\tINFO", "FILTER\tINFO\tFORMAT\tPRIVATE_SAMPLE");
        let serialized = serde_json::to_string(&parse(&with_sample).unwrap()).unwrap();
        assert!(!serialized.contains("PRIVATE_SAMPLE"));
        assert!(!serialized.contains("0/1"));
        assert!(
            parse(&file(
                "1\t123\t.\tA\tG\t.\tPASS\t.\nchr1\t123\t.\tA\tG\t.\tPASS\t."
            ))
            .is_err()
        );
    }
}
