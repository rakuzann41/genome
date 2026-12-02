use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct ApiError {
    pub code: &'static str,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub line: Option<usize>,
    #[serde(skip)]
    pub status: StatusCode,
}

impl ApiError {
    pub fn invalid(message: &str, line: Option<usize>) -> Self {
        Self {
            code: "invalid_vcf",
            message: message.into(),
            line,
            status: StatusCode::UNPROCESSABLE_ENTITY,
        }
    }
    pub fn too_large() -> Self {
        Self {
            code: "file_too_large",
            message: "Файл должен быть не больше 1 MiB.".into(),
            line: None,
            status: StatusCode::PAYLOAD_TOO_LARGE,
        }
    }
    pub fn not_found() -> Self {
        Self {
            code: "not_found",
            message: "Запись не найдена или срок её хранения истёк.".into(),
            line: None,
            status: StatusCode::NOT_FOUND,
        }
    }
    pub fn bad_request(message: &str) -> Self {
        Self {
            code: "bad_request",
            message: message.into(),
            line: None,
            status: StatusCode::BAD_REQUEST,
        }
    }
}

impl From<sqlx::Error> for ApiError {
    fn from(error: sqlx::Error) -> Self {
        tracing::error!(kind = ?error.as_database_error().map(|value| value.code()), "database operation failed");
        Self {
            code: "storage_unavailable",
            message: "Хранилище временно недоступно. Попробуйте ещё раз.".into(),
            line: None,
            status: StatusCode::SERVICE_UNAVAILABLE,
        }
    }
}
impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.status, Json(serde_json::json!({"error": self}))).into_response()
    }
}
