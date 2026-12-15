# PathCraft Learning — Phase 9.8 Part C.2: Zero-Cost Deployment Adaptation Plan

**Review date:** 2026-12-15
**Scope:** Planning and read-only review only. The deployment ceiling is ₹0. No application source, provider settings, billing, IAM, credentials, Rules, TTL, backups, production data, Git history, or deployment settings were changed.

## 1. Executive Summary

The user’s explicit target is Vercel Hobby, Render Free, Firebase Spark, Gemini API free tier, and free GitHub Actions quotas, with no payment card or paid fallback. The repository can be adapted to avoid new Firebase Storage retention and managed TTL/backup services. A bounded in-process cleanup mechanism and an operator-run, encrypted local Firestore export are feasible design options, but neither was implemented or run.

**Verdict: BLOCKED — ZERO-COST PRODUCTION ELIGIBILITY IS NOT ESTABLISHED.**

Several material gates prevent treating this as a production-ready free deployment:

1. **Gemini free-tier terms are a privacy and audience blocker.** The current source default is `gemini-3.5-flash-lite`, which supports PDF input and has a listed free tier. However, the unpaid-service terms say Google may use submitted inputs and outputs to improve products, human reviewers may process them, and sensitive, confidential, or personal information must not be submitted. The terms also prohibit using the API as part of an application likely to be accessed by people under 18. PathCraft’s intended audience and the content users may submit have not been verified. This affects the Tutor and other AI features, not only PDF extraction.
2. **Render Free is not a production-grade hosting commitment.** Render’s documentation says not to use Free instances for production applications. It also documents 512 MB RAM, 0.1 CPU, idling after 15 minutes, approximately one-minute wake-up, ephemeral storage, and possible restarts. The live service’s plan and current usage were not reverified.
3. **Vercel Hobby is restricted to personal or non-commercial use.** The actual account plan, usage headroom, and eligibility for this public learner-facing project remain unverified.
4. **Legacy Storage state is unknown.** Spark currently gates Firebase Storage. The existing roadmap-deletion flow still removes legacy owner-scoped PDF objects; no production inventory or user records were accessed. Do not remove that cleanup path or claim legacy data is gone until this is resolved under separate approval.
5. **Account-specific eligibility remains unverified.** Gemini’s actual project rate limits, Firebase Auth providers, Render/Vercel project plans and usage, service identity roles, and the deployed configuration values were not inspected in this planning step.

The adaptation plan preserves assessment grading, authorization, progression, AI abuse controls, roadmap generation, and history. It replaces only permanent retention of newly uploaded syllabus PDFs; it does not silently remove an existing PDF retrieval feature because no PDF retrieval path was found in the application source. Existing legacy metadata and deletion behavior must remain compatible until their status is verified.

## 2. Evidence, Scope, and Unverified State

### Verified from the repository and prior Phase 9.8 reports

