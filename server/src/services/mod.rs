//! Business rules. Services validate input, call repositories and write the audit trail.

mod audit;
mod auth;
mod catalog;
mod people;
mod reports;
mod sales;
mod settings;

pub use audit::{AuditService, NONE};
pub use auth::{hash_password, verify_password, AuthService};
pub use catalog::CatalogService;
pub use people::PeopleService;
pub use reports::ReportService;
pub use sales::SalesService;
pub use settings::SettingsService;

use crate::config::Config;
use crate::repositories::Repositories;
use sqlx::MySqlPool;
use std::sync::Arc;

pub struct Services {
    pub auth: AuthService,
    pub catalog: CatalogService,
    pub people: PeopleService,
    pub sales: SalesService,
    pub settings: SettingsService,
    pub audit: AuditService,
    pub reports: ReportService,
}

impl Services {
    pub fn new(repos: Repositories, _pool: MySqlPool, config: Arc<Config>) -> Self {
        let audit = AuditService::new(repos.audit.clone());
        Self {
            auth: AuthService::new(
                repos.employees.clone(),
                repos.sessions.clone(),
                audit.clone(),
                config.session_hours,
            ),
            catalog: CatalogService::new(
                repos.categories.clone(),
                repos.products.clone(),
                repos.stock.clone(),
                audit.clone(),
                config.uploads_dir.clone(),
            ),
            people: PeopleService::new(
                repos.customers.clone(),
                repos.employees.clone(),
                repos.roles.clone(),
                audit.clone(),
            ),
            sales: SalesService::new(
                repos.products.clone(),
                repos.customers.clone(),
                repos.tables.clone(),
                repos.discounts.clone(),
                repos.invoices.clone(),
                repos.settings.clone(),
                audit.clone(),
            ),
            settings: SettingsService::new(repos.settings.clone(), audit.clone()),
            reports: ReportService::new(repos.reports.clone()),
            audit,
        }
    }
}
