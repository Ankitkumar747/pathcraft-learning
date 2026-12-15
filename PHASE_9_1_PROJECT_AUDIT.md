# Phase 9.1 — PathCraft Learning Project Audit

- **Audit scope:** Repository at `f4e6ce5` (`main`)
- **Mode:** Read-only audit; findings and remediation planning only
- **Implementation changes:** None

## Executive summary

PathCraft is a React/Vite learning workspace backed by Firebase Authentication, Firestore, Firebase Storage, and an Express API that calls Gemini. Its main learner flow—creating a roadmap, studying topics, taking assessments, and tracking progress—is implemented, as is a separate administrator workspace.

The highest-priority concerns are in the assessment trust boundary:

1. The HMAC-signed `answerToken` is base64url-encoded JSON, not encrypted data. It contains the answer key and is returned to the browser and persisted in an owner-readable Firestore assessment document.
2. Firestore allows a learner to create structurally valid but client-authored assessment attempts. Topic completion only checks that the post-write attempt says `passed: true`; it does not verify a trusted grading result. Topic creation also does not constrain its initial status.
3. Server-side resource reachability checks follow redirects without revalidating destinations, and the URL blocklist does not establish that a destination resolves to a public IP.

These are source-confirmed implementation findings, not claims that a deployed instance has been exploited. Deployment configuration, Firebase console settings, and production data were not accessed.

## System overview

- **Client:** React 19, React Router, TypeScript, Vite, Tailwind CSS.
- **Identity/data:** Firebase Authentication, Firestore client SDK, and Firebase Storage client SDK.
- **API:** Express routes for authenticated Gemini generation, assessment generation/grading, resource checks, and assistant responses. Authentication is verified using Firebase Identity Toolkit.
- **User roles:** Learner routes require a signed-in user; admin routes add a client-side administrator check. Firestore Rules independently enforce data access.
- **Primary collections:** `users`, `admins`, `roadmaps`, `topics`, `subtopics`, `assessments`, `assessmentAttempts`, `learningProgress`, `learningResources`, `conversations`, `reports`, shared catalogs/templates, and generated-content cache.
- **Deployment shape:** README describes a separately hosted API and Vercel frontend. `vercel.json` provides Firebase Auth helper and SPA rewrites, not an Express API proxy.
- **Project configuration:** `firestore.rules` is present. No repository `firebase.json` or `storage.rules` was found, so Storage deployment policy cannot be verified from this checkout.

## Audit coverage and evidence limits

Reviewed the route table and route guard, authentication flow, Firestore client services and Rules, assessment UI/API flow, API middleware and handlers, Storage upload path, deployment configuration, package scripts, existing project reports, and visual-context documentation.

The public landing page was checked at 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844, and 360×800. No document-level horizontal overflow was observed at those sizes. This is not a visual verification of protected learner/admin pages or all interactive states. Protected-page screenshots and account-specific data were not captured.

No live Firestore or Storage mutations, production API actions, account changes, deployment changes, dependency installs, or secret-file reads were performed. `.env.local` is ignored and not tracked; its contents were not accessed. Production environment values and Firebase console-managed rules remain unverified. Any account-specific browser data was excluded from the reports.

## Findings summary

| ID | Priority | Category | Finding | Evidence status |
|---|---|---|---|---|
| SEC-01 | P1 | Assessment confidentiality | Answer key is readable in the signed token returned to and stored by the client. | Confirmed in source |
| SEC-02 | P1 | Assessment integrity | Client-authored attempts can satisfy the Firestore completion check; topic creation also accepts completed state. | Confirmed in source |
| SEC-03 | P1 | Server-side request safety | Resource URL checks follow redirects without validating each destination. | Confirmed in source |
| SEC-04 | P1 | API abuse/cost | Authenticated AI endpoints have no observed per-user rate limit or usage quota. | Confirmed in source; deployment controls unknown |
| TEST-01 | P1 | Verification | No configured Firestore Rules emulator/test runner; the root “test” file is fixture data, not an executable suite. | Confirmed in repository |
| SEC-05 | P2 | Progression rules | Unlock verification checks only the first three prerequisites although Rules accept up to ten. | Confirmed in source; app currently writes at most three |
| AUTH-01 | P2 | Authorization consistency | An unverified user with an admin document is treated as admin by the client but rejected by Firestore Rules. | Confirmed in source; conditional account state |
| DATA-01 | P2 | Data lifecycle | Roadmap deletion leaves related assessments, attempts, resources, conversations, and uploaded syllabus files. | Confirmed in source |
| DATA-02 | P2 | Error handling | Failed syllabus PDF upload is swallowed; roadmap save continues without a stored-file URL. | Confirmed in source |
| OPS-01 | P2 | Reliability | Missing HMAC configuration uses a random per-process key, invalidating tokens across process restarts/instances. | Confirmed implementation; deployment configuration unknown |
| OPS-02 | P2 | Storage verification | Storage access/deletion policy is not auditable from repository rules/configuration. | Repository gap; deployed policy unknown |
| PERF-01 | P2 | Performance | Production JavaScript bundle is approximately 1.53 MB minified and triggers Vite’s 500 kB chunk warning. | Build-measured |
| PERF-02 | P3 | Tooling compatibility | Vite reports `__dirname` use in config as unsupported by its native config loader. | Build-measured |

Detailed evidence, recommendations, and verification criteria are in [PHASE_9_ISSUE_TRACKER.md](./PHASE_9_ISSUE_TRACKER.md).

## Baseline validation

| Check | Result |
|---|---|
| `git status --short` at baseline | Clean |
| `git diff --check` | Passed |
| `npm run lint` (`tsc --noEmit`) | Passed |
| `npm run lint:rules` | Passed |
| `npm run build` | Passed; existing Vite config-loader and oversized-chunk warnings |
| `node --import tsx --test src/utils/roadmapLibrary.test.ts` | Passed, 5/5 |
| Firestore Rules/emulator tests | Not configured or run |
| Browser/e2e tests | Not configured or run |

The build created only the ignored `dist/` output. No tracked files were changed before report creation.

## Overall assessment

The repository has explicit owner checks, strict Firestore document schemas, a global deny-all Rules fallback, authenticated AI endpoints, and server-side assessment grading. However, the current client/server boundary does not preserve the claimed authority of assessment results: the answer key is exposed, and the persisted progress path trusts client-written outcome fields. Treat SEC-01 and SEC-02 as blockers before relying on assessment completion for meaningful progression or reporting.

The remaining high-priority work is to harden outbound URL validation, add API abuse controls, and establish executable Firestore Rules tests. Resolve the storage-policy and production-secret questions against the actual deployment before making deployment-security claims.
