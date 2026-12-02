# Landing revision, 2026-11-28

User direction: a continuous blue/graphite landing with substantial visuals and an explanation of the problem, its importance and the project's role. Scene quality and smooth animation take priority over aggressive simplification. The laboratory retains its light working theme.

Implemented: continuous dark sections; illustrated sequence and cell-context panels; enhancer/gene relationship diagram; interactive A→G example; honest current/upcoming workflow. Diagrams are explicitly schematic, not scientific results.

DNA: rotation increased to 0.28 rad/s; high-performance renderer preference; pixel ratio up to 2. System reduced motion still defaults to the poster, with an explicit user opt-in to animate. Readiness no longer resets merely because media-query state changes. Recovery uses a new scene generation, so the enable button works again after an opted-in scene fails.

Verification: production build/type checking and static CSS lint pass. Browser tests include image comparison of two live canvas frames, manual reduced-motion opt-in, recovery after simulated context-loss event, breakpoint behavior and actual A→G substitution, in addition to the Rust-backed VCF/job flow. Full-page desktop/mobile captures inspected; no mobile horizontal overflow. This does not prove behavior on every GPU/browser; the user's actual browser may require WebGL/hardware acceleration to display the 3D scene.

Scientific integrations remain unconnected. See ai-services.md for the exact server-side integration boundary and key configuration. No keys were requested in chat, read or added to frontend code.

Final evidence: `npx playwright test` → 10 passed (40.7s); `npm run build` → exit 0; CSS static lint → 0 FAIL, 0 REFLEX, 0 WARN. Independent source review identified the recovery-state issue, reproduced RED and fixed GREEN in the complete suite.
