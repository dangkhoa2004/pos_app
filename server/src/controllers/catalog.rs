use super::{created, no_content, Controller};
use crate::error::{AppError, AppResult};
use crate::http::{AuthUser, Body};
use crate::models::{
    Category, CategoryInput, ListResponse, Product, ProductInput, ProductQuery, StockInput,
    StockMovement, StockQuery,
};
use crate::state::AppState;
use axum::extract::{DefaultBodyLimit, Multipart, Path, Query, State};
use axum::http::StatusCode;
use axum::response::IntoResponse;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::json;

pub struct CategoryController;

impl Controller for CategoryController {
    fn routes() -> Router<AppState> {
        Router::new()
            .route("/categories", get(Self::index).post(Self::store))
            .route(
                "/categories/{id}",
                get(Self::show).put(Self::update).delete(Self::destroy),
            )
    }
}

impl CategoryController {
    async fn index(
        State(s): State<AppState>,
        _: AuthUser,
    ) -> AppResult<Json<ListResponse<Category>>> {
        Ok(Json(ListResponse::all(
            s.services.catalog.categories().await?,
        )))
    }

    async fn show(
        State(s): State<AppState>,
        _: AuthUser,
        Path(id): Path<i32>,
    ) -> AppResult<Json<Category>> {
        Ok(Json(s.services.catalog.category(id).await?))
    }

    async fn store(
        State(s): State<AppState>,
        user: AuthUser,
        Body(input): Body<CategoryInput>,
    ) -> AppResult<impl IntoResponse> {
        Ok(created(
            s.services
                .catalog
                .create_category(input, &user.employee)
                .await?,
        ))
    }

    async fn update(
        State(s): State<AppState>,
        user: AuthUser,
        Path(id): Path<i32>,
        Body(input): Body<CategoryInput>,
    ) -> AppResult<Json<Category>> {
        Ok(Json(
            s.services
                .catalog
                .update_category(id, input, &user.employee)
                .await?,
        ))
    }

    async fn destroy(
        State(s): State<AppState>,
        user: AuthUser,
        Path(id): Path<i32>,
    ) -> AppResult<StatusCode> {
        s.services
            .catalog
            .delete_category(id, &user.employee)
            .await?;
        Ok(no_content())
    }
}

pub struct ProductController;

impl Controller for ProductController {
    fn routes() -> Router<AppState> {
        Router::new()
            .route("/products", get(Self::index).post(Self::store))
            .route(
                "/products/{id}",
                get(Self::show).put(Self::update).delete(Self::destroy),
            )
            .route("/products/barcode/{code}", get(Self::by_barcode))
            .route(
                "/products/images",
                post(Self::upload_image).layer(DefaultBodyLimit::max(6 * 1024 * 1024)),
            )
    }
}

impl ProductController {
    async fn index(
        State(s): State<AppState>,
        _: AuthUser,
        Query(q): Query<ProductQuery>,
    ) -> AppResult<Json<ListResponse<Product>>> {
        Ok(Json(s.services.catalog.products(&q).await?))
    }

    async fn show(
        State(s): State<AppState>,
        _: AuthUser,
        Path(id): Path<i32>,
    ) -> AppResult<Json<Product>> {
        Ok(Json(s.services.catalog.product(id).await?))
    }

    async fn by_barcode(
        State(s): State<AppState>,
        _: AuthUser,
        Path(code): Path<String>,
    ) -> AppResult<Json<Product>> {
        Ok(Json(s.services.catalog.product_by_barcode(&code).await?))
    }

    async fn store(
        State(s): State<AppState>,
        user: AuthUser,
        Body(input): Body<ProductInput>,
    ) -> AppResult<impl IntoResponse> {
        Ok(created(
            s.services
                .catalog
                .create_product(input, &user.employee)
                .await?,
        ))
    }

    async fn update(
        State(s): State<AppState>,
        user: AuthUser,
        Path(id): Path<i32>,
        Body(input): Body<ProductInput>,
    ) -> AppResult<Json<Product>> {
        Ok(Json(
            s.services
                .catalog
                .update_product(id, input, &user.employee)
                .await?,
        ))
    }

    async fn destroy(
        State(s): State<AppState>,
        user: AuthUser,
        Path(id): Path<i32>,
    ) -> AppResult<StatusCode> {
        s.services
            .catalog
            .delete_product(id, &user.employee)
            .await?;
        Ok(no_content())
    }

    /// `multipart/form-data` with a `file` field. Answers `{ "imagePath": "<file name>" }`.
    async fn upload_image(
        State(s): State<AppState>,
        _: AuthUser,
        mut form: Multipart,
    ) -> AppResult<impl IntoResponse> {
        while let Some(field) = form
            .next_field()
            .await
            .map_err(|e| AppError::bad_request(e.body_text()))?
        {
            if field.name() != Some("file") {
                continue;
            }
            let name = field.file_name().unwrap_or("image.png").to_owned();
            let bytes = field
                .bytes()
                .await
                .map_err(|e| AppError::bad_request(e.body_text()))?;
            let path = s.services.catalog.save_product_image(&name, &bytes).await?;
            return Ok(created(json!({ "imagePath": path })));
        }
        Err(AppError::bad_request("Thiếu file ảnh (trường 'file')"))
    }
}

pub struct StockController;

impl Controller for StockController {
    fn routes() -> Router<AppState> {
        Router::new()
            .route("/stock", get(Self::index))
            .route("/stock/in", post(Self::stock_in))
            .route("/stock/out", post(Self::stock_out))
    }
}

impl StockController {
    async fn index(
        State(s): State<AppState>,
        _: AuthUser,
        Query(q): Query<StockQuery>,
    ) -> AppResult<Json<ListResponse<StockMovement>>> {
        Ok(Json(s.services.catalog.stock_movements(&q).await?))
    }

    async fn stock_in(
        State(s): State<AppState>,
        user: AuthUser,
        Body(input): Body<StockInput>,
    ) -> AppResult<impl IntoResponse> {
        Ok(created(
            s.services
                .catalog
                .record_stock("in", input, &user.employee)
                .await?,
        ))
    }

    async fn stock_out(
        State(s): State<AppState>,
        user: AuthUser,
        Body(input): Body<StockInput>,
    ) -> AppResult<impl IntoResponse> {
        Ok(created(
            s.services
                .catalog
                .record_stock("out", input, &user.employee)
                .await?,
        ))
    }
}
