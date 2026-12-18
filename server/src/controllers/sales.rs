use super::{created, no_content, Controller};
use crate::error::AppResult;
use crate::http::{AdminUser, AuthUser, Body};
use crate::models::{
    CartQuote, CheckoutRequest, DiningTable, DiningTableInput, Discount, DiscountInput, Invoice,
    InvoiceDetail, InvoiceQuery, ListResponse, QuoteRequest, RefundQuery,
};
use crate::state::AppState;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::IntoResponse;
use axum::routing::{get, post, put};
use axum::{Json, Router};

pub struct TableController;

impl Controller for TableController {
    fn routes() -> Router<AppState> {
        Router::new()
            .route("/tables", get(Self::index).post(Self::store))
            .route("/tables/{id}", put(Self::update).delete(Self::destroy))
    }
}

impl TableController {
    async fn index(
        State(s): State<AppState>,
        _: AuthUser,
    ) -> AppResult<Json<ListResponse<DiningTable>>> {
        Ok(Json(ListResponse::all(s.services.sales.tables().await?)))
    }

    async fn store(
        State(s): State<AppState>,
        user: AuthUser,
        Body(input): Body<DiningTableInput>,
    ) -> AppResult<impl IntoResponse> {
        Ok(created(
            s.services.sales.create_table(input, &user.employee).await?,
        ))
    }

    async fn update(
        State(s): State<AppState>,
        user: AuthUser,
        Path(id): Path<i32>,
        Body(input): Body<DiningTableInput>,
    ) -> AppResult<Json<DiningTable>> {
        Ok(Json(
            s.services
                .sales
                .update_table(id, input, &user.employee)
                .await?,
        ))
    }

    async fn destroy(
        State(s): State<AppState>,
        user: AuthUser,
        Path(id): Path<i32>,
    ) -> AppResult<StatusCode> {
        s.services.sales.delete_table(id, &user.employee).await?;
        Ok(no_content())
    }
}

/// Discount codes: every employee can look one up, admins manage them.
pub struct DiscountController;

impl Controller for DiscountController {
    fn routes() -> Router<AppState> {
        Router::new()
            .route("/discounts", get(Self::index).post(Self::store))
            .route("/discounts/{id}", put(Self::update).delete(Self::destroy))
            .route("/discounts/code/{code}", get(Self::by_code))
    }
}

impl DiscountController {
    async fn index(
        State(s): State<AppState>,
        _: AuthUser,
    ) -> AppResult<Json<ListResponse<Discount>>> {
        Ok(Json(ListResponse::all(s.services.sales.discounts().await?)))
    }

    async fn by_code(
        State(s): State<AppState>,
        _: AuthUser,
        Path(code): Path<String>,
    ) -> AppResult<Json<Discount>> {
        Ok(Json(s.services.sales.usable_discount(&code).await?))
    }

    async fn store(
        State(s): State<AppState>,
        AdminUser(admin): AdminUser,
        Body(input): Body<DiscountInput>,
    ) -> AppResult<impl IntoResponse> {
        Ok(created(
            s.services.sales.create_discount(input, &admin).await?,
        ))
    }

    async fn update(
        State(s): State<AppState>,
        AdminUser(admin): AdminUser,
        Path(id): Path<i32>,
        Body(input): Body<DiscountInput>,
    ) -> AppResult<Json<Discount>> {
        Ok(Json(
            s.services.sales.update_discount(id, input, &admin).await?,
        ))
    }

    async fn destroy(
        State(s): State<AppState>,
        AdminUser(admin): AdminUser,
        Path(id): Path<i32>,
    ) -> AppResult<StatusCode> {
        s.services.sales.delete_discount(id, &admin).await?;
        Ok(no_content())
    }
}

/// The cart quote, the checkout (`POST /invoices`) and the invoice history.
pub struct InvoiceController;

impl Controller for InvoiceController {
    fn routes() -> Router<AppState> {
        Router::new()
            .route("/cart/quote", post(Self::quote))
            .route("/invoices", get(Self::index).post(Self::checkout))
            .route("/invoices/{id}", get(Self::show).delete(Self::refund))
    }
}

impl InvoiceController {
    async fn quote(
        State(s): State<AppState>,
        _: AuthUser,
        Body(req): Body<QuoteRequest>,
    ) -> AppResult<Json<CartQuote>> {
        Ok(Json(s.services.sales.quote(&req).await?))
    }

    async fn index(
        State(s): State<AppState>,
        _: AuthUser,
        Query(q): Query<InvoiceQuery>,
    ) -> AppResult<Json<ListResponse<Invoice>>> {
        Ok(Json(s.services.sales.invoices(&q).await?))
    }

    async fn show(
        State(s): State<AppState>,
        _: AuthUser,
        Path(id): Path<i32>,
    ) -> AppResult<Json<InvoiceDetail>> {
        Ok(Json(s.services.sales.invoice(id).await?))
    }

    async fn checkout(
        State(s): State<AppState>,
        user: AuthUser,
        Body(req): Body<CheckoutRequest>,
    ) -> AppResult<impl IntoResponse> {
        Ok(created(
            s.services.sales.checkout(req, &user.employee).await?,
        ))
    }

    /// Cancelling an invoice is for admins; `?restock=false` keeps the goods out of stock.
    async fn refund(
        State(s): State<AppState>,
        AdminUser(admin): AdminUser,
        Path(id): Path<i32>,
        Query(q): Query<RefundQuery>,
    ) -> AppResult<StatusCode> {
        s.services
            .sales
            .refund(id, q.restock.unwrap_or(true), &admin)
            .await?;
        Ok(no_content())
    }
}
