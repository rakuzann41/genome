use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use genome_api::{app, store::Store};
use http_body_util::BodyExt;
use serde_json::Value;
use tower::ServiceExt;

#[tokio::test]
#[ignore = "requires project PostgreSQL; no external provider calls"]
async fn cached_all_source_explanation_is_locked_and_invalidated_without_spending_quota() {
    let url = std::env::var("DATABASE_URL")
        .unwrap_or_else(|_| "postgresql://genome@127.0.0.1:55432/postgres".into());
    let store = Store::connect(&url).await.unwrap();
    let pool = sqlx::PgPool::connect(&url).await.unwrap();
    let vcf = "##fileformat=VCFv4.2\n##reference=GRCh38\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n7\t140753336\t.\tA\tT\t.\tPASS\t.\n";
    let upload = store
        .save_upload(genome_api::vcf::parse(vcf).unwrap())
        .await
        .unwrap();
    let job = store.create_job(upload.id, 0).await.unwrap();
    sqlx::query("UPDATE jobs SET status='completed',science_status='failed',clinvar_status='not_found',gnomad_status='not_found' WHERE id=$1").bind(job.id).execute(&pool).await.unwrap();
    let revision = store.get_job(job.id).await.unwrap().explanation_revision;
    sqlx::query("UPDATE jobs SET explanation='Cached four-source explanation',explanation_version=7,explanation_source_revision=$2 WHERE id=$1").bind(job.id).bind(&revision).execute(&pool).await.unwrap();
    let (before,): (i64,) = sqlx::query_as(
        "SELECT COALESCE(sum(requests),0)::bigint FROM provider_usage WHERE provider='groq'",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    let router = app(store.clone());
    let request = || {
        Request::builder()
            .method("POST")
            .uri(format!("/api/v1/jobs/{}/explain", job.id))
            .body(Body::empty())
            .unwrap()
    };
    let result = router.clone().oneshot(request()).await.unwrap();
    assert_eq!(result.status(), StatusCode::OK);
    let body: Value =
        serde_json::from_slice(&result.into_body().collect().await.unwrap().to_bytes()).unwrap();
    assert_eq!(body["cached"], true);
    assert_eq!(body["revision"], revision);
    let mut lock = pool.begin().await.unwrap();
    sqlx::query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))")
        .bind(format!("explanation:{}", job.id))
        .execute(&mut *lock)
        .await
        .unwrap();
    assert_eq!(
        router.clone().oneshot(request()).await.unwrap().status(),
        StatusCode::BAD_REQUEST
    );
    lock.rollback().await.unwrap();
    sqlx::query(
        "UPDATE jobs SET gnomad_status='fetching',gnomad_updated_at=clock_timestamp() WHERE id=$1",
    )
    .bind(job.id)
    .execute(&pool)
    .await
    .unwrap();
    assert_ne!(
        store.get_job(job.id).await.unwrap().explanation_revision,
        revision
    );
    assert_eq!(
        router.oneshot(request()).await.unwrap().status(),
        StatusCode::BAD_REQUEST
    );
    let (after,): (i64,) = sqlx::query_as(
        "SELECT COALESCE(sum(requests),0)::bigint FROM provider_usage WHERE provider='groq'",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(before, after);
    sqlx::query("DELETE FROM uploads WHERE id=$1")
        .bind(upload.id)
        .execute(&pool)
        .await
        .unwrap();
}
