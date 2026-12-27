# PathCraft Learning

PathCraft Learning is a personalized learning platform for skill roadmaps and academic syllabi. Learners can create structured roadmaps, study topic lessons, take server-graded assessments, review weak concepts, and receive contextual AI Tutor assistance.

## Project objectives

- Turn learning goals and academic syllabi into structured, sequential learning paths.
- Preserve topic prerequisites and server-authoritative learning progression.
- Provide secure assessments with private answer keys and atomic attempt/progression updates.
- Keep learner data owner-scoped across Firebase Authentication, Firestore, and Storage.
- Provide responsive learner and administrator workspaces.

## Key features

- Skill and syllabus-based roadmap creation.
- Bundled roadmap templates and roadmap library filtering.
- Topic and subtopic lessons with resources and exercises.
- Server-authoritative assessments, attempt history, results, weak concepts, and revision resources.
- Sequential topic unlocking and roadmap completion.
- Optional skipping of prerequisite topics, with skipped status kept separate from completion and assessment scores.
- Context-aware AI Tutor conversations.
- Learner profile, roadmap deletion, and syllabus PDF handling.
- Verified-administrator overview and catalog management.

## Technology stack

- React 19 and React Router
- TypeScript and Vite
- Tailwind CSS and Lucide icons
- Node.js and Express
- Firebase Authentication, Cloud Firestore, and Firebase Storage
- Firebase Admin SDK
- Google Gemini API
- Vercel frontend hosting and Render API hosting

## Application architecture

The React frontend communicates with Firebase for authenticated user data and with the Express API for AI generation, resource verification, assessments, Tutor context, and roadmap deletion. Assessment answer keys and active sessions remain server-only. The Express API verifies Firebase ID tokens and performs trusted grading and progression transactions. Firestore and Storage Rules provide owner and verified-admin enforcement outside the API.

## Run Locally

**Prerequisites:** Node.js 20.19+, 22.12+, or 24+. Running the Firestore emulator tests also
requires Java 21.


1. Install dependencies:
   `npm install`
2. Use [.env.example](./.env.example) as a reference and set `GEMINI_API_KEY` in `.env.local`.
3. Configure Firebase Admin SDK Application Default Credentials for the server. Locally, set
   `GOOGLE_APPLICATION_CREDENTIALS` to the path of a service-account JSON file with Firestore
   access. Do not commit the file or its contents. Google-hosted environments can use their
   platform's Application Default Credentials instead.
4. Run the app:
   `npm run dev`

### Isolated browser UI testing

The client can be explicitly pointed at local Auth, Firestore, and Storage emulators during Vite
development. Start them with
`firebase emulators:start --config firebase.test.json --project demo-pathcraft --only auth,firestore,storage`,
then run Vite with `VITE_USE_FIREBASE_EMULATORS=true` (for example, in PowerShell:
`$env:VITE_USE_FIREBASE_EMULATORS='true'; npx vite --host 127.0.0.1`). This uses the demo project
and Firestore's default emulator database; the flag is ignored in production builds. The flag only
redirects client Firebase SDKs. It does not configure the Express API, so mock `/api/**` requests
or separately configure a test API before exercising server-backed flows.

## Deploy to Vercel and Render

The Vite frontend can run on Vercel, but the Express API in `server.ts` must also
run on a Node.js host such as Render.

1. Push the project to a GitHub repository. Do not commit `.env.local` or any
   Gemini API key.
2. Create a Render Web Service from the repository. Use `npm install && npm run
   build` as the build command and `npm run start` as the start command.
3. Add these environment variables to Render:
   - `GEMINI_API_KEY`: your server-side Gemini API key.
   - `GOOGLE_APPLICATION_CREDENTIALS`: the path to a Render Secret File containing the Firebase
     service-account JSON (for example, `/etc/secrets/<filename>`). Grant that account only the
     Firestore permissions the API requires; never commit the credential file.
   - `CORS_ORIGINS`: comma-separated exact origins allowed to call the API, for
     example `https://your-project.vercel.app`.
4. Create a Vercel project from the same repository. Select Vite, use
   `npm run build` as the build command, and `dist` as the output directory.
5. Add `VITE_API_BASE_URL` to Vercel, set to the Render service URL (for example
   `https://your-api.onrender.com`), then redeploy.
6. In Firebase Authentication settings, add the Vercel domain to Authorized
   domains.

### Release and rollback checklist

Before a production release:

- Use the same reviewed revision for Vercel and the Render API. Run `npm ci`,
  `npm run lint`, `npm run lint:rules`, `npm test`, and `npm run build`; the
  emulator suite needs Java 21.
- Configure a supported Node.js version on both hosts. Vite requires Node
  20.19+, 22.12+, or 24+.
