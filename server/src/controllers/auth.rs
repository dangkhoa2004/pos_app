use super::{no_content, Controller};
use crate::error::AppResult;
use crate::http::{AuthUser, Body};
use crate::models::{ChangePasswordRequest, Employee, LoginRequest, LoginResponse};
use crate::state::AppState;
use axum::extract::State;
use axum::http::header::USER_AGENT;
use axum::http::{HeaderMap, StatusCode};
use axum::routing::{get, post, put};
use axum::{Json, Router};

pub struct AuthController;

impl Controller for AuthController {
    fn routes() -> Router<AppState> {
        Router::new()
            .route("/auth/login", post(Self::login))
            .route("/auth/logout", post(Self::logout))
            .route("/auth/me", get(Self::me))
            .route("/auth/password", put(Self::change_password))
    }
}

impl AuthController {
    async fn login(
        State(state): State<AppState>,
        headers: HeaderMap,
        Body(req): Body<LoginRequest>,
    ) -> AppResult<Json<LoginResponse>> {
        let device = headers.get(USER_AGENT).and_then(|v| v.to_str().ok());
        Ok(Json(state.services.auth.login(&req, device).await?))
    }

    async fn logout(State(state): State<AppState>, user: AuthUser) -> AppResult<StatusCode> {
        state
            .services
            .auth
            .logout(&user.token, &user.employee)
            .await?;
        Ok(no_content())
    }

    async fn me(user: AuthUser) -> Json<Employee> {
        Json(user.employee)
    }

    async fn change_password(
        State(state): State<AppState>,
        user: AuthUser,
        Body(req): Body<ChangePasswordRequest>,
    ) -> AppResult<StatusCode> {
        state
            .services
            .auth
            .change_password(&user.employee, &req)
            .await?;
        Ok(no_content())
    }
}
