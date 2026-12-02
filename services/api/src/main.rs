use genome_api::{app, store::Store};
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::from_filename(".env.science");
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| "genome_api=info".into()),
        )
        .init();
    let url = std::env::var("DATABASE_URL")
        .unwrap_or_else(|_| "postgresql://genome@127.0.0.1:55432/postgres".into());
    let store = Store::connect(&url).await?;
    tokio::spawn(genome_api::vep::worker(store.clone()));
    tokio::spawn(genome_api::clinvar::worker(store.clone()));
    tokio::spawn(genome_api::gnomad::worker(store.clone()));
    let address = std::env::var("API_BIND").unwrap_or_else(|_| "127.0.0.1:8080".into());
    let listener = tokio::net::TcpListener::bind(&address).await?;
    tracing::info!(%address, "API ready; Ensembl VEP enabled");
    axum::serve(listener, app(store))
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await?;
    Ok(())
}
