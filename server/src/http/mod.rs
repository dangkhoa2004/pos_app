//! Request extractors shared by the controllers.

use crate::error::AppError;
use crate::models::Employee;
use crate::state::AppState;
use axum::extract::rejection::JsonRejection;
use axum::extract::{FromRequest, FromRequestParts, Request};
use axum::http::header::AUTHORIZATION;
use axum::http::request::Parts;
use serde::de::DeserializeOwned;

/// The signed-in employee, from `Authorization: Bearer <token>`. Missing or expired → 401.
pub struct AuthUser {
    pub employee: Employee,
    pub token: String,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let token = parts
            .headers
            .get(AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "))
            .map(str::trim)
            .filter(|t| !t.is_empty())
            .ok_or(AppError::Unauthorized)?
            .to_owned();
        let employee = state.services.auth.authenticate(&token).await?;
        Ok(Self { employee, token })
    }
}

/// Like `AuthUser`, but only for the Admin role. Other employees get 403.
pub struct AdminUser(pub Employee);

impl FromRequestParts<AppState> for AdminUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let user = AuthUser::from_request_parts(parts, state).await?;
        if user.employee.is_admin() {
            Ok(Self(user.employee))
        } else {
            Err(AppError::Forbidden)
        }
    }
}

/// JSON body whose parse errors come back in the API's error format (422).
pub struct Body<T>(pub T);

impl<T: DeserializeOwned, S: Send + Sync> FromRequest<S> for Body<T> {
    type Rejection = AppError;

    async fn from_request(req: Request, state: &S) -> Result<Self, Self::Rejection> {
        match axum::Json::<T>::from_request(req, state).await {
            Ok(axum::Json(v)) => Ok(Self(v)),
            Err(e) => Err(AppError::bad_request(format!(
                "Dữ liệu gửi lên không hợp lệ: {}",
                body_text(&e)
            ))),
        }
    }
}

fn body_text(e: &JsonRejection) -> String {
    e.body_text()
}
