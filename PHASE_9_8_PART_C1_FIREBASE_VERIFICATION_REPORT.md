# PathCraft Learning — Phase 9.8 Part C.1: Firebase Resource and Permission Verification

**Audit date:** 2026-12-15
**Scope:** Read-only verification of the configured Firebase project and production-readiness prerequisites. No Firebase, Google Cloud, billing, IAM, Rules, TTL, backup, credential, or production-data settings were changed.

## 1. Executive Summary

**Verdict: BLOCKED — Firebase production readiness is not established.**

The configured Firestore database exists and is active. The production Vercel domain is present in Firebase Authentication's authorized-domain list. However:

- The project is on the **Spark** plan. Firebase Storage says the project must upgrade to use Storage; the Cloud Storage bucket page says billing must be enabled and lists no buckets. The expected bucket's existence and configuration therefore remain **unverified**, not confirmed absent.
- The target database's TTL page lists **no policies**. The three required TTL policies are not configured.
- The target database's scheduled backups are **Disabled**. Firebase's current documentation requires Blaze for scheduled backups and managed export/import; the project's current Spark plan is a blocker.
- The deployed Firestore Rules could not be read, so they cannot be compared with the release source. Storage Rules could not be inspected because Storage is gated by the current plan.
- Authentication providers and project IAM role bindings could not be verified with the current account permissions / console responses.
- A dedicated PathCraft backend service account was not identified in the visible service-account inventory. Its IAM roles and Render credential configuration remain unverified.

Do not treat the live API health response from Part C as evidence that Firebase dependencies are ready. No user records, secret values, private keys, or Storage objects were intentionally opened for this verification.

## 2. Verified Resources and Current Configuration

| Area | Finding |
|---|---|
| Firebase project | `gen-lang-client-0737310800`; the repository's [firebase.json](./firebase.json) and Firebase Admin configuration point to this project. |
| Target Firestore database | `ai-studio-3da5d7c3-8798-443c-80b4-940c9bbf148f`; exact ID matches the repository configuration. |
| Database status / location / mode | Firebase Console listed the target database as **Active**, **asia-southeast1**, **Firestore Native API compatible**. |
| Database edition / quota | The database listing showed **Enterprise** and an **AI shared quota** designation. The database view stated that the database is subject to AI shared quota limits and referred to pay-as-you-go billing to remove those restrictions. |
| Other databases | A second named database was listed in the project. Any future operation must explicitly target the configured database above. |
| Billing plan | Firebase Console displayed **Spark (No-cost, $0/month)**. No billing upgrade was performed. |
| Expected Storage bucket | Repository configuration specifies `gen-lang-client-0737310800.firebasestorage.app`. Firebase Storage displayed “To use Storage, upgrade your project's pricing plan.” Cloud Storage displayed “You can use Cloud Storage after you enable billing”; bucket creation was disabled and the bucket table had no rows. Bucket existence, location, accessibility, and settings are **unverified**. This console state is not sufficient evidence that the bucket does not exist. |
| Firebase Authentication authorized domains | `pathcraft-learning.vercel.app` was listed as a **Custom** authorized domain. The production frontend domain is therefore authorized. No user records were opened. |
| Scheduled Firestore backups | The target database row displayed **Disabled**. The Disaster Recovery page itself remained on a loading state with repeated 404 resource errors, so no additional schedule details could be read. |

### Console access limitations

- **Firestore Rules:** The Google Cloud Console's target-database Security Rules page rendered a “Security Rules” heading but no Rules content; console requests returned 404 errors. A Firebase Console direct Rules route redirected to project overview. The deployed Rules were not obtained and were not compared.
- **Storage Rules:** The Firebase Storage page did not expose a Rules tab or bucket configuration; it presented the Spark-plan upgrade gate. No deployed Storage Rules were obtained.
- **Authentication providers:** The Sign-in providers view stated: “To manage sign-in methods, ask a project owner for the necessary permission.” Enabled providers are **unverified**.
- **IAM roles:** The project IAM page and service-account detail page did not render their main content and produced repeated 404 resource errors. Role assignments are **unverified**.
- The `gcloud` and `firebase` command-line tools were not available in the environment, so no CLI fallback was available.

## 3. Rules and Application Compatibility

The release source is configured to deploy [firestore.rules](./firestore.rules) to the named database and [storage.rules](./storage.rules) to Firebase Storage.

The inspected Firestore source has a default-deny rule and explicit collection policies. In particular, assessment-session, active-session-pointer, AI-usage and concurrency-lease documents are denied to direct clients; assessment-attempt client writes are denied. The application uses the Firebase Admin SDK on the backend, which is governed by IAM rather than Firebase client Rules. The Storage source permits an owner to access PDF files under `syllabi/{userId}/{fileName}`, applies PDF type/size checks to writes, and denies all other paths.

These are **source** behaviors only. Because the deployed Rules could not be read, no deployed-vs-release differences can be stated. A Rules drift could change client access or block intended client operations. Do not deploy the source Rules until the existing deployed versions are captured and reviewed.

