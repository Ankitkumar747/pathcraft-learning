# PathCraft Learning — Phase 2 Implementation Report

## Summary

Refined the existing learner Dashboard and expanded the existing `/dashboard?view=roadmaps` view into a personalized roadmap library. The Phase 1 shell, sidebar, navbar, account controls, theme behavior, routes, and administrator workspace were left unchanged.

No Firebase schema, security rule, backend service, API contract, assessment logic, or progress calculation was modified. No mock roadmap data was added.

## Files changed

- `src/pages/StudentDashboardPage.tsx` — Dashboard roadmap selection and category ordering; roadmap library search, filters, sorting, view controls, summary, empty/loading/error states, and retry.
- `src/index.css` — Dashboard-only theme-aware scrollbar styling for designated scroll areas.
- `src/utils/roadmapLibrary.ts` — Shared timestamp, activity, selection, sort, status, and roadmap metadata helpers.
- `src/components/RoadmapLibraryCard.tsx` — Shared grid/list roadmap card with metadata, progress, status, learning action, and detail navigation.
- `src/components/RoadmapActionsMenu.tsx` — Reusable accessible delete menu with Escape and outside-pointer dismissal.
- `PHASE_2_IMPLEMENTATION_REPORT.md` — This report.

## Dashboard refinements

- Preserved the approved Dashboard structure, four statistics, Continue Learning, Weekly Activity, My Roadmaps, and Learning Insights tabs.
- Skill and Academic roadmap sections keep their headings and counts visible while their lists scroll independently when needed. The Dashboard My Roadmaps card has one View all roadmaps link that opens the unfiltered library.
- Dashboard roadmap categories show no more than two entries each. Recent learning activity is prioritized; remaining places are filled by recently created roadmaps. Roadmap rows retain their title, metadata, progress, percentage, and Open action; management menus remain on the dedicated library.
- Learning Insights keeps its heading, tabs, and existing tab actions outside its conditional content scroll area. Internal scrolling is enabled on desktop and returns to natural page flow on mobile.
- Continue Learning now prioritizes:
  1. The most recently studied incomplete roadmap with an unlocked topic.
  2. Another started incomplete roadmap with an unlocked topic.
  3. The newest unstarted roadmap with an unlocked topic.
  4. A completed roadmap for review, or a no-roadmap empty state.
- The displayed topic uses the latest changed current subtopic where available, otherwise the first available unlocked topic. Actions are Start Learning, Continue Learning, Review Roadmap, or a safe Roadmap Details fallback.
- Activity dates come from assessment attempts and active/completed subtopics whose `updatedAt` is later than `createdAt`. Roadmap metadata `updatedAt` is not treated as learning activity.
- Existing progress values and Dashboard statistics are unchanged.

## Roadmap library

- Kept the existing route and `view=roadmaps`/`mode` query architecture. Search (`q`), sort (`sort`), and display (`display`) are also URL-backed; the selected display is stored locally.
- Search covers title, subject/skill, level, category, learning goal, and stage/unit titles. Category and search filters work together, and search can be cleared or reset.
- Summary counts use all roadmaps, independently of active filters. The result heading uses the actual filtered count.
- Added Recently studied (default), Newest created, Oldest created, Title A–Z, highest progress, and lowest progress sorting. Recently studied orders roadmaps with recorded activity first; if activity is unavailable, creation dates provide the fallback. Missing timestamps are handled without synthesizing dates.
- Grid and List modes use the same filtered roadmaps, sort order, metadata, actions, and delete confirmation. Grid columns are based on available content width (one column by default, two from 42rem, three from 56rem); list rows also switch layout based on the content container.
- Academic metadata separates original syllabus unit/topic counts from prerequisite bridge unit/topic counts when topic records are available, and notes that overall progress includes both. Stored total progress and completion counts remain unchanged. Skill and Academic metadata use existing roadmap/topic records.
- Added distinct loading, error/retry, no-roadmaps, no-search-results, and empty-category states. Existing Delete Roadmap confirmation remains in use.

## Accessibility and responsive behavior

- Search, category filters, sort, display controls, card links, and menu actions have accessible labels and visible focus styling.
- Progress bars expose minimum, maximum, current value, and completion text.
- The overflow menu closes on Escape or outside pointer input; its delete action does not activate roadmap navigation.
- Card titles wrap naturally. Grid breakpoints use the available collection width rather than viewport width alone. The Dashboard uses the application shell's main content scroll on small or insufficient-height viewports. Only roadmap lists and Learning Insights content use conditional internal scrolling at desktop widths; their 5px scrollbars adapt to light and dark themes.
- Existing light/dark theme tokens and responsive application shell remain in place.

## Verification

- `npm run lint` — passed (`tsc --noEmit`).
- `npm run build` — passed.
- Dashboard structural assertions — passed for the single unfiltered library link, removed category footers and row menus, preserved row actions, desktop-only scroll regions, fixed Insights controls/actions, and themed 5px scrollbars.
- Targeted `tsx` assertions — passed for activity-first selection, unstarted creation-date fallback, in-progress status despite zero percent, missing-date sorting, completed-roadmap fallback, and prerequisite-bridge metadata.
- Generated production CSS includes the 42rem and 56rem container-query breakpoints.
- `git diff --check` — passed before final staging.
- No application test runner is defined in `package.json`.

## Limitations and unverified behavior

- Authenticated Dashboard visual testing at the requested desktop sizes, and tablet/mobile screenshots, were not performed. The shared browser was on the public landing page and no authorized test account was available; using an existing account could trigger Firebase synchronization. Protected routes, responsive scroll behavior, and delete confirmation therefore remain statically verified, not authenticated-browser verified.
- The data model has no dedicated lesson-start timestamp. Because some subtopics are created with an initial `current` state, the first visit may not have a distinct activity timestamp until content or progress is updated. The implementation does not invent timestamps and uses the available assessment/subtopic activity evidence.
- The production build still emits the existing Vite `__dirname` config-loader warning and large JavaScript chunk warning.
- Firebase records, schemas, security rules, and backend behavior were not intentionally changed.
