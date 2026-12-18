use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::json;

pub type AppResult<T> = Result<T, AppError>;

/// Every failure the API reports. Rendered as `{ "error": { "code", "message" } }`.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("{0}")]
    NotFound(String),
    #[error("{0}")]
    BadRequest(String),
    #[error("Bạn cần đăng nhập")]
    Unauthorized,
    #[error("Bạn không có quyền thực hiện thao tác này")]
    Forbidden,
    #[error("{0}")]
    Conflict(String),
    #[error("Lỗi cơ sở dữ liệu: {0}")]
    Database(#[from] sqlx::Error),
    #[error("{0}")]
    Internal(String),
}

impl AppError {
    pub fn not_found(what: &str) -> Self {
        Self::NotFound(format!("Không tìm thấy {what}"))
    }

    pub fn bad_request(message: impl Into<String>) -> Self {
        Self::BadRequest(message.into())
    }

    /// A delete or insert broke a foreign key (the row is still referenced elsewhere).
    pub fn is_foreign_key(&self) -> bool {
        matches!(self, Self::Database(sqlx::Error::Database(db))
            if db.code().as_deref() == Some("23000") && !db.message().contains("Duplicate"))
    }

    fn status_and_code(&self) -> (StatusCode, &'static str) {
        match self {
            Self::NotFound(_) => (StatusCode::NOT_FOUND, "not_found"),
            Self::BadRequest(_) => (StatusCode::UNPROCESSABLE_ENTITY, "validation"),
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, "unauthorized"),
            Self::Forbidden => (StatusCode::FORBIDDEN, "forbidden"),
            Self::Conflict(_) => (StatusCode::CONFLICT, "conflict"),
            Self::Database(_) => (StatusCode::SERVICE_UNAVAILABLE, "database"),
            Self::Internal(_) => (StatusCode::INTERNAL_SERVER_ERROR, "internal"),
        }
    }

    /// Turns MySQL constraint errors into messages a cashier can act on.
    fn friendly(self) -> Self {
        let Self::Database(sqlx::Error::Database(db)) = &self else {
            return self;
        };
        match db.code().as_deref() {
            // ER_DUP_ENTRY
            Some("23000") if db.message().contains("Duplicate") => {
                Self::Conflict("Giá trị này đã tồn tại (trùng mã hoặc tên đăng nhập)".into())
            }
            // ER_ROW_IS_REFERENCED / ER_NO_REFERENCED_ROW
            Some("23000") => {
                Self::Conflict("Không thể thực hiện vì dữ liệu đang được dùng ở nơi khác".into())
            }
            _ => self,
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let error = self.friendly();
        let (status, code) = error.status_and_code();
        if matches!(error, AppError::Database(_) | AppError::Internal(_)) {
            tracing::error!("{error}");
        }
        let body = Json(json!({ "error": { "code": code, "message": error.to_string() } }));
        (status, body).into_response()
    }
}
