# Phase 9.6 — Route Loading, Deployment Readiness, and Release Planning

- **Status:** Local implementation and verification complete; deployment remains pending.
- **Boundary:** Phase 9.7 has not started. No commit, push, production migration, or deployment was performed.

## Summary

Phase 9.6 reduces public-route JavaScript cost, delays route and Firestore code until needed, removes a redundant startup Firestore request, and makes the Vite config compatible with its native loader. The production build is warning-free for the issues tracked as PERF-01 and PERF-02. Local emulator, lint, build, and browser checks passed.

Deployment readiness is conditional, not a claim that production is configured or healthy. This checkout cannot verify live Vercel/Render environment values, Firebase IAM, Authentication domains, deployed Rules, TTL policies, Gemini billing, or production performance. The release and rollback gates are documented in the [README](./README.md#release-and-rollback-checklist).

## Implementation

- [`src/App.tsx`](./src/App.tsx) lazy-loads route pages behind a themed `Suspense` fallback. Route paths, route parameters, providers, and `ProtectedRoute` guards are retained. The existing error boundary presents a manual reload action when a lazy import fails; it does not automatically reload and risk a loop.
- [`src/data/landingRoadmapPreviews.ts`](./src/data/landingRoadmapPreviews.ts) contains only the text and counts used by the landing-page sample and six featured cards. [`src/utils/landingRoadmapPreviews.test.ts`](./src/utils/landingRoadmapPreviews.test.ts) checks these compact records against the canonical bundled templates. The visible titles, copy, stages, counts, and template links are unchanged.
- Firebase initialization is separated into app, auth, Firestore, and Storage modules. Profile/admin lookup is loaded after a user signs in; admin template sync loads the Firestore service only when needed. A request-version guard prevents an older auth lookup from overwriting a later sign-out or account switch.
- The startup `test/connection` Firestore read was removed. Authentication observation is retained, but public navigation no longer downloads the Firestore service or the full roadmap catalog.
- [`vite.config.ts`](./vite.config.ts) resolves its directory through `fileURLToPath(import.meta.url)`. [`package.json`](./package.json) and the lockfile declare the supported Node range: 20.19+, 22.12+, or 24+.

## Bundle measurements

The baseline was a fresh production build before Phase 9.6 code changes. Raw sizes are emitted asset bytes. Gzip sizes use Node `gzipSync`; the final route graph sums individual asset gzip sizes, so this is a reproducible bundle estimate, not a captured CDN transfer. CSS is shown separately.

| Build graph | JavaScript raw | JavaScript gzip | CSS raw / gzip |
|---|---:|---:|---:|
| Baseline, one eager entry | 1,548,352 B | 430,140 B | 106,049 B / 17,790 B |
| After route lazy-loading, before compact landing data | 680,684 B | 206,259 B | — |
| Final unauthenticated landing graph | 438,195 B | 134,230 B | 106,049 B / 17,665 B |
| Final login graph | 422,430 B | 132,170 B | 106,049 B / 17,665 B |

The final landing JavaScript graph is **71.7% smaller raw and 68.8% smaller gzip** than the baseline entry. The compact landing data reduced the already split landing graph by a further **35.6% raw and 34.9% gzip**. These figures exclude HTML, fonts, browser/runtime overhead, and compression differences at the hosting CDN. Parse time, Core Web Vitals, and real-device startup were not measured.

The final build emits 64 JavaScript assets. The largest is 468,303 B, below Vite's 500 kB warning threshold; no manual vendor chunking or raised warning limit was used. The landing graph contains 14 JavaScript assets plus the stylesheet. The browser's production-preview request list matched that graph and did not include `firestoreService` or the 468 kB `schemaConstants` chunk. More requests are traded for smaller route-specific transfers; production CDN protocol and caching behavior still need observation.

Build timing is not a performance claim: Vite reported 590 ms for the baseline, 574 ms for the final default-loader build, and 683 ms for the final native-loader build. These are single-run local measurements.

## Firebase, data, and dependency review

- No `onSnapshot` listeners were found. Learner dashboard data uses parallel user-scoped reads and generated-content caching. The startup connectivity probe was the only unnecessary public-startup Firestore read found in this review.
- Admin functions still fetch whole collections for user lists and overview counts, and some attempt/report history is sorted in memory. This is acceptable only for current small datasets; plan paginated lists or maintained aggregates before growth makes these scans costly.
- No project-level `firestore.indexes.json` is checked in. The reviewed user-data query patterns primarily use equality filters and document-ID paging; no composite-index requirement was identified from those paths. Emulator success does not prove production index availability, so review any live missing-index errors and version-control a project index file before adding compound queries.
- The tracked Firestore config targets the named application database; Storage Rules are mapped separately. Configure TTL for `assessmentSessions.expiresAt`, `aiUsageDaily.expiresAt`, and `aiConcurrencyLeases.expiresAt`. Assessment sessions use seven-day active expiry and 30-day graded retention; AI usage retention defaults to 30 days. TTL deletion is asynchronous and is not the runtime's expiry enforcement.
- The previous Phase 9.6 plan's `ASSESSMENT_HMAC_SECRET` requirement is superseded by Phase 9.4's Firestore-backed server sessions and opaque IDs; do not add or require that secret. The existing owner/verified-admin roadmap deletion policy is preserved. No additional admin deletion privilege or separate admin-delete UI was introduced.
- `npm audit` reports **15 development-graph findings** (14 moderate, one high, zero critical); `npm audit --omit=dev` reports **zero**. The high finding is in the Firebase CLI toolchain (`tar`). The latest published Firebase CLI remains 15.40.0; several recommended fixes require a major downgrade to 14.23.0. A dry run proposed 11 removals with no additions or changes, so no dependency-version remediation was applied. Review a compatible CLI/toolchain update separately and rerun emulator tests before changing it.
- The current Firebase CLI emits a notice that its future v16 will require Java 25; CI presently uses Java 21 and the current 15.40.0 emulator suite passed on Java 21. An npm lockfile-only sync also surfaced the existing TypeScript 7 versus `@typescript-eslint` 8.74 peer-range warning (`<6.1`); type checking and Rules lint pass, but this toolchain mismatch merits a separate compatibility review.

## AI quota scenarios

Current defaults were not changed. With two retries, the service reserves up to three attempts of each base weight before calling Gemini. These are relative quota units, not dollars.

| Endpoint | Default requests / 10 min | Base units | Maximum reserved units / request |
|---|---:|---:|---:|
| Skill roadmap | 5 | 6 | 18 |
| Syllabus extraction | 3 | 12 | 36 |
| Topic content | 15 | 4 | 12 |
| Resource recommendations | 10 | 3 | 9 |
| Assessment generation | 5 | 6 | 18 |
| AI Tutor | 30 | 1 | 3 |

The tested representative workflow (one skill roadmap, one topic lesson, one resource request, two assessments, and three Tutor requests) reserves **84 of 100 user daily units**. Five more Tutor requests bring it to 99; the next is rejected. Adding one syllabus extraction to that workflow would require 120 units and exceed the daily cap. Failed provider calls do not refund reserved daily units; assessment restoration, draft saving, and grading do not consume AI-generation quota.

| Planning profile | User daily units | Global daily units | Global requests / 10 min | User / global concurrency | Recommendation |
|---|---:|---:|---:|---:|---|
| Pilot (current) | 100 | 20,000 | 300 | 2 / 20 | Keep current values until production usage and provider cost are observed. |
| Controlled growth candidate (not configured) | 200 | 40,000 | 600 | 3 / 40 | Consider only after usage, billing, Firestore cost, and capacity review; retain endpoint-specific limits and alerting. |

There is no production usage or billing evidence to justify raising limits. Apply neither candidate changes nor defaults by assumption; the global concurrency and daily budget must also fit provider and Firestore spending limits.

## Deployment and rollback readiness

The source configuration supports a separately hosted Vercel frontend and Render API. The API reads `PORT`, binds to `0.0.0.0`, requires exact HTTPS `CORS_ORIGINS` in production, and exposes `GET /api/health`. That endpoint is a liveness response only; it does not test Firebase or Gemini connectivity. Vercel has SPA/Auth rewrites but no API proxy, so production `VITE_API_BASE_URL` must point to the API origin.

Before a controlled release, verify—without copying secret values into reports—that both hosts use a supported Node version, the API has `GEMINI_API_KEY`, Application Default Credentials with the required named-database/Storage access, and exact Vercel origins in `CORS_ORIGINS`; configure the frontend API URL; confirm Firebase project/database/bucket and Auth authorized domains; configure the three TTL policies; and run the README smoke checks. No live host setting, IAM grant, Firebase console state, production Rules, or TTL policy was inspected or changed.

Deploy the backend, tightened Firestore/Storage Rules, and frontend as a coordinated release. The new server-side assessment flow and Rules have not been proven compatible with older client/API versions during a rolling upgrade. For rollback, restore a known-good frontend/API pair only after checking its compatibility with the deployed Rules and persisted session data. Do not automatically restore older Rules, which could re-enable client writes that are intentionally denied. Back up relevant data and prefer a reviewed forward repair where the Rules/schema contract has changed. Existing legacy assessment records and bearer download-token URLs are not globally revoked by this release.

## Verification

| Check | Result |
|---|---|
| `npm run lint` | Passed |
| `npm run lint:rules` | Passed |
| `npm test` | Passed **74 tests**: 13 utility, 6 assessment, 10 Firestore Rules, 36 server security, 7 deletion, and 2 Storage tests. Emulator tests ran on Java 21 against the demo project. |
| `npm run build` | Passed; Vite reported 574 ms and no config-loader or oversized-chunk warning. |
| `npm run build -- --configLoader native --manifest` | Passed; Vite reported 683 ms with no config-loader warning. |
| Production-preview browser | Landing page rendered the expected sample and six template cards. The initial resource list did not contain Firestore service chunks. |
| Protected navigation | Signed-out `/dashboard?view=roadmaps#focus` redirected to `/login` and retained that exact path/query/hash in router state. |
| Lazy chunk failure | Aborting the admin-login chunk displayed the error boundary and manual “Reload Application” action. |
| `git diff --check` | Passed; Git emitted only line-ending normalization warnings. |

Browser verification did not use an authenticated account, exercise signed-in dashboard/admin routes, submit a live AI request, or contact production. The failed-chunk browser check intentionally blocked one local asset; its console error is expected for that test.

## Remaining release gates

1. Review and approve the complete worktree and run remote CI on the intended revision.
2. Verify production host variables, service identity, Firebase domains, named database, Storage, Rules, and TTL policies.
3. Perform the coordinated deployment and smoke checks; observe provider usage, Firestore reads, errors, route transfer, and real-device performance.
4. Keep Phase 9.7 out of scope until Phase 9.6's deployment and operational checks are explicitly accepted.
