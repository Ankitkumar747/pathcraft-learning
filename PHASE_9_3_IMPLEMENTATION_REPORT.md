# Phase 9.3 — SSRF and AI Abuse Controls

- **Date:** 2026-12-15
- **Repository baseline:** `f4e6ce5` on `main`
- **Status:** Implemented and verified locally; awaiting review. No production data was changed, no deployment or commit was performed, and nothing was pushed.

## Summary

Phase 9.3 adds server-side protection around AI generation and outbound resource checks while preserving the Phase 9.2 assessment flow. The Phase 9.2 work was already present in the working tree and was preserved; its issue statuses were not changed.

- Resource recommendations are checked by a dedicated URL verifier. It accepts only HTTP(S) on standard ports, rejects non-public or mixed DNS answers, pins each connection to a validated IP address, and revalidates every redirect. DNS, connection, total time, redirects, response handling, and per-process concurrency are bounded.
- AI abuse controls use Firestore transactions for per-user/per-endpoint request windows, an application-wide request window, per-user and global daily weighted budgets, and expiring per-user/global concurrency leases. Controls fail closed if Firestore is unavailable.
- Requests are authenticated before JSON parsing. Endpoint schemas reject extra or malformed fields, syllabus PDFs are limited to 10 MiB and checked for canonical base64, MIME type, and `%PDF-` signature, and non-PDF API bodies are limited to 1 MiB.
- Gemini calls have a configurable timeout and bounded transient retries. Daily units are reserved up front using the maximum retry count; provider failures do not refund units, while concurrency leases are released when work completes.
- The AI Tutor now receives roadmap/topic IDs and bounded conversation history. The server verifies ownership and loads learning context from Firestore; client-submitted learning content is not trusted. Valid subtopics outside the first ten remain selectable, while prompt context remains bounded.
- Resource results distinguish reachability from educational quality. Unsafe or invalid destinations are not returned as clickable URLs.
- Firestore Rules deny client reads and writes to `aiUsageDaily` and `aiConcurrencyLeases`.

## Configuration and operational requirements

Defaults, supported ranges, and operational notes are documented in [`README.md`](./README.md); copy the settings from [`.env.example`](./.env.example) when configuring an environment.

The default user request windows are 5 roadmap, 3 syllabus, 15 topic-content, 10 resource, 5 assessment-generation, and 30 Tutor requests per ten minutes. The application-wide limit is 300 requests per ten minutes. Daily weighted usage defaults to 100 units per user and 20,000 globally; endpoint base weights are 6, 12, 4, 3, 6, and 1 respectively. With two retries, the reserved daily cost is three times the base weight. These are relative control units, not dollars or a provider billing estimate. Defaults also allow two concurrent AI requests per user and 20 globally.

The missing/invalid-token limiter defaults to 120 requests per minute per process. Resource verification defaults to an 8-request concurrency gate per API process. Both are process-local; their aggregate capacity increases with the number of API replicas. Use hosting-level ingress rate controls and outbound network egress restrictions as additional defenses.

Before production rollout:

1. Set `CORS_ORIGINS` to the exact HTTPS frontend origin(s); production startup rejects missing or insecure origins.
2. Configure Firestore TTL policies for `expiresAt` on `aiUsageDaily` and `aiConcurrencyLeases`. TTL cleanup is asynchronous. Expired leases are ignored transactionally even before cleanup.
3. Review and deploy the backend and Firestore Rules together. Keep `aiUsageDaily`, `aiConcurrencyLeases`, assessment sessions, and answer keys server-only.
4. Configure Firebase Admin credentials with least privilege, then monitor Gemini usage/billing, Firestore usage, and structured API rejection/provider-failure logs.
5. Apply host-level network egress restrictions. URL validation is defense in depth, not a replacement for egress policy.

## Verification

All commands completed successfully:

| Command | Result |
|---|---|
| `npm test` | Passed 48 tests: 5 utility, 4 assessment-service, 5 Firestore Rules, and 34 security/API tests. |
| `npm run lint` | Passed TypeScript check. |
| `npm run lint:rules` | Passed. |
| `npm run build` | Passed. |
| `git diff --check` | Passed; Git emitted only working-tree LF/CRLF normalization warnings. |
| `npm audit --omit=dev --json` | 0 production dependency vulnerabilities. |
| `npm audit --json` | 15 vulnerable package entries: 14 moderate, 1 high, 0 critical; findings are in the development-tool dependency graph. |

The emulator tests use `demo-pathcraft`, mocked Gemini/DNS/outbound HTTP, and never connect to production or make real external resource requests. Security coverage includes invalid credentials and inputs, PDF boundaries, Tutor ownership/context, provider-safe errors, quota and concurrency enforcement across simulated service instances, retry budgeting, URL/IP parsing, DNS pinning, redirect revalidation, timeout, cancellation, and Firestore Rules denial. The Firebase CLI emitted its existing notice that a future `firebase-tools@16` will require Java 25; the current Firebase CLI 15 emulator test run passed with Java 21.

