# Phase 9.7 — UI/UX and Responsive Audit

- **Status:** Local audit and focused fixes complete; production deployment and real-user validation remain pending.
- **Boundary:** Work was tested with synthetic accounts and local Firebase emulators. No production API, AI provider, production account, commit, push, or deployment was used. Phase 9.8 has not started.

## Summary

The audit covered the public landing page, authentication layouts, the learner dashboard and roadmap/lesson/Tutor/profile routes, guarded navigation, and administrator pages. It identified a narrow-width grid overflow and a first-time AI Tutor conversation lookup denied by Firestore Rules. Both issues were corrected and verified.

## Changes

- Removed the fixed 320 px root minimum and added responsive landing/auth header behavior below 320 px. At ultra-narrow widths, landing theme controls remain reachable in the expanded mobile navigation.
- Set the landing learning-mode grid to one explicit base column (`grid-cols-1`), preserving its two-column desktop layout. This fixes an intrinsic grid-track overflow measured at 195 CSS px.
- Added an opt-in development-only client path to the local Auth, Firestore, and Storage emulators. The `VITE_USE_FIREBASE_EMULATORS` flag is ignored in production builds; the Express API is not redirected by this flag.
- Fixed first-time Tutor conversation lookup Rules. The owner may read a missing deterministic `conv_<uid>_...` ID so the client can create it; existing document ownership, writes, and active-roadmap checks remain enforced.
- Added a Rules regression test proving that the caller can check their own missing Tutor ID but cannot check another user's ID.

## Browser coverage

| Area | Coverage | Result |
|---|---|---|
| Landing and authentication | 320, 312, 260, and 195 CSS px | No horizontal document overflow; authentication theme controls remained available. |
| Landing mobile navigation | 312, 260, and 195 CSS px | Navigation opened and all three theme choices were visible. |
| Learner dashboard, roadmap detail, lesson, Tutor, and profile | 320 and 195 CSS px; also 1280 CSS px for primary flows | Routes rendered without horizontal overflow. Seeded lesson content loaded from the emulator. |
| Roadmap library controls | Synthetic learner at desktop width | Skill/Academic/All filters and Grid/List display controls responded and retained selected state. |
| Assessment route | Synthetic learner with two incomplete subtopics | The expected completion gate appeared; assessment generation/grading was not exercised. |
| Learner/admin authorization | Synthetic learner and synthetic verified admin | Learner access to `/admin` was rejected with the admin-access page; the authorized synthetic admin reached the overview. |
| Admin overview, users, templates, topics, resources, and reports | 1280 and 320 CSS px | All routes rendered without horizontal overflow; no destructive admin action was confirmed. |
| AI Tutor request | Synthetic learner; `/api/ai/assistant` fulfilled by a local Playwright mock | The UI rendered the synthetic response. No external API or provider was contacted. |

The earlier roadmap-filter click timeout did not reproduce: category filters and the list-view control worked under a stable viewport.

Screenshot evidence is in [`docs/phase-9-7/screenshots/`](./docs/phase-9-7/screenshots/), including the narrow landing and login captures [`landing-after-195x760.png`](./docs/phase-9-7/screenshots/landing-after-195x760.png) and [`login-after-195x760.png`](./docs/phase-9-7/screenshots/login-after-195x760.png).

## Automated verification

| Check | Result |
|---|---|
| `npm test` | Passed **75 tests**: 13 utility, 6 assessment, 11 Firestore Rules, 36 server security, 7 deletion, and 2 Storage tests. |
| `npm run lint` | Passed. |
| `npm run lint:rules` | Passed. |
| `npm run build` | Passed. |
| `npm run build -- --configLoader native --manifest` | Passed. |
| `git diff --check` | Passed; Git emitted only line-ending normalization warnings. |

The Storage emulator emitted a Java `Unsafe` deprecation warning under the installed Android Studio runtime; both Storage tests passed.

## Limitations and remaining release gates

- The assessment page was verified at its expected prerequisite gate; completing subtopics, generating an assessment, and grading were outside this browser pass. Those API flows were not sent to a real backend.
- Tutor success used a synthetic response. Emulator coverage does not establish production Firebase Rules, provider health, host configuration, or real-device performance.
- Remote CI, production Firebase/hosting configuration review, coordinated deployment, and post-deployment smoke checks remain pending as described in the README release checklist.
- No commit or push was performed; the Phase 9.1–9.6 worktree changes remain uncommitted.
