use crate::{store::Store, vcf::Variant};
use serde_json::{Value, json};
use sqlx::types::Json;
use uuid::Uuid;

fn vcf_line(variant: &Variant) -> String {
    format!(
        "{} {} . {} {} . . .",
        variant
            .chromosome
            .trim_start_matches("chr")
            .replace('M', "MT"),
        variant.position_1based,
        variant.reference_allele,
        variant.alternate_allele
    )
}

async fn analyze(client: &reqwest::Client, variant: &Variant) -> Result<Value, String> {
    let chromosome = if variant.chromosome == "chrM" {
        "MT"
    } else {
        variant.chromosome.trim_start_matches("chr")
    };
    let reference: Value = client
        .get(format!(
            "https://rest.ensembl.org/sequence/region/human/{chromosome}:{}..{}:1",
            variant.position_1based, variant.position_1based
        ))
        // Ensembl may return FASTA despite Accept; select JSON explicitly in the URL.
        .query(&[("content-type", "application/json")])
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|_| "Ensembl недоступен. Повторите анализ позже.")?
        .error_for_status()
        .map_err(|_| "Не удалось получить эталонную последовательность Ensembl.")?
        .json()
        .await
        .map_err(|_| "Некорректный ответ референса Ensembl.")?;
    if reference["seq"].as_str() != Some(variant.reference_allele.as_str()) {
        return Err("REF не совпадает с эталоном GRCh38. Проверьте сборку и исходный файл.".into());
    }
    let response = client
        .post("https://rest.ensembl.org/vep/homo_sapiens/region")
        .json(&json!({"variants": [vcf_line(variant)], "canonical": 1, "symbol": 1, "hgvs": 1}))
        .send()
        .await
        .map_err(|_| "Не удалось связаться с Ensembl VEP.")?;
    if !response.status().is_success() {
        return Err(format!(
            "Ensembl VEP временно не выполнил запрос (HTTP {}). Повторите позже.",
            response.status().as_u16()
        ));
    }
    let records: Vec<Value> = response
        .json()
        .await
        .map_err(|_| "Некорректный ответ VEP.")?;
    let record = records
        .into_iter()
        .next()
        .ok_or("VEP не вернул аннотацию.")?;
    if record["assembly_name"] != "GRCh38" {
        return Err("VEP вернул неподдерживаемую сборку.".into());
    }
    Ok(
        json!({"source": "Ensembl VEP", "endpoint": "https://rest.ensembl.org/vep/homo_sapiens/region", "record": record}),
    )
}

pub async fn worker(store: Store) {
    let client = match reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .user_agent("Genome/0.1")
        .build()
    {
        Ok(client) => client,
        Err(_) => return,
    };
    loop {
        let _ = sqlx::query("UPDATE jobs SET status='queued' WHERE status='annotating' AND updated_at < now() - interval '3 minutes'").execute(&store.pool).await;
        let claimed: Result<Option<(Uuid,)>, _> = sqlx::query_as("UPDATE jobs SET status='annotating', updated_at=now() WHERE id=(SELECT j.id FROM jobs j JOIN uploads u ON j.upload_id=u.id WHERE j.status='queued' AND u.created_at > now()-interval '24 hours' ORDER BY j.created_at FOR UPDATE OF j SKIP LOCKED LIMIT 1) RETURNING id").fetch_optional(&store.pool).await;
        if let Ok(Some((id,))) = claimed
            && let Ok(job) = store.get_job(id).await
        {
            match analyze(&client, &job.variant).await {
                Ok(result) => {
                    let _ = sqlx::query("UPDATE jobs SET status='completed', vep=$2, reference_checked=true, error=NULL, updated_at=now() WHERE id=$1").bind(id).bind(Json(result)).execute(&store.pool).await;
                }
                Err(message) => {
                    let _ = sqlx::query(
                        "UPDATE jobs SET status='failed', error=$2, updated_at=now() WHERE id=$1",
                    )
                    .bind(id)
                    .bind(message)
                    .execute(&store.pool)
                    .await;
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
    fn preserves_reference_and_alt_in_forward_vcf_coordinates() {
        let variant = Variant {
            assembly: "GRCh38".into(),
            chromosome: "chr7".into(),
            position_1based: 140753336,
            reference_allele: "A".into(),
            alternate_allele: "T".into(),
        };
        assert_eq!(vcf_line(&variant), "7 140753336 . A T . . .");
    }
    #[tokio::test]
    #[ignore = "live Ensembl API"]
    async fn live_braf_annotation() {
        let variant = Variant {
            assembly: "GRCh38".into(),
            chromosome: "chr7".into(),
            position_1based: 140753336,
            reference_allele: "A".into(),
            alternate_allele: "T".into(),
        };
        let result = analyze(&reqwest::Client::new(), &variant).await.unwrap();
        assert_eq!(
            result["record"]["most_severe_consequence"],
            "missense_variant"
        );
        assert!(
            result["record"]["transcript_consequences"]
                .as_array()
                .unwrap()
                .iter()
                .any(|t| t["gene_symbol"] == "BRAF")
        );
    }
}
