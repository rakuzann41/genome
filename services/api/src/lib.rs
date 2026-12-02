pub mod clinvar;
pub mod error;
pub mod explanation;
mod explanation_text;
pub mod gnomad;
mod routes;
pub mod store;
pub mod vcf;
pub mod vep;

pub use routes::app;
