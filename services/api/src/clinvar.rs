use crate::{store::Store, vcf::Variant};
use serde_json::{Value, json};
use sqlx::types::Json;
use uuid::Uuid;

fn spdi(v: &Variant) -> Option<String> {
    let accessions = [
        "NC_000001.11",
        "NC_000002.12",
        "NC_000003.12",
        "NC_000004.12",
        "NC_000005.10",
        "NC_000006.12",
        "NC_000007.14",
        "NC_000008.11",
        "NC_000009.12",
        "NC_000010.11",
        "NC_000011.10",
        "NC_000012.12",
        "NC_000013.11",
        "NC_000014.9",
        "NC_000015.10",
        "NC_000016.10",
        "NC_000017.11",
        "NC_000018.10",
        "NC_000019.10",
        "NC_000020.11",
        "NC_000021.9",
        "NC_000022.11",
        "NC_000023.11",
        "NC_000024.10",
        "NC_012920.1",
    ];
    let chr = v.chromosome.trim_start_matches("chr");
    let index = match chr {
        "X" => 22,
        "Y" => 23,
        "M" | "MT" => 24,
        _ => chr.parse::<usize>().ok()?.checked_sub(1)?,
    };
    if v.assembly != "GRCh38" {
        return None;
    }
    Some(format!(
        "{}:{}:{}:{}",
        accessions.get(index)?,
        v.position_1based.checked_sub(1)?,
        v.reference_allele,
        v.alternate_allele
    ))
}

fn records(summary: &Value, expected: &str) -> Result<Vec<Value>, String> {
    let result = summary
        .get("result")
        .ok_or("ClinVar вернул ответ без результатов.")?;
    let ids = result["uids"]
        .as_array()
        .ok_or("Некорректный список записей ClinVar.")?;
    let mut found = Vec::new();
    for id in ids {
        let id = id
            .as_str()
            .filter(|id| id.chars().all(|c| c.is_ascii_digit()))
            .ok_or("Некорректный ID ClinVar.")?;
        let row = &result[id];
        let variants = row["variation_set"]
            .as_array()
            .ok_or("Некорректный вариант ClinVar.")?;
        // Exclude haplotypes/compound records: the classification must describe this allele alone.
        if variants.len() != 1 || variants[0]["canonical_spdi"].as_str() != Some(expected) {
            continue;
        }
        let mut classifications = Vec::new();
        for (key, kind) in [
            ("germline_classification", "germline"),
            ("oncogenicity_classification", "oncogenicity"),
            ("clinical_impact_classification", "somatic_impact"),
        ] {
            let c = &row[key];
            if let Some(description) = c["description"].as_str().filter(|s| !s.is_empty()) {
                let date = c["last_evaluated"]
                    .as_str()
                    .filter(|s| !s.starts_with("1/01/01") && !s.is_empty());
                let conditions: Vec<&str> = c["trait_set"]
                    .as_array()
                    .into_iter()
                    .flatten()
                    .filter_map(|t| t["trait_name"].as_str())
                    .collect();
                classifications.push(json!({"kind":kind,"description":description,"review_status":c["review_status"].as_str(),"last_evaluated":date,"conditions":conditions}));
            }
        }
        found.push(json!({"id":id,"accession":row["accession_version"],"title":row["title"],"url":format!("https://www.ncbi.nlm.nih.gov/clinvar/variation/{id}/"),"classifications":classifications}));
    }
    Ok(found)
}

async fn get(
    client: &reqwest::Client,
    utility: &str,
    params: &[(&str, &str)],
) -> Result<Value, String> {
    tokio::time::sleep(std::time::Duration::from_millis(400)).await;
    let value: Value = client
        .get(format!(
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/{utility}.fcgi"
        ))
        .query(&[
            ("db", "clinvar"),
            ("retmode", "json"),
            ("tool", "GenomeVariantExplorer"),
        ])
        .query(params)
        .send()
        .await
        .map_err(|_| "Не удалось связаться с NCBI ClinVar.")?
        .error_for_status()
        .map_err(|_| "ClinVar временно недоступен или превышена квота NCBI.")?
        .json()
        .await
        .map_err(|_| "Некорректный ответ NCBI ClinVar.")?;
    if value.get("error").is_some()
        || value["esearchresult"]["errorlist"]["fieldsnotfound"]
            .as_array()
            .is_some_and(|fields| !fields.is_empty())
    {
        return Err("ClinVar не выполнил запрос.".into());
    }
    Ok(value)
}

