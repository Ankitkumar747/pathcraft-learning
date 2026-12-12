# PathCraft Learning — Visual Implementation Context

This is a source-derived supplement to `PATHCRAFT_COMPLETE_UI_UX_CONTEXT.md`. It records the current visual system, layout JSX patterns, responsive behavior, page compositions, and visible states only; product architecture, route authorization, data schemas, and feature explanations belong in the existing context document.

> **Phase 1 update:** This file records the visual baseline before the Phase 1 shell refinements. The learner navigation, explicit workspace logo destinations, account menu, System appearance option, semantic color behavior, and tutor reopen control have since changed. See `PHASE_1_IMPLEMENTATION_REPORT.md` for the current implementation and its verification status before using baseline-specific descriptions below.

## Evidence and screenshot status

- Reviewed the actual source for the pages and shared components inventoried below.
- No browser screenshots were captured. The available authenticated browser view displayed account-specific roadmap records, and no authorized test account was confirmed. Capturing or storing those pages could expose private user data. The other available browser view was an error page. Wireframes below are therefore derived from JSX and Tailwind classes, not measured screenshots.
- No `ui-audit/screenshots/` directory was created.
- Dynamic text in the wireframes is represented by labels such as `[roadmap title]`; no user-specific values are reproduced.

## 1. Global CSS — complete `src/index.css`

The following is the complete stylesheet as inspected. Tailwind utilities used by components are additional to these rules.

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

@theme {
  --color-blue-50: #eef2ff;
  --color-blue-100: #e0e7ff;
  --color-blue-200: #c7d2fe;
  --color-blue-300: #a5b4fc;
  --color-blue-400: #818cf8;
  --color-blue-500: #6366f1;
  --color-blue-600: #4f46e5;
  --color-blue-700: #4f46e5;
  --color-blue-800: #4338ca;
  --color-blue-900: #312e81;
  --color-blue-950: #1e1b4b;

  --color-indigo-50: #eef2ff;
  --color-indigo-100: #e0e7ff;
  --color-indigo-200: #c7d2fe;
  --color-indigo-300: #a5b4fc;
  --color-indigo-400: #818cf8;
  --color-indigo-500: #6366f1;
  --color-indigo-600: #4f46e5;
  --color-indigo-700: #4f46e5;
  --color-indigo-800: #4338ca;
  --color-indigo-900: #312e81;
  --color-indigo-950: #1e1b4b;

  --color-slate-50: #f8fafc;
  --color-slate-100: #f1f5f9;
  --color-slate-200: #e2e8f0;
  --color-slate-300: #cbd5e1;
  --color-slate-400: #94a3b8;
  --color-slate-500: #64748b;
  --color-slate-600: #64748b;
  --color-slate-700: #334155;
  --color-slate-800: #263449;
  --color-slate-900: #111827;
  --color-slate-950: #0b1120;

  --color-zinc-50: #f8fafc;
  --color-zinc-100: #f1f5f9;
  --color-zinc-200: #e2e8f0;
  --color-zinc-300: #cbd5e1;
  --color-zinc-400: #94a3b8;
  --color-zinc-500: #64748b;
  --color-zinc-600: #64748b;
  --color-zinc-700: #334155;
  --color-zinc-800: #263449;
  --color-zinc-900: #111827;
  --color-zinc-950: #0b1120;

  --radius-md: 0.625rem;
  --radius-lg: 0.75rem;
  --radius-xl: 0.875rem;
  --radius-2xl: 0.875rem;
  --radius-3xl: 0.875rem;
}

@layer base {
  :root {
    --font-display: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    --font-mono: 'SFMono-Regular', Consolas, monospace;
    --app-background: #f8fafc;
    --app-surface: #ffffff;
    --app-surface-raised: #f1f5f9;
    --app-border: #e2e8f0;
    --app-text: #172033;
    --app-muted: #64748b;
    --app-primary: #4f46e5;
    --app-primary-hover: #4338ca;
    --app-control-radius: 0.65rem;
    color-scheme: light;
  }

  .dark {
    --app-background: #0b1120;
    --app-surface: #111827;
    --app-surface-raised: #1e293b;
    --app-border: #263449;
    --app-text: #f8fafc;
    --app-muted: #94a3b8;
    --app-primary: #818cf8;
    --app-primary-hover: #6366f1;
    color-scheme: dark;
  }

  html {
    min-width: 320px;
    scroll-behavior: smooth;
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-size-adjust: 100%;
  }

  body {
    min-width: 320px;
    min-height: 100vh;
    background: var(--app-background);
    color: var(--app-text);
  }

  h1,
  h2,
  h3,
  h4,
  .font-display {
    font-family: var(--font-display);
    letter-spacing: -0.025em;
  }

  button,
  input,
  select,
  textarea {
    font: inherit;
  }

  button:not(:disabled),
  a {
    -webkit-tap-highlight-color: transparent;
  }

  button {
    transition-property: color, background-color, border-color, box-shadow, transform;
    transition-duration: 160ms;
    transition-timing-function: ease-out;
  }

  input:not([type='checkbox']):not([type='radio']),
  select,
  textarea {
    border-radius: 0.75rem;
  }

  code,
  pre,
  .font-mono {
    font-family: var(--font-mono);
  }

  ::selection {
    color: #312e81;
    background: #e0e7ff;
  }

  :focus-visible {
    outline: 2px solid var(--app-primary);
    outline-offset: 3px;
  }

  .tabular-nums {
    font-variant-numeric: tabular-nums;
  }
}

