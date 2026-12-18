//! Data access. Each repository owns a pool handle and holds the SQL for its tables.

mod audit;
mod catalog;
mod invoices;
mod people;
mod reports;
mod sales_setup;
mod settings;

pub use audit::AuditRepository;
pub use catalog::{CategoryRepository, ProductRepository, StockRepository};
pub use invoices::{InvoiceRepository, NewSale, NewSaleLine};
pub use people::{CustomerRepository, EmployeeRepository, RoleRepository, SessionRepository};
pub use reports::ReportRepository;
pub use sales_setup::{DiningTableRepository, DiscountRepository};
pub use settings::SettingsRepository;

use sqlx::MySqlPool;

/// The single place where repositories are constructed.
#[derive(Clone)]
pub struct Repositories {
    pub categories: CategoryRepository,
    pub products: ProductRepository,
    pub stock: StockRepository,
    pub customers: CustomerRepository,
    pub employees: EmployeeRepository,
    pub roles: RoleRepository,
    pub sessions: SessionRepository,
    pub tables: DiningTableRepository,
    pub discounts: DiscountRepository,
    pub invoices: InvoiceRepository,
    pub settings: SettingsRepository,
    pub audit: AuditRepository,
    pub reports: ReportRepository,
}

impl Repositories {
    pub fn new(pool: MySqlPool) -> Self {
        Self {
            categories: CategoryRepository::new(pool.clone()),
            products: ProductRepository::new(pool.clone()),
            stock: StockRepository::new(pool.clone()),
            customers: CustomerRepository::new(pool.clone()),
            employees: EmployeeRepository::new(pool.clone()),
            roles: RoleRepository::new(pool.clone()),
            sessions: SessionRepository::new(pool.clone()),
            tables: DiningTableRepository::new(pool.clone()),
            discounts: DiscountRepository::new(pool.clone()),
            invoices: InvoiceRepository::new(pool.clone()),
            settings: SettingsRepository::new(pool.clone()),
            audit: AuditRepository::new(pool.clone()),
            reports: ReportRepository::new(pool),
        }
    }
}

/// Declares `struct $name { pool }` with its constructor.
macro_rules! repository {
    ($(#[$meta:meta])* $name:ident) => {
        $(#[$meta])*
        #[derive(Clone)]
        pub struct $name {
            pool: sqlx::MySqlPool,
        }

        impl $name {
            pub fn new(pool: sqlx::MySqlPool) -> Self {
                Self { pool }
            }
        }
    };
}
pub(crate) use repository;
