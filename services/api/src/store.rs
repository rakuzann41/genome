use crate::{error::ApiError, vcf::Variant};
use serde::Serialize;
use sqlx::{PgPool, postgres::PgPoolOptions, types::Json};
use uuid::Uuid;

#[derive(Clone)]
pub struct Store {
    pub(crate) pool: PgPool,
}

#[derive(Serialize)]
pub struct Upload {
    pub id: Uuid,
    pub assembly: &'static str,
    pub variants: Vec<Variant>,
    pub reference_checked: bool,
}

#[derive(Serialize)]
pub struct Job {
    pub explanation_revision: String,
    pub gnomad_status: String,
    pub gnomad: Option<serde_json::Value>,
    pub gnomad_error: Option<String>,
    pub clinvar_status: String,
    pub clinvar: Option<serde_json::Value>,
    pub clinvar_error: Option<String>,
    pub id: Uuid,
    pub upload_id: Uuid,
    pub variant: Variant,
    pub status: String,
    pub created_at: String,
    pub reference_checked: bool,
    pub analysis_available: bool,
    pub vep: Option<serde_json::Value>,
    pub error: Option<String>,
    pub science_status: String,
    pub predictions: Option<serde_json::Value>,
    pub science_error: Option<String>,
    pub science_revision: String,
}

impl Store {
    pub async fn connect(url: &str) -> Result<Self, sqlx::Error> {
        let pool = PgPoolOptions::new()
            .max_connections(5)
            .acquire_timeout(std::time::Duration::from_secs(5))
            .connect(url)
            .await?;
        sqlx::migrate!()
            .run(&pool)
            .await
            .map_err(|error| sqlx::Error::Migrate(Box::new(error)))?;
        sqlx::query("DELETE FROM uploads WHERE created_at < now() - interval '24 hours'")
            .execute(&pool)
            .await?;
        Ok(Self { pool })
    }
    pub async fn healthy(&self) -> Result<(), ApiError> {
        sqlx::query("SELECT 1").execute(&self.pool).await?;
        Ok(())
    }
    pub async fn save_upload(&self, variants: Vec<Variant>) -> Result<Upload, ApiError> {
        let id = Uuid::new_v4();
        sqlx::query("INSERT INTO uploads(id, variants) VALUES ($1, $2)")
            .bind(id)
            .bind(Json(&variants))
            .execute(&self.pool)
            .await?;
        Ok(Upload {
            id,
            assembly: "GRCh38",
            variants,
            reference_checked: false,
        })
    }
    pub async fn create_job(&self, upload_id: Uuid, variant_index: usize) -> Result<Job, ApiError> {
        let row: Option<(Json<Vec<Variant>>,)> = sqlx::query_as("SELECT variants FROM uploads WHERE id = $1 AND created_at > now() - interval '24 hours'").bind(upload_id).fetch_optional(&self.pool).await?;
        let (Json(variants),) = row.ok_or_else(ApiError::not_found)?;
        if variants.get(variant_index).is_none() {
            return Err(ApiError::invalid(
                "Выбранный вариант отсутствует в проверенном файле.",
                None,
            ));
        }
        let index = i32::try_from(variant_index)
            .map_err(|_| ApiError::bad_request("Некорректный индекс варианта."))?;
        let (id,): (Uuid,) = sqlx::query_as("INSERT INTO jobs(id, upload_id, variant_index) VALUES ($1, $2, $3) ON CONFLICT (upload_id, variant_index) DO UPDATE SET upload_id = EXCLUDED.upload_id RETURNING id")
            .bind(Uuid::new_v4()).bind(upload_id).bind(index).fetch_one(&self.pool).await?;
        self.get_job(id).await
    }
    pub async fn get_job(&self, id: Uuid) -> Result<Job, ApiError> {
        let mut tx = self.pool.begin().await?;
        sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
            .execute(&mut *tx)
            .await?;
        let row: Option<(Uuid, Json<Variant>, String, String)> = sqlx::query_as("SELECT j.upload_id, u.variants -> j.variant_index, j.status, to_char(j.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"') FROM jobs j JOIN uploads u ON j.upload_id = u.id WHERE j.id = $1 AND u.created_at > now() - interval '24 hours'")
            .bind(id).fetch_optional(&mut *tx).await?;
        let (upload_id, Json(variant), status, created_at) = row.ok_or_else(ApiError::not_found)?;
        let (science_revision,): (String,) =
            sqlx::query_as("SELECT science_updated_at::text FROM jobs WHERE id=$1")
                .bind(id)
                .fetch_one(&mut *tx)
                .await?;
        let (science_status, predictions, science_error): (
            String,
            Option<Json<serde_json::Value>>,
            Option<String>,
        ) = sqlx::query_as("SELECT science_status,predictions,science_error FROM jobs WHERE id=$1")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        let (vep, error, reference_checked): (
            Option<Json<serde_json::Value>>,
            Option<String>,
            bool,
        ) = sqlx::query_as("SELECT vep, error, reference_checked FROM jobs WHERE id=$1")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        let (clinvar_status, clinvar, clinvar_error): (
            String,
            Option<Json<serde_json::Value>>,
            Option<String>,
        ) = sqlx::query_as("SELECT clinvar_status,clinvar,clinvar_error FROM jobs WHERE id=$1")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        let (gnomad_status, gnomad, gnomad_error): (
            String,
            Option<Json<serde_json::Value>>,
            Option<String>,
        ) = sqlx::query_as("SELECT gnomad_status,gnomad,gnomad_error FROM jobs WHERE id=$1")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        let (explanation_revision,): (String,) = sqlx::query_as(&format!(
            "SELECT {} FROM jobs j WHERE id=$1",
            crate::explanation::REVISION
        ))
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
        tx.commit().await?;
        Ok(Job {
            explanation_revision,
            gnomad_status,
            gnomad: gnomad.map(|v| v.0),
            gnomad_error,
            clinvar_status,
            clinvar: clinvar.map(|v| v.0),
            clinvar_error,
            id,
            upload_id,
            variant,
            status,
            created_at,
            reference_checked,
            analysis_available: vep.is_some(),
            vep: vep.map(|value| value.0),
            error,
            science_status,
            predictions: predictions.map(|value| value.0),
            science_error,
            science_revision,
        })
    }
}
