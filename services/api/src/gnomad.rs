use crate::{store::Store, vcf::Variant};
use serde_json::{Value, json};
use sqlx::types::Json;
use uuid::Uuid;

const QUERY: &str = "query($id:String!){variant(variantId:$id,dataset:gnomad_r4){variant_id chrom pos ref alt exome{ac an af filters} genome{ac an af filters}}}";

fn variant_id(v: &Variant) -> String {
    format!(
        "{}-{}-{}-{}",
        v.chromosome.trim_start_matches("chr"),
        v.position_1based,
        v.reference_allele,
        v.alternate_allele
    )
}

fn parse(body: &Value, expected: &str) -> Result<Value, String> {
    if let Some(errors) = body.get("errors") {
        let errors = errors.as_array().ok_or("Некорректный ответ gnomAD.")?;
        if !errors.is_empty() {
            if body["data"].get("variant").is_some_and(Value::is_null)
                && errors.iter().all(|e| e["message"] == "Variant not found")
            {
                return Ok(
                    json!({"outcome":"not_found","variant_id":expected,"dataset":"gnomad_r4","assembly":"GRCh38","source":"gnomAD v4","samples":[]}),
                );
            }
            return Err("gnomAD не выполнил запрос. Повторите позже.".into());
        }
    }
    let v = body["data"]
        .get("variant")
        .filter(|v| v.is_object())
        .ok_or("gnomAD не вернул данные варианта.")?;
    if v["variant_id"].as_str() != Some(expected)
        || format!(
            "{}-{}-{}-{}",
            v["chrom"].as_str().unwrap_or(""),
            v["pos"].as_u64().unwrap_or(0),
            v["ref"].as_str().unwrap_or(""),
            v["alt"].as_str().unwrap_or("")
        ) != expected
    {
        return Err("Ответ gnomAD не совпадает с выбранным аллелем GRCh38.".into());
    }
    let mut samples = Vec::new();
    for kind in ["exome", "genome"] {
        let s = v
            .get(kind)
            .ok_or("В ответе gnomAD отсутствует поле выборки.")?;
        if s.is_null() {
            continue;
        }
        let ac = s["ac"].as_u64().ok_or("Некорректный AC gnomAD.")?;
        let an = s["an"].as_u64().ok_or("Некорректный AN gnomAD.")?;
        let af = s["af"].as_f64();
        let filters = s["filters"]
            .as_array()
            .ok_or("gnomAD не вернул фильтры качества.")?;
        if ac > an
            || filters.iter().any(|f| !f.is_string())
            || af.is_some_and(|f| !f.is_finite() || !(0.0..=1.0).contains(&f))
        {
            return Err("Некорректные частоты gnomAD.".into());
        }
        if an > 0
            && af.is_none_or(|f| {
                (f - ac as f64 / an as f64).abs() > (ac as f64 / an as f64 * 1e-4).max(1e-12)
            })
        {
            return Err("Частота gnomAD не согласуется с AC/AN.".into());
        }
        samples.push(
            json!({"kind":kind,"ac":ac,"an":an,"af":if an>0 {af} else {None},"filters":filters}),
        );
    }
    Ok(
        json!({"outcome":"found","variant_id":expected,"dataset":"gnomad_r4","assembly":"GRCh38","source":"gnomAD v4","url":format!("https://gnomad.broadinstitute.org/variant/{expected}?dataset=gnomad_r4"),"samples":samples}),
    )
}