@layer components {
  .workspace-background {
    background-color: var(--app-background);
    color: var(--app-text);
  }

  .page-container {
    width: 100%;
    max-width: 80rem;
    margin-inline: auto;
  }

  .page-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .page-title {
    color: var(--app-text);
    font-size: clamp(1.5rem, 2.2vw, 1.875rem);
    font-weight: 650;
    line-height: 1.2;
    letter-spacing: -0.035em;
    overflow-wrap: anywhere;
  }

  .page-description {
    margin-top: 0.5rem;
    max-width: 68ch;
    color: var(--app-muted);
    font-size: 0.875rem;
    line-height: 1.6;
  }

  .page-header-actions {
    display: flex;
    flex-shrink: 0;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .section-title {
    color: var(--app-text);
    font-size: 1.125rem;
    font-weight: 650;
    line-height: 1.35;
  }

  .section-description {
    margin-top: 0.25rem;
    color: var(--app-muted);
    font-size: 0.8125rem;
    line-height: 1.5;
  }

  .surface-card {
    border: 1px solid var(--app-border);
    border-radius: 0.875rem;
    background-color: var(--app-surface);
  }

  .status-message {
    border: 1px solid var(--app-border);
    border-radius: 0.75rem;
    padding: 0.75rem 1rem;
    font-size: 0.875rem;
    line-height: 1.5;
  }

  .status-message-info {
    border-color: color-mix(in srgb, var(--app-primary) 24%, var(--app-border));
    background: color-mix(in srgb, var(--app-primary) 7%, var(--app-surface));
    color: var(--app-text);
  }

  .status-message-success {
    border-color: #a7f3d0;
    background: #ecfdf5;
    color: #065f46;
  }

  .status-message-warning {
    border-color: #fde68a;
    background: #fffbeb;
    color: #92400e;
  }

  .status-message-error {
    border-color: #fecaca;
    background: #fef2f2;
    color: #991b1b;
  }

  .dark .status-message-success {
    border-color: #065f46;
    background: rgb(6 78 59 / 0.35);
    color: #a7f3d0;
  }

  .dark .status-message-warning {
    border-color: #92400e;
    background: rgb(120 53 15 / 0.3);
    color: #fde68a;
  }

  .dark .status-message-error {
    border-color: #991b1b;
    background: rgb(127 29 29 / 0.3);
    color: #fecaca;
  }

  .workspace-background aside {
    background-color: var(--app-surface);
    border-color: var(--app-border);
  }

  .workspace-background > div > header {
    background-color: color-mix(in srgb, var(--app-surface) 92%, transparent);
    border-color: var(--app-border);
  }

  .landing-background {
    background-color: var(--app-surface);
    color: var(--app-text);
  }

  .auth-page {
    background:
      radial-gradient(ellipse at 10% 12%, rgba(79, 70, 229, 0.07), transparent 34%),
      var(--app-background);
  }

  .auth-panel {
    position: relative;
    box-shadow: 0 24px 64px -44px rgba(15, 23, 42, 0.35);
  }

  .dark .auth-panel {
    box-shadow: 0 24px 80px -44px rgba(0, 0, 0, 0.75);
  }
}

@media (max-width: 639px) {
  .page-header {
    flex-direction: column;
    align-items: stretch;
  }

  .page-header-actions {
    justify-content: flex-start;
  }
}

button:not([class~='inset-0']):not([class*='h-14'][class*='w-14']) {
  border-radius: var(--app-control-radius);
}

a[class*='rounded-'] {
  border-radius: var(--app-control-radius);
}

input:not([type='checkbox']):not([type='radio']),
select,
textarea {
  border-color: var(--app-border);
  border-radius: var(--app-control-radius);
  background-color: var(--app-surface);
  color: var(--app-text);
}

input:not([type='checkbox']):not([type='radio']):focus-visible,
select:focus-visible,
textarea:focus-visible {
  border-color: var(--app-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--app-primary) 20%, transparent);
  outline: none;
}

:focus-visible {
  outline: 2px solid var(--app-primary);
  outline-offset: 3px;
}

:is(button, a)[class*='bg-blue-600'],
:is(button, a)[class*='bg-blue-700'],
:is(button, a)[class*='bg-indigo-600'],
:is(button, a)[class*='bg-indigo-700'],
:is(button, a)[class*='bg-emerald-700'],
:is(button, a)[class*='bg-green-700'],
:is(button, a)[class*='bg-amber-700'] {
  background-color: var(--app-primary);
  color: #fff;
}

:is(button, a)[class*='bg-blue-600']:hover:not(:disabled),
:is(button, a)[class*='bg-blue-700']:hover:not(:disabled),
:is(button, a)[class*='bg-indigo-600']:hover:not(:disabled),
:is(button, a)[class*='bg-indigo-700']:hover:not(:disabled),
:is(button, a)[class*='bg-emerald-700']:hover:not(:disabled),
:is(button, a)[class*='bg-green-700']:hover:not(:disabled),
:is(button, a)[class*='bg-amber-700']:hover:not(:disabled) {
  background-color: var(--app-primary-hover);
}

.bg-dot-grid {
  background-image:
    linear-gradient(rgba(100, 116, 139, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(100, 116, 139, 0.06) 1px, transparent 1px);
  background-size: 32px 32px;
}

.dark .bg-dot-grid {
  background-image:
    linear-gradient(rgba(148, 163, 184, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148, 163, 184, 0.05) 1px, transparent 1px);
}

.lesson-reading {
  max-width: 100ch;
  font-family: var(--font-sans);
}

.lesson-reading p:not(.uppercase):not(.font-mono),
.lesson-reading li {
  font-size: 1rem;
  line-height: 1.7;
}

.lesson-reading h3 {
  font-size: 1.4rem;
  line-height: 1.35;
}

.lesson-layout {
  width: 100%;
}

.lesson-main-column {
  min-width: 0;
}

.lesson-article {
  max-width: 100%;
  overflow-wrap: anywhere;
  color: var(--app-text);
}

.lesson-section {
  padding-block: 1.65rem;
  border-top: 1px solid var(--app-border);
  scroll-margin-top: 6rem;
}

.lesson-article > .lesson-section:first-of-type {
  padding-top: 0.65rem;
  border-top: 0;
}

.lesson-section-heading {
  margin-bottom: 0.75rem;
  color: var(--app-text);
  font-size: 1.4rem;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.lesson-section p,
.lesson-section li {
  color: var(--app-muted);
  line-height: 1.82;
}

.lesson-resources {
  max-width: 76ch;
}

.lesson-curiosity,
.lesson-scenario {
  padding: 0.35rem 0 0.35rem 1rem;
  border-left: 2px solid var(--app-primary);
}

.lesson-why-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.5rem 1.5rem;
}

.lesson-why-item {
  padding-top: 0.8rem;
  border-top: 1px solid var(--app-border);
}

.lesson-why-item h4 {
  margin-bottom: 0.25rem;
  color: var(--app-text);
  font-size: 0.8rem;
  font-weight: 650;
}

.lesson-concept-list {
  display: grid;
  gap: 0.45rem;
  margin-top: 1rem;
  padding: 0;
  list-style: none;
}

.lesson-concept-list li {
  padding-left: 0.85rem;
  border-left: 1px solid var(--app-primary);
}

.lesson-practice-item {
  padding-block: 1rem;
  border-top: 1px solid var(--app-border);
}

.lesson-practice-item:first-of-type {
  padding-top: 0;
  border-top: 0;
}

.lesson-resource-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.85rem 0;
  border-bottom: 1px solid var(--app-border);
}

