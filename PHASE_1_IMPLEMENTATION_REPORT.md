# PathCraft Learning — Phase 1 Implementation Report

## Status summary

Phase 1 foundation work is implemented. Shared learner navigation, account access, workspace-specific logo navigation, theme selection, semantic button colors, and return-route handling were updated without redesigning individual learner or administrator pages.

| Requirement area | Status | Notes |
|---|---|---|
| Independent learner/admin layouts | Completed | `DashboardLayout` and `AdminLayout` remain separate. Admin layout and page navigation were not redesigned. |
| Four-item learner primary navigation | Completed | Dashboard, My Roadmaps, Create Roadmap, AI Tutor, in the requested order. |
| Profile access through account menu | Completed | Profile route remains; account menu provides one My Profile entry and logout. |
| Role-safe logo navigation | Completed | Learner and admin layouts explicitly supply their destinations; public/auth logos continue to use `/`. |
| Theme options and persistence | Completed in code | Light, Dark, System use the existing `pathcraft-theme` localStorage key; System follows OS preference changes. Runtime preference switching was not tested with an authenticated learner session. |
| Semantic color overrides | Completed | Removed broad global selectors that converted selected success/warning colors into primary indigo. Shared primary `Button` now uses theme tokens. |
| Navbar and route context | Completed | Desktop collapse control is in the navbar, mobile navigation remains there, and duplicate Dashboard breadcrumb labels were removed from Create Roadmap/Profile. |
| Dedicated AI Tutor reopen | Completed | Closing the drawer on `/assistant` leaves a floating Open AI Tutor control. |
| Dashboard/page layouts | Preserved | No page redesign or dashboard data/progress changes. |
| Browser verification of protected learner/admin shell | Partially verified | No isolated authorized test account was available; protected shell interactions were not exercised in a live authenticated session. |

## Summary of changes

- The learner sidebar now has exactly four primary destinations: Dashboard (`LayoutDashboard`), My Roadmaps (`Map`), Create Roadmap (`CirclePlus`), and AI Tutor (`Sparkles`). Profile is no longer a primary navigation item.
- Expanded learner sidebar width is 256px; collapsed width remains 68px. The desktop collapse/expand action is available in the global navbar. The mobile drawer and its close/backdrop controls remain intact.
- Current Learning remains route-contextual for topic/subtopic learning pages. Its existing progress calculation, state icons, subtopic sequence, and navigation handlers were not changed.
- Added `LearnerAccountMenu` for avatar/name/email, My Profile, and Log out. It supports collapsed and mobile layouts, click-outside dismissal, Escape-to-close/focus restore, arrow/Home/End item navigation, and close-on-navigation.
- Added `AppearanceControl` with Light, Dark, and System choices. System follows `prefers-color-scheme`; the stored preference remains in the existing `pathcraft-theme` key. The learner layout no longer shows a duplicate theme toggle.
- `BrandHomeLink` now receives an explicit `to` destination from its parent: `/dashboard` for learners and `/admin` for administrators. Public/auth branding remains linked to `/`. It prevents redundant navigation when already at the target without query/hash.
- Protected-route redirects now preserve pathname, query, and hash. Login return targets are validated as safe internal paths; normal learner login will not be redirected into `/admin`. Admin login preserves authorized `/admin` return URLs, including query/hash.
- Route breadcrumbs no longer repeat the visible Dashboard label beside a Back to Dashboard button on Create Roadmap and Profile.
- Removed broad CSS selectors that overrode semantic emerald/green/amber button colors. Shared primary buttons use `--app-primary` and `--app-primary-hover`.
- The dedicated AI Tutor page now retains a floating reopen action when its drawer is closed. Existing conversation handling, context, persistence, drawer dimensions, and assessment restrictions remain unchanged.
- Added this report and a status note to `PATHCRAFT_VISUAL_CONTEXT.md`; that document contains a pre-Phase 1 baseline and should be read with this report.

## Files changed

### Application source

