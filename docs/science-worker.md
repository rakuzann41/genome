# AlphaGenome 2 and opt-in assistant

The actual pipeline is now VCF → REF/Ensembl VEP → PostgreSQL → Python AlphaGenome 2 worker → stored REF/ALT RNA-seq tracks. Groq explanation is requested only through the explicit result-page button. No chat bubble, automatic explanation call or raw VCF transmission to Groq.

## Start

`npm run dev` starts the database, Rust API, Next.js and `.local/science-venv/Scripts/python.exe services/science/worker.py`. The worker waits for API migrations before claiming jobs. Credentials are read from root `.env.science` by Python dotenv and Rust dotenvy; never exposed to frontend. Both services must be restarted after changing keys.

Separate worker: `.local/science-venv/Scripts/python.exe services/science/worker.py`. Dependencies are pinned in services/science/requirements.txt and requirements.lock.txt. This workspace has a project-contained Python 3.12 runtime and environment. To recreate using uv: `uv venv .local/science-venv --python 3.12`, then `uv pip sync --python .local/science-venv/Scripts/python.exe services/science/requirements.lock.txt`.

## Scientific contract

- Official alphagenome 2.0.0 SDK, v2 client, explicit ALL_FOLDS model.
- A 131072-base window centered on the variant (genome intervals zero-based half-open; Variant position stays one-based).
- Two catalog-verified observed RNA-seq conditions: CL:0000047 (neural stem cell) and CL:0000115 (endothelial cell). This is a starter comparison, not model-inferred disease relevance.
- REF and ALT use exactly the same interval and metadata channel; the first observed channel is preferred (otherwise first available), with full metadata disclosure including strand and actual per-channel imputation mode. Arrays are aggregated with identical 512-bin means. Maximum absolute and mean deltas are computed at native resolution; no disease probability is invented.
- All displayed conditions use a common vertical maximum. Cross-experiment differences should still be interpreted with protocol/normalization metadata, not assumed causal.
- Cache is scoped to variant plus fixed configuration (conditions/output/window/SDK/model). Source model, configuration, creation time and metadata are retained. Old job backlog is opt-in to avoid wasting quota.
- VEP results remain visible if AlphaGenome fails. Prediction errors have explicit retry. No synthetic fallback tracks.

## Assistant

POST /api/v1/jobs/{id}/explain sends a bounded saved-result summary, not counts matrices/full VCF. Default model: openai/gpt-oss-120b, overridable with GROQ_MODEL. Response is cached; a science retry invalidates it. Cache and UI invalidation now cover VEP, ClinVar, gnomAD and AlphaGenome revisions together. See [result-assistant.md](result-assistant.md) for the current bounded payload, fixed-fact rendering, optional AI-selected clarifications and quota protection.

Groq HTTPS required Windows native trusted certificate roots in this environment. TLS verification stays enabled; neither accept-invalid-certs nor verify=False is used. SDK/Groq keys were never printed.

## Analysis motion

Current user preference supersedes the earlier reduced-motion opt-in behavior: all animations start automatically, including with the system reduced-motion setting. DNA scenes retain manual pause/retry; analysis pause uses sessionStorage key genome:analysis-motion-v2 so the previous opt-in setting cannot disable the new default. Report copy describes the actual RNA-seq comparison and cell context directly. Groq explanation format is now version 2: existing version-1 explanations are retained but refreshed on explicit request, with normal daily request limits. The CSS lint's reduced-motion fallback requirement is an intentional exception to follow the user's explicit preference; automatic start under both media settings is covered by browser tests.

The scene exposes enable/pause controls, including under reduced motion. Explicit opt-in enables only the scene's scoped CSS motion; the rest of the page keeps reduced motion. The choice is stored in sessionStorage so stage/revision changes do not reset it. WebGL failure shows a WebP captured from the actual scene and a retry control. REF/ALT are labelled as VCF-derived. The structured report contains variant/method facts, a metrics table and separate interpretation/limitations. The expanded 15-case browser suite passed, including opt-in, scanner movement, reload, pause and context recovery. Final report layout was also checked at 1440px and 390px.

A horizontal rotating React Three Fiber helix, scanning beam and REF/ALT letter substitution accompany pending/predicting states. Labels describe real stages; the animation is explicitly not a progress percentage or molecular simulation. Reduced motion and WebGL failure display a static fallback. REF/ALT charts are actual model signals, visually separate from this schematic animation.

Results now lead with a plain-language interpretation, followed by REF/ALT tracks and a separately amplified, labelled ALT-minus-REF track. The latter uses binned means; native-resolution summary deltas can therefore be larger than its plotted peaks. The VEP annotation follows the model results. Existing cached assistant Markdown is converted to plain text for display, and new prompts request plain text.

## Request limits

Migration 0005 stores atomic UTC-day reservations in provider_usage: 20 new Groq requests and 10 new two-condition AlphaGenome analyses per database per day. Cache hits bypass reservations; failed attempts consume them. Groq requires GROQ_FREE_TIER_CONFIRMED=true before uncached requests; the account's Free Plan was confirmed by the owner. This flag cannot inspect or enforce the provider account's billing plan. See [free-deployment.md](free-deployment.md) for scope and Render constraints.

## Evidence

QoL verification on 28 November 2026: production build, Rust Clippy and rustfmt check passed; 2 plain-text unit tests and 2 Python binning tests passed. Full Playwright suite: 15 passed, including changing WebGL frames, reduced motion, real VEP/model-result/Groq flow and cached Markdown display. After the final label/spacing adjustments, the 4 affected browser cases passed again. Hallmark CSS sloplint: clean. Reservation SQL taken from the actual API/worker source was exercised against PostgreSQL through both daily caps; the extra request was rejected and all verification rows rolled back, with no external API calls for that check.

Live AlphaGenome supported_conditions authenticated successfully; multiple reference-checked jobs produced real track arrays. Groq returned HTTP 200 with a nonempty explanation using the saved key. Production TypeScript/build and Rust Clippy pass. Two Python binning tests pass (alignment, paired means and invalid values). Full browser suite: 13 passed. After the channel-selection refinement, real-pipeline and state regressions were rerun: 2 passed, including actual new file → VEP → AlphaGenome v2-config → charts → Groq response. Fixture tests are distinguished from real provider tests.
