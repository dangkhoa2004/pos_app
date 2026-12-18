use std::env;
use std::path::PathBuf;

/// Runtime settings, read from environment variables (and `server/.env` when present).
#[derive(Debug, Clone)]
pub struct Config {
    /// XAMPP default: user `root`, empty password, database `pos_app`.
    pub database_url: String,
    pub host: String,
    pub port: u16,
    /// Folder served at `/uploads`; product images go to `<uploads_dir>/products`.
    pub uploads_dir: PathBuf,
    /// How long a login token stays valid, in hours.
    pub session_hours: i64,
}

pub const DEFAULT_DATABASE_URL: &str = "mysql://root:@127.0.0.1:3306/pos_app";
pub const DEFAULT_PORT: u16 = 8080;

impl Config {
    pub fn from_env() -> Self {
        Self {
            database_url: env::var("DATABASE_URL")
                .unwrap_or_else(|_| DEFAULT_DATABASE_URL.to_owned()),
            host: env::var("API_HOST").unwrap_or_else(|_| "127.0.0.1".to_owned()),
            port: env::var("API_PORT")
                .ok()
                .and_then(|p| p.parse().ok())
                .unwrap_or(DEFAULT_PORT),
            uploads_dir: env::var("UPLOADS_DIR")
                .map(PathBuf::from)
                .unwrap_or_else(|_| PathBuf::from("uploads")),
            session_hours: env::var("SESSION_HOURS")
                .ok()
                .and_then(|h| h.parse().ok())
                .unwrap_or(24 * 7),
        }
    }
}
