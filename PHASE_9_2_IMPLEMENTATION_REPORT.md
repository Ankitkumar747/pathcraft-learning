# Phase 9.2 — Server-Authoritative Assessment Implementation

- **Date:** 2026-12-15
- **Repository baseline:** `f4e6ce5` on `main`
- **Status:** Implemented locally; awaiting review. No production migration, deployment, commit, or push was performed.

## Summary

Assessment answers, scoring, attempts, and progression are now server-authoritative. The assessment UI keeps its existing question navigation, Review Later, submission confirmation, result tabs, weak-concept recommendations, attempt history, retakes, and next-topic flow.

The Express API verifies Firebase ID tokens with the Firebase Admin SDK and connects to the app's configured named Firestore database using Application Default Credentials. Assessment answer keys, active sessions, and draft answers are stored in server-only collections. The browser receives a random assessment ID and safe question data, can restore its active session, and submits its selections for grading.

Grading validates session ownership and expiry, topic and roadmap ownership, subtopic completion, the full prerequisite graph, answer completeness, and the server-stored passing threshold. A Firestore transaction records the attempt, updates topic status/count/best score, unlocks topics whose prerequisites are all complete, updates roadmap progress, and marks the session graded. Repeated identical submissions return the stored result without creating another attempt; a retry with different answers is rejected.

## Changes

- Removed the HMAC answer-token flow and client writes of assessment documents, attempts, topic outcomes, and roadmap progress.
- Added Firebase Admin SDK initialization for ID-token verification and named-database access. Deployment guidance covers local ADC and Render Secret Files without including credentials.
- Added active assessment restoration and server-side draft answer saving. Legacy answer-token documents are not migrated or deleted; the new Rules deny client access to them, and a fresh assessment must be started explicitly.
- Added session expiry: active sessions expire after 7 days; graded sessions are retained for 30 days to support safe retries. A Firestore TTL policy on `assessmentSessions.expiresAt` is a manual rollout prerequisite.
- Restricted client Rules from changing attempt/progression fields or creating attempts. Private assessment collections and legacy assessment documents are client-inaccessible. Initial topic creation permits only the first topic to start unlocked.
- Removed prerequisite truncation during roadmap creation. Lists above the shared limit of 10, missing/cross-roadmap references, and cycles produce explicit errors; the server checks every supported prerequisite.
- Added the named-database production Rules mapping in `firebase.json`, isolated emulator configuration in `firebase.test.json`, and utility/backend/Rules test scripts.
- Updated the Phase 9 issue tracker for SEC-01, SEC-02, SEC-05, OPS-01, and TEST-01 only.

## Verification

All commands completed successfully:

| Command | Result |
|---|---|
| `npm run lint` | Passed |
| `npm run lint:rules` | Passed |
| `npm run build` | Passed |
| `npm test` | Passed: 5 existing utility tests, 4 assessment-service tests, and 4 Firestore Rules tests |
| `git diff --check` | Passed |

The assessment-service tests use a mocked question generator and the Firestore emulator. They cover answer-key privacy, draft restoration, server-derived scoring, atomic progression, idempotent retry, invalid submissions, the tenth prerequisite, missing references, and cycles. Rules tests cover forged attempt/progression writes, initial topic states, owner history reads, and private session/legacy assessment access.

The production build retains the pre-existing Vite `__dirname` compatibility warning and large-chunk warning. Firebase CLI also warns that Java below 25 will be unsupported by a future Firebase CLI v16; the installed CLI v15 test run passed with Java 21.

## Emulator and deployment limitations

The current Firebase CLI Firestore emulator does not support multiple databases. To avoid creating an implicitly open named emulator database, `npm test` uses `firebase.test.json`, which explicitly loads `firestore.rules` into an isolated `demo-pathcraft` default emulator database. Backend tests also use that isolated emulator database. Production server code still selects the app's named database, and `firebase.json` maps the reviewed Rules to it. Do not run emulator tests against a production project.

Before rollout:

1. Review and configure Firebase Admin credentials with least-privilege Firestore access on the API host.
2. Configure Firestore TTL for `assessmentSessions.expiresAt`.
3. Review and deploy the backend and Firestore Rules together; neither was deployed in this phase.
4. Decide whether and when to clean up legacy assessment documents. No production data was read or changed.

`npm install` reported 19 dependency audit findings (14 moderate, 5 high) after adding the emulator tooling. No broad automated audit fix was run. `esbuild` was moved to the Vite-compatible `^0.28.2` range after the initial default npm install exposed an existing Vite/esbuild peer conflict; TypeScript ESLint peer-range warnings remain.
