# Stage one verification

Date: 2026-11-28. Scope: local educational application, not a scientific prediction pipeline yet.

## Implemented

- Next.js 16.4.6, React 19.3.1 and R3F 9.8.2 with a real instanced DNA scene.
- Manrope served locally, OKLCH tokens, responsive home/lab/job pages, press scale 0.97, reduced-motion WebP poster and animation pause.
- Axum 0.8 / Tokio / SQLx, PostgreSQL schema migration, VCF validation, persisted and idempotent job creation.
- Browser uses the Next.js rewrite to call Rust; no scientific API keys or fake predictions.

## Verification evidence

- `cargo test --manifest-path services/api/Cargo.toml -- --include-ignored`: 6 parser tests + 1 real PostgreSQL integration test pass.
- `cargo fmt --manifest-path services/api/Cargo.toml --check`: pass.
- `cargo clippy --manifest-path services/api/Cargo.toml --all-targets -- -D warnings`: pass.
- `npm run typecheck`: pass.
- `npm run build`: production build passes; home and lab are static, job route is dynamic.
- `npx playwright test` against the production app, real Rust and PostgreSQL: 7/7 pass. Includes choosing the second variant, persisted job reload, unsupported ALT, network failure, reduced motion/mobile layout, live WebGL/pause, breakpoint change and file-read locking.
- `npm run dev`: tested as a single entry point; starts isolated database, Rust and Next.js. Ctrl+C tested, listeners stopped; database stays running.
- `npm audit`: zero reported vulnerabilities after upgrading direct sharp dependency to 0.35.5.

## Independent review and regressions

Fresh reviewer found two consequential defects; both reproduced with failing browser tests before fixes:

1. Concurrent file reads could overwrite a later upload: synchronous pending guard now covers the file read, request and job submission.
2. Crossing a mobile breakpoint removed the scene pause control: canvas readiness is reset with a keyed scene lifecycle, including initial demand rendering when paused.

Both regression tests pass in the complete production E2E suite. An intermediate dev test run was interrupted during server shutdown and failed; it is not counted as the final verification.

## Visual verification

Hallmark static CSS scan: zero FAIL, REFLEX or WARN before recorded composition waivers. Production render captures: 1280×800, 1440×900 and 1920×1080 folds; full-page 1440 and 375 screenshots in `.hallmark/shots`. Additional live-scene, lab, variant-table and job-page captures are in `.local/screenshots`.

Three measured layout findings were reviewed against screenshots and documented as composition waivers in the CSS stamp: the full-screen absolutely positioned DNA is not counted as text height/filled area by the heuristic; the closing workbench action band is purposefully compact. Final render exits successfully with 0 FAIL, 0 WARN and 3 WAIVED. Independent visual review after full-page recapture: **ship**, no consequential visual issues. The WebP poster is captured from the actual scene with all text and controls hidden, not a separate mock image.

## Decisions and limits

- Existing folder had no Git repository: worked in place, no worktree or commits created.
- Stage one checks format/assembly/coordinate bounds, but cannot yet verify REF against a reference provider; API and UI state `reference_checked: false`.
- Tutorial data is explicitly synthetic. VEP, AlphaGenome 2, AlphaMissense, AlphaFold Database, Scanpy and Groq integrations remain subsequent work, with no simulated success.
- Stage-one upload supports only an explicit `##reference=GRCh38`, PASS/unfiltered biallelic SNVs; unsupported files are rejected atomically.
- Data access expires after 24 hours; physical cleanup happens at API startup. This is a local loopback-only, unauthenticated teaching app, not a public deployment.
- Default database script targets installed PostgreSQL 18 on Windows; `PG_BIN` and `DATABASE_URL` permit an alternative installation.