async fn lookup(client: &reqwest::Client, expected: &str) -> Result<Value, String> {
    let term = format!("\"{expected}\"[Canonical SPDI]");
    let search = get(client, "esearch", &[("term", &term), ("retmax", "100")]).await?;
    let count = search["esearchresult"]["count"]
        .as_str()
        .and_then(|s| s.parse::<usize>().ok())
        .ok_or("ClinVar не вернул число записей.")?;
    let ids = search["esearchresult"]["idlist"]
        .as_array()
        .ok_or("ClinVar не вернул список записей.")?;
    if count != ids.len() {
        return Err("ClinVar вернул неполный набор записей. Повторите запрос позже.".into());
    }
    let rows = if ids.is_empty() {
        vec![]
    } else {
        let ids = ids
            .iter()
            .map(|id| id.as_str().ok_or("Некорректный ID ClinVar."))
            .collect::<Result<Vec<_>, _>>()?
            .join(",");
        records(&get(client, "esummary", &[("id", &ids)]).await?, expected)?
    };
    // A positive search followed by a non-matching record is a data/schema issue, not absence.
    if count > 0 && rows.is_empty() {
        return Err("Полученная запись ClinVar требует дополнительной проверки аллеля.".into());
    }
    Ok(json!({"source":"NCBI ClinVar","query_spdi":expected,"records":rows}))
}

pub async fn worker(store: Store) {
    let Ok(client) = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(25))
        .user_agent("GenomeVariantExplorer/0.1")
        .build()
    else {
        return;
    };
    loop {
        let _ = sqlx::query("UPDATE jobs SET clinvar_status='pending' WHERE clinvar_status='fetching' AND clinvar_updated_at<now()-interval '3 minutes'").execute(&store.pool).await;
        let claimed: Result<Option<(Uuid,)>,_> = sqlx::query_as("UPDATE jobs SET clinvar_status='fetching',clinvar_updated_at=now() WHERE id=(SELECT j.id FROM jobs j JOIN uploads u ON j.upload_id=u.id WHERE j.status='completed' AND j.reference_checked AND j.clinvar_status='pending' AND u.created_at>now()-interval '24 hours' ORDER BY j.created_at FOR UPDATE OF j SKIP LOCKED LIMIT 1) RETURNING id").fetch_optional(&store.pool).await;
        if let Ok(Some((id,))) = claimed
            && let Ok(job) = store.get_job(id).await
        {
            let result = async {
                let key = spdi(&job.variant).ok_or("Не удалось определить координаты ClinVar.")?;
                let cached: Option<(Json<Value>,)> = sqlx::query_as("SELECT result FROM clinvar_cache WHERE spdi=$1 AND fetched_at>now()-interval '24 hours'").bind(&key).fetch_optional(&store.pool).await.map_err(|_|"Ошибка кэша ClinVar.")?;
                if let Some((Json(value),)) = cached { return Ok::<Value,String>(value); }
                let value = lookup(&client, &key).await?;
                let (Json(value),): (Json<Value>,) = sqlx::query_as("INSERT INTO clinvar_cache(spdi,result) VALUES ($1,$2 || jsonb_build_object('retrieved_at',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS'))) ON CONFLICT(spdi) DO UPDATE SET result=EXCLUDED.result,fetched_at=now() RETURNING result").bind(key).bind(Json(value)).fetch_one(&store.pool).await.map_err(|_|"Не удалось сохранить ClinVar.")?;
                Ok(value)
            }.await;
            match result {
                Ok(value) => {
                    let status = if value["records"].as_array().is_some_and(|r| !r.is_empty()) {
                        "found"
                    } else {
                        "not_found"
                    };
                    let _ = sqlx::query("UPDATE jobs SET clinvar_status=$2,clinvar=$3,clinvar_error=NULL,clinvar_updated_at=now() WHERE id=$1").bind(id).bind(status).bind(Json(value)).execute(&store.pool).await;
                }
                Err(message) => {
                    let _ = sqlx::query("UPDATE jobs SET clinvar_status='failed',clinvar_error=$2,clinvar_updated_at=now() WHERE id=$1").bind(id).bind(message).execute(&store.pool).await;
                }
            }
        }
        tokio::time::sleep(std::time::Duration::from_secs(2)).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn exact_allele_and_separate_classifications() {
        let fixture: Value =
            serde_json::from_str(include_str!("../tests/fixtures/clinvar-braf.json")).unwrap();
        let rows = records(&fixture, "NC_000007.14:140753335:A:T").unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0]["id"], "13961");
        assert_eq!(rows[0]["classifications"][0]["kind"], "germline");
        assert!(rows[0]["classifications"].as_array().unwrap().len() > 1);
        assert!(
            records(&fixture, "NC_000007.14:140753335:A:G")
                .unwrap()
                .is_empty()
        );
        assert!(records(&json!({"error":"unavailable"}), "anything").is_err());
    }
    #[test]
    fn forward_grch38_spdi_is_zero_based() {
        let v = Variant {
            assembly: "GRCh38".into(),
            chromosome: "chr7".into(),
            position_1based: 140753336,
            reference_allele: "A".into(),
            alternate_allele: "T".into(),
        };
        assert_eq!(spdi(&v).unwrap(), "NC_000007.14:140753335:A:T");
    }

    #[tokio::test]
    #[ignore = "live NCBI ClinVar API"]
    async fn live_clinvar_exact_match_and_absence() {
        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(25))
            .build()
            .unwrap();
        let found = lookup(&client, "NC_000007.14:140753335:A:T").await.unwrap();
        assert_eq!(found["records"][0]["id"], "13961");
        let missing = lookup(&client, "NC_000007.14:140753335:A:G").await.unwrap();
        assert!(missing["records"].as_array().unwrap().is_empty());
    }
}
