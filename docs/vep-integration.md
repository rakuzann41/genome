# Ensembl VEP integration

Implemented Rust background worker: durable queued → annotating → completed/failed jobs, atomic claim with SKIP LOCKED, stale claim recovery after 3 minutes. Requests use a reusable HTTPS client, 30-second request timeout and no submitted sample/genotype data. Failure is persisted and can be retried explicitly with POST /api/v1/jobs/{id}/retry. Browser polls active jobs; polling errors expose a reload action.

Before VEP, the reference base is fetched from Ensembl GRCh38 forward strand and compared with REF. A mismatch fails rather than annotating the wrong allele. The VEP response, assembly, source endpoint, transcript consequences and highest-ranked consequence are persisted. This is consequence annotation, not a diagnosis or an AlphaGenome prediction.

Live check through Next.js → Rust → PostgreSQL → Ensembl: chr7:140753336 A>T completed, reference_checked=true, most_severe_consequence=missense_variant, gene BRAF. Result job: 19bb8b00-41ab-41bb-801d-7a186cfabe1b (24h access).

Example files learning.vcf and vep-example.vcf now contain this actual public variant, replacing the earlier synthetic format-only records. AlphaGenome key location: root .env.science, ALPHA_GENOME_API_KEY. This file is ignored by Git; no key is present and AlphaGenome is not yet called.

Checks: production build/type checking and cargo clippy --all-targets -- -D warnings pass. Rust test compilation succeeded but Windows denied execution/removed the produced test executable (os error 5/2), including the escalated attempt; unit-test pass is not claimed. Live HTTP and Playwright tests exercise the actual service instead.

Official endpoint: https://rest.ensembl.org/documentation/info/vep_region_post

Final browser verification: 11 passed (50.8s), including a real Ensembl BRAF analysis surviving reload and an incorrect REF rejected with an explicit error. Source review caught the polling-recovery gap; loaded-job errors now expose retry without requiring a full page reload.
