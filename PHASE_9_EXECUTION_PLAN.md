# Phase 9 — Execution Plan

- **Purpose:** Prioritized remediation plan derived from the Phase 9.1 audit.
- **Current state:** Phases 9.1–9.8 Part A are implemented and locally verified. Phase 9.8 Part B is complete: `release/phase-9` is pushed at `b99912fd8855e42a9e7cbb0ec1b94f9d5e911c2f`, and GitHub Actions run 49605117780 passed all checks, including 75 tests. Vercel and Render deployment safeguards were verified without changing settings. Part C and C.1 are read-only readiness reports. Part C.2 records the explicit ₹0 deployment ceiling and is planning-only; its report identifies free-tier eligibility, Gemini terms, legacy Storage data, and production suitability as unresolved gates. No Part C.2 source, billing, IAM, credential, Rules, TTL, backup, production-data, Git, or deployment changes were made. Any implementation or production action requires separate explicit approval.

## Guiding constraints

- Preserve the current learner/admin flows unless a security boundary requires a deliberate behavior change.
- Treat all client-supplied scores, pass flags, status fields, and generated data as untrusted.
- Make Firestore/Storage Rules and server authorization testable in CI before relying on them.
- Verify production configuration separately; repository inspection cannot establish Firebase console or hosting settings.
- Use emulator/mocked-provider tests for adversarial and destructive cases; do not validate with live learner data.
- **Zero-cost decision (Part C.2):** Limit the target to Vercel Hobby, Render Free, Firebase Spark, Gemini API free tier, and free GitHub Actions quotas. Do not enable billing, add payment methods, upgrade plans, or add paid fallbacks. Treat a free quota or service limit as a hard cap; fail explicitly and safely when unavailable.

## Phase 9.2 — Secure assessment and progression (P1)

**Issues:** SEC-01, SEC-02

1. Decide and document the authoritative assessment data flow: server owns answer keys, grading, attempt creation, topic completion, and progression updates.
2. Remove the answer key from browser-visible tokens and Firestore documents. Prefer an opaque assessment identifier backed by server-side state; bind it to the authenticated UID, topic, expiration, and one-time/replay policy.
3. Move attempt and progression writes behind trusted server authorization, or use a verifiable server-issued result that Firestore Rules can validate without trusting a client-authored `passed` flag.
4. Tighten Firestore create/update transitions so new topics cannot start completed and clients cannot directly set authoritative score/status fields.
5. Add focused Rules/API tests before rollout; include migration/compatibility handling for existing stored assessment documents and active assessments.

**Acceptance criteria**

- No client response or owner-readable assessment document exposes a correct answer index or explanation before submission.
- A direct client write cannot create a passing attempt or complete/unlock a topic without a valid trusted grading result.
- Results are bound to the right learner, assessment, topic, score threshold, and expiration; replay behavior is explicitly tested.
- Existing legitimate learner progress remains readable and migration needs are documented.

## Phase 9.3 — Outbound request and API abuse controls (P1)

**Issues:** SEC-03, SEC-04

1. Make resource URL checks redirect-aware and resolve all destinations against public address ranges; add outbound network egress restrictions.
2. Add server-enforced per-user and global rate limits, generation quotas, and concurrency controls for billable Gemini routes.
3. Enforce endpoint-specific input schemas and limits on the server, including PDF MIME/base64/decoded byte size and bounded arrays/strings.
4. Add request timeouts and provider-budget monitoring/alerts appropriate to the deployment.

**Acceptance criteria**

- Redirect destinations are checked before requests continue; private, loopback, link-local, and otherwise non-public destinations are rejected.
- Requests over quota or input limits do not reach Gemini.
- Limits apply to direct API callers with valid tokens, not only to browser form validation.
- Failure responses are explicit and operationally observable without disclosing secrets.

## Phase 9.4 — Authorization regression coverage (P1)

**Issues:** TEST-01; supports SEC-01 through SEC-05

1. Configure Firebase Emulator Suite and Rules unit testing; add a documented local command and CI job.
2. Convert the existing payload fixture intent into executable allow/deny tests.
3. Add positive and negative tests for owner isolation, verified admin policy, topic initial state, assessment attempts, completion, prerequisite lists, and deletion policy.
4. Keep the existing utility tests and add an explicit package test script.

**Acceptance criteria**

- A clean checkout can run the relevant tests with documented commands.
- CI fails on a forged passing attempt, invalid topic completion, incomplete prerequisite, or cross-user read/write.
- Rules lint and emulator tests both run; neither is presented as a substitute for the other.

## Phase 9.5 — Data lifecycle, Storage policy, and admin consistency (P2)

**Issues:** AUTH-01, DATA-01, DATA-02, OPS-02

1. Align client admin-state calculation with Firestore’s verified-admin policy and test both states.
2. Define roadmap deletion semantics, including assessment records, attempts, resources, conversations, and source PDFs. Implement a retryable process that tolerates partial failure.
3. Surface syllabus upload failures, preserving a clear retry/continue choice for the learner.
4. Add version-controlled Storage Rules and a reproducible deployment configuration, or formally identify the external source of truth.

**Acceptance criteria**

- Client route visibility and Firestore authorization agree for verified and unverified admin accounts.
- Deleting a roadmap has documented, tested effects on every associated record and upload.
- Upload errors cannot be mistaken for successful PDF retention.
- Storage access policy is reviewable and emulator-tested, and production policy can be compared to source.