- Release baseline: `release/phase-9` at `b99912fd8855e42a9e7cbb0ec1b94f9d5e911c2f`; remote CI run `49605117780` passed 75 tests. This review did not alter or revalidate that commit.
- Part C.1 verified the Firebase project as `gen-lang-client-0737310800` and the configured Firestore database as `ai-studio-3da5d7c3-8798-443c-80b4-940c9bbf148f`, active in `asia-southeast1`, Enterprise edition, Native API compatible, and in an AI shared-quota group.
- Part C.1 found the project on Spark; Firebase Storage was gated on a plan upgrade. The expected `*.firebasestorage.app` bucket’s existence, location, and access were **not** verified. No TTL policies were listed for the three target collection groups; scheduled Firestore backups were disabled.
- `pathcraft-learning.vercel.app` was listed as an authorized Firebase Auth domain. Enabled Auth providers and IAM role bindings remained unverified. No dedicated PathCraft backend identity was identified in the visible inventory.
- Source PDF flow is implemented in [CreateSyllabusRoadmapPage.tsx](./src/pages/CreateSyllabusRoadmapPage.tsx), [firestoreService.ts](./src/services/firestoreService.ts), [syllabusSave.ts](./src/utils/syllabusSave.ts), [requestValidation.ts](./server/requestValidation.ts), [server.ts](./server.ts), and [roadmapDeletionService.ts](./server/roadmapDeletionService.ts).
- PDF input is limited to 10 MiB, checked for PDF MIME/type and `%PDF-` signature, and sent as authenticated JSON to the existing backend. The backend’s extraction route passes the PDF to Gemini. The browser holds the draft in React context, not persistent local storage. After extraction, the current client flow uploads the original file to Firebase Storage and saves its name/path metadata with the roadmap.
- A repository-wide source search found upload and delete behavior, legacy URL/path handling, and no `getDownloadURL` or other original-PDF retrieval path. This is a source finding, not proof that no legacy objects exist in production.
- `assessmentSessions` use a 7-day active lifetime and 30-day graded/superseded retention. The service validates expiry on restore, save, and grade. `assessmentAttempts` are separate history records and have no expiry field in the current write path.
- `aiUsageDaily` defaults to 30 days of retention (configurable from 7 to 365 days); `expiresAt` is set relative to the UTC usage day. Concurrency leases are transactionally checked and expired lease entries are ignored. No application sweeper was found.
- The AI abuse defaults include 20,000 weighted global daily units and 20 global concurrent reservations. These are application controls, not Gemini rate limits or Firestore quota units. Each reservation/release performs Firestore transactions and writes/deletes documents.
- [firebaseAdmin.ts](./server/firebaseAdmin.ts) uses Application Default Credentials, the configured project and named database, Firebase ID-token verification, Firestore, and a Storage bucket helper. The backend uses `verifyIdToken(token)` without a revocation check or Auth user lookup.
- Existing local documentation changes before this Part C.2 work were preserved: modified Part B report, execution plan, and issue tracker; untracked Part C readiness and Part C.1 reports. This Part C.2 plan and the targeted execution-plan edit are the only Part C.2 deliverables.

### Verified from current provider documentation

Documentation links and service-specific facts are summarized in §6. The current Firebase pricing page lists the no-cost limits for the Enterprise AI shared-quota group; Gemini’s current model page lists the default model’s free tier; Vercel, Render, and GitHub publish the limits described below.

### Not verified and not assumed

| Item | Status |
|---|---|
| Current Vercel team/project plan and usage headroom | Not verified; confirm in the account dashboard. |
| Current Render service compute plan, remaining workspace hours, outbound bandwidth, and build minutes | Not verified; confirm in the service/workspace dashboard without opening secret values. |
| Whether the project’s use qualifies as personal/non-commercial under Vercel Hobby | Requires owner confirmation. |
| Whether a Render Free web service is acceptable for the intended production audience | Not established; Render advises against Free for production applications. |
| Gemini project’s actual active tier, per-model limits, usage, and billing association | Not verified. Read the project’s AI Studio rate-limit page; do not infer from model pricing or from the presence of a server key. |
| Whether PathCraft is directed to or likely to be accessed by users under 18, and whether prompts/documents can include personal or sensitive information | Not verified; must be resolved before use of Gemini unpaid services. |
| Firebase Auth providers and actual sign-up/email usage | Not verified. |
| Existing production Storage objects/roadmap PDF metadata | Not inspected; production user data was out of scope. |
| Render OIDC federation support for Google Workload Identity Federation | Not verified. |
| Actual available Firestore shared-quota headroom, existing data size, backup duration, and monthly network use | Not verified. |
| Deployed production configuration, remote health dependency readiness, or compatibility of live data with the release branch | Remains subject to the Part C and C.1 blockers; this plan does not resolve them. |

## 3. Firebase Storage Alternative: Temporary PDF Processing

### Existing behavior and affected functionality

1. The learner selects a PDF (maximum 10 MiB). The browser reads it into memory and sends the base64 body to the authenticated `/api/ai/extract-syllabus` route.
2. The backend validates the payload and sends the PDF to the configured Gemini model.
3. After the learner reviews the extracted units/topics, the client uploads the original PDF to `syllabi/{uid}/{roadmapId}.pdf` and stores the original filename and Storage path in the roadmap document.
4. Roadmap deletion uses the owner-scoped path, or a recognized legacy download-token URL, to remove the source object.