- On Render, set `GEMINI_API_KEY`, `GOOGLE_APPLICATION_CREDENTIALS`, and
  `CORS_ORIGINS`. The service identity must access the configured named
  Firestore database and Storage bucket. Do not copy secret values into build
  logs, tickets, or reports.
- On Vercel, set `VITE_API_BASE_URL` to the Render API origin. Set
  `CORS_ORIGINS` to the exact HTTPS Vercel origin(s), without paths or trailing
  slashes. The server requires this setting in production.
- Confirm the Firebase project, named database, Storage bucket, Firebase Auth
  authorized domains, and production Rules target before applying any Rules.
  Configure TTL on `assessmentSessions.expiresAt`, `aiUsageDaily.expiresAt`,
  and `aiConcurrencyLeases.expiresAt`; TTL deletion is asynchronous.
- Deploy the API, tightened Firestore/Storage Rules, and frontend as a
  coordinated release. The assessment session and Rules changes have not been
  proven compatible with older client/API versions during a rolling upgrade.
- Verify `GET /api/health`, then exercise sign-in, a small AI request, assessment
  save/grade/restore, roadmap deletion, and owner-scoped PDF upload/read/delete.
  `/api/health` is a liveness response, not a Firebase dependency check. Review
  host logs and provider/Firestore usage after release.

For rollback, restore a known-good frontend and API revision only as a
compatible pair. Do not automatically restore older Firestore Rules: doing so
may re-enable client writes that the current Rules intentionally deny. Treat
Rules and persisted assessment/session data as forward-compatible migrations;
review the exact Rules diff and take an appropriate data backup before release.
The new Rules do not revoke legacy assessment records or download-token URLs.

The server verifies Firebase ID tokens with the Admin SDK and uses the named Firestore database
configured by the app. It stores private assessment answer keys and active sessions server-side;
assessment grading, attempt recording, topic completion/unlocking, and roadmap progress updates
are committed together. Configure a Firestore TTL policy on the `assessmentSessions` collection's
`expiresAt` field: active sessions expire after 7 days and graded session records are retained for
30 days for safe submission retries.

Deploy reviewed Firestore and Storage Rules from the production Firebase configuration with
`firebase deploy --only firestore:rules,storage`. This command is documentation only; review the
current Rules and backend changes and follow the coordinated release checklist before deployment.

New syllabus PDFs are stored at `syllabi/{uid}/{roadmapId}.pdf`; the roadmap stores that owner-scoped
path rather than a download-token URL. Storage Rules constrain reads and writes to the matching
owner and enforce the 10 MB limit and PDF content type. These metadata checks do not replace the
server's PDF validation. Existing `syllabusStorageUrl` values and their bearer tokens are not
revoked by deploying the new Rules. Roadmap deletion removes an identifiable legacy object when it
belongs to the configured bucket and owner, but does not perform a global token revocation.

## Tests

Run `npm test` to execute utility, assessment-service, Firestore Rules, server security, roadmap
deletion, and Storage Rules tests in isolated `demo-pathcraft` emulator runs. The tests require Java
and never connect to production. The
test-only [firebase.test.json](./firebase.test.json) binds the rules to the emulator's default
database, while [firebase.json](./firebase.json) binds the production rules to the app's named
database. The current Firestore emulator does not support multiple databases, so tests use the
isolated default emulator database rather than creating a named emulator database with implicit
rules. The backend tests also use the emulator's default database; production server code selects
the configured named database.

The [CI workflow](./.github/workflows/ci.yml) runs the type check, Rules lint, emulator-backed test
suite, and production build on pushes and pull requests using Node.js 22 and Java 21. It needs no
repository secrets and does not deploy.

For local development, leave `VITE_API_BASE_URL` unset so the app uses the
same-origin API routes provided by `npm run dev`.

## Phase 9.3 AI service controls

The server validates the security-related integer settings (`AI_*`, `UNAUTH_API_RATE_PER_MIN`,
`GEMINI_TIMEOUT_MS`, `GEMINI_MAX_RETRIES`, and `RESOURCE_VERIFY_*`) at startup and fails fast when
a value is outside its supported range. The defaults below are configurable; rate windows are
fixed at ten minutes for authenticated AI requests. Endpoint rates are per authenticated user, and
the separate global rate and daily budget apply across API instances through Firestore.