## Phase 9.6 — Deployment reliability and performance (P2/P3)

**Issues:** OPS-01, PERF-01, PERF-02

1. Verify the API/frontend environment contract, Node runtime, Firebase identity, named database, TTL policies, and production health/smoke checks without recording secret values.
2. Measure production route graphs and lazy-load route modules; split data and services only where measurements support it.
3. Use an ESM-compatible Vite config path and test the native config loader.
4. Document release/rollback constraints, including the Phase 9.4 server-side assessment-session design and Phase 9.5 Rules.

**Acceptance criteria**

- No process-local assessment signing secret is required; assessment state is server-side and backed by Firestore.
- A deployment checklist verifies frontend/API origin and CORS agreement plus API health.
- Initial bundle transfer and parse costs are recorded before/after any code-splitting work.
- Build runs without the config-loader warning on the project’s supported environment.

## Phase 9.7 — UI/UX and responsive verification

**Status:** Local browser audit and focused fixes complete; production deployment and real-user validation remain pending. See [PHASE_9_7_IMPLEMENTATION_REPORT.md](./PHASE_9_7_IMPLEMENTATION_REPORT.md).

1. Audit landing, authentication, learner, Tutor, assessment-gate, and administrator screens with synthetic accounts and local Firebase emulators.
2. Verify narrow layouts at 320, 312, 260, and 195 CSS pixels, plus representative desktop/tablet widths; fix confirmed horizontal overflow without masking it.
3. Keep all `/api/**` calls mocked during UI testing; do not invoke live AI providers or production data.
4. Record route coverage, screenshots, limitations, and final automated checks.

**Acceptance criteria**

- Landing and authentication headers remain operable and theme controls remain reachable at the tested narrow widths.
- Learner and administrator routes render without horizontal overflow at the tested mobile/tablet viewports.
- Guarded routes preserve the intended signed-in learner/admin boundary.
- AI/API interactions use only explicit local mocks; no production account or provider call is used.
- Focused fixes have regression coverage, and the full local test, lint, build, and diff checks pass.

## Phase 9.8 — Final release preparation

**Status:** Part A is complete as a local release-preparation review. Part B is complete: the approved release branch is pushed and remote CI passed. Production configuration review, coordinated deployment, and post-deployment smoke tests remain pending and require explicit Part C approval.

1. Re-run the complete emulator suite, lint, Rules lint, default build, native-loader build, dependency audits, and diff check.
2. Exercise the assessment lifecycle through the browser against an isolated Express backend and real `AssessmentService`/Firestore emulator data.
3. Reconcile the issue tracker and execution plan with actual test totals and release blockers.
4. Review Vercel, Render, Firebase, named database, Storage, TTL, CORS, IAM, and rollback compatibility without changing production configuration.
5. Part B release branch, commit, push, and exact-commit CI verification are complete following explicit Part B approval. Do not merge or deploy during Part B.
6. Part C.2 is complete as analysis and planning only. The zero-cost adaptation proposal is documented in [PHASE_9_8_PART_C2_FREE_DEPLOYMENT_PLAN.md](./PHASE_9_8_PART_C2_FREE_DEPLOYMENT_PLAN.md); do not implement it or change production configuration until separately approved. Its free-tier, audience/privacy, legacy-data, and production-suitability gates must be resolved first.

**Acceptance criteria**

- The isolated browser-to-backend assessment pass, fail, retake, duplicate-submission behavior, unlock, attempt-history, and final-roadmap lifecycle are source or emulator verified.
- Production backend, frontend, Rules, and hosting configuration are reviewed and no production credentials or data are disclosed.
- Remote CI passes for the exact pushed release commit after Part B approval.
- A coordinated deployment proposal and forward-compatible rollback plan are documented.

## Suggested sequencing and gates

| Order | Workstream | Gate before proceeding |
|---|---|---|
| 1 | Secure assessment answer handling and authoritative progression | SEC-01/SEC-02 tests pass; no client-authoritative progression remains |
| 2 | Add executable emulator coverage | Core Rules regression tests run in CI |
| 3 | Harden outbound requests and API quotas | URL and abuse-control tests pass with provider calls mocked |
| 4 | Resolve Storage, deletion, and admin-state behavior | Lifecycle and role policy documented and tested |
| 5 | Verify deployment configuration and optimize bundle | Environment checklist and production-build measurements recorded |

## Phase 9.1 audit validation record

- `npm run lint` — passed.
- `npm run lint:rules` — passed.
- `npm run build` — passed with existing Vite `__dirname` and >500 kB chunk warnings.
- `node --import tsx --test src/utils/roadmapLibrary.test.ts` — passed, 5/5.
- `git diff --check` — passed before report creation.
- No Firestore/Storage emulator, browser/e2e test runner, production API, or live data mutation was used.

## Phase 9.1 completion boundary

Phase 9.1 itself was limited to these three reports: [PHASE_9_1_PROJECT_AUDIT.md](./PHASE_9_1_PROJECT_AUDIT.md), [PHASE_9_ISSUE_TRACKER.md](./PHASE_9_ISSUE_TRACKER.md), and this execution plan. Later implementation work is recorded in its phase reports.