Firebase Spark does not provide Storage access for the current project. Furthermore, the current Firebase pricing page lists no-cost usage for `*.firebasestorage.app` buckets only on Blaze and only in `us-central1`, `us-west1`, or `us-east1`; the expected project bucket is in an unverified location and the Firestore database is in `asia-southeast1`. Storage is not a viable zero-cost dependency here.

### Proposed minimal adaptation

- Preserve PDF selection, the current 10 MiB limit, authentication, server-side MIME/base64/signature checks, the review/edit step, and PDF-based extraction.
- Process the submitted PDF in request memory only. Do not write it to the Render filesystem, Firestore, browser persistent storage, logs, caches, or a third-party object store. Do not retain the base64 body after extraction.
- Persist only the learner-reviewed structured roadmap data in Firestore. For newly created roadmaps, do not save the source filename, Storage URL, or Storage path.
- Tell the learner before submission that the PDF is sent to Google Gemini for extraction and that the original file is not retained by PathCraft. Do not describe the transfer as confidential: the current Gemini free-tier terms explicitly permit product-improvement use and human review.
- Preserve the existing 10 MiB limit and 15 MB Express JSON limit, and test the base64 expansion and peak memory use. The current AI reservation/concurrency middleware runs after the PDF JSON parser; the free Render memory limit makes a pre-body-parser admission/concurrency guard important. Do not rely on the current 20-request global AI concurrency setting as a memory safeguard.
- Keep `syllabusStoragePath`/`syllabusStorageUrl` schema compatibility and legacy deletion behavior until an owner-approved legacy-data check resolves whether any old objects exist. If deletion cannot remove an identified legacy object, keep the existing explicit `cleanup_pending`/retry behavior; never report complete deletion while an object may remain.
- Do not deploy or remove Storage Rules in this adaptation. Whether unused Storage Rules should later be retired is a separate, approved configuration decision.

### Privacy/eligibility gate

The no-cost Gemini service is not suitable for sensitive, confidential, or personal information under its current terms, and its API terms prohibit use in an API client likely to be accessed by people under 18. Syllabus PDFs, AI Tutor messages, and learner-entered goals can contain such data. A UI warning alone does not make prohibited inputs acceptable. Before enabling the free-tier AI routes, the owner must establish an eligible 18+ audience and a credible policy preventing personal/sensitive content from being submitted, or choose another explicitly approved, zero-cost, terms-compatible approach. If this cannot be established, the AI feature must remain unavailable for those users/content; there is no paid fallback in this plan.

## 4. TTL Alternative: Bounded Application Cleanup

### Existing expiration behavior to preserve

| Data | Current expiry behavior | Required invariant |
|---|---|---|
| `assessmentSessions` | Active sessions expire after 7 days; graded/superseded sessions are retained for 30 days. Restore/save/grade paths check expiry. | Expiry enforcement remains in the service even if cleanup has not run or fails. |
| `assessmentAttempts` | Separate documents written as assessment history; no `expiresAt` is written by the current grading path. | The maintenance sweeper must never delete these history documents. |
| `aiUsageDaily` | `expiresAt` is derived from the UTC day and the configured retention period (default 30 days). | Keep daily limits and accounting semantics; delete only after the recorded retention expiry. |
| `aiConcurrencyLeases` | A transaction updates shared lease maps; expired entries are ignored, and release is transactional. | A cleanup operation must not remove a live lease or weaken concurrent reservation guarantees. |

### Proposed sweeper

- Add a small server-side maintenance service that can run at startup and opportunistically while the Render process is awake. Render Free has no supported one-off jobs and can sleep/restart; do not depend on an external paid scheduler or a continuously running worker.
- Use a Firestore-stored global cooldown/lease to avoid multiple instances or restarts launching overlapping sweeps. The sweeper must be best-effort: it must not block API health or valid user requests, but failures must produce structured logs/operational evidence and retry on a later eligible run.
- For each of the three named collections, issue only an indexed `expiresAt <= now` query ordered by `expiresAt`, with a small fixed page (initial target: no more than 25 candidates per collection per run). Do not scan collections without an expiry filter, and do not process an unbounded backlog in one request or startup.
- Re-read each candidate inside a transaction and delete only if its current `expiresAt` remains expired. For an `assessmentSessions` document, transactionally delete the matching `activeAssessmentSessions` pointer only if it still points at that exact expired session; never delete a pointer for a newer attempt. For `aiConcurrencyLeases`, re-check every lease-map entry and delete only when the document and all contained leases are expired. For `aiUsageDaily`, re-check the expiry before deletion.
- Leave documents with missing or malformed `expiresAt` untouched for manual review. Preserve normal service-side expiry enforcement and never include `assessmentAttempts` in cleanup.
- Run at a low cadence and retain a hard work cap. Cleanup reads/writes consume the same Firestore shared quota as learner operations, so sweep size and frequency must be included in the quota budget. If the quota is close to exhaustion, skip/defer cleanup rather than risking service-wide quota exhaustion.

