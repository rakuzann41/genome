use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use genome_api::{app, store::Store};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use tower::ServiceExt;

const SAMPLE: &str = "##fileformat=VCFv4.2\n##reference=GRCh38\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n1\t123\t.\tA\tG\t.\tPASS\t.\n";

async fn call(router: axum::Router, method: &str, path: &str, body: Value) -> (StatusCode, Value) {
    let request = Request::builder()
        .method(method)
        .uri(path)
        .header("content-type", "application/json")
        .body(Body::from(body.to_string()))
        .unwrap();
    let response = router.oneshot(request).await.unwrap();
    let status = response.status();
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    (status, serde_json::from_slice(&bytes).unwrap())
}

#[tokio::test]
#[ignore = "requires project PostgreSQL; run cargo test -- --include-ignored"]
async fn persists_upload_and_job_across_connections_and_rejects_bad_requests() {
    let url = std::env::var("DATABASE_URL")
        .unwrap_or_else(|_| "postgresql://genome@127.0.0.1:55432/postgres".into());
    let store = Store::connect(&url).await.unwrap();
    let router = app(store);
    let (status, upload) = call(
        router.clone(),
        "POST",
        "/api/v1/uploads",
        json!({"vcf": SAMPLE}),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    assert_eq!(upload["reference_checked"], false);
    assert_eq!(upload["variants"][0]["position_1based"], 123);
    let (status, _) = call(
        router.clone(),
        "POST",
        "/api/v1/jobs",
        json!({"upload_id": upload["id"], "variant_index": 8}),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    let (status, job) = call(
        router.clone(),
        "POST",
        "/api/v1/jobs",
        json!({"upload_id": upload["id"], "variant_index": 0}),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    assert_eq!(job["status"], "queued");
    let reconnected = app(Store::connect(&url).await.unwrap());
    let (status, saved) = call(
        reconnected,
        "GET",
        &format!("/api/v1/jobs/{}", job["id"].as_str().unwrap()),
        Value::Null,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(saved, job);
    let (status, _) = call(
        router.clone(),
        "POST",
        "/api/v1/uploads",
        json!({"vcf": SAMPLE.replace("GRCh38", "GRCh37")}),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    let (status, _) = call(
        router.clone(),
        "POST",
        "/api/v1/uploads",
        json!({"vcf": "x".repeat(1_048_577)}),
    )
    .await;
    assert_eq!(status, StatusCode::PAYLOAD_TOO_LARGE);
    let (status, _) = call(
        router.clone(),
        "POST",
        "/api/v1/jobs",
        json!({"upload_id": uuid::Uuid::new_v4(), "variant_index": 0}),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    let (status, _) = call(router, "GET", "/api/v1/jobs/not-a-uuid", Value::Null).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
}
