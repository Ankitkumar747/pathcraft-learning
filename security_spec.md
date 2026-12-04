# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`users`, `roadmaps`, `topics`, `assessments`, `assessmentAttempts`, `learningProgress`, `conversations`, `reports`) must enforce `userId == request.auth.uid` on create and immutability of `userId` and `createdAt` on update.
2. **No Self-Granted Admin**: Regular students cannot create or update `admins/{uid}` documents or elevate their role. Admin privileges require either the bootstrapped verified email or an existing `admins/{uid}` entry.
3. **Mandatory Assessment Gate**: A `topics/{topicId}` document cannot transition to `status == "completed"` unless a corresponding `assessmentAttempts/{passedAttemptId}` document exists in the same atomic batch (`getAfter`) with `passed == true`, matching `userId`, and matching `topicId`.
4. **Prerequisite Unlock Gate**: A `topics/{topicId}` document cannot transition from `"locked"` to `"unlocked"` unless all prerequisites are `"completed"` (verified via `getAfter` / `get`).
5. **PII Isolation**: User emails and profile records in `users/{userId}` and `reports/{reportId}` are readable only by the owning user or verified admins.
6. **Strict Schema & Bounds**: Every document enforces required keys (`hasAll`), disallowed shadow fields (`hasOnly`), bounded string lengths, bounded arrays, valid IDs (`^[a-zA-Z0-9_\-]+$`), and server timestamps (`request.time`).
7. **Roadmap Access**: Email verification is not required for signed-in users to create or use their own roadmaps and learning data. Ownership checks continue to prevent access to another user's documents.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Shadow Field Injection on User Profile**: Creating `users/{uid}` with `{ uid, displayName, email, createdAt, updatedAt, isAdmin: true }`.
2. **Self-Admin Escalation**: Creating `admins/{uid}` as a non-admin student.
3. **Cross-User Roadmap Creation**: Creating `roadmaps/{id}` with `userId: "victim_uid"`.
4. **Pre-Completed Roadmap Bypass**: Creating `roadmaps/{id}` with `completedTopics: 5, progressPercent: 100`.
5. **Direct Topic Completion Bypass**: Updating `topics/{topicId}` to `status: "completed"` without a passing `assessmentAttempts` document in `getAfter`.
6. **Failed Assessment Completion Bypass**: Creating `assessmentAttempts/{id}` with `passed: false` and simultaneously updating `topics/{topicId}` to `status: "completed"`.
7. **Prerequisite Skip Attack**: Updating a locked `topics/{nextId}` to `status: "unlocked"` while its prerequisite `topics/{prevId}` is still `"unlocked"` or `"locked"`.
8. **Orphan Topic Creation**: Creating `topics/{id}` referencing a non-existent or another user's `roadmapId`.
9. **Attempt Tampering**: Updating an existing `assessmentAttempts/{id}` from `passed: false` to `passed: true`.
10. **PII Cross-User Scraping**: Listing or reading `users/{otherUid}` as a non-admin student.
11. **ID Poisoning**: Creating `roadmaps/{1500_char_invalid_id}` containing spaces or exceeding 128 characters.
12. **Client Timestamp Forgery**: Creating or updating a document with a backdated `createdAt` or `updatedAt` != `request.time`.