### Focused tests

- Expired versus unexpired/missing-expiry documents; query limit and bounded pages; a failing sweep does not disable normal expiry enforcement.
- A session refreshed, graded, or replaced between candidate query and transaction is not incorrectly deleted; a matching stale pointer is removed but a newer pointer remains.
- `assessmentAttempts` remain unchanged; expired daily usage is cleaned only after retention; active leases survive concurrent sweep/reservation/release races.
- Emulator tests for cleanup retry after restart/cooldown and explicit error logging. No production sweep is to be run as part of planning.

## 5. Backup Alternative: Operator-Controlled Local Firestore Export

Managed Firestore scheduled backups and managed export/import are not available under the project’s current Spark plan. A local Admin SDK utility could provide a manual, best-effort data copy without enabling billing, but **it is not equivalent to managed backups, point-in-time recovery, or a consistent Firestore snapshot**.

### Proposed tool and safeguards

- Add a manually invoked script (for example `scripts/firestore-backup.ts`) using the existing `firebase-admin` dependency and explicit target project/database configuration. Require a confirmation argument that matches both `gen-lang-client-0737310800` and `ai-studio-3da5d7c3-8798-443c-80b4-940c9bbf148f`; refuse unknown targets. Do not make it an application startup task, CI job, or scheduled job.
- Use a separate read-only operator identity, not the Render runtime identity. Use paginated reads with a conservative configurable document/page cap, throttle between pages, support cancellation/resume, and stop on permission/quota errors. Before any future production run, an operator must check shared-quota headroom and schedule a small pilot; exported bytes/documents do not map exactly to Firestore read units, so a script cannot guarantee it will stay below the quota without current usage information.
- Traverse root collections and recursively enumerate subcollections beneath discovered documents. Store full document paths/IDs and preserve Firestore types using a versioned, collision-safe tagged encoding for `Timestamp`, `GeoPoint`, `Bytes`, `DocumentReference`, arrays, maps, nulls, and primitives.
- Encrypt the backup before writing it to disk (for example, streaming AES-256-GCM with a passphrase-derived key via Node’s built-in crypto). Prompt for the passphrase without echo; do not put it in command-line arguments, logs, or repository files. Avoid plaintext temporary files. Store output by default outside the repository on an access-controlled, encrypted local volume; keep the decryption material separate.
- Add Git ignore protection for any in-repository backup/temp path as defense in depth. The current `.gitignore` does not cover backup exports. Never commit backup data, manifests containing document paths, or credentials.
- Keep logs and an integrity manifest free of document contents and personal identifiers. Record only the target IDs, tool/schema version, count/size, timestamp, and cryptographic integrity digest inside the encrypted backup.
- Validate a restore only in the Firestore Emulator or an isolated, disposable non-production project/database, with explicit target confirmation and a production-target deny guard. Verify type fidelity, IDs, nested collections, counts, and application reads. Do not perform a production restore.

### Limitations and cost/privacy risks

- Every exported document read and collection traversal uses shared Firestore quota. A sufficiently large export could consume the 50,000 daily read-unit pool and cause all AI shared-quota databases in the group to pause until reset. Stop if current headroom is unknown; do not run a backup automatically.
- The Admin SDK cannot provide one global point-in-time snapshot while learner writes continue. The export can mix states observed at different times. Quiescing writes would require a separately approved maintenance window and still would not make this tool a managed backup.
- Recursive traversal may not discover subcollections whose parent document is already missing. The utility must report this limitation; it cannot promise managed-export completeness.
- This is Firestore document data only. It does not back up Authentication accounts, deployed Rules, TTL configuration, index configuration, Storage objects, or provider settings. Rules/index source is tracked separately in the repository. Legacy PDFs, if any, need a separately approved plan.
- No local backup, export, restore, production learner-data access, or billing operation was performed in this phase.

