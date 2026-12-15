# Phase 9 — Issue Tracker

- **Baseline:** `f4e6ce5` on `main`
- **Status:** Phases 9.1–9.8 Part A are implemented and locally verified. Phase 9.8 Part B is complete: `release/phase-9` is pushed and remote CI passed for the release head. Production configuration review and deployment remain pending; no production migration, Rules/backend deployment, merge, or hosting configuration change occurred. Part C requires explicit approval.
- **Phase 9.6 report:** [`PHASE_9_6_IMPLEMENTATION_REPORT.md`](./PHASE_9_6_IMPLEMENTATION_REPORT.md).
- **Phase 9.6 local checks:** `npm test` passed 74 tests on Java 21; TypeScript, Rules lint, default/native Vite builds, public/protected-route browser checks, and `git diff --check` passed.
- **Phase 9.7 report:** [`PHASE_9_7_IMPLEMENTATION_REPORT.md`](./PHASE_9_7_IMPLEMENTATION_REPORT.md).
- **Phase 9.7 local checks:** `npm test` passed 75 tests; TypeScript, Rules lint, default/native Vite builds, synthetic emulator browser coverage, and `git diff --check` passed. No live AI/API or production account was used.
- **Phase 9.8 Part A:** `npm test` passed 75 tests; lint, Rules lint, default/native builds, and `git diff --check` passed. A temporary isolated browser environment verified the real assessment service for pass, fail, retake, unlock, attempt history, and final-roadmap completion.
- **Phase 9.8 Part B:** Complete. `release/phase-9` is pushed at `b99912fd8855e42a9e7cbb0ec1b94f9d5e911c2f`; [CI run 49605117780](https://github.com/Ankitkumar747/pathcraft-learning/actions/runs/49605117780) passed all checks, including 75 tests and the production build. Production configuration and deployment remain pending.
**Evidence labels:** **Confirmed** = demonstrated by checked-in code/config; **Conditional** = impact depends on account/deployment state; **Verification gap** = repository evidence is insufficient to determine runtime policy.

## Priority definitions

- **P1:** Resolve before relying on the affected security or core product behavior.
- **P2:** Important correctness, operational, or performance work; schedule after P1 unless deployment review elevates it.
- **P3:** Lower-risk compatibility/maintenance work.

## P1 — High priority

### SEC-01 — Assessment answer key is exposed in the client token

- **Category / severity:** Security — assessment confidentiality; High
- **Status:** Resolved in code; deployment pending review.
- **Evidence:** **Confirmed by tests**
- **Evidence locations:** The service strips `correctIndex` and `explanation` from client questions at [`server/assessmentService.ts`](./server/assessmentService.ts#L137) and stores the answer key only in the server-owned session at [`server/assessmentService.ts`](./server/assessmentService.ts#L440). Client access to legacy assessments and private session collections is denied at [`firestore.rules`](./firestore.rules#L446-L455).
- **Impact addressed:** The browser receives only questions/options and an opaque assessment ID. Draft answers are stored server-side. Legacy answer-token documents remain untouched but are no longer client-readable under the updated Rules.
- **Verification:** `npm test` passed; assessment tests assert answer-key fields are absent from returned questions and removed from the private session after grading, and Rules tests deny client reads of legacy and private assessment documents.
- **Effort:** Medium

### SEC-02 — Client-authored attempts can authorize topic completion

- **Category / severity:** Security — assessment integrity/progression; High
- **Status:** Resolved in code; deployment pending review.
- **Evidence:** **Confirmed by tests**
- **Evidence locations:** Authenticated grading, attempt creation, topic completion/unlocking, and roadmap progress updates are handled in one Admin SDK transaction at [`server/assessmentService.ts`](./server/assessmentService.ts#L478). Client attempt writes and authoritative topic/roadmap updates are denied at [`firestore.rules`](./firestore.rules#L369) and [`firestore.rules`](./firestore.rules#L461). Initial topic creation is constrained to the first unlocked topic and later locked topics at [`firestore.rules`](./firestore.rules#L385).
- **Impact addressed:** Client-authored scores, passed flags, attempts, completions, and unlocks can no longer authorize progression. Attempt history remains owner-readable.
- **Verification:** `npm test` passed: backend emulator tests verify server-derived grading, atomic progression, and idempotent retry; Rules tests reject forged attempts, topic completion, and roadmap progress writes while retaining initial topic creation and historical attempt reads.
- **Effort:** Large

### SEC-03 — Resource reachability checks do not revalidate redirects

- **Category / severity:** Security — server-side request safety; High
- **Status:** Resolved in code and mocked tests; production egress controls and deployment review remain pending.
- **Evidence:** **Confirmed by tests**
- **Evidence locations:** [`server/resourceUrlVerifier.ts`](./server/resourceUrlVerifier.ts) rejects non-public IPv4/IPv6 DNS answers, pins each outbound request to a vetted address, disables automatic redirects, and revalidates every redirect hop. It also bounds URL length, ports, timeouts, response handling, redirects, and process-local concurrency. [`server.ts`](./server.ts) routes AI-suggested resource URLs through the verifier and reports reachability separately from content quality.
- **Impact addressed:** AI-generated URLs cannot directly direct the API to loopback, private, link-local, metadata, reserved, or mixed public/private destinations. DNS answers are validated before transport, and the connection uses a pinned address to prevent rebinding between validation and connection.
- **Verification:** `npm run test:security` passed 34 tests, including mocked DNS/transport cases for redirect revalidation, private and mixed DNS answers, IPv4/IPv6 ranges, DNS pinning, response limits, concurrency, timeout, and cancellation. Tests make no internal or production network requests.
- **Remaining rollout work:** Configure outbound network egress restrictions and monitor the deployed API. Reachability is not a guarantee of educational accuracy or safety.
- **Effort:** Medium

### SEC-04 — AI API calls lack observed per-user abuse controls

- **Category / severity:** Security/operations — quota and cost abuse; High
- **Status:** Resolved in code and emulator-backed tests; deployment, TTL configuration, and provider-budget monitoring remain pending.
- **Evidence:** **Confirmed by tests**
- **Evidence locations:** [`server/aiAbuseService.ts`](./server/aiAbuseService.ts) transactionally enforces per-user/per-endpoint and global request windows, daily weighted budgets, and expiring per-user/global concurrency leases in server-only Firestore collections. [`server/aiSecurityConfig.ts`](./server/aiSecurityConfig.ts) validates configurable limits at startup. [`server/requestValidation.ts`](./server/requestValidation.ts) enforces route schemas, a 10 MiB PDF limit, canonical base64, and the PDF signature. [`server.ts`](./server.ts) authenticates before JSON parsing, applies endpoint-specific body limits, and charges only AI-generation routes; assessment restore, progress saving, and grading remain independent.
- **Impact addressed:** Requests that exceed durable user or application-wide controls are rejected before Gemini is called. Worst-case Gemini retries are reserved in advance. The unauthenticated request limiter is process-local and intentionally does not trust forwarded IP headers; it is not a multi-instance DDoS control.
- **Verification:** `npm run test:security` passed 34 tests for invalid auth/input, valid and oversized PDFs, Tutor ownership/context checks, per-user/global rate and daily quotas, concurrent reservations, retry budgeting, denied-provider calls, and reservation release after provider failure. `firestore.rules.test.ts` denies client access to the abuse-control collections.
- **Remaining rollout work:** Configure Firestore TTL on `expiresAt` for `aiUsageDaily` and `aiConcurrencyLeases`, deploy reviewed backend and Rules together, apply host-level ingress/egress controls, and monitor Gemini and Firestore usage. CORS is not an API abuse control.
- **Effort:** Medium

### TEST-01 — Firestore authorization behavior has no executable repository test suite

- **Category / severity:** Quality/security verification; High
- **Status:** Remediated for repository verification: the local test suite and remote CI passed on the exact release head. Production Rules targeting and runtime behavior remain separate release-verification gates.
- **Evidence:** **Confirmed by passing tests**
- **Evidence locations:** [`package.json`](./package.json) defines utility, assessment, Rules, and aggregate test scripts. [`firestore.rules.test.ts`](./firestore.rules.test.ts) runs authenticated emulator assertions; [`server/assessmentService.test.ts`](./server/assessmentService.test.ts) exercises backend grading/progression against an isolated emulator; [`src/utils/routeNavigation.test.ts`](./src/utils/routeNavigation.test.ts) covers safe return routing. [`firebase.test.json`](./firebase.test.json) explicitly loads the Rules for the test database, and [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) configures local-quality checks for pushes and pull requests.
- **Impact addressed:** The repository has emulator coverage for anonymous/cross-user denial, owner profile and conversation operations, verified-admin Rules behavior, server-side grading concurrency, private assessment data, quota usability, and safe route handling. CI is configured to run lint, Rules lint, tests, and build with read-only repository permissions.
- **Phase 9.8 verification:** `npm test` passed all 75 tests locally and in [GitHub Actions run 49605117780](https://github.com/Ankitkumar747/pathcraft-learning/actions/runs/49605117780) for release SHA `b99912fd8855e42a9e7cbb0ec1b94f9d5e911c2f`: 13 utility/workflow, 6 assessment, 11 Firestore Rules, 36 server security/API, 7 roadmap deletion, and 2 Storage Rules tests. The CI `verify` job also passed clean install, TypeScript lint, Rules lint, and production build. Firebase CLI currently does not support multiple Firestore databases in its emulator; tests therefore use the isolated default database with the same Rules file, while production Rules remain bound to the named database in [`firebase.json`](./firebase.json).
- **Effort:** Medium

## P2 — Medium priority

### SEC-05 — Unlock rule checks only three prerequisites

- **Category / severity:** Security/correctness — prerequisite enforcement; Medium
- **Status:** Resolved in code; deployment pending review.
- **Evidence:** **Confirmed by tests**
- **Evidence locations:** The backend checks the full prerequisite array and rejects missing, cross-roadmap, cyclic, over-limit, and incomplete prerequisites at [`server/assessmentService.ts`](./server/assessmentService.ts#L204) and [`server/assessmentService.ts`](./server/assessmentService.ts#L557). Roadmap creation no longer truncates lists and rejects invalid references explicitly at [`src/services/firestoreService.ts`](./src/services/firestoreService.ts#L264) and [`src/services/firestoreService.ts`](./src/services/firestoreService.ts#L360).
- **Impact addressed:** Every prerequisite up to the shared ten-item limit is checked before assessment generation/grading and before unlocking. Existing legacy lists above the limit are rejected with an explicit repair message rather than silently shortened.
- **Verification:** `npm test` passed the test where prerequisite ten is incomplete, plus missing-reference and cycle rejection cases. The standard Firestore Rules no longer authorize client unlocks; trusted server progression evaluates every prerequisite.
- **Effort:** Small

### DEP-01 — Firebase CLI development dependency tree has unresolved advisories

- **Category / severity:** Dependency security — development tooling; High advisory present in the development graph
- **Status:** Open; production dependency audit is clean. No broad/force remediation applied.
- **Evidence:** **Confirmed by npm audit and dependency-path inspection**
- **Evidence locations:** `npm audit --json` reports 15 vulnerable package entries (14 moderate, 1 high, 0 critical) in the full install. `npm audit --omit=dev --json` reports zero vulnerabilities. `npm ls` places the affected vulnerable versions under [`firebase-tools`](./package.json), currently `15.40.0`, rather than the production dependency graph. The high finding is `tar@7.5.24`; the audit recommends a major downgrade of `firebase-tools` to `14.23.0` for several findings.
- **Phase 9.6 recheck:** The full audit remains at 15 findings and the production-only audit remains clean. `firebase-tools@15.40.0` is still the latest published version; available fixes for several findings require a major downgrade to `14.23.0`. `npm audit fix --dry-run` proposed no additions or changes and 11 removals, so no remediation was applied. The current CLI warns that its future v16 will require Java 25; CI currently uses Java 21.
- **Impact:** The reported tar extraction and related glob/minimatch/archive/tooling advisories can affect local or CI Firebase CLI use when processing attacker-controlled inputs. They are not reachable through the deployed application dependency set according to the production-only audit.
- **Advisory classification:** Moderate package findings affect `@google-cloud/pubsub`, `@opentelemetry/core`, `archiver`, `archiver-utils`, `exegesis`, `firebase-tools`, `gaxios`, `glob`, `google-gax`, `minimatch`, `re2`, `rimraf`, `uuid`, and `zip-stream`. The high package finding is `tar`. Advisory identifiers and the exact installed dependency paths are recorded in [`PHASE_9_3_IMPLEMENTATION_REPORT.md`](./PHASE_9_3_IMPLEMENTATION_REPORT.md).
- **Recommendation:** Review a compatible Firebase CLI/toolchain update and rerun emulator tests before changing the pinned tooling. Do not downgrade across a major version or apply an override without compatibility testing.
- **Verification:** `npm audit --omit=dev` returned zero vulnerabilities; `npm ls firebase firebase-admin ipaddr.js firebase-tools tar glob minimatch --all` confirmed the installed versions and development-only path.
- **Effort:** Medium

### AUTH-01 — Client admin state disagrees with Firestore Rules for unverified admins

- **Category / severity:** Authorization consistency and UX; Medium
- **Status:** Closed in Phase 9.5. Client admin resolution now requires a verified email, matching the Rules policy; failed role lookups are surfaced with a retry action.
- **Evidence:** **Resolved in client and server role checks; verified by focused tests**
- **Evidence locations:** [`src/utils/adminAuthorization.ts`](./src/utils/adminAuthorization.ts) applies the verified-email requirement to bootstrap and admin-document accounts; [`src/services/firestoreService.ts`](./src/services/firestoreService.ts) surfaces lookup failures. The same verification policy remains enforced by [`firestore.rules`](./firestore.rules), with regression coverage in [`src/utils/adminAuthorization.test.ts`](./src/utils/adminAuthorization.test.ts) and [`firestore.rules.test.ts`](./firestore.rules.test.ts).
- **Impact:** An unverified account granted an admin document can be routed into the admin UI while Firestore denies its admin reads/writes, producing partial access and confusing failures.
- **Resolution:** Client resolution now matches the verified-user rule. The admin login page offers an access refresh after verification or role changes; Firestore Rules remain authoritative.
- **Verification:** Authorization unit tests and Firestore Rules emulator tests passed. No live authenticated browser workflow was exercised.
- **Effort:** Small

### DATA-01 — Roadmap deletion leaves dependent records and uploaded files

- **Category / severity:** Data lifecycle/privacy and correctness; Medium
- **Status:** Closed in Phase 9.5. Authenticated server deletion removes owner-linked records and Storage objects in retryable pages, preserves shared/audit data, and refreshes the learner summary.
- **Evidence:** **Confirmed**
- **Evidence locations:** [`server/roadmapDeletionService.ts`](./server/roadmapDeletionService.ts) performs owner-scoped paged cleanup and progress recalculation; [`server.ts`](./server.ts) exposes the authenticated deletion endpoint; [`src/services/firestoreService.ts`](./src/services/firestoreService.ts) calls that endpoint. New PDFs use `syllabi/{uid}/{roadmapId}.pdf` and Storage paths are retained instead of token URLs.
- **Impact:** Deleting a roadmap can leave orphaned learning and assessment data, retain uploaded source PDFs, and leave attempts available to aggregate into user-level statistics.
- **Resolution:** Cleanup is resumable after partial failure. It removes owner-linked assessment sessions and pointers, attempts, legacy assessments, learner resources, conversations, topics/subtopics, and owned syllabus objects. Shared catalog/template data and report/audit records are preserved.
- **Verification:** Roadmap deletion emulator tests passed for ownership, retry, pagination, aggregate recalculation, legacy Storage objects, and races with assessment generation/grading.
- **Effort:** Medium/Large

### DATA-02 — Syllabus upload failure is not surfaced to the learner

- **Category / severity:** Data correctness and UX; Medium
- **Status:** Closed in Phase 9.5. Upload errors are explicit, the review/file remain available, and the learner can retry or continue without the PDF after cleanup.
- **Evidence:** **Confirmed**
- **Evidence locations:** [`src/pages/CreateSyllabusRoadmapPage.tsx`](./src/pages/CreateSyllabusRoadmapPage.tsx) retains the review state and supports retry or explicit continuation without a PDF; [`src/utils/syllabusSave.ts`](./src/utils/syllabusSave.ts) coordinates the tested save workflow; [`src/services/firestoreService.ts`](./src/services/firestoreService.ts) uploads to the owner-scoped path.
- **Impact:** The roadmap can appear successfully saved even though its selected source PDF was not retained.
- **Resolution:** Upload failures are explicit. The learner can retry, or choose to continue without the PDF after the staged object is removed; failed uploads do not create a roadmap.
- **Verification:** Syllabus save workflow tests passed for failed upload, retry with stable IDs/path, and continuing without the PDF.
- **Effort:** Small

### OPS-01 — HMAC signing secret is optional and falls back to a process-random key

- **Category / severity:** Reliability; Medium
- **Status:** Closed as superseded by the server-session design.
- **Evidence:** **Confirmed**
- **Evidence locations:** Assessment HMAC token generation/verification has been removed from [`server.ts`](./server.ts) and the client API. Sessions now use server-side Firestore state and opaque IDs at [`server/assessmentService.ts`](./server/assessmentService.ts#L408). Deployment documentation no longer requires `ASSESSMENT_HMAC_SECRET` at [`README.md`](./README.md#L22-L47).
- **Impact addressed:** In-progress attempts no longer depend on a process-local signing secret or token verification across restarts. Firebase Admin credentials are now required for server authentication and Firestore access.

### OPS-02 — Firebase Storage access policy cannot be verified from this repository

- **Category / severity:** Deployment/security verification gap; Medium
- **Status:** Closed in Phase 9.5. Owner-scoped, size/type-limited Storage Rules and emulator tests are now versioned and mapped in Firebase configuration.
- **Evidence:** **Storage policy is versioned and emulator-tested; no claim about deployed console policy**
- **Evidence locations:** [`storage.rules`](./storage.rules) restricts reads and writes to the authenticated owner path and enforces PDF MIME metadata and a 10 MiB size cap. [`firebase.json`](./firebase.json) maps the Storage Rules file. Emulator coverage is in [`storage.rules.test.ts`](./storage.rules.test.ts).
- **Impact:** This checkout does not provide reviewable or deployable Storage authorization rules. Whether uploads are owner-scoped, size/type-limited, or deletable cannot be established from source.
- **Resolution:** Owner-scoped Rules and deployment configuration are now tracked. Legacy download-token URLs are not globally revoked; deletion removes a recognizable legacy object only when it belongs to the configured bucket and owner path.
- **Verification:** Storage emulator tests passed for owner upload/read/overwrite/delete and denial of anonymous, cross-owner, wrong-path, wrong-type, and oversized writes. Deployed Firebase policy was not queried or changed.
- **Effort:** Medium

### PERF-01 — Initial JavaScript bundle exceeds the configured warning threshold

- **Category / severity:** Performance; Medium
- **Status:** Resolved in the local Phase 9.6 worktree; deployment and field-performance verification pending.
- **Evidence:** **Build-measured**; detailed route graph and limitations in [`PHASE_9_6_IMPLEMENTATION_REPORT.md`](./PHASE_9_6_IMPLEMENTATION_REPORT.md).
- **Resolution:** Route pages are lazy-loaded, the public landing page uses a compact preview dataset instead of importing the full curriculum bundle, and authenticated Firebase services are loaded only when needed. The initial landing-route JavaScript graph is materially smaller than the baseline. No manual vendor chunking or warning-threshold change was made.
- **Verification:** Production build has no >500 kB chunk warning. Browser verification confirmed the public landing page, protected-route redirect with query/hash state, and the manual lazy-chunk failure recovery screen. Authenticated route behavior and field performance remain unverified.
- **Effort:** Medium

## P3 — Low priority

### PERF-02 — Vite config uses a path feature flagged for native loader incompatibility

- **Category / severity:** Build-tool compatibility; Low
- **Status:** Resolved and verified in the local Phase 9.6 worktree.
- **Evidence:** **Build-measured**; [`vite.config.ts`](./vite.config.ts) now uses the ESM-compatible `fileURLToPath(import.meta.url)` pattern.
- **Impact addressed:** The default Vite build no longer emits the `__dirname` config-loader warning. The supported Node range is documented and constrained in [`package.json`](./package.json).
- **Verification:** `npm run build -- --configLoader native --manifest` passed on Node 24.12.0 without the previous config-loader warning.
- **Effort:** Small

## Phase 9.7 follow-up corrections

These are local UI-audit findings and fixes, additional to the original 15-item Phase 9.1 tracker baseline.

### UI-01 — Landing learning-mode cards overflow at ultra-narrow widths

- **Category / severity:** Responsive UX; Low
- **Status:** Closed in Phase 9.7.
- **Evidence:** Browser-measured at 195 CSS px before and after the fix.
- **Resolution:** The one-column learning-mode grid now uses an explicit `minmax(0, 1fr)` track via `grid-cols-1`, while retaining the two-column desktop layout. Removing the fixed 320 px root minimum and adding narrow header layouts also keeps the 312/260/195 px header controls usable.
- **Verification:** Landing and authentication routes had no document horizontal overflow at 320, 312, 260, and 195 CSS px; mobile theme controls were visible in the expanded landing menu below 320 px.

### TUTOR-01 — First-time Tutor conversation lookup is denied

- **Category / severity:** Learner workflow correctness; Medium
- **Status:** Closed in Phase 9.7.
- **Evidence:** The synthetic learner's first `/assistant` visit produced a Firestore denial when `getOrCreateConversation` checked its not-yet-created deterministic document ID.
- **Resolution:** Firestore Rules now allow a missing-document lookup only when its ID has the caller's own deterministic `conv_<uid>_...` prefix. Existing conversation reads and all writes remain subject to owner and roadmap checks.
- **Verification:** Rules tests confirm the owner can query the missing ID while other users cannot; the emulator-backed Tutor UI then created the conversation and rendered a mocked reply successfully.

## Not classified as findings

- Email verification is sent during email/password signup, but ordinary learner routes intentionally permit signed-in unverified users; this is documented behavior, not an audit defect by itself.
- `vercel.json` has no API proxy. The README documents a separately hosted API and `VITE_API_BASE_URL`; missing or incorrect deployed environment values remain an operational verification item, not a confirmed deployment failure.
- No live Firestore mutation, exploit attempt, production API request, or deployed-rule inspection was performed.
