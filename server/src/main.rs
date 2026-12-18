//! Standalone binary: `cargo run` in `server/` starts the REST API without the desktop app.

use pos_api::Config;

#[tokio::main]
async fn main() {
    let _ = dotenvy::dotenv();
    pos_api::init_tracing();
    let config = Config::from_env();
    if let Err(error) = pos_api::serve(config).await {
        tracing::error!("POS API stopped: {error}");
        std::process::exit(1);
    }
}