.lesson-resource-row:last-child {
  border-bottom: 0;
}

.lesson-resource-title {
  color: var(--app-text);
  font-size: 0.85rem;
  font-weight: 600;
}

.lesson-completion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-block: 1rem;
  border-top: 1px solid var(--app-border);
  border-bottom: 1px solid var(--app-border);
}

.lesson-assessment {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-block: 1.6rem 0.5rem;
}

.lesson-code {
  overflow: hidden;
  border: 1px solid #263449;
  border-radius: 0.8rem;
  background: #0b1120;
  color: #e2e8f0;
}

.lesson-code-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: 2.65rem;
  padding: 0.45rem 0.8rem;
  border-bottom: 1px solid #263449;
  background: #111827;
}

.lesson-code-language {
  color: #a5b4fc;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  text-transform: uppercase;
}

.lesson-code-title {
  margin-left: 0.65rem;
  color: #94a3b8;
  font-size: 0.72rem;
}

.lesson-code-copy {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.45rem;
  border-radius: 0.4rem;
  color: #cbd5e1;
  font-size: 0.7rem;
}

.lesson-code-copy:hover {
  background: #263449;
  color: #fff;
}

.lesson-code-copy svg {
  width: 0.85rem;
  height: 0.85rem;
}

.lesson-code-content {
  overflow-x: auto;
  padding: 1rem;
  color: #e2e8f0;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  line-height: 1.75;
  tab-size: 2;
  white-space: pre;
}

.lesson-token-comment {
  color: #94a3b8;
  font-style: italic;
}

.lesson-token-string {
  color: #86efac;
}

.lesson-token-tag {
  color: #7dd3fc;
}

.lesson-token-keyword {
  color: #c4b5fd;
}

.lesson-token-number {
  color: #fbbf24;
}

.lesson-token-function {
  color: #f0abfc;
}

.lesson-code-error {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.8rem 0.65rem;
  color: #fca5a5;
  font-size: 0.72rem;
}

.lesson-code-error svg {
  width: 0.85rem;
  height: 0.85rem;
}

@media (min-width: 768px) {
  .lesson-why-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 639px) {
  .lesson-section {
    padding-block: 1.25rem;
  }

  .lesson-completion,
  .lesson-assessment {
    align-items: flex-start;
    flex-direction: column;
  }

  .lesson-resource-row {
    align-items: flex-start;
  }
}