| Setting | Default | Allowed range | Purpose |
|---|---:|---:|---|
| `CORS_ORIGINS` | Unset in development | Comma-separated exact HTTP(S) origins; HTTPS required in production | Browser origins allowed to call the API. Required in production; wildcards are not accepted. |
| `UNAUTH_API_RATE_PER_MIN` | 120 | 1–100,000 | Missing/invalid-token request cap per process per minute. This is not distributed and does not use forwarded IP headers. |
| `AI_RATE_SKILL_ROADMAP_PER_10M` | 5 | 1–1,000 | Per-user roadmap-generation requests per 10 minutes; 6 base usage units each. |
| `AI_RATE_SYLLABUS_PER_10M` | 3 | 1–1,000 | Per-user syllabus extraction requests per 10 minutes; 12 base units each. |
| `AI_RATE_TOPIC_CONTENT_PER_10M` | 15 | 1–1,000 | Per-user topic-content requests per 10 minutes; 4 base units each. |
| `AI_RATE_TOPIC_RESOURCES_PER_10M` | 10 | 1–1,000 | Per-user resource recommendation requests per 10 minutes; 3 base units each. |
| `AI_RATE_ASSESSMENT_PER_10M` | 5 | 1–1,000 | Per-user assessment-generation requests per 10 minutes; 6 base units each. |
| `AI_RATE_TUTOR_PER_10M` | 30 | 1–1,000 | Per-user AI Tutor requests per 10 minutes; 1 base unit each. |
| `AI_GLOBAL_RATE_PER_10M` | 300 | 1–100,000 | Global authenticated AI request cap per 10 minutes, shared across instances. |
| `AI_USER_DAILY_UNITS` | 1000 | 1–1,000,000 | Daily weighted AI usage cap per user. |
| `AI_GLOBAL_DAILY_UNITS` | 20,000 | 1–1,000,000,000 | Daily weighted AI usage cap for the application. |
| `AI_USER_CONCURRENCY` | 2 | 1–20 | Maximum in-flight AI generations per user. |
| `AI_GLOBAL_CONCURRENCY` | 20 | 1–1,000 | Maximum in-flight AI generations across instances. |
| `AI_USAGE_RETENTION_DAYS` | 30 | 7–365 | Retention window used for daily usage records. |
| `GEMINI_TIMEOUT_MS` | 45,000 | 1,000–120,000 | Timeout for each Gemini attempt. |
| `GEMINI_MAX_RETRIES` | 2 | 0–3 | Retry count for transient provider errors; total attempts are retries plus one. |
| `RESOURCE_VERIFY_TIMEOUT_MS` | 5,000 | 250–30,000 | Total time budget for a URL check, including DNS and redirects. |
| `RESOURCE_VERIFY_CONNECT_TIMEOUT_MS` | 2,000 | 100–`RESOURCE_VERIFY_TIMEOUT_MS` | Per-connection timeout. |
| `RESOURCE_VERIFY_MAX_REDIRECTS` | 3 | 0–5 | Maximum manually revalidated redirects. |
| `RESOURCE_VERIFY_MAX_RESPONSE_BYTES` | 65,536 | 1,024–1,048,576 | Maximum response bytes observed by the checker. The GET fallback sends `Range: bytes=0-0` and destroys the response after headers. |
| `RESOURCE_VERIFY_CONCURRENCY` | 8 | 1–64 | Concurrent outbound URL checks per API process. |

Daily usage units are relative budget weights, **not dollars or a direct Gemini billing estimate**.
The server reserves each endpoint's base units multiplied by the configured maximum Gemini attempts
before calling the provider, so retries cannot bypass a daily cap. Reserved daily units are not
refunded when a provider request fails; concurrency leases are released when work completes.
Assessment restore, progress saving, and grading do not consume AI-generation quotas. The Firestore
collections `aiUsageDaily` and `aiConcurrencyLeases` are server-only under the Rules. Configure
Firestore TTL policies on each collection's `expiresAt` field; cleanup is asynchronous, and expired
leases are also ignored transactionally even before TTL deletes their documents.

For production, set `CORS_ORIGINS` to the exact HTTPS frontend origin(s); wildcard origins and HTTP
origins are rejected in production. The anonymous limiter and URL-check concurrency gate are
process-local, so their effective aggregate limits multiply with API replicas. Use hosting-level
ingress rate controls and network egress restrictions as additional safeguards. URL checks reject
non-public destinations, resolve and pin outbound IPs, and revalidate each redirect, but a
reachable URL is not a claim about the resource's educational accuracy or safety. Monitor Gemini
provider usage/billing and Firestore usage in their respective consoles; structured server logs
report rate/quota rejections and provider failures without logging prompts or user IDs.

## Generated-content cache

Generated skill roadmaps without a custom learning goal and topic/subtopic
lessons are cached in Firestore for reuse by signed-in learners. Roadmaps with
a custom goal and syllabus extraction results are cached privately to the
account that generated them. Cache records are immutable to learners and use
versioned keys so a prompt update can trigger fresh generation.
Study lessons use basic English; saved lessons refresh when their content version is old.
Publish the updated [firestore.rules](./firestore.rules) in Firebase Console to
enable cache reads and writes in production. Shared cache records have no owner;
private cache records can only be created by their owner.