The configured backend invokes Firestore transactions and CRUD/query operations, verifies Firebase ID tokens, and deletes Storage objects during roadmap cleanup. The configured bucket cannot currently be verified; Storage-dependent cleanup and any client upload behavior must not be assumed ready.

## 4. TTL Policy Verification

The Google Cloud Console TTL page was opened for the exact target database ID. Its policy table stated **“No policies to display.”**

| Collection group | Timestamp field | Current status |
|---|---|---|
| `assessmentSessions` | `expiresAt` | Not configured |
| `aiUsageDaily` | `expiresAt` | Not configured |
| `aiConcurrencyLeases` | `expiresAt` | Not configured |

No TTL policy was created or changed. Before any future configuration, review the data-retention intent and existing field values: adding a TTL policy can make already-expired documents eligible for asynchronous deletion, typically within 24 hours, and is not an immediate cleanup mechanism. Enterprise TTL deletions use billable managed-delete units and have no free usage according to the [Enterprise pricing documentation](https://cloud.google.com/firestore/enterprise/pricing). See [Enterprise TTL documentation](https://firebase.google.com/docs/firestore/enterprise/ttl).

## 5. IAM, Service Accounts, and Minimum Runtime Permissions

### Visible service-account inventory

The Service Accounts page displayed four accounts: three Gemini API-key service identities and a Firebase Admin SDK service agent. The inventory showed no keys for those accounts. No dedicated PathCraft backend service identity was identified. The project IAM role list and service-account role details did not load, so **no assigned roles are confirmed**.

The Firebase Admin SDK service agent and Gemini API-key identities should not be repurposed as the Render application identity. The Part C readiness audit also found no Render `GOOGLE_APPLICATION_CREDENTIALS` entry or Render Secret File, so ADC readiness remains unverified.

### Least-privilege recommendation for the implemented backend

Source review of [server/firebaseAdmin.ts](./server/firebaseAdmin.ts), [server.ts](./server.ts), and the assessment, AI-abuse, and roadmap-deletion services shows:

- **Firebase Auth:** The backend calls `verifyIdToken(token)` without requesting a revocation check or reading user records. Do not grant Firebase Auth user-management permissions for this call. The Firebase documentation describes normal ID-token verification separately from checking revocation: [Verify Firebase ID tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens).
- **Firestore:** The backend performs transactional document reads and queries, creates and updates documents, and deletes documents during cleanup. A narrowly defined custom data role should include the required transaction and entity permissions: `datastore.databases.get`, `datastore.entities.get`, `datastore.entities.list`, `datastore.entities.create`, `datastore.entities.update`, and `datastore.entities.delete`. Validate a custom role in an isolated environment before production use. `roles/datastore.user` is the predefined application-data role if a custom role is not practical; it is narrower than project Editor/Owner but includes additional permissions. Refer to [Cloud Firestore IAM permissions](https://firebase.google.com/docs/firestore/security/iam).
- **Cloud Storage:** The backend's server-side Storage operation is object deletion. The least-privilege permission is `storage.objects.delete`, granted only on the verified application bucket through a custom bucket-scoped role. Do not grant project-wide Storage Admin or Object Admin to the backend for this deletion call. Refer to [Cloud Storage IAM roles](https://cloud.google.com/storage/docs/access-control/iam-roles).
- **Rules, TTL administration, and backups:** These are administrative operations and are not needed by the runtime backend. Keep them on separately authorized operator identities. TTL listing/status and changes require separate Firestore index/operation permissions; backup schedule administration and export/import also require separate permissions.

For Render, prefer Workload Identity Federation only if Render supports a suitable trusted OIDC identity for this service. Otherwise, use a dedicated service account and keep its JSON credential in a protected Render Secret File, with `GOOGLE_APPLICATION_CREDENTIALS` pointing to that file. Do not put keys in source control or expose their values in logs. No identity, role, or credential was created or modified in this audit.

## 6. Backup and Export Readiness, Prerequisites, and Costs

### Current readiness

- The target database's scheduled-backup status is **Disabled**.
- The Firebase project is on **Spark**.
- Firebase's [Firestore backups documentation](https://firebase.google.com/docs/firestore/backups) requires the **Blaze** plan for scheduled backups. The [managed export/import documentation](https://firebase.google.com/docs/firestore/manage-data/export-import) also requires billing / Blaze and a Cloud Storage bucket near the database location.
- The Cloud Storage console was gated on billing, so the expected bucket and a suitable backup destination are not verified.
- No backup, export, restore, billing upgrade, or Storage operation was performed.

### Supported approaches and prerequisites

1. **Managed Firestore scheduled backups:** Configure a daily or weekly schedule for the exact named database, with a retention period of up to 14 weeks. A backup is a consistent database copy stored in the same location as its source; it includes data and index configuration but **does not include TTL policies**. Restore to a new database and validate in an isolated project before considering any production restore.
2. **Managed Firestore export to Cloud Storage:** Requires billing/Blaze, a suitable bucket near `asia-southeast1`, and the required Firestore export and Storage permissions. Export reads are billed per document, and an export is not an exact point-in-time snapshot if writes occur during the operation. For a bucket in another project, the Firestore service agent needs bucket access; Google documents default access for a bucket in the same project.
3. **Storage object backup:** Only after the application bucket exists and its location/configuration are verified, use a separate restricted destination with a non-destructive copy/transfer strategy, such as Storage Transfer Service or `gcloud storage rsync` without destination-deletion options. Verify object counts/metadata and an integrity manifest. Soft delete and Object Versioning can aid recovery but are not a substitute for an independent backup. Both retained copies/versions and transfer, operation, retrieval, and network usage can add charges.

### Cost considerations

- The Firestore Enterprise pricing page lists backup storage at **$0.000041096 per GiB-hour** and restore operations at **$0.20 per GiB**; managed deletes are billed and have no free usage. Rates and total charges depend on database size, location, retention, and current pricing. See [Firestore Enterprise pricing](https://cloud.google.com/firestore/enterprise/pricing).
- Managed exports incur one read per exported document, plus applicable Cloud Storage storage, operation, and network charges. See [Firestore export/import](https://firebase.google.com/docs/firestore/manage-data/export-import).
- Cloud Storage pricing varies by location and storage class and includes storage, data processing/operations, and network charges. Noncurrent and soft-deleted objects are also billed as stored data. See [Cloud Storage pricing](https://cloud.google.com/storage/pricing), [soft delete](https://cloud.google.com/storage/docs/soft-delete), and [Object Versioning](https://cloud.google.com/storage/docs/object-versioning).

The project must not be moved to Blaze or otherwise have billing enabled without separate explicit approval.

## 7. Required Follow-up and Exact Manual Steps

These steps are recommendations only; none was performed:

1. **Have a project owner review billing eligibility.** In Firebase Console, confirm the project's current plan and decide separately whether to authorize Blaze/pay-as-you-go. Do not click Upgrade as part of this read-only audit.
2. **Verify Firestore Rules.** In Google Cloud Console, open Firestore, select database `ai-studio-3da5d7c3-8798-443c-80b4-940c9bbf148f`, open **Security → Security Rules**, and obtain the deployed Rules/revision. Compare it with the release [firestore.rules](./firestore.rules) and record differences without deploying.
3. **Verify Storage.** After billing eligibility is resolved with explicit approval, open Firebase Console → **Storage**. Confirm that `gen-lang-client-0737310800.firebasestorage.app` exists, record its location and access/configuration, then open **Rules** and compare with [storage.rules](./storage.rules). If the bucket is absent, decide separately whether and how to create it; do not assume the expected name or region.
4. **Verify Authentication.** In Firebase Console → **Authentication → Sign-in method**, have a project owner record enabled providers. In **Authentication → Settings → Authorized domains**, confirm the already-visible `pathcraft-learning.vercel.app` domain remains present. Do not open the Users tab.
5. **Verify IAM and Render credentials.** In Google Cloud Console → **IAM & Admin → Service Accounts**, identify or separately approve a dedicated backend identity. In **IAM**, inspect its effective role assignments and confirm the minimum Firestore and bucket-scoped Storage permissions above. In Render's service settings, verify whether a supported federated identity or protected Secret File and `GOOGLE_APPLICATION_CREDENTIALS` are configured; record variable/file presence only, never values.
6. **Verify/plan TTL.** In Google Cloud Console → Firestore → the exact target database → **Time-to-live (TTL)**, review existing policies and status. If separately approved, configure the three required collection-group/field pairs only after reviewing retention and expired records; allow for asynchronous deletion and managed-delete costs.
7. **Establish backups only after billing and destination approval.** In Google Cloud Console → Firestore → the exact target database → **Disaster Recovery**, verify the schedule. After explicit approval, choose a daily/weekly schedule and retention, or use a reviewed managed export to a restricted bucket. Validate any backup in a non-production environment. Plan a separate non-destructive Storage copy if a Storage bucket is in use.

## 8. Final Readiness Verdict

**BLOCKED — NOT READY FOR PRODUCTION CONFIGURATION OR DEPLOYMENT.**

Verified: the exact Firestore database is active in `asia-southeast1`, Enterprise edition, Native API compatible; the production Vercel domain is authorized; the target TTL list is empty; scheduled backups are disabled; the project is on Spark; and the visible service-account inventory contains no dedicated PathCraft backend identity.

Unresolved: deployed Firestore Rules, Storage bucket existence/location/accessibility and deployed Storage Rules, enabled Auth providers, IAM role assignments, Render ADC credential readiness, and a billing-eligible backup destination. The existing uncommitted documentation changes and the Part C readiness report were preserved. This report is a new uncommitted file and is not part of release commit `b99912fd8855e42a9e7cbb0ec1b94f9d5e911c2f`.

No production changes were made. Stop here and obtain explicit approval before any billing, IAM, credential, Rules, TTL, backup, data, or deployment action.
