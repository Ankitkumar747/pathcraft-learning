# Phase 9.5 — Admin Authorization, Roadmap Deletion, and Storage

- **Date:** 2026-12-15
- **Status:** Implemented and verified locally; not deployed, committed, or pushed.
- **Boundary:** Phase 9.6 has not started.

## Summary

Phase 9.5 aligns client admin authorization with Firestore Rules, moves roadmap deletion to an authenticated and retryable server workflow, makes syllabus upload failures explicit, and adds owner-scoped Firebase Storage Rules with emulator coverage.

## Changes

- Admin resolution now requires a verified email for both the bootstrap account and admin-document accounts. Lookup errors are surfaced, and the admin login page offers an access refresh.
- Roadmap deletion uses an authenticated `DELETE /api/roadmaps/:roadmapId` endpoint. The server verifies ownership or verified-admin access, marks the roadmap as deleting, and removes associated owner-linked records in paged batches.
- Cleanup covers assessment sessions and pointers, attempts, legacy assessments, learner resources, conversations, topics, subtopics, and identifiable owned Storage objects. Shared catalog/template records and report/audit records are preserved.
- Partial cleanup remains marked `cleanup_pending`; repeating deletion resumes cleanup. Firestore Rules block direct client deletion and writes during cleanup. Assessment operations and Tutor context also reject roadmaps being deleted.
- Deletion recalculates the separate `learningProgress` aggregate. Dashboard statistics continue to derive from live roadmap, topic, and attempt data.
- New syllabus PDFs use `syllabi/{uid}/{roadmapId}.pdf`; the roadmap stores a Storage path rather than a download-token URL. Upload failures keep the learner on the review step with retry or explicit continuation without the PDF. Stable IDs make retries idempotent.
- Added Storage Rules for owner-scoped read/write/delete access, PDF content type, and a 10 MiB size cap, plus emulator tests and Firebase configuration.
- Updated the README and [Phase 9 issue tracker](./PHASE_9_ISSUE_TRACKER.md).

## Legacy Storage limitation

Legacy `syllabusStorageUrl` values and bearer tokens are not globally revoked. During roadmap deletion, the server deletes a legacy object only when its URL identifies the configured Firebase bucket and an owner-scoped path. Other URLs are left untouched. Storage MIME metadata checks are not a substitute for the server's PDF signature and size validation.

## Verification

| Command/check | Result |
|---|---|
| `npm test` | Passed **73 tests**: 12 utility/workflow, 6 assessment, 10 Firestore Rules, 36 server security/API, 7 roadmap deletion, and 2 Storage Rules tests. |
| `npm run lint` | Passed TypeScript check. |
| `npm run lint:rules` | Passed. |
| `npm run build` | Passed. |
| `git diff --check` | Passed; Git emitted only LF/CRLF normalization warnings. |

The emulator suite ran against the isolated `demo-pathcraft` project with Java 21 and did not connect to production. Firebase CLI emitted a notice that a future `firebase-tools@16` release will require Java 25. The production build retains the existing Vite `__dirname` compatibility and large-chunk warnings.

No deployed Rules, live authenticated browser workflow, production data, or production Storage object was exercised or changed.

## Rollout boundary

Review and deploy the Firestore and Storage Rules and backend changes through the normal release process. No deployment, commit, or push was performed.
