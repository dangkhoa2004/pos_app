use crate::config::Config;
use crate::repositories::Repositories;
use crate::services::Services;
use sqlx::MySqlPool;
use std::sync::Arc;

/// Shared by every request: the pool, the configuration and the service objects.
#[derive(Clone)]
pub struct AppState {
    pub pool: MySqlPool,
    pub config: Arc<Config>,
    pub services: Arc<Services>,
}

impl AppState {
    pub fn new(pool: MySqlPool, config: Config) -> Self {
        let config = Arc::new(config);
        let repos = Repositories::new(pool.clone());
        let services = Arc::new(Services::new(repos, pool.clone(), config.clone()));
        Self {
            pool,
            config,
            services,
        }
    }
}