- `src/components/AppearanceControl.tsx` — new Light/Dark/System controls.
- `src/components/LearnerAccountMenu.tsx` — new accessible learner account menu.
- `src/components/AIAssistantWidget.tsx` — reopen button on the dedicated assistant route when the drawer is closed.
- `src/components/BrandHomeLink.tsx` — explicit parent-provided destination, same-page navigation guard retained.
- `src/components/PagePrimitives.tsx` — theme-token primary button variant.
- `src/context/ThemeContext.tsx` — System preference, OS change listener, and preference persistence.
- `src/index.css` — removed broad primary-color overrides for semantic button colors.
- `src/layouts/DashboardLayout.tsx` — learner navigation order, sidebar width/collapse control placement, appearance/account controls, and active states.
- `src/layouts/AdminLayout.tsx` — explicit `/admin` brand destination only.
- `src/pages/LoginPage.tsx` — safe learner return-route handling.
- `src/pages/AdminLoginPage.tsx` — safe authorized admin return-route handling.
- `src/routes/ProtectedRoute.tsx` — preserve full internal return URL including search/hash.
- `src/utils/routeNavigation.ts` — safe return-path helpers and breadcrumb de-duplication.

### Documentation

- `PATHCRAFT_VISUAL_CONTEXT.md` — marked as a pre-Phase 1 visual baseline and linked to this report.
- `PHASE_1_IMPLEMENTATION_REPORT.md` — this report.

## Components reused or added

**Reused:** `DashboardLayout`, `AdminLayout`, `GlobalNavbar`, `BrandHomeLink`, `ThemeContext`, `ThemeToggle` on non-learner shells, `PagePrimitives`, `AIAssistantWidget`, and the existing profile route.

**Added:** `AppearanceControl` and `LearnerAccountMenu`. No new route, account-settings page, dependency, or backend component was introduced.

## Navigation and account behavior

- `/dashboard` is the learner logo destination independent of administrator permission. `/admin` is supplied by the administrator layout. Public/authentication logos continue to target `/`.
- Roadmap, topic, subtopic, and assessment routes activate My Roadmaps. Creation routes activate Create Roadmap. `/assistant` activates AI Tutor. `/profile` highlights the account trigger instead of a primary navigation item.
- My Profile closes the account menu and navigates to the existing `/profile` route. Log out retains the existing Firebase logout operation and `/login` destination.
- The dedicated AI Tutor remains a separate route; its navbar action is not duplicated on that route. On learning pages, the contextual drawer continues to receive the active learning context.
- No Firebase configuration, auth authorization rule, Firestore schema, Security Rule, user record, assessment flow, or progress logic was changed.

## Testing and verification

### Completed

- `npm run lint` — passed (`tsc --noEmit`).
- `npm run build` — passed. Vite emitted existing warnings about `__dirname` with the native config loader and a minified JavaScript chunk over 500 kB.
- `git diff --check` — passed.
- Local server readiness check — HTTP 200 on port 3000.
- Production preview readiness check — HTTP 200 on port 4173.
- Browser viewport check on the public landing page at 1440×900, 1366×768, 1024×768, 768×1024, and 390×844 — no document horizontal overflow at any tested size. Hero grid changed from one column below the large breakpoint to 12 columns at/above it.
- A transient public landing capture was viewed in browser tooling. No screenshot file was saved to the repository.

### Not run / not verified

- No application test script is defined in `package.json`; `npm test` is unavailable. The standalone Firestore rules test was not run because this change does not touch Firestore rules and no emulator test command is configured.
- The signed-in learner/admin shell, account menu focus behavior, sidebar collapse interaction, theme preference changes, and authenticated route return flows were not browser-tested. There was no isolated authorized test account, and testing against the existing authenticated app could trigger its automatic prebuilt-template sync. This avoided touching production Firebase records.
- No authenticated screenshots were captured or committed.

## Known limitations and remaining issues

- Browser-level validation of protected learner/admin screens remains outstanding and should be done with a dedicated test account or emulator-backed test environment.
- The build still reports the pre-existing Vite config-loader warning and large-chunk warning; neither was introduced or addressed in Phase 1.
- `PATHCRAFT_VISUAL_CONTEXT.md` contains detailed pre-Phase 1 visual observations. Its status note points to this report for current shell/theme changes; the full baseline was not rewritten.
- The current-learning sidebar section and the AI Tutor message log retain their existing conditional/intentional independent scroll regions.
