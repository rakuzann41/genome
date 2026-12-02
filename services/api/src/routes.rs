use crate::{
    error::ApiError,
    store::{Job, Store, Upload},
    vcf,
};
use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, Path, State, rejection::JsonRejection},
    http::{HeaderValue, StatusCode, header},
    middleware::{self, Next},
    response::Response,
    routing::{get, post},
};
use serde::Deserialize;
use uuid::Uuid;

pub fn app(store: Store) -> Router {
    Router::new()
        .route("/api/v1/health", get(health))
        .route("/api/v1/uploads", post(upload))
        .route("/api/v1/jobs", post(create_job))
        .route("/api/v1/jobs/{id}", get(get_job))
        .route("/api/v1/jobs/{id}/retry", post(retry_job))
        .route("/api/v1/jobs/{id}/clinvar/retry", post(retry_clinvar))
        .route("/api/v1/jobs/{id}/gnomad/retry", post(retry_gnomad))
        .route("/api/v1/jobs/{id}/explain", post(explain_job))
        .layer(DefaultBodyLimit::max(8 * 1_048_576))
        .layer(middleware::from_fn(no_cache))
        .with_state(store)
}
async fn no_cache(request: axum::extract::Request, next: Next) -> Response {
    let mut response = next.run(request).await;
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}
async fn health(State(store): State<Store>) -> Result<Json<serde_json::Value>, ApiError> {
    store.healthy().await?;
    Ok(Json(
        serde_json::json!({"status": "ok", "analysis_available": true, "providers": ["Ensembl VEP", "NCBI ClinVar", "gnomAD"]}),
    ))
}
async fn retry_job(
    State(store): State<Store>,
    Path(id): Path<String>,
) -> Result<Json<Job>, ApiError> {
    let id = Uuid::parse_str(&id)
        .map_err(|_| ApiError::bad_request("Некорректный идентификатор задания."))?;
    store.get_job(id).await?;
    sqlx::query("UPDATE jobs SET science_status='pending',science_error=NULL,explanation=NULL,science_updated_at=now() WHERE id=$1 AND status='completed' AND science_status='failed'").bind(id).execute(&store.pool).await?;
    sqlx::query("UPDATE jobs SET status='queued', error=NULL, updated_at=now() WHERE id=$1 AND status='failed'").bind(id).execute(&store.pool).await?;
    Ok(Json(store.get_job(id).await?))
}
async fn retry_clinvar(
    State(store): State<Store>,
    Path(id): Path<String>,
) -> Result<Json<Job>, ApiError> {
    let id = Uuid::parse_str(&id)
        .map_err(|_| ApiError::bad_request("Некорректный идентификатор задания."))?;
    store.get_job(id).await?;
    sqlx::query("UPDATE jobs SET clinvar_status='pending',clinvar_error=NULL,clinvar_updated_at=now() WHERE id=$1 AND status='completed' AND clinvar_status='failed'").bind(id).execute(&store.pool).await?;
    Ok(Json(store.get_job(id).await?))
}
async fn retry_gnomad(
    State(store): State<Store>,
    Path(id): Path<String>,
) -> Result<Json<Job>, ApiError> {
    let id = Uuid::parse_str(&id)
        .map_err(|_| ApiError::bad_request("Некорректный идентификатор задания."))?;
    store.get_job(id).await?;
    sqlx::query("UPDATE jobs SET gnomad_status='pending',gnomad_error=NULL,gnomad_updated_at=now() WHERE id=$1 AND status='completed' AND gnomad_status='failed'").bind(id).execute(&store.pool).await?;
    Ok(Json(store.get_job(id).await?))
}
async fn explain_job(
    State(store): State<Store>,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, ApiError> {
    crate::explanation::explain(store, id).await
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct UploadRequest {
    vcf: String,
}
fn json_body<T>(body: Result<Json<T>, JsonRejection>) -> Result<T, ApiError> {
    body.map(|Json(value)| value).map_err(|error| {
        if error.status() == StatusCode::PAYLOAD_TOO_LARGE {
            ApiError::too_large()
        } else {
            ApiError::bad_request("Ожидается JSON с корректными полями запроса.")
        }
    })
}
async fn upload(
    State(store): State<Store>,
    body: Result<Json<UploadRequest>, JsonRejection>,
) -> Result<(StatusCode, Json<Upload>), ApiError> {
    let input = json_body(body)?;
    let variants = vcf::parse(&input.vcf)?;
    Ok((
        StatusCode::CREATED,
        Json(store.save_upload(variants).await?),
    ))
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct JobRequest {
    upload_id: Uuid,
    variant_index: usize,
}
async fn create_job(
    State(store): State<Store>,
    body: Result<Json<JobRequest>, JsonRejection>,
) -> Result<(StatusCode, Json<Job>), ApiError> {
    let input = json_body(body)?;
    Ok((
        StatusCode::CREATED,
        Json(
            store
                .create_job(input.upload_id, input.variant_index)
                .await?,
        ),
    ))
}
async fn get_job(
    State(store): State<Store>,
    Path(id): Path<String>,
) -> Result<Json<Job>, ApiError> {
    let id = Uuid::parse_str(&id)
        .map_err(|_| ApiError::bad_request("Некорректный идентификатор задания."))?;
    Ok(Json(store.get_job(id).await?))
}