async fn lookup(client: &reqwest::Client, id: &str) -> Result<Value, String> {
    tokio::time::sleep(std::time::Duration::from_secs(1)).await;
    let body: Value = client
        .post("https://gnomad.broadinstitute.org/api")
        .json(&json!({"query":QUERY,"variables":{"id":id}}))
        .send()
        .await
        .map_err(|_| "Не удалось связаться с gnomAD.")?
        .error_for_status()
        .map_err(|_| "gnomAD временно недоступен или ограничил частоту запросов.")?
        .json()
        .await
        .map_err(|_| "Некорректный ответ gnomAD.")?;
    parse(&body, id)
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
        let _=sqlx::query("UPDATE jobs SET gnomad_status='pending' WHERE gnomad_status='fetching' AND gnomad_updated_at<now()-interval '3 minutes'").execute(&store.pool).await;
        let claimed: Result<Option<(Uuid,)>,_>=sqlx::query_as("UPDATE jobs SET gnomad_status='fetching',gnomad_updated_at=now() WHERE id=(SELECT j.id FROM jobs j JOIN uploads u ON j.upload_id=u.id WHERE j.status='completed' AND j.reference_checked AND j.gnomad_status='pending' AND u.created_at>now()-interval '24 hours' ORDER BY j.created_at FOR UPDATE OF j SKIP LOCKED LIMIT 1) RETURNING id").fetch_optional(&store.pool).await;
        if let Ok(Some((id,))) = claimed
            && let Ok(job) = store.get_job(id).await
        {
            if job.variant.chromosome == "chrM" {
                let _=sqlx::query("UPDATE jobs SET gnomad_status='unsupported',gnomad_updated_at=now() WHERE id=$1").bind(id).execute(&store.pool).await;
                continue;
            }
            let result=async {
                let key=variant_id(&job.variant);
                let cached:Option<(Json<Value>,)>=sqlx::query_as("SELECT result FROM gnomad_cache WHERE variant_id=$1 AND fetched_at>now()-interval '24 hours'").bind(&key).fetch_optional(&store.pool).await.map_err(|_|"Ошибка кэша gnomAD.")?;
                if let Some((Json(value),))=cached{return Ok::<Value,String>(value);}
                let result=lookup(&client,&key).await?;
                let (Json(value),):(Json<Value>,)=sqlx::query_as("INSERT INTO gnomad_cache(variant_id,result) VALUES ($1,$2 || jsonb_build_object('retrieved_at',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS'))) ON CONFLICT(variant_id) DO UPDATE SET result=EXCLUDED.result,fetched_at=now() RETURNING result").bind(key).bind(Json(result)).fetch_one(&store.pool).await.map_err(|_|"Не удалось сохранить gnomAD.")?;
                Ok(value)
            }.await;
            match result {
                Ok(value) => {
                    let status = if value["outcome"] == "not_found" {
                        "not_found"
                    } else {
                        "found"
                    };
                    let _=sqlx::query("UPDATE jobs SET gnomad_status=$2,gnomad=$3,gnomad_error=NULL,gnomad_updated_at=now() WHERE id=$1").bind(id).bind(status).bind(Json(value)).execute(&store.pool).await;
                }
                Err(message) => {
                    let _=sqlx::query("UPDATE jobs SET gnomad_status='failed',gnomad_error=$2,gnomad_updated_at=now() WHERE id=$1").bind(id).bind(message).execute(&store.pool).await;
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
    fn validates_exact_variant_and_keeps_counts_and_filters() {
        let fixture: Value =
            serde_json::from_str(include_str!("../tests/fixtures/gnomad-braf.json")).unwrap();
        let result = parse(&fixture, "7-140753336-A-T").unwrap();
        assert_eq!(result["samples"][0]["ac"], 2);
        assert_eq!(result["samples"][0]["an"], 1460618);
        assert!(parse(&fixture, "7-140753336-A-G").is_err());
        assert_eq!(
            parse(
                &json!({"errors":[{"message":"Variant not found"}],"data":{"variant":null}}),
                "1-100001-A-G"
            )
            .unwrap()["outcome"],
            "not_found"
        );
        assert!(
            parse(
                &json!({"errors":[{"message":"Rate limit exceeded"}],"data":{"variant":null}}),
                "1-100001-A-G"
            )
            .is_err()
        );
        assert!(parse(&json!({"data":{"variant":null}}), "1-100001-A-G").is_err());
        let mut zero = fixture.clone();
        zero["data"]["variant"]["exome"] = json!({"ac":0,"an":1000,"af":0.0,"filters":["AC0"]});
        assert_eq!(
            parse(&zero, "7-140753336-A-T").unwrap()["samples"][0]["filters"][0],
            "AC0"
        );
        zero["data"]["variant"]["exome"]["an"] = json!(0);
        assert!(parse(&zero, "7-140753336-A-T").unwrap()["samples"][0]["af"].is_null());
    }
    #[tokio::test]
    #[ignore = "live public gnomAD API"]
    async fn live_gnomad() {
        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(25))
            .build()
            .unwrap();
        assert_eq!(
            lookup(&client, "7-140753336-A-T").await.unwrap()["outcome"],
            "found"
        );
        assert_eq!(
            lookup(&client, "1-100001-A-G").await.unwrap()["outcome"],
            "not_found"
        );
    }
}