## 6. Firebase Admin Identity and Least Privilege

### Runtime operations found in source

The backend verifies Firebase ID tokens, performs Firestore transactions/queries and document CRUD for the configured database, and currently deletes a known owner-scoped Storage object during roadmap cleanup. It does not use Admin Auth to list or modify users, and `verifyIdToken(token)` is called without a revocation check. Assessment answer keys, grading, progress writes, and AI abuse controls remain server-authoritative.

### Recommended identity split

- A dedicated PathCraft runtime service account can in principle be configured without enabling Cloud Billing; IAM identity/role configuration itself does not require Blaze. This was not verified for the project because the C.1 console could not show role bindings, and project/organization policies may restrict service accounts or keys.
- For a custom Firestore runtime role, start with the actual required permissions: `datastore.databases.get` (transactions), `datastore.entities.get`, `datastore.entities.list` (reads/queries), and `datastore.entities.create`, `datastore.entities.update`, `datastore.entities.delete` (writes/cleanup). Do not add schema/index administration, import/export, TTL, backup, database creation/deletion, Auth user-management, Owner, or Editor permissions.
- Prefer a custom role bound to the exact database resource if Firestore IAM supports that binding for this project. Verify the supported resource scope with a project owner. If only project-scope data permissions are practical, document that the runtime identity may reach other project databases; do not describe that as database-isolated least privilege. `roles/datastore.user` is a predefined application data role but includes broader entity and metadata permissions than the minimum custom set.
- The local backup operator identity should be separate and read-only (`datastore.entities.get` / `datastore.entities.list`, plus database metadata permission only if the script actually needs it). It must not have create/update/delete, import/export, restore, or Rules permissions.
- If new PDF Storage writes are removed, the runtime needs no Storage write/read permission. If existing legacy deletion remains supported, the only Storage data permission should be `storage.objects.delete`, scoped to the verified application bucket. Do not grant Storage Admin/Object Admin or project-wide Owner/Editor for that purpose. If the bucket remains unavailable on Spark, legacy deletions must continue to report incomplete cleanup.
- `verifyIdToken` does not itself justify Firebase Auth user-management permissions. Confirm this remains true if token verification code changes.

### Render credential configuration and owner permissions

Render documents Secret Files as available at runtime under `/etc/secrets/<filename>` (combined maximum 1 MB). If Render does not provide a verified OIDC identity suitable for Google Workload Identity Federation, the fallback is a dedicated service-account JSON file in a Render Secret File and `GOOGLE_APPLICATION_CREDENTIALS` pointing to its path. This is plaintext inside the running service’s protected filesystem; never place it in source, a normal logged variable, or CI artifacts. Render OIDC/WIF support remains unverified.

Service-account creation and role binding require an owner or delegated IAM administrator with the relevant `iam.serviceAccounts.create` and IAM policy-binding permissions. Creating a JSON key additionally requires `iam.serviceAccountKeys.create` and may be prohibited by organization policy. Prefer keyless federation if actually supported; otherwise approve the key risk and rotation/revocation procedure separately. No account, role, key, or Render secret was created or changed.

## 7. Free-Tier Compatibility and Graceful Failure