The Vite build retains the existing `__dirname` config-loader compatibility warning and large JavaScript chunk warning; neither prevented the build.

## Dependency advisory classification

At the time of the audit, the production-only graph was clean. The full audit found 15 vulnerable package entries in the development tree rooted at `firebase-tools@15.40.0`. `npm ls` confirmed the installed versions and paths. The moderate entries are:

| Package | Installed version | Finding / advisory |
|---|---:|---|
| `firebase-tools` | 15.40.0 | Moderate transitive advisory chain; npm's suggested complete fix downgrades the CLI to 14.23.0 (major change). |
| `@google-cloud/pubsub` | 5.3.1 | Inherits the OpenTelemetry finding below. |
| `@opentelemetry/core` | 1.30.1 | [GHSA-8988-4f7v-96qf](https://github.com/advisories/GHSA-8988-4f7v-96qf), unbounded W3C baggage allocation. |
| `archiver` | 7.0.1 | Inherits vulnerable archive utility/ZIP dependencies. |
| `archiver-utils` | 5.0.2 | Inherits the vulnerable glob dependency. |
| `exegesis` | 4.3.0 | Inherits the vulnerable glob dependency. |
| `gaxios` | 6.7.1 | Inherits the vulnerable uuid dependency. |
| `glob` | 10.5.0 | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), cancellation bypass; [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), absolute-ignore handling. |
| `google-gax` | 5.0.8 | Inherits the vulnerable rimraf/glob path. |
| `minimatch` | 9.0.9 | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), glob-parts amplification; [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4), escape-output mismatch. |
| `re2` | 1.24.1 | [GHSA-ff84-5f28-78qj](https://github.com/advisories/GHSA-ff84-5f28-78qj), [GHSA-6hxr-mr5r-9836](https://github.com/advisories/GHSA-6hxr-mr5r-9836), [GHSA-j4r3-hg7j-8chg](https://github.com/advisories/GHSA-j4r3-hg7j-8chg), and [GHSA-8hcv-x26h-mcgp](https://github.com/advisories/GHSA-8hcv-x26h-mcgp): native memory/process failure and disclosure cases. |
| `rimraf` | 5.0.10 | Inherits the vulnerable glob dependency. |
| `uuid` | 9.0.1 | [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq), missing buffer bounds check. |
| `zip-stream` | 6.0.1 | Inherits the vulnerable archive utility dependency. |

The high finding is `tar@7.5.24`, used by the Firebase CLI and its optional native dependency tree. npm reports 22 node-tar advisories: GHSA-25mm-r35j-6hgm, GHSA-mhqm-9wj8-w7r4, GHSA-jmj2-9c5q-vw73, GHSA-hqgx-p3r3-2cfg, GHSA-gvrf-jx37-rjv5, GHSA-6wwr-g865-f46r, GHSA-4pf9-5fpx-xmr6, GHSA-3wwj-8j6r-q339, GHSA-98v3-7xjr-fg83, GHSA-wpwg-r92p-fjjh, GHSA-rgjp-p5j7-w36x, GHSA-qv2w-fc3h-pm27, GHSA-p96f-8xj2-g85p, GHSA-mpg7-vg3p-wc3m, GHSA-ffhw-4r4q-5cwv, GHSA-7c32-79xj-j3jp, GHSA-72fp-85cc-g945, GHSA-xm6h-2993-3ch9, GHSA-9hmx-4f52-v64x, GHSA-9239-v992-p74f, GHSA-5qxq-cgm8-6j7r, and GHSA-343g-5v7x-x325. These concern archive extraction/path containment, parsing, and resource exhaustion.

No forced Firebase CLI downgrade, broad audit fix, or out-of-range dependency override was applied. The current CLI and its `node-gyp` path require `tar` 7.x, while the reported tar advisory ranges require at least 8.0.2 for a clean version; forcing that major version across the existing ranges needs compatibility testing. npm also recommends a major Firebase CLI downgrade to 14.23.0 for several moderate transitive findings. The production-only audit is clean; development-tooling advisories remain tracked for a compatible CLI/toolchain update and emulator revalidation.

## Files and scope

Phase 9.3 changes include the server security configuration/services and tests, `server.ts`, Firestore Rules and Rules tests, API client/Tutor/resource UI updates, `.env.example`, `README.md`, and the issue tracker. The package manifest and lockfile contain the narrowly scoped `firebase` SDK and `ipaddr.js` updates plus the security test script. No production database, real Gemini API, deployment, commit, or push was used.