@media (hover: hover) {
  .workspace-background main button[class*='bg-blue-']:not(:disabled):hover,
  .workspace-background main button[class*='bg-indigo-']:not(:disabled):hover {
    transform: translateY(-1px);
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

### CSS-derived reading notes

- The primary accent is indigo (`#4f46e5` in light mode, `#818cf8` in dark mode), despite many components using Tailwind `blue-*` class names. Blue and indigo token ramps resolve to the same indigo colors.
- Slate and zinc token ramps are aliased to the same neutral palette. Semantic greens, amber, and red remain in many component classes, though the global primary-button selector also overrides selected `bg-emerald-700`, `bg-green-700`, and `bg-amber-700` buttons/links.
- Base fonts are Inter with system fallbacks; code uses SFMono-Regular/Consolas. Shared page titles use `clamp(1.5rem, 2.2vw, 1.875rem)`, weight 650, and tight tracking. Shared section titles are 1.125rem.
- Shared layout primitives have an 80rem maximum page width. Control radius is globally standardized to 0.65rem; custom theme radii are defined for md through 3xl.
- No custom scrollbar rules exist in this stylesheet: no scrollbar hiding, `::-webkit-scrollbar`, or `scrollbar-width` rules were found. Browser-native scrollbars remain visible.
- Lesson code is the intentional horizontal overflow exception (`.lesson-code-content { overflow-x: auto; white-space: pre; }`). The shared lesson reading styles define section rhythm, readable line-height, resource rows, completion/assessment rows, syntax colors, and a two-column “why” list from 768px.
- `@media (max-width: 639px)` stacks shared page headers and lesson controls. Reduced-motion preferences are respected.

## 2. Shared application shell and reusable visual components

### Learner shell — `src/layouts/DashboardLayout.tsx`

```text
Desktop, expanded                        Desktop, collapsed
┌──────────────────────┬───────────────┐ ┌──────┬───────────────────────────┐
│ Sidebar 272px        │ Navbar 64px   │ │ 68px │ Navbar 64px               │
│ Brand / collapse     ├───────────────┤ │ icons├───────────────────────────┤
│ Workspace navigation │ Main content │ │ only │ Main content              │
│ Current Learning*    │ scrolls       │ │      │ scrolls                   │
│ Account / theme      │               │ │      │                           │
└──────────────────────┴───────────────┘ └──────┴───────────────────────────┘
*Only when the topic/subtopic learning route provides learning context.
```

- Outer workspace is viewport constrained (`h-dvh`, `overflow-hidden`) and uses a flex row. Desktop sidebar is fixed-width (`w-[272px]` expanded; `w-[68px]` collapsed), `shrink-0`; content column is `min-w-0 flex-1 flex-col`.
- Mobile sidebar is an overlay drawer (`w-72 max-w-[85vw]`) with a backdrop; the navigation trigger is in the navbar. At mobile widths the desktop collapse control is replaced by drawer open/close controls.
- Brand row has minimum height `4.5rem`; icon is `h-9 w-9`, rounded-xl. The title and `LEARNING WORKSPACE` subtitle disappear in collapsed desktop state. Collapse button is a separate control from the shared clickable `BrandHomeLink`.
- Workspace navigation is a non-growing `shrink-0` nav with Dashboard, My Roadmaps, Create Roadmap, Profile. Current Roadmaps also count as active for the Roadmaps item.
- Contextual Current Learning includes Back to Roadmap, topic metadata/progress, and ordered subtopic navigation with state icons. It is rendered only when route context exists; its heading is expandable. When collapsed, activating its heading expands the full sidebar.
- Important scroll fact: the contextual learning section uses `min-h-0 flex-1 overflow-y-auto overscroll-contain`, independently of the main content scroll region. Account controls stay at the sidebar bottom.
- Main content has its own vertical scrolling region; the navbar is a non-shrinking 64px header. Page body is centered in `max-w-[1400px]` with `p-4 py-6 sm:px-6 lg:px-8`.
- `AIAssistantWidget` is mounted by the learner shell; the drawer is not a permanent right column. It opens from page actions or the floating assistant control. On learning routes the drawer receives roadmap/topic/subtopic context.
- Theme toggle, initials avatar, user name/email, and logout are in the account area. A verification notice can appear above/within account controls when email verification is pending. Skip-to-main-content link is fixed and only visible on focus.

### Administrator shell — `src/layouts/AdminLayout.tsx`

```text
Desktop
┌──────────────────────┬────────────────────────────────────────┐
│ Admin sidebar 256px  │ Navbar 64px                             │
│ brand + workspace    ├────────────────────────────────────────┤
│ 5 admin links        │ Main content (vertical scroll)          │
│ Student Workspace   │ centered max-width 1440px                │
│ user / theme / exit  │ padding 16px; 24px sm; 36px lg           │
└──────────────────────┴────────────────────────────────────────┘
```

- Same viewport shell pattern: outer `flex h-dvh overflow-hidden`; desktop aside `hidden h-full w-64 shrink-0 overflow-hidden ... lg:block`; main content column is flex and clipped; `<main>` is `min-h-0 flex-1 overflow-y-auto overscroll-contain`.
- Sidebar brand row is `h-[4.5rem]`, includes a shield icon and `PathCraft Admin` / `PLATFORM MANAGEMENT`. Admin nav is `min-h-0 flex-1 overflow-y-auto`; account section is fixed at bottom. Its 5 links are Overview, Users, Resources, Topic Catalog, Reports. A Student Workspace link is separated below them.
- Admin sidebar is not collapsible. Mobile uses a `fixed inset-0 z-50` overlay, backdrop, and `w-72 max-w-[85vw]` drawer.
- Navbar status badge says Administrator. Breadcrumbs and back control are route-derived. Main content wrapper is `mx-auto w-full max-w-[1440px] p-4 py-7 sm:px-6 sm:py-7 lg:px-9`.

### Navbar, branding, primitives

- `src/components/GlobalNavbar.tsx`: header is `z-30 flex h-16 shrink-0 items-center justify-between`, bottom border, translucent white/dark surface with `backdrop-blur-xl`; horizontal padding is `px-3 sm:px-5 lg:px-7`. Left cluster contains optional mobile nav control, optional back button, divider, then breadcrumbs. Right cluster contains route-specific actions and optional status.
- Breadcrumb list is compact (`text-xs sm:text-sm`) and can truncate: linked labels `max-w-32 sm:max-w-48`, current label `max-w-36 sm:max-w-56`; each item is `min-w-0`. Back label is hidden below `sm` unless it is icon-only.
- `src/components/BrandHomeLink.tsx`: a React Router `Link` with `aria-label="PathCraft Home"`, cursor, hover, and visible focus ring. Destination is `/admin` for an authenticated admin, `/dashboard` for a learner, `/` for unauthenticated visitors. Clicking the exact current destination with no search/hash prevents redundant route navigation.
- `src/components/PagePrimitives.tsx`: `PageContainer` adds `.page-container`; `PageHeader` uses `.page-header`, `.page-title`, `.page-description`, and `.page-header-actions`; `SectionHeader`, `SurfaceCard`, `StatusMessage`, `Button`, and `IconButton` are shared primitives. Buttons have primary/secondary/ghost/danger variants and small/medium sizes. `IconButton` is 36px square with an accessible label/title.

## 3. Page-by-page visual implementation

Wireframes are schematic and not to scale. They show order and grouping; all text/data is dynamic unless described as static UI copy.

### Public landing — `src/pages/LandingPage.tsx`

- Full-width, natural document (`min-h-screen`) with light/dark background. Sticky top bar: `h-16`, `max-w-6xl`, `px-4 sm:px-6`, brand left, section anchors at `lg`, theme control at `lg`, CTA right. At smaller widths section links/theme control are absent; CTA remains.
- Hero uses `max-w-7xl`, `px-6`, `py-12 lg:py-16`; 12-column grid becomes active at `lg`, with text and interactive preview each `lg:col-span-6`. Heading uses inline `clamp(2.75rem, 5vw, 4.5rem)`, balanced wrapping, and indigo emphasis. CTA group wraps. Three unboxed statistics follow the pitch.
- Interactive roadmap preview is a white/dark rounded-xl-like large panel (`rounded-[28px]`, `overflow-hidden`, shadow), with mode switcher, metadata/title/progress, stage/unit and topic labels, clickable subtopic tree, and a selected subtopic detail pane.
- Remaining section sequence: roadmap/template catalogue with All/Skill/Academic filter and responsive cards; two learning modes; “How It Works” steps; feature section; closing CTA and footer. Template cards use 1 column by default, 2 at `md`, 3 at `lg`; steps use 1, 2, then 4 columns. Feature cards use 1/2 columns.
- Catalog filtering is in-page and changes the rendered collection. The preview has skill/academic variants and per-subtopic selected states. Header CTA text/path changes with authentication.

```text
┌ sticky 64px brand ───── anchors (lg+) ───── theme + CTA ┐
│ Hero: pitch / large title / paragraph / CTAs / 3 metrics │
│             Interactive roadmap preview                 │
├ Roadmap catalogue: filters + template grid              ┤
├ Two learning modes                                      ┤
├ How it works: steps                                     ┤
├ Features                                                ┤
├ CTA + footer                                            ┤
```

### Login — `src/pages/LoginPage.tsx`

- `auth-page min-h-screen flex flex-col justify-between p-5 sm:p-6`; centered max-w-5xl header with brand and theme toggle; centered `auth-panel max-w-md`, white/dark translucent surface, border, `rounded-3xl`, `p-6 sm:p-7`, `my-6`; footer centered at bottom.
- Form typography: 24px bold heading, 14px description and labels. Google button first; divider; email/password fields; forgot-password link; full-width primary submit. Account creation and admin-login links below.
- Error notice is inserted above social/email actions. Busy state changes button text and disables it. Authenticated users are redirected, so the form is not the final state for them.

```text
┌ brand                                     theme ┐
│              Welcome back                       │
│              intro / optional error             │
│              Google sign-in                     │
│              ── or email ──                     │
│              email field                        │
│              password + forgot                  │
│              Sign In                            │
│              Create account / Admin sign-in     │
└              platform footer                    ┘
```

### Signup — `src/pages/SignupPage.tsx`

- Same `auth-page`, max-w-5xl header, max-w-md panel, vertical centering, rounded panel, and footer as Login.
- Content: Create account title/intro, optional error, Google signup, divider, full name/email/password fields, full-width create-student-account action, existing-account link. Form is vertically taller than Login; the page remains naturally scrollable on short screens.
- Name/email/password labels are 14px; inputs are 14px, `px-3.5 py-2.5`, rounded-xl. Password minimum is six characters. Google/auth busy and existing-account conflict states use errors/navigation rather than a different visual shell.

```text
┌ brand / theme ┐
│ Create account │
│ Google signup  │
│ name           │
│ email          │
│ password       │
│ Create account │
│ Sign in link   │
└ footer         ┘
```

### Forgot password — `src/pages/ForgotPasswordPage.tsx`

- Same full-screen auth composition and max-w-md panel. Heading “Reset password”; concise instruction; one email field and full-width reset-link button. “Back to Sign In” is a separate left-aligned text link under the form.
- Conditional success state replaces the form with a green status panel (`p-4`, rounded-lg) containing the submitted email and next step. Error status appears above either form or success message.

```text
┌ brand / theme ┐
│ Reset password │
│ instruction    │
│ [email field]  │
│ [Send link]    │  OR  [success status]
│ ← Back to Sign In │
└ footer         ┘
```

### Admin login — `src/pages/AdminLoginPage.tsx`

- Auth shell and max-w-md card match learner authentication, but brand label is “PathCraft Admin” and icon is shield/check. Main card has 48px icon tile, 24px heading, 14px explanatory text, Google action, divider, admin email/password fields, primary sign-in, and student sign-in link.
- Distinct visual states: auth-loading skeleton inside the same card; signed-in non-admin warning panel with amber shield tile, access message, sign-out action, and Student Workspace link; normal admin sign-in panel with subtle blue border and shadow. Error is shown inline within the panel.

```text
┌ Admin brand / theme ┐
│ [shield] Admin sign-in │
│ Google / separator     │
│ admin email            │
│ password + forgot      │
│ sign in to console     │
│ Student sign-in        │
└ footer                 ┘
```

### Dashboard and roadmap library — `src/pages/StudentDashboardPage.tsx`

- Dashboard is a full-height responsive content column, `max-w-[1400px]`; outer page uses `min-h-full`, `gap-3`, and `xl:h-full xl:min-h-0`. Header action “New Roadmap” is supplied to the shared navbar.
- Dashboard heading is 28px (30px at `xl`), line-height 36px. Desktop grid is `xl:grid-cols-12` with rows `auto minmax(11rem,0.82fr) minmax(16rem,1.18fr)`. Stats are `grid-cols-2 sm:grid-cols-4`; four compact 82px-minimum bordered surface tiles. At desktop, Continue Learning + Weekly Activity are 8/4 columns; My Roadmaps + Learning Insights are 8/4 columns.
- Continue card is a lightly indigo/blue gradient, bordered, rounded-xl; it contains roadmap mode, title, next topic, progress count/bar and Continue/Review action. No-roadmap/recommended-topic states replace the main details with explanatory text and a create/choose action.
- Weekly Activity is a bordered white/dark panel with 7 bottom-aligned chart bars and labels; shows weekly attempts count, no separate chart library.
- My Roadmaps is one section with skill/academic category subsections, recent rows, “View all roadmaps” link. Row: 40px colored icon, wrapping title/metadata, compact progress (hidden under `sm`, reappears below), percentage, Open link, `<details>` action menu containing delete. Dashboard shows recent subsets; library view is the route `/dashboard?view=roadmaps`.
- Learning Insights has accessible Revision / Quiz History / Topics tabs; shows up to 3 weak concepts or attempts by default; topics tab displays Completed/Unlocked/Locked/Overall counts in a 2-column grid. “View all” controls expand inline. Empty text differs by tab.
- Dashboard shows errors/curriculum-update notices above content; loading shows skeleton. Library mode replaces dashboard grid with a title/count/Add Roadmap header, search, All/Skill/Academic filter tabs, and a flat divided roadmap-row list. Empty and loading states are distinct.
- Mobile/tablet collapses to one column and scrolls normally. Long roadmap titles wrap in the row; action/progress layout moves onto additional lines on small screens.

```text
Dashboard:
┌ Welcome back, [first name] ─────────── New Roadmap ┐
│ 4 stat tiles (2 columns → 4)                       │
│ Continue Learning (8/12)       Weekly Activity (4) │
│ My Roadmaps (8/12)              Learning Insights │
└────────────────────────────────────────────────────┘

Library mode:
┌ [Skill/Academic Roadmaps] count + Add Roadmap ┐
│ search                         All Skill Academic │
│ compact roadmap rows: icon / title / progress / Open / menu │
└───────────────────────────────────────────────────┘
```

### Create-roadmap hub — `src/pages/CreateRoadmapHubPage.tsx`

- `PageContainer max-w-5xl space-y-6`; shared page header uses title and 14px description. Two large mode cards side-by-side at `md` (`grid-cols-1 md:grid-cols-2 gap-5`), padded 20px/24px, rounded-2xl, icon tile, eyebrow, 20px title, explanatory paragraph, bottom CTA.
- Ready-made library follows a top divider and `pt-6`; header/filter row wraps on narrow screens. Search + category select + All/Skill/Academic segmented controls precede template collection.
- Templates use `grid-cols-1 md:grid-cols-2 gap-4`; each card has mode/category and difficulty metadata, title/description, stage/topic/time counts, optional expandable outline, and footer controls Preview Outline / Start Now. Loading, no-match, cloning, and error states replace/augment the grid.
- Entire page naturally scrolls; no local fixed-height list.

```text
┌ Page heading + description ┐
│ Custom Skill │ Academic Syllabus │  (2 columns at md)
├ Ready-made Roadmap Library + search/category/mode filters
│ [template card] [template card]
│ [template card] [template card] ...
└─────────────────────────────
```

### Skill roadmap creation — `src/pages/CreateSkillRoadmapPage.tsx`

- `PageContainer max-w-4xl space-y-6`, shared header, error/cache messages, then a 2-column segmented switch (`Existing Roadmaps` / `Generate Roadmap`).
- Existing mode uses a green-tinted section (`p-5 sm:p-6`, border, rounded-xl), heading/count/description, search input, and `grid-cols-1 sm:grid-cols-2` template cards. Cards show title, 2-line description, stages/topics/lesson-step counts, skill/category metadata, and Start action. Loading/no-match states are inline.
- Generate mode has a small section heading/description, then white/dark form card `p-5 sm:p-6`, `space-y-5`. Fields: skill goal + example chips, level segmented control and language in `grid-cols-1 sm:grid-cols-2`, optional outcome textarea, right-aligned generation action.
- Once generated, a roadmap preview/outline is conditionally rendered below the form; save-to-library and create actions are separate controls. Busy/cache/error states use inline status banners.
- Page body is naturally scrollable; no fixed card height. Mobile fields become single-column.

```text
┌ Create Skill-Based Roadmap / description ┐
│ [Existing Roadmaps] [Generate Roadmap]   │
│ Existing: search → two-column templates  │
│ OR                                       │
│ Generate: skill + chips                  │
│ level | language                         │
│ outcome textarea                         │
│ generate button → generated outline      │
└──────────────────────────────────────────┘
```

### Academic syllabus creation — `src/pages/CreateSyllabusRoadmapPage.tsx`

- Same `max-w-4xl` page header and two-option segmented switch as Skill creation.
- Existing mode is a white/dark bordered section (`p-6`, rounded-xl, `space-y-4`), with loading/empty variants and 2-column template cards at `md`. Each card shows category/topic count/subject/description and Start Immediately / Load into Editor actions.
- Generate mode begins with a heading and form card (`p-5 sm:p-6`, `space-y-5`). Subject field precedes PDF/Text input segmented controls. PDF mode shows a dashed drop/select tile with filename and upload hint; text mode shows a 7-row textarea. Extract button aligns right.
- After extraction, mandatory review appears as a separate card. Its top has step label, subject title, guidance. Optional prerequisite concepts are separate checkbox rows on a muted background. Extracted units/topics/subtopics are editable in nested groups; add/remove controls and a final create/save action are within this review flow.
- Loading, extraction progress, review-ready state, errors and cache notice are distinct. Natural page scroll is required for the potentially long review form.

```text
┌ Academic Syllabus Roadmap / description ┐
│ [Existing Roadmaps] [Generate Roadmap]  │
│ Existing: template grid                 │
│ OR                                      │
│ subject name                            │
│ [Upload PDF] [Paste text]               │
│ upload tile / text area                 │
│ Extract for Review                      │
├ Review & Confirm                         │
│ prerequisite bridge checkboxes           │
│ editable units → topics → subtopics      │
│ confirm/create                           │
└──────────────────────────────────────────┘
```

### Roadmap details — `src/pages/RoadmapViewPage.tsx`

- Shared learner shell; page content constrained to `max-w-5xl`. Compact page heading and single-line metadata summarize roadmap type, difficulty, units/stages, topics/subtopics. Progress count and thin bar share a row. A separate roadmap-root card is not part of this implementation.
- Filter toolbar is a single flex/wrapping row: All Topics / Current / Completed controls; Expand All and Collapse All aligned to the other side. Controls are compact and have minimal borders.
- Main curriculum is a vertical timeline. Numbered unit/stage milestones connect down the left; prerequisite bridge modules use separate labeling and do not replace original unit numbering. Each expandable unit contains flat topic rows.
- Topic row has state icon, wrapping title, subtopic count/summary and status/score metadata; current topic receives subtle blue background. Accessible topics show Start / Continue / Review; locked topics show lock and a lock-notice action. Expand reveals description, prerequisite names, ordered subtopics with done/current/pending/locked icons and labels, plus final-topic-quiz status/action.
- Topic cards/rows have thin separators and small spacing, not deeply nested card surfaces. Expand/collapse state and filter selection are local visible states. Page and long topic details scroll with main document.

```text
┌ title + one metadata line      Continue Learning ┐
│ progress count  ━━━━━━━━━━━━━━━━━━━━━━━          │
│ [All] [Current] [Completed]   Expand / Collapse │
│                                                  │
│ ① Unit / Stage                                   │
│ │  topic row · state · action                   │
│ │  └ expanded description / prerequisites       │
│ │     numbered subtopic rows / quiz status      │
│ ② Unit / Stage                                   │
│ │  topic rows ...                               │
└──────────────────────────────────────────────────┘
```

### Topic/subtopic learning — `src/pages/TopicLearningPage.tsx`

- Reading-first centered column: `max-w-[900px]`; content uses `.lesson-layout`, `.lesson-main-column`, `.lesson-reading`, and `.lesson-article`. Primary lesson body is a continuous article rather than a grid of cards.
- Compact global navbar contains route-derived Back to Roadmap/breadcrumbs, page-specific Rewrite Content action, Ask AI Tutor action, and Take Topic Quiz action. Navbar stays 64px; breadcrumb labels truncate at narrow widths.
- Article intro shows lesson/subtopic number of total, subtopic title, optional description, and completion state. Conditional sections are rendered from existing content: curiosity question, overview/introduction, objectives, why important, explanations/core concepts, applications/use cases, examples/code, practical exercises/projects, resources, summary, completion/assessment navigation. Missing sections are omitted.
- `.lesson-section` separators and 1.65rem vertical padding (1.25rem on mobile); headings 1.4rem; body line-height 1.82 and 1rem reading text/1.7 line-height. `lesson-why-list` changes to two columns at 768px. Resources are max 76ch with divided rows; completion/assessment controls switch to a vertical stack below 640px.
- Code blocks use fixed dark surface, toolbar and horizontally scrollable code content. Resource report dialog is an overlay; it does not change the default reading column.
- Previous/next subtopic actions and completion control occur at the end of lesson flow. Lesson content length is data-dependent and scrolls as ordinary page content.
- The shell adds Current Learning to the sidebar only for topic/subtopic routes; active subtopic is route-derived. The sidebar itself currently has an internal vertical scroll area (see shell notes).

```text
┌ 64px navbar: Back / breadcrumbs / Rewrite / Ask Tutor / Quiz ┐
│                      [lesson # / total]                      │
│                      Subtopic title                           │
│                      description / status                     │
│ Intro question                                                │
│ Overview → Objectives → Why → Concepts → Applications         │
│ Examples/code → Practice/projects → Resources → Summary        │
│ completion / previous-next / assessment                        │
└───────────────────────────────────────────────────────────────┘
```

### Topic assessment — `src/pages/TopicAssessmentPage.tsx`

- Shared learner shell; assessment/result panel is centered at `max-w-3xl`. Visual state changes by lock/completion/readiness, active question, graded result, and prior attempts.
- Locked/incomplete state explains why quiz is unavailable and provides return-to-learning action. Ready state shows topic and assessment summary with start action. Active state presents one question at a time with numbered/progress indicator, prompt, answer options as selectable rows, and previous/next/submit controls. Result state emphasizes score/pass status, summary/review and retry/return action. Attempt history is a compact list/table-style area.
- Assessment content uses stacked white/dark bordered surfaces, consistent 14px body and compact metadata; errors/loading use shared messages/skeletons. Long option text wraps. Main document provides vertical scroll on small screens and for attempt history.

```text
┌ Assessment / topic heading ┐
│ state: locked / ready      │
│ OR active: progress + Qn   │
│ prompt                     │
│ selectable answers         │
│ prev / next / submit       │
│ OR result score + pass     │
│ recent attempts            │
└────────────────────────────┘
```

### Assistant page and AI drawer — `src/pages/AssistantPage.tsx`, `src/components/AIAssistantWidget.tsx`

- `/assistant` page is intentionally sparse: `PageContainer max-w-3xl`, one centered `SurfaceCard` (`rounded-3xl p-6 sm:p-10`, shadow-sm), 56px bot tile, pill label, 24px heading, max-w-xl paragraph, and compact bordered chat instruction. The layout says the drawer is opened at bottom-right.
- Drawer is fixed to right, z-index 70, full viewport height, full width on small screens, desktop `sm:max-w-[430px]`; it overlays the workspace instead of shrinking lesson width. It has a header/close button, roadmap and topic selectors, independently scrollable chat log, suggested prompts, message entry, send/loading/error states.
- Suggested questions appear as short prompt buttons when appropriate; messages distinguish learner and assistant with user/bot icons. Conversation is selected from current route context or selectors. Escape closes it; focus is moved into the drawer and restored after close; Tab focus is contained.
- Independent drawer scrolling is deliberate; this is the only explicit exception to shell/document scroll. Floating bot trigger appears when drawer is closed.

```text
Underlying page ───────────────────┐
                                   │┌ Drawer 430px max ──────────┐
                                   ││ heading / close             │
                                   ││ roadmap + topic selectors   │
                                   ││ scrollable conversation     │
                                   ││ suggested prompts            │
                                   ││ message input / send         │
                                   │└──────────────────────────────┘
```

### Profile — `src/pages/ProfilePage.tsx`

- `PageContainer max-w-2xl space-y-6`; shared PageHeader; optional success/error `StatusMessage`; single `surface-card space-y-5 p-5 sm:p-6` form.
- Top row has wrapping account metadata: email, role, email verification status, separated by dots. Fields are vertically stacked: display name, preferred learning language, primary learning goal, three-row background/notes textarea. Save Preferences button is right-aligned and includes a save icon.
- Inputs span full width (`px-3.5 py-2.5 text-sm`), labels 14px. Page naturally scrolls; no custom responsive columns.

```text
┌ Learner Profile / description ┐
│ account email · role · verified │
│ Display Name                   │
│ Preferred Language             │
│ Learning Goal                  │
│ Study Background / Notes       │
│                 Save Preferences │
└────────────────────────────────┘
```

### Admin overview — `src/pages/admin/AdminOverviewPage.tsx`

- Admin shell page body is `space-y-6`. Top overview panel is rounded-2xl, white/dark, border, shadow-sm, `p-5 sm:p-6`; internal content stacks on mobile and becomes row-aligned at `sm`. It contains ADMIN CONSOLE pill, 24px/30px title, description, and sync action aligned right at `sm`.
- Stats are `grid-cols-2 lg:grid-cols-4 gap-4`, seven individual rounded-2xl bordered tiles (`p-5`) with 12px labels and 24px numbers. Four admin navigation cards follow in `grid-cols-1 md:grid-cols-2`, rounded-2xl/p-6 with icon tile, title, description, arrow.
- Loading skeleton replaces metrics/cards; error and sync-success message strips appear above them.

```text
┌ ADMIN CONSOLE / Platform Overview       [Sync templates] ┐
│ stat tiles: 2 columns → 4 columns                         │
│ [Users] [Resources]                                       │
│ [Topics] [Reports]                                        │
└───────────────────────────────────────────────────────────┘
```

### Admin users — `src/pages/admin/AdminUsersPage.tsx`

- `space-y-6`; shared PageHeader; optional error strip; loading skeleton or one white/dark rounded-xl bordered table wrapper with `overflow-x-auto`.
- Table columns: Name, Email, Role, Joined, Action. Header is 12px muted, cells 14px, row padding 12–14px. Role is text-colored Admin/Student. Primary admin is non-actionable text; other rows show Grant Admin/Revoke Admin button with shield icon.
- Narrow tables can horizontally scroll. User values are not copied into this document.

```text
┌ User Management / description ┐
│ Name | Email | Role | Joined | Action │
│ ───────────────────────────────────── │
│ rows: role text / grant or revoke     │
└───────────────────────────────────────┘
```

### Admin topic catalog — `src/pages/admin/AdminTopicsPage.tsx`

- `space-y-6`; PageHeader; optional error. Add form is bordered white/dark panel (`p-6`, rounded-xl, `space-y-4`): first row `grid-cols-1 sm:grid-cols-3` for title/category/level; full-width prerequisite input; 2-row description textarea; primary add button.
- Catalog list is one rounded-xl bordered surface with divided flat rows (`p-5`, flex start/space-between). Metadata line includes category and skill level; title is semibold 14px; prerequisite and description are smaller muted text; delete icon button at row edge.
- Loading and empty states replace list. Long content wraps; form collapses to one column below `sm`.

```text
┌ Topic & Prerequisite Catalog ┐
│ title | category | level     │
│ prerequisites                │
│ description                  │
│ [Add Catalog Topic]          │
├ category · level             │
│ topic title / prerequisites / delete │
└──────────────────────────────┘
```

### Admin resources — `src/pages/admin/AdminResourcesPage.tsx`

- Same page spacing/header/error structure. Add-resource form is `p-6`, rounded-xl, white/dark bordered, `space-y-4`; six fields in `grid-cols-1 sm:grid-cols-2`: title, relevant topic, platform/source, URL, resource type select, verification status select. Description is full-width two-row textarea. Add button is left-aligned.
- Resources list is a rounded-xl bordered divided surface. Each row is `p-5 flex items-start justify-between gap-4`; left content has metadata line (type/platform/topic/status), semibold title and short description; right edge has external-link and delete icon actions. Empty/loading states replace list. Small screens retain row actions at right where space permits; text area is `min-w-0`.

```text
┌ Learning Resource Catalog ┐
│ title | topic             │
│ platform | URL            │
│ type | verification      │
│ description              │
│ [Add Resource]            │
├ type · platform · topic   │
│ title / description      │ ↗ delete
└──────────────────────────┘
```

### Admin reports — `src/pages/admin/AdminReportsPage.tsx`

- Shared PageHeader and error strip. Empty state is a white/dark bordered rounded-xl message. Populated reports render as separate `p-6 rounded-xl` white/dark bordered panels with `space-y-3`, separated by `space-y-4`.
- Header line wraps and justifies reporter/date against status. Resource title and optional external-link icon follow. Reason is 14px; optional details are 12px. Resolution notes input and three status buttons are columnar by default and row-aligned at `sm`.
- Reports expose reporter email in the UI; no personal values are included here. This page can be vertically long and is part of the admin main scroll area.

```text
┌ Reported Resource Issues ┐
├ reported by [email] · date    status │
│ resource title ↗                      │
│ reason / optional details             │
│ admin notes input                     │
│ reviewing | resolved | dismissed      │
└───────────────────────────────────────┘
```

## 4. Visual inconsistencies and source observations

These are observations of the current UI, not proposed changes:

1. **Two distinct workspace shells.** Learner and administrator sides have different sidebar widths (272/68 expanded/collapsed learner; 256px fixed admin), different collapse support, and slightly different brand/icon treatment. Source: `src/layouts/DashboardLayout.tsx`, `src/layouts/AdminLayout.tsx`.
2. **Nested vertical scroll regions exist.** Both shells constrain the outer app to `h-dvh overflow-hidden` and scroll main content internally. The learner Current Learning nav also has `overflow-y-auto`; admin nav has `overflow-y-auto`. The AI drawer chat log is another intentional independent scroll. Source: both layout files and `src/components/AIAssistantWidget.tsx`.
3. **Primary and semantic colors can conflict.** The stylesheet aliases blue/indigo to indigo and also overrides selected emerald/green/amber solid button backgrounds to the primary token, while many components use those colors to signal success or mode. Source: `src/index.css`, creation forms and admin action components.
4. **Legacy utility colors still appear beside tokens.** Pages mix `slate-*`, `zinc-*`, `blue-*`, `emerald-*`, and `violet-*` utility names. Blue/slate/zinc are globally remapped, but not every color family is. This can make accent semantics differ between elements.
5. **Landing preview data uses a static sample.** The public hero preview is intentionally hard-coded sample content while the template count comes from the prebuilt template collection; it is visually illustrative and distinct from live learner data. Its “How It Works” copy includes a fixed template-count-like figure while other count labels are dynamic. Source: `src/pages/LandingPage.tsx`.
6. **Auth pages share structure but vary styling details.** Login/Signup/Forgot Password generally use zinc + blue/indigo styling and `rounded-xl` controls; Forgot Password uses some slate and rounded-lg utility classes; AdminLogin adds a blue panel border/shadow and role states. Global CSS normalizes much of the control radius, but local color utility differences remain.
7. **Header truncation is deliberate.** Global breadcrumbs have explicit truncation bounds and hide the back label under `sm`; this protects the action area but long roadmap/topic names are not fully visible in the navbar. Source: `src/components/GlobalNavbar.tsx`.
8. **Sidebar account text truncates.** Learner/admin profile names and email use `truncate`, while subtopic titles in learning navigation are intended to wrap. Source: both layouts.
9. **Dashboard prioritizes viewport fit only at `xl`.** Its last two grid rows have min-height constraints, and smaller widths naturally stack and scroll. At `xl`, the nested regions use `min-h-0` and flex distribution. Source: `src/pages/StudentDashboardPage.tsx`.
10. **Roadmap library has intentional multiple visual modes.** Dashboard roadmap entries are compact rows, while the Create hub uses larger template cards with outline expansion; both are live views of templates/roadmaps and should not be conflated. Source: `src/pages/StudentDashboardPage.tsx`, `src/pages/CreateRoadmapHubPage.tsx`.

## 5. Coverage inventory and remaining visual gaps

### Pages covered

| Page / view | Source |
|---|---|
| Public landing | `src/pages/LandingPage.tsx` |
| Learner login | `src/pages/LoginPage.tsx` |
| Learner signup | `src/pages/SignupPage.tsx` |
| Password reset | `src/pages/ForgotPasswordPage.tsx` |
| Admin login and non-admin state | `src/pages/AdminLoginPage.tsx` |
| Dashboard | `src/pages/StudentDashboardPage.tsx` |
| Roadmap library and filters | `src/pages/StudentDashboardPage.tsx` |
| Create roadmap hub/template library | `src/pages/CreateRoadmapHubPage.tsx` |
| Skill roadmap create/existing/generate | `src/pages/CreateSkillRoadmapPage.tsx` |
| Academic syllabus create/existing/extract/review | `src/pages/CreateSyllabusRoadmapPage.tsx` |
| Roadmap details and expanded timeline | `src/pages/RoadmapViewPage.tsx` |
| Topic and subtopic learning | `src/pages/TopicLearningPage.tsx` |
| Topic assessment states | `src/pages/TopicAssessmentPage.tsx` |
| AI Tutor landing surface and drawer | `src/pages/AssistantPage.tsx`, `src/components/AIAssistantWidget.tsx` |
| Profile | `src/pages/ProfilePage.tsx` |
| Admin overview | `src/pages/admin/AdminOverviewPage.tsx` |
| Admin user management | `src/pages/admin/AdminUsersPage.tsx` |
| Admin topic catalog | `src/pages/admin/AdminTopicsPage.tsx` |
| Admin resource catalog | `src/pages/admin/AdminResourcesPage.tsx` |
| Admin issue reports | `src/pages/admin/AdminReportsPage.tsx` |
| Shared shells/navigation/components | `src/layouts/DashboardLayout.tsx`, `src/layouts/AdminLayout.tsx`, `src/components/GlobalNavbar.tsx`, `src/components/BrandHomeLink.tsx`, `src/components/PagePrimitives.tsx` |

### Not captured / not a page-specific gap

- Pixel measurements, actual rendered screenshots, real responsive wrapping, and computed styles could not be verified visually because no safe test account was available and the authenticated browser view contained user-specific records.
- Therefore, there are no screenshot assets or visual diffs in this deliverable. The wireframes are code-derived and accurately represent component order and responsive classes but should not be treated as pixel-perfect renderings.
- The wildcard route redirects to `/`; it has no separate error-page visual component.
- No page from the listed public/authentication, learner, or administrator route inventory was intentionally omitted from the source-derived coverage above.
