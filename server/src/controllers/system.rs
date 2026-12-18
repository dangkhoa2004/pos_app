use super::Controller;
use crate::error::AppResult;
use crate::http::{AdminUser, AuthUser, Body};
use crate::models::{AuditLog, AuditQuery, ListResponse, ReportQuery, ReportSummary, Settings};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::routing::get;
use axum::{Json, Router};
use serde_json::{json, Value};

/// `GET /health`: no login needed. Tells the app whether MySQL answers.
pub struct HealthController;

impl Controller for HealthController {
    fn routes() -> Router<AppState> {
        Router::new().route("/health", get(Self::health))
    }
}

impl HealthController {
    async fn health(State(s): State<AppState>) -> Json<Value> {
        let database = sqlx::query_scalar::<_, i32>("SELECT 1")
            .fetch_one(&s.pool)
            .await
            .map(|_| "ok".to_owned())
            .unwrap_or_else(|e| e.to_string());
        Json(json!({
            "status": "ok",
            "version": env!("CARGO_PKG_VERSION"),
            "database": database,
        }))
    }
}

pub struct SettingsController;

impl Controller for SettingsController {
    fn routes() -> Router<AppState> {
        Router::new().route("/settings", get(Self::show).put(Self::update))
    }
}

impl SettingsController {
    async fn show(State(s): State<AppState>, _: AuthUser) -> AppResult<Json<Settings>> {
        Ok(Json(s.services.settings.get().await?))
    }

    async fn update(
        State(s): State<AppState>,
        AdminUser(admin): AdminUser,
        Body(input): Body<Settings>,
    ) -> AppResult<Json<Settings>> {
        Ok(Json(s.services.settings.update(input, &admin).await?))
    }
}

pub struct AuditController;

impl Controller for AuditController {
    fn routes() -> Router<AppState> {
        Router::new().route("/audit-logs", get(Self::index))
    }
}

impl AuditController {
    async fn index(
        State(s): State<AppState>,
        _: AdminUser,
        Query(q): Query<AuditQuery>,
    ) -> AppResult<Json<ListResponse<AuditLog>>> {
        Ok(Json(s.services.audit.list(&q).await?))
    }
}

pub struct ReportController;

impl Controller for ReportController {
    fn routes() -> Router<AppState> {
        Router::new().route("/reports/summary", get(Self::summary))
    }
}

impl ReportController {
    async fn summary(
        State(s): State<AppState>,
        _: AuthUser,
        Query(q): Query<ReportQuery>,
    ) -> AppResult<Json<ReportSummary>> {
        Ok(Json(s.services.reports.summary(&q).await?))
    }
}
