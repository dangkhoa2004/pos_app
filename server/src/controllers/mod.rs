//! HTTP layer: one controller per resource. Each controller declares its own routes.

mod auth;
mod catalog;
mod people;
mod sales;
mod system;

use crate::state::AppState;
use axum::http::StatusCode;
use axum::response::IntoResponse;
use axum::{Json, Router};
use serde::Serialize;

/// A resource controller: owns the routes for one part of the API.
pub trait Controller {
    fn routes() -> Router<AppState>;
}

/// Everything under `/api/v1`.
pub fn api_router() -> Router<AppState> {
    Router::new()
        .merge(system::HealthController::routes())
        .merge(auth::AuthController::routes())
        .merge(catalog::CategoryController::routes())
        .merge(catalog::ProductController::routes())
        .merge(catalog::StockController::routes())
        .merge(people::CustomerController::routes())
        .merge(people::EmployeeController::routes())
        .merge(sales::TableController::routes())
        .merge(sales::DiscountController::routes())
        .merge(sales::InvoiceController::routes())
        .merge(system::SettingsController::routes())
        .merge(system::AuditController::routes())
        .merge(system::ReportController::routes())
}

/// `201 Created` with the new resource as the body.
pub fn created<T: Serialize>(value: T) -> impl IntoResponse {
    (StatusCode::CREATED, Json(value))
}

/// `204 No Content`.
pub fn no_content() -> StatusCode {
    StatusCode::NO_CONTENT
}