| Service | Verified published capability/limit | PathCraft impact and unverified eligibility |
|---|---|---|
| **Firebase Spark / Firestore AI shared quota** | Firebase publishes 1 GiB stored data, 10 GiB/month network egress, 40,000 write units/day, 50,000 read units/day, and 50,000 real-time update units/day for the AI shared-quota group. The quotas are shared across group databases; exhaustion pauses group access until the daily reset (egress is monthly). No Cloud Billing account is required. | The target database is verified in this group by C.1. The app’s 20,000 weighted AI daily-unit cap is not a Firestore quota budget. Each AI reservation/release does multiple reads/writes, in addition to learning writes and cleanup. Measure operation use and set safe application caps with headroom; quota exhaustion must return a clear temporary failure, never switch to billing. |
| **Firebase Authentication on Spark** | Firebase lists most Authentication options as no-cost. Phone/SMS Auth is Blaze/pay-as-you-go only. Spark email quotas include 1,000 verification emails/day, 150 password-reset emails/day, and 5 email-link sign-in emails/day; account creation is limited to 100/hour/IP. | Enabled providers and use are unknown. Confirm only non-phone providers are required and test explicit email/quota errors. Do not enable SMS/phone fallback. |
| **Firebase Storage** | The project’s Spark console is gated. Firebase’s current pricing page marks Storage unavailable on Spark; `*.firebasestorage.app` no-cost limits are Blaze-only and limited to three US regions. | No Storage solution is assumed free. Do not create a bucket, upload new PDFs, enable billing, or delete legacy Storage data in this phase. |
| **Render Free web service** | Published Free web-service plan is 0.1 CPU / 512 MB RAM. It spins down after 15 minutes idle and takes about a minute to wake; filesystem changes are lost on spin-down/restart/redeploy; no persistent disk, scaling beyond one instance, SSH, or one-off jobs. Render grants 750 Free instance hours per workspace/month; over-limit bandwidth/build usage suspends service/builds when no payment method is present. Render says not to use Free instances for production applications. | The actual service plan and usage were not verified. PDF memory/concurrency and cold-start behavior require tests; never use local filesystem for persistent state or backup. No-card settings must remain; service suspension is preferable to overage. |
| **Vercel Hobby** | Free Hobby includes monthly limits such as 100 GB fast data transfer, 10 GB origin transfer, 1M CDN requests, 100 deployments/day, and a 45-minute build limit. Hobby usage may be paused after limits. Terms limit Hobby use to personal or non-commercial use. | The project’s account plan, usage, and non-commercial eligibility were not verified. Confirm them before any future deployment; do not upgrade or enable usage-based billing. |
| **Gemini API free tier** | The source default `gemini-3.5-flash-lite` supports PDF input and has free input/output tokens listed. Rate limits are per project/model/tier, dynamic and not guaranteed; AI Studio shows the project’s active limits. India is an available API region. Unpaid-service terms permit product-improvement use and human review and prohibit submission of sensitive, confidential, or personal information; API clients likely accessed by under-18s are prohibited. | Actual project eligibility, free-tier rates, API-key project/billing association, user age, and prompt content are unverified. Confirm no billing/payment path and allow only an explicitly approved free model/feature set. Free-tier 429s must produce a bounded retry and an explicit temporary-unavailable response; no paid-model fallback. If audience/data terms cannot be satisfied, AI features are blocked under the zero-cost decision. |
| **GitHub Actions** | The GitHub repository was publicly visible. GitHub documents standard GitHub-hosted runner usage as free and unlimited for public repositories. | No runner change is needed for the current public repository. Private repository billing rules would differ; re-check if visibility changes. Prior exact-release CI evidence remains Part B’s run, not a new test in this phase. |

### Runtime and quota behavior

- The package supports Node `^20.19`, `^22.12`, and `>=24`; Part B CI ran Node 22.23.5 and recorded dependency engine warnings. Part C previously recorded Vercel Node 26.x and Render’s runtime as unknown. Before implementation, pin a Node version supported by both free hosts and locked dependencies, align CI, and eliminate unexplained engine warnings.
- Render’s 512 MB / 0.1 CPU plan requires a 10 MiB PDF memory/concurrency test. Because the request JSON expands the file to base64 and the current AI limit is applied after body parsing, the implementation must cap concurrent large bodies before buffering without weakening the 10 MiB validation.
- The Express API health endpoint previously established liveness only; it did not establish Firestore, Gemini, Auth, or quota readiness. Preserve that distinction and surface dependency failures as bounded, non-secret errors.
- Keep Firebase-backed authorization and abuse limits. Recalculate their worst-case reads/writes against the shared Firestore quota before launch. Do not replace transaction-backed leases with process-local state, which would be lost on Render restart.
- Provider quota exhaustion must fail clearly and safely. Do not add a paid model, paid host, Cloud Scheduler, paid cache, paid database, or card-based overage path.

## 8. Minimal Implementation Plan (Only After Approval)

No source changes are authorized by this planning request. If separately approved, keep changes limited to:

| Area | Likely files | Planned change |
|---|---|---|
| Syllabus extraction/save | `src/pages/CreateSyllabusRoadmapPage.tsx`, `src/services/firestoreService.ts`, `src/utils/syllabusSave.ts`, related tests, `src/types/models.ts` | Retain PDF extraction/review; make temporary processing explicit; save structured roadmap only; stop creating Storage uploads and new PDF metadata. Keep legacy model fields until the legacy-data gate is resolved. |
| PDF request/memory protection | `server.ts`, `server/requestValidation.ts`, `server/aiSecurityConfig.ts`, focused security tests | Keep authentication, 10 MiB, MIME/signature, schema and body limits; add a bounded pre-body-parser admission limit for large PDFs and validate memory/concurrency on Render-equivalent constraints. Do not write PDF content to disk or logs. |
| Expired-data cleanup | A new small `server/expiredDataCleanupService.ts`, server startup wiring, `server/assessmentService.ts` only if shared pointer logic is needed, focused emulator tests | Add indexed, capped expiry queries and transactionally rechecked deletion with a persisted cooldown. Preserve all existing expiry enforcement and attempt history. |
| Local backup | A manual `scripts/firestore-backup.ts` and isolated restore test, with no new dependency if existing SDK/Node crypto suffice | Add explicit target guards, read-only paginated export, typed serialization, encryption, quotas/caps, and isolated-only restore validation. Never run from CI, Render, or app startup. |
| Safety/docs/config | `.gitignore`, `README.md`, `PHASE_9_EXECUTION_PLAN.md`, focused test scripts as needed | Ignore backup outputs; document no original-PDF retention, Gemini free-tier disclosure/eligibility, quotas, local backup limitations, identity setup, and rollback. Pin/test a compatible Node runtime. |

### Required tests before considering implementation complete

1. Existing lint, Rules lint, emulator-backed suite, and production builds continue to pass.
2. PDF boundary tests cover valid and invalid signature/MIME, 10 MiB maximum, oversized JSON, unauthenticated requests, and large-body concurrency admission. Mock Gemini; assert no Storage upload, persistent PDF/base64 cache, or filename/path metadata is created for new roadmaps.
3. User-visible PDF notice and extraction/review/roadmap save work with a mock provider. Verify the feature does not imply free-tier privacy guarantees that the provider terms do not offer.
4. Cleanup emulator tests prove bounded indexed queries, transactional expiry rechecks, pointer safety, concurrent lease correctness, cleanup failure resilience, and preserved assessment attempts.
5. Backup tests cover typed data, nested collections, IDs, encryption/authentication, target guard, cap/pagination/resume, and isolated restore. Tests must use emulators or synthetic isolated data, never production learner data.
6. Load-test a 10 MiB PDF and concurrent AI requests within Render Free resource constraints. Check that the server remains bounded and requests fail explicitly under admission/quota limits.
7. Verify app-level AI limits and cleanup overhead leave explicit headroom under Firestore’s shared read/write quotas; test 429/503 paths without paid fallback.

## 9. Prerequisites, Coordinated Sequence, and Rollback

### Prerequisites before implementation or deployment

1. Confirm Vercel Hobby personal/non-commercial eligibility and current usage; confirm Render Free service eligibility and the owner’s acceptance that Render advises against Free for production.
2. Confirm Gemini API project/account free-tier eligibility and actual active model limits without exposing keys. Resolve the 18+ audience restriction and personal/sensitive-data prohibition for **all** AI routes. If not satisfied, do not deploy Gemini free-tier functionality.
3. Have a project owner verify enabled Auth providers (no phone/SMS), effective IAM scope, any project/organization service-account policies, and whether Render OIDC federation is supported. Approve a dedicated runtime identity and separate read-only backup identity only after permissions are reviewed.
4. Resolve legacy Storage object/metadata status through a separately authorized, privacy-preserving procedure. Do not access production learner records as part of this plan. Keep legacy deletion explicit until a safe outcome exists.
5. Confirm the exact Firestore database, current shared-quota headroom, deployed Rules/configuration, Auth state, Render Node/runtime and credentials, Vercel API origin, and backend CORS. Carry forward all unresolved Part C/C.1 findings; do not infer readiness from API liveness.
6. Decide separately whether the operator-run backup should be built and authorize a small, read-only pilot only after reviewing quota headroom. It is not a managed backup and cannot promise a consistent point-in-time restore.
7. Maintain the zero-card/no-billing boundary across Firebase, Google AI, Render, Vercel, GitHub, and any local tooling. If any quota is exhausted, show an explicit failure and wait for reset; never activate a paid fallback.

