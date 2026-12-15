# Phase 9.4 — Authorization and Functional Regression Coverage

- **Date:** 2026-12-15
- **Repository baseline:** `f4e6ce5` on `main`
- **Status:** Implemented and verified locally; GitHub Actions is configured but was not run remotely. No production data was changed, and no commit, push, or deployment was performed.

## Summary

Phase 9.4 expands local regression coverage around learner data ownership, admin verification, concurrent assessment grading, safe return routes, and usability of the existing weighted AI quota. A minimal GitHub Actions workflow runs the local checks on pushes and pull requests.

The existing Phase 9.2 and 9.3 changes were preserved. No production Rules, auth, quota, or admin behavior was changed.

## Changes

- Expanded [`firestore.rules.test.ts`](./firestore.rules.test.ts) with emulator cases for unauthenticated and cross-user reads, owner profile create/update restrictions, owner conversation writes, and verified versus unverified admin-document behavior.
- Expanded [`server/assessmentService.test.ts`](./server/assessmentService.test.ts) to submit the same grading request concurrently and verify one attempt and one progression update result.
- Added [`src/utils/routeNavigation.test.ts`](./src/utils/routeNavigation.test.ts) for unsafe return-route fallbacks, retained local query/hash state, and route segment boundaries; included it in `npm test`.
- Added a mocked Firestore quota workflow regression in [`server/security.test.ts`](./server/security.test.ts). It asserts the expected daily usage and confirms that a request exceeding the remaining budget is rejected.
- Added [`.github/workflows/ci.yml`](./.github/workflows/ci.yml), using Node.js 22, Java 21, read-only repository permissions, and `npm ci`, type checking, Rules lint, tests, and build. It requires no secrets and does not deploy.
- Updated [`README.md`](./README.md) with the CI workflow and environment details, and updated [`PHASE_9_ISSUE_TRACKER.md`](./PHASE_9_ISSUE_TRACKER.md) for TEST-01 and AUTH-01.

## Admin policy and authorization findings

Firestore Rules require a verified email for admin privileges. The emulator test confirms that a verified account with an admin document receives admin access, while an unverified account with its own admin document can read that document but cannot use it to access another learner's profile.

The client-side `checkIsAdmin()` still treats any existing `admins/{uid}` document as sufficient without checking email verification, and the admin route trusts that client-side state. This confirms the existing AUTH-01 UI/Rules mismatch by source inspection; it was not fixed in this phase.

The existing Rules also let any verified admin create, update, or delete admin documents, without a protected primary-admin or last-document-admin safeguard. The verified bootstrap email remains privileged independently of its admin document. This policy was reviewed and documented, not changed.

No live or emulator-authenticated browser session was used to verify role routing. The locally available public landing page rendered after refresh; it does not provide an authenticated admin workflow.

## Weighted quota usability

With the current defaults, two configured Gemini retries mean each request reserves its base weight multiplied by three. The representative workflow test uses:

| Action | Requests | Base units each | Reserved units |
|---|---:|---:|---:|
| Skill roadmap | 1 | 6 × 3 attempts | 18 |
| Topic content | 1 | 4 × 3 attempts | 12 |
| Resource recommendations | 1 | 3 × 3 attempts | 9 |
| Assessment generation | 2 | 6 × 3 attempts | 36 |
| AI Tutor | 3 | 1 × 3 attempts | 9 |
| **Total** | **8** |  | **84 / 100 daily units** |

This leaves 16 units: five further Tutor requests reserve 15, bringing the total to 99; the next Tutor reservation is rejected. The test verifies both 84 and 99 units and the quota rejection without making Gemini calls. A separate API-level regression verifies that an over-budget request is rejected without invoking the provider. This is a relative budget measure, not a billing estimate. Syllabus extraction separately reserves 36 units per request under these defaults. Assessment restoration, draft saving, and grading remain outside AI-generation quotas.

## Verification

| Command/check | Result |
|---|---|
| `npm test` | Passed **57 tests**: 8 utility/navigation, 5 assessment-service, 9 Firestore Rules, and 35 server security/API tests. |
| `npm run lint` | Passed TypeScript check. |
| `npm run lint:rules` | Passed. |
| `npm run build` | Passed. |
| CI workflow YAML parse | Passed; the `verify` job is present. |
| `git diff --check` | Passed; Git emitted only existing LF/CRLF normalization warnings. |

Emulator tests use the isolated `demo-pathcraft` project and do not connect to production. Expected permission-denied emulator log entries are produced by negative Rules assertions. The test configuration continues to use the emulator's default Firestore database; production Rules remain mapped to the configured named database.

The Firebase CLI 15 emulator run passed with Java 21 and emitted its notice that a future CLI v16 will require Java 25. The production build still emits the existing Vite `__dirname` compatibility and large-chunk warnings. GitHub-hosted CI, actual sign-in/verification email, Google authentication, live Gemini requests, Storage behavior, deployed Rules, and production admin operations were not exercised.

## Rollout boundary

The workflow configuration is not evidence of a completed remote CI run. The updated Rules and backend remain subject to the existing review and deployment gates. No production migration, deployment, commit, or push was performed.
