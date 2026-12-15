# Phase 9.8 Part C — Production Configuration Readiness Audit

**Audit date:** 2026-12-15
**Scope:** Read-only production readiness review. No production settings, secrets, Rules, TTL policies, or data were changed.

## 1. Executive Summary

**Verdict: BLOCKED — DO NOT DEPLOY.**

The release branch `release/phase-9` is at `b99912fd8855e42a9e7cbb0ec1b94f9d5e911c2f`; GitHub Actions run [49605117780](https://github.com/Ankitkumar747/pathcraft-learning/actions/runs/49605117780) passed all checks, including 75 tests and the production build. That CI result does not establish production readiness.

The public Vercel frontend and Render API are live, and the API's `GET /api/health` returned HTTP 200. However, that endpoint is liveness-only. Critical production dependencies remain unverified: Render's Firebase Admin credential readiness, deployed Firestore/Storage Rules, Storage bucket existence, TTL policies, and service-account permissions. The production API's live CORS response advertises only `POST, OPTIONS`, while the release client uses `DELETE` for roadmap deletion and the release server source allows additional methods. Firestore scheduled backups are disabled. The live frontend and backend are also deployed from different commits, and the release's Node 26 Vercel build has not been exercised by the Node 22 CI workflow.

Do not merge, deploy, change configuration, or start production data operations until the blockers and pre-deployment checklist below are resolved under separate explicit approval.

## 2. Scope and Safety

Reviewed:

- `PHASE_9_8_PART_A_REPORT.md`
- `PHASE_9_8_PART_B_REPORT.md`
- `PHASE_9_EXECUTION_PLAN.md`
- `PHASE_9_ISSUE_TRACKER.md`
- `README.md`
- Repository configuration and relevant API/Firebase source, including `firebase.json`, `firebase-applet-config.json` (non-secret identifiers only), `vercel.json`, `package.json`, `.github/workflows/ci.yml`, `server/firebaseAdmin.ts`, `server.ts`, and `src/services/apiClient.ts`.
- Authenticated Vercel, Render, and Firebase console pages where they loaded.

No secret values were opened, copied, printed, or changed. Dashboard values remained masked. No AI-generation call, authenticated production mutation, destructive test, deployment, merge, or push was performed. The only live API requests were a read-only `GET /api/health` and CORS `OPTIONS` preflights. The three pre-existing uncommitted documentation changes were preserved:

- `PHASE_9_8_PART_B_REPORT.md`
- `PHASE_9_EXECUTION_PLAN.md`
- `PHASE_9_ISSUE_TRACKER.md`

The checkout remains on `release/phase-9` at `b99912fd8855e42a9e7cbb0ec1b94f9d5e911c2f`. This new report is also uncommitted and is not included in that release commit.

## 3. Verified Hosting Configuration

### Vercel

| Item | Observed |
|---|---|
| Project / production domain | `pathcraft-learning`; `pathcraft-learning.vercel.app` |
| Production branch | `main` |
| Current production deployment | Ready; source commit `f4e6ce56d5a25fbfe4f82657b63fd0d21569c6ec` |
| Preview Branch Tracking | Disabled/unchecked |
| Automatic production domain assignment | Enabled |
| Install command | `npm install --legacy-peer-deps` (override enabled) |
| Build command | `npm run build` (override enabled) |
| Output directory | `dist` (framework default; no override) |
| Node.js build/runtime setting | `26.x` |
| `VITE_API_BASE_URL` | Present for Production and Preview; value not disclosed. The live frontend bundle was checked without printing values and references the Render service origin. |

The project is configured to create a Production Deployment from commits to `main`. Preview branch tracking being disabled prevents automatic preview deployment for an otherwise unmatched branch; it does not prevent manual/API deployments.

### Render

| Item | Observed |
|---|---|
| Service | `pathcraft-learning`, live at `https://pathcraft-learning.onrender.com` |
| Connected repository branch | `main` |
| Last successfully deployed commit | `afa2eb2b0433ab3e8f308c6529d6173138608f69` |
| Auto-Deploy | Off |
| Pull Request Previews | Off |
| Runtime family | Node service; an exact Node version was not visible or pinned in the inspected service configuration |
| Build command | `npm install --legacy-peer-deps && npm run build` |
| Start command | `npm run start` |
| Health Check Path | Blank/not configured |

The `package.json` engine range is `^20.19.0 || ^22.12.0 || >=24.0.0`. The Render dashboard identifies the service as Node but did not expose a concrete runtime version in the settings inspected. No `NODE_VERSION` variable was listed.

### Required environment-variable presence (values intentionally omitted)

| Host | Variable | Presence / finding |
|---|---|---|
| Vercel | `VITE_API_BASE_URL` | Present for Production and Preview. Compiled production JavaScript contains the Render API origin. |
| Render | `CORS_ORIGINS` | Present. A live preflight confirmed the Vercel production origin is accepted. |
| Render | `GEMINI_API_KEY` | Present; not read or used during this audit. |
| Render | `GOOGLE_APPLICATION_CREDENTIALS` | Not listed. No Render Secret Files were listed. |
| Render | `ASSESSMENT_HMAC_SECRET` | Present, but the Part A report states the current server no longer requires it. Treat as a stale variable for later, separately approved cleanup; it was not opened or changed. |

The API source uses Firebase Admin `applicationDefault()` credentials. No explicit Render credential path, Secret File, or alternative workload identity was evidenced. Consequently, Firebase Admin authentication, Firestore access, Storage access, and the identity's IAM permissions are **not ready/verified**. Do not infer readiness from the successful health response.

## 4. Firebase Configuration and Console Findings

| Item | Verified / status |
|---|---|
| Firebase project ID | `gen-lang-client-0737310800` in the repository client config and authenticated console project |
| Named Firestore database | `ai-studio-3da5d7c3-8798-443c-80b4-940c9bbf148f`; matches the app configuration and `firebase.json` target |
| Database status / location | Firebase console listed it as active in `asia-southeast1`, Native mode |
| Other databases | The console listed another named database. Future operations must target the app's configured database above, not the similarly named alternative. |
| Storage bucket | Source config specifies `gen-lang-client-0737310800.firebasestorage.app`; bucket existence/configuration was not verified in the console. |
| Deployed Firestore/Storage Rules | Not verified. The Firestore Rules view could not be loaded reliably; console resource requests returned 403 errors. The source configuration points to `firestore.rules` and `storage.rules`. |
| Required TTL policies | Not verified. The Cloud Console TTL page could not be loaded. Required fields in the current design are `assessmentSessions.expiresAt`, `aiUsageDaily.expiresAt`, and `aiConcurrencyLeases.expiresAt`. No TTL setting was changed. |
| Scheduled Firestore backups | The database listing showed scheduled backups as Disabled. |
| Service-account permissions | Not verified; no configured Render service identity was established. |
| Firebase Auth authorized domains | Not verified in the console. |

The Firebase project/database listing loaded, but the Firestore Rules, Storage, and Cloud TTL views did not provide sufficient evidence. Treat the corresponding settings as unknown, not as matching repository configuration.

## 5. Live API, CORS, and Readiness

At audit time, `GET https://pathcraft-learning.onrender.com/api/health` returned HTTP `200` with `ok: true` and a timestamp.

The source implementation returns that response without checking Firebase Auth, Firestore, Storage, or Gemini. This proves **API liveness only**, not dependency readiness. No dependency-readiness endpoint was found, and Render's platform Health Check Path is blank.

A read-only CORS preflight from `https://pathcraft-learning.vercel.app` returned HTTP `204` and the matching `Access-Control-Allow-Origin`. The live response advertised `Access-Control-Allow-Methods: POST, OPTIONS`. The release source allows `GET, POST, DELETE, OPTIONS`, and `src/services/apiClient.ts` uses `DELETE` for roadmap deletion. The current production API therefore does not demonstrate the CORS contract required by the release client; browser DELETE requests are at risk of failing preflight. No DELETE request was sent.

## 6. Production/Release Compatibility

| Component | Current production revision | Release revision |
|---|---|---|
| Vercel frontend | `f4e6ce56d5a25fbfe4f82657b63fd0d21569c6ec` | `b99912fd8855e42a9e7cbb0ec1b94f9d5e911c2f` |
| Render API | `afa2eb2b0433ab3e8f308c6529d6173138608f69` | `b99912fd8855e42a9e7cbb0ec1b94f9d5e911c2f` |

The services are not currently deployed from the same commit. Both production revisions predate the release head; Render's deployed commit is an ancestor of the release branch. The current frontend bundle points to the Render service, and the observed CORS origin matches the Vercel production domain, but this does not prove that the older frontend/API pair or a rolling transition is compatible with the new assessment/session and Rules contract. Part A explicitly records that older/newer mixed-version compatibility is unproven.

The release CI passed on Node `22.23.5` and Java `21.0.13`. Vercel is configured for Node `26.x`; that exact runtime was not tested by the release CI. Render's concrete Node version is not known. The Vercel and Render install commands use `npm install --legacy-peer-deps`, whereas CI uses `npm ci`; host-equivalent installation/build behavior has not been demonstrated for the release SHA.

## 7. Blockers and Risks

### Blocking before production deployment

1. **Firebase Admin identity:** No Render ADC credential path or Secret File was found. Establish and verify a least-privilege identity for the configured project, named Firestore database, and Storage bucket. Do not use a broad project Editor role.
2. **Rules and Firebase resources:** Verify the deployed Firestore and Storage Rules against the release source, confirm the exact Storage bucket, and verify Firebase Auth authorized domains.
3. **TTL and backups:** Verify all three required TTL policies. Scheduled Firestore backups are disabled; produce and validate a pre-deployment backup before changing Rules, TTL, or application behavior.
4. **CORS contract:** Reconcile the live `POST, OPTIONS` method list with the release's GET/POST/DELETE requirements. The live origin is accepted, but method compatibility is not.
5. **Runtime/build parity:** Determine and pin the Render Node version; validate the release build on the selected production Node version, including Vercel's configured Node 26.x. Reconcile the hosts' legacy-peer-deps install command with the CI-tested lockfile workflow.
6. **Coordinated cutover:** The current frontend and API revisions differ, and mixed-version compatibility is not proven. Define a traffic-hold/maintenance mechanism and an exact-SHA promotion path before any cutover.

### Additional risks

- The health endpoint can remain green while Firebase operations fail.
- A blank Render health-check path gives the host no configured liveness probe.
- TTL deletion is asynchronous and must not be used as an immediate cleanup or migration mechanism.
- Vercel's `main` production branch and enabled production-domain assignment mean a merge/push to `main` can start a production frontend deployment automatically. Render Auto-Deploy is Off, so its API rollout would remain a separately controlled manual action.
- Preview branch tracking and Render PR previews are Off; a release-branch push is not a staging deployment.
- The legacy `ASSESSMENT_HMAC_SECRET` variable appears unnecessary according to Part A, but it should only be removed after a separately approved configuration review.

## 8. Proposed Backup and Rollback

Before any approved deployment:

1. Record the current Vercel and Render deployment SHAs, current deployed Rules revisions, Firebase project/database/bucket identifiers, and configuration **names** (not secret values).
2. Export the exact Firestore database to a separate, access-restricted backup bucket with an immutable timestamped prefix. For example, after approval and after validating the target and required IAM:

   ```text
   gcloud firestore export gs://<restricted-backup-bucket>/pathcraft/phase-9/<timestamp> \
     --project=gen-lang-client-0737310800 \
     --database=ai-studio-3da5d7c3-8798-443c-80b4-940c9bbf148f
   ```

3. Back up the configured Storage bucket non-destructively to a separate restricted location, preserving object metadata and verifying an inventory/checksum manifest. Do not use a sync mode that can delete source or backup objects.
4. Verify the Firestore export completed and perform any restore validation only in an isolated non-production project. Scheduled backups are currently disabled.
5. Preserve the prior application revisions and Rules source. Do not automatically restore older Rules if they would re-enable client writes denied by the release Rules.

If a cutover fails, keep the traffic hold in place. Roll back frontend/API revisions only to a pair proven compatible with the Rules currently deployed. Prefer a forward fix for Rules/session incompatibilities. Restore production data from a backup only after a separately approved impact analysis; no restore or migration was attempted in this audit.

## 9. Actionable Coordinated Deployment Checklist

This is a future, approval-gated sequence; **none of these actions was performed**.

### Gates before scheduling

- [ ] Obtain explicit approval for production configuration changes, Rules/TTL changes, any merge to `main`, and deployments.
- [ ] Confirm and test a least-privilege Firebase Admin identity for Auth verification, the named Firestore database, and the configured Storage bucket.
- [ ] Verify the production Storage bucket, deployed Rules, Firebase Auth authorized domains, and all required TTL policies.
- [ ] Resolve the live CORS method mismatch and confirm the deployed API's exact allowed origin/methods.
- [ ] Pin/verify supported Node versions and run a clean release build using the production host install commands. Include Node 26.x or select a tested version consistently.
- [ ] Exercise the release in an isolated staging environment, including mixed-version compatibility and Rules behavior; use mocked AI providers.
- [ ] Confirm a traffic-hold/maintenance method and how to deploy the same release tree to both hosts. If exact-SHA control or a safe hold is unavailable, stop.
- [ ] Create and verify Firestore and Storage backups; record baseline revisions.

### Candidate cutover order

1. Enter the approved maintenance/traffic hold; prevent user writes while application and Rules versions differ.
2. If Render can manually deploy the release branch at exact SHA `b99912fd8855e42a9e7cbb0ec1b94f9d5e911c2f`, deploy that reviewed release tree while Auto-Deploy remains Off and confirm the deployed source. If it cannot, stop and obtain approval for a different exact-SHA promotion path; do not deploy the latest `main` commit by assumption.
3. Apply the reviewed Firestore and Storage Rules to project `gen-lang-client-0737310800`, targeting the named database and verified bucket. Configure TTL only after confirming the three fields and retention behavior. These are production changes and require separate approval.
4. Verify API liveness, CORS, and Firebase dependency readiness. The current `/api/health` is insufficient for dependency readiness; use an approved, non-AI readiness/smoke procedure.
5. Promote the matching frontend tree to Vercel production. A merge to `main` triggers Vercel's production deployment automatically; account for that trigger and verify the resulting deployment source/tree. Vercel and Render must not be left serving incompatible revisions.
6. Run approved non-destructive smoke checks. Any authenticated write/delete or production AI-generation check requires its own approved synthetic-data and cost-control plan.
7. Release the traffic hold only after the frontend, API, Rules, CORS, and dependency checks pass. Record exact deployment SHAs and outcomes.

The exact host operation for promoting the release branch was not verified. Render is connected to `main`, while Vercel production is also branch-tracked to `main`. Do not assume either host can deploy the release branch directly; establish the promotion mechanism before beginning the sequence.

## 10. Final Verdict

**BLOCKED — NOT READY FOR PRODUCTION DEPLOYMENT**

The audit was read-only. Vercel and Render safeguards remain unchanged; no production deployment, merge, push, Rules update, TTL change, environment-variable change, AI-generation call, or data operation occurred. The three existing uncommitted documentation changes were preserved. Request explicit approval before taking any production configuration or deployment action.
