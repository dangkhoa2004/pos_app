//! POS App REST API.
//!
//! Layers, from the outside in:
//! - `controllers`: one controller per resource, maps HTTP routes to service calls.
//! - `services`: business rules (checkout, stock, authentication, audit trail).
//! - `repositories`: SQL for one table or aggregate, behind a struct that owns the pool.
//! - `models`: rows and request bodies, serialized as camelCase JSON.

pub mod config;
pub mod controllers;
pub mod error;
pub mod http;
pub mod models;
pub mod repositories;
pub mod services;
pub mod state;

pub use config::Config;
pub use error::{AppError, AppResult};
pub use state::AppState;

use axum::Router;
use sqlx::mysql::MySqlPoolOptions;
use std::time::Duration;
use tower_http::cors::{Any, CorsLayer};
use tower_http::services::ServeDir;
use tower_http::trace::TraceLayer;

/// Logs to stderr; `RUST_LOG` overrides the default level.
pub fn init_tracing() {
    let filter = tracing_subscriber::EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("pos_api=info,tower_http=warn"));
    let _ = tracing_subscriber::fmt().with_env_filter(filter).try_init();
}

/// Builds the full HTTP application for a ready state: `/api/v1/...` plus `/uploads/...`.
pub fn build_router(state: AppState) -> Router {
    let uploads = ServeDir::new(&state.config.uploads_dir);
    Router::new()
        .nest("/api/v1", controllers::api_router())
        .nest_service("/uploads", uploads)
        .layer(
            CorsLayer::new()
                .allow_origin(Any)
                .allow_methods(Any)
                .allow_headers(Any),
        )
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

/// Connects to MySQL and serves the API until the process stops.
pub async fn serve(config: Config) -> Result<(), String> {
    let pool = MySqlPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(Duration::from_secs(5))
        .connect_lazy(&config.database_url)
        .map_err(|e| format!("invalid DATABASE_URL: {e}"))?;
    std::fs::create_dir_all(config.uploads_dir.join("products"))
        .map_err(|e| format!("cannot create uploads folder: {e}"))?;

    let address = format!("{}:{}", config.host, config.port);
    let listener = tokio::net::TcpListener::bind(&address)
        .await
        .map_err(|e| format!("cannot listen on {address}: {e}"))?;
    tracing::info!("POS API listening on http://{address}/api/v1");

    let state = AppState::new(pool, config);
    axum::serve(listener, build_router(state))
        .await
        .map_err(|e| e.to_string())
}
