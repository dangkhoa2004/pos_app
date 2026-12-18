use super::{created, no_content, Controller};
use crate::error::AppResult;
use crate::http::{AdminUser, AuthUser, Body};
use crate::models::{
    Customer, CustomerInput, Employee, EmployeeInput, ListQuery, ListResponse, Role,
};
use crate::state::AppState;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::IntoResponse;
use axum::routing::get;
use axum::{Json, Router};

pub struct CustomerController;

impl Controller for CustomerController {
    fn routes() -> Router<AppState> {
        Router::new()
            .route("/customers", get(Self::index).post(Self::store))
            .route(
                "/customers/{id}",
                get(Self::show).put(Self::update).delete(Self::destroy),
            )
    }
}

impl CustomerController {
    async fn index(
        State(s): State<AppState>,
        _: AuthUser,
        Query(q): Query<ListQuery>,
    ) -> AppResult<Json<ListResponse<Customer>>> {
        Ok(Json(s.services.people.customers(&q).await?))
    }

    async fn show(
        State(s): State<AppState>,
        _: AuthUser,
        Path(id): Path<i32>,
    ) -> AppResult<Json<Customer>> {
        Ok(Json(s.services.people.customer(id).await?))
    }

    async fn store(
        State(s): State<AppState>,
        user: AuthUser,
        Body(input): Body<CustomerInput>,
    ) -> AppResult<impl IntoResponse> {
        Ok(created(
            s.services
                .people
                .create_customer(input, &user.employee)
                .await?,
        ))
    }

    async fn update(
        State(s): State<AppState>,
        user: AuthUser,
        Path(id): Path<i32>,
        Body(input): Body<CustomerInput>,
    ) -> AppResult<Json<Customer>> {
        Ok(Json(
            s.services
                .people
                .update_customer(id, input, &user.employee)
                .await?,
        ))
    }

    async fn destroy(
        State(s): State<AppState>,
        user: AuthUser,
        Path(id): Path<i32>,
    ) -> AppResult<StatusCode> {
        s.services
            .people
            .delete_customer(id, &user.employee)
            .await?;
        Ok(no_content())
    }
}

/// Employees and roles: reading is open to every employee, changes are for admins.
pub struct EmployeeController;

impl Controller for EmployeeController {
    fn routes() -> Router<AppState> {
        Router::new()
            .route("/roles", get(Self::roles))
            .route("/employees", get(Self::index).post(Self::store))
            .route(
                "/employees/{id}",
                get(Self::show).put(Self::update).delete(Self::destroy),
            )
    }
}

impl EmployeeController {
    async fn roles(State(s): State<AppState>, _: AuthUser) -> AppResult<Json<ListResponse<Role>>> {
        Ok(Json(ListResponse::all(s.services.people.roles().await?)))
    }

    async fn index(
        State(s): State<AppState>,
        _: AuthUser,
    ) -> AppResult<Json<ListResponse<Employee>>> {
        Ok(Json(ListResponse::all(
            s.services.people.employees().await?,
        )))
    }

    async fn show(
        State(s): State<AppState>,
        _: AuthUser,
        Path(id): Path<i32>,
    ) -> AppResult<Json<Employee>> {
        Ok(Json(s.services.people.employee(id).await?))
    }

    async fn store(
        State(s): State<AppState>,
        AdminUser(admin): AdminUser,
        Body(input): Body<EmployeeInput>,
    ) -> AppResult<impl IntoResponse> {
        Ok(created(
            s.services.people.create_employee(input, &admin).await?,
        ))
    }

    async fn update(
        State(s): State<AppState>,
        AdminUser(admin): AdminUser,
        Path(id): Path<i32>,
        Body(input): Body<EmployeeInput>,
    ) -> AppResult<Json<Employee>> {
        Ok(Json(
            s.services.people.update_employee(id, input, &admin).await?,
        ))
    }

    async fn destroy(
        State(s): State<AppState>,
        AdminUser(admin): AdminUser,
        Path(id): Path<i32>,
    ) -> AppResult<StatusCode> {
        s.services.people.delete_employee(id, &admin).await?;
        Ok(no_content())
    }
}