### Coordinated implementation/release sequence (future approval only)

1. Implement on a new, isolated development branch based on the CI-verified release commit; do not alter or overwrite the existing release branch or the preserved uncommitted documentation.
2. Run focused unit/emulator tests, full existing CI-equivalent validation, PDF memory/admission tests, and an isolated restore test. Use synthetic data and mocked Gemini; no production AI requests.
3. Review the exact source/config/docs diff and confirm no secret, generated backup, local learner data, or unrelated work is staged.
4. Reconcile all Part C/C.1 production blockers and confirm free-tier terms/eligibility. Preserve currently configured auto-deploy safeguards; no automatic deployment should be relied on.
5. Only after separate explicit approval, coordinate the exact reviewed API and frontend revision. Do not change Firebase Rules, TTL, billing, Storage, IAM, or environment variables unless each change has separate explicit authorization. Run only approved, non-destructive smoke checks and distinguish liveness from dependency readiness.

### Rollback strategy

- Keep all changes additive/backward-compatible: no Firestore schema migration, data deletion, Rules deployment, TTL change, or Storage cleanup is part of the adaptation.
- Preserve the prior working frontend/API deployment identifiers and the CI-verified release commit. If an approved release fails, manually redeploy the prior known-good frontend and API revisions together; do not merge or deploy automatically.
- Keep legacy PDF metadata and deletion logic until its data status is resolved. A rollback to the prior PDF-upload flow may still encounter the Spark Storage gate; it must retain the existing explicit “continue without PDF” path and must not pretend upload succeeded.
- The local Admin SDK export is not a rollback substitute or managed backup. Never restore its contents into production as an automatic response to an application rollback.

## 10. Official References

Provider documentation reviewed for this plan (limits and terms can change; recheck before implementation):

- [Firebase pricing plans and Spark quotas](https://firebase.google.com/pricing)
- [AI Studio Firestore shared quota](https://firebase.google.com/docs/ai-assistance/ai-studio-integration#understand-the-shared-quota-for-cloud-firestore)
- [Firebase Authentication limits](https://firebase.google.com/docs/auth/limits)
- [Firestore IAM permissions and roles](https://firebase.google.com/docs/firestore/security/iam)
- [Render Free services and limitations](https://render.com/docs/free)
- [Render compute plans](https://render.com/docs/compute-plans)
- [Render environment variables and Secret Files](https://render.com/docs/configure-environment-variables)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)
- [Vercel limits](https://vercel.com/docs/limits)
- [Vercel Terms of Service — Hobby plan](https://vercel.com/legal/terms#hobby-plan)
- [Gemini 3.5 Flash-Lite capabilities and pricing](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite)
- [Gemini API rate limits](https://aistudio.google.com/docs/rate-limits)
- [Gemini API Terms — unpaid services and age requirements](https://aistudio.google.com/docs/terms)
- [Gemini API available regions](https://aistudio.google.com/docs/available-regions)
- [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- [GitHub-hosted runners for public repositories](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job#standard-github-hosted-runners-for-public-repositories)

## 11. Final Readiness Verdict

**BLOCKED — ZERO-COST PRODUCTION ELIGIBILITY IS NOT ESTABLISHED.**

The zero-cost architecture can avoid new Storage retention and managed TTL/backups, and existing Firebase-backed authorization/assessment behavior can remain authoritative. However, no production implementation is approved here. The Gemini free-tier age/privacy terms, Render Free production suitability, Vercel Hobby commercial eligibility, legacy Storage status, actual per-project quotas, identity permissions, and prior Part C/C.1 deployment blockers must be resolved before a production decision.

This report is analysis and planning only. No application source, Firebase resource, billing/IAM/credential setting, production data, backup, Git branch/commit, hosting setting, or deployment was changed. The user requested that work stop after this plan; wait for explicit approval before implementing any adaptation or changing production configuration.
