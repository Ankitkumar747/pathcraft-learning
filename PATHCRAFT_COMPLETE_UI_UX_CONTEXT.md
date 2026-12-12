# PathCraft Learning — Complete UI/UX Context

## Document scope and evidence

This document describes the application represented by the checked-out source, not a proposed redesign. It was assembled from the React pages and layouts, route configuration, Firebase models and services, server handlers, rules, package manifests, and project configuration.

- **Implemented** means there is an application flow and code backing it.
- **Partially implemented** means some supporting data or service exists, but the user-facing workflow is limited or incomplete.
- **Not found** means no corresponding runtime feature was identified in the inspected project. It does not imply a feature is planned.
- The project contains no authoritative roadmap of planned product features; no feature should be called “planned” without separate evidence.
- `.env.local` and configuration values were not included. Do not infer or reproduce credentials, user data, administrator identifiers, or Firebase configuration values from this document.

## 1. PROJECT OVERVIEW

### Product purpose

**PathCraft Learning** is a web learning workspace for turning either a skill goal or an academic syllabus into an ordered roadmap. Learners study the roadmap topic by topic, read generated lesson material, use learning resources and practice tasks, and take assessments whose results update progress and topic availability.

The product addresses two related problems:

1. Learners need a structured, staged path through a broad skill or subject instead of an unsequenced list of links.
2. Learners need an actionable way to study individual topics, practise them, check understanding, and see what remains or is unlocked.

### Target users and goals

- **Learners:** choose or generate a roadmap, study lessons, use resources and examples, complete topic quizzes, and track progress.
- **Administrators:** manage user/admin access, review resource reports, curate a topic catalog and resource catalog, and synchronize shared roadmap templates.
- **Public visitors:** understand the product, preview learning modes and sample content, then sign in or create an account.

### Supported learning modes

| Mode | Starting point | Curriculum shape | Distinguishing behavior |
|---|---|---|---|
| Skill roadmap | A selected skill, goal, or bundled template | Stages containing topics and subtopics | Generated plans can be tailored to the learner’s stated goal. A signed-in administrator can save a generated skill roadmap as a shared template. |
| Academic roadmap | A bundled academic template or user-provided syllabus text/PDF | Original units/stages containing topics, with prerequisite bridge material represented separately | Syllabus extraction proposes structured units and topics that can be reviewed and edited before saving. PDF files are uploaded to Firebase Storage when the roadmap is saved. |

Both modes subsequently use the same topic/subtopic learning, progress, resource, assessment, and dashboard systems. Academic source-unit numbering is preserved when prerequisite bridge content is added.

### Main product workflow

1. A visitor reviews the public landing page and signs in or registers.
2. The learner opens the dashboard and selects a bundled roadmap or creates a skill/academic roadmap.
3. Roadmap generation or syllabus extraction produces a preview/editor step before the roadmap is saved.
4. The learner opens a roadmap, selects an available topic, and reads its subtopics and learning content.
5. The learner completes subtopics, then starts the topic assessment.
6. The server grades the assessment. Passing updates topic/roadmap progress and can unlock dependent topics; failed or weak results inform revision and resource recommendations.
7. Dashboard views summarize roadmap, topic, quiz, and recent learning activity.

Administrators use a separate workspace for user permissions, catalogs, reports, and overview/template operations. An administrator account can also open learner routes.

### Current implementation status

The repository contains working React pages and Firebase/Gemini integrations for the main learner and administrator workflows. Several features depend on correct Firebase rules, Firebase Auth/Firestore/Storage setup, and a reachable Express API configured for Gemini. This document does not assert that a particular deployed environment is live or correctly configured.

The most important distinction is between implemented functionality and its completeness:

- The learner journey, roadmap persistence, lessons, progress, and server-graded assessments are implemented.
- Admin catalog screens support adding and deleting entries but do not expose a full edit workflow for existing entries.
- A security specification and adversarial payload fixtures are present, but the package scripts do not configure a rules-test runner.
- The source does not identify a separate feature-planning document as authoritative.

## 2. TECHNOLOGY STACK

Versions below show the declared dependency range and, in parentheses, the version resolved in `package-lock.json` at inspection time.

| Area | Technology | Use |
|---|---|---|
| Frontend | React `^19.0.1` (19.3.1), React DOM `^19.0.1` (19.3.1) | Component UI and client rendering. |
| Language | TypeScript `^7.0.2` (7.0.2), TSX | Client, data types, and Express server source. |
| Routing | React Router DOM `^7.18.7` (7.18.7) | Browser routes, route parameters, links, location state, and query-string views. |
| Build/dev server | Vite `^8.3.0` (8.4.1), `@vitejs/plugin-react` `^6.1.1` (6.3.0) | React transforms, development/build pipeline, and preview. |
| CSS | Tailwind CSS `^4.3.3` (4.3.5), `@tailwindcss/vite` `^4.3.3` (4.3.5) | Utility-first layout and styling, with shared theme variables and lesson-specific CSS in `src/index.css`. |
| Component UI | Application-owned React components | No external component framework such as MUI, Chakra, or shadcn/ui was found. Shared primitives live in `src/components/PagePrimitives.tsx`. |
| Icons | `lucide-react` `^0.546.0` (0.546.0) | Sidebar, action, status, and feature icons. |
| Animation | `motion` `^12.23.24` (12.43.0) is installed | No imports/usages were found in `src`; visible transitions are primarily CSS/Tailwind transitions. |
| Charts | No chart package found | Weekly activity is drawn with application-owned CSS bars, not a charting library. |
| State | React component state, `useMemo`/effects, `AuthContext`, `ThemeContext` | No Redux, Zustand, or other global state library found. Firestore is the persisted source of user learning data. |
| Authentication | Firebase Authentication | Email/password, Google sign-in, password reset, and email verification flows. |
| Database | Cloud Firestore | User profiles, roadmaps, topics, subtopics, assessments, attempts, progress, resources, reports, chats, templates/catalogs, and generated-content cache. |
| File storage | Firebase Storage | Saved academic syllabus PDFs. |
| Backend | Node.js + Express `^4.21.2` (4.22.3), executed by `tsx` `^4.21.0` (4.23.15) | Authenticated AI endpoints, server-side assessment grading, and optionally serving the built SPA. |
| AI | `@google/genai` `^3.6.1` (3.6.1) | Server-side Gemini calls for skill roadmaps, syllabus extraction, lessons, resources, assessments, and tutor responses. |
| Typography | Inter from Google Fonts | Loaded by `index.html`; theme and layout styling are otherwise local. |
| Validation/tooling | ESLint `^10.16.0`; TypeScript no-emit check | `npm run lint` is `tsc --noEmit`; `npm run lint:rules` runs ESLint against `firestore.rules`. |

### State and data boundaries

- React owns transient form, drawer, active-tab, lesson navigation, and assessment-answer state.
- `AuthContext` holds the signed-in Firebase user, profile, loading state, and admin flag.
- `ThemeContext` manages the light/dark theme and persistence.
- Firestore services in `src/services/firestoreService.ts` perform application reads/writes; the app generally fetches data in page effects and refreshes it rather than using a separate client cache library.
- The API client sends Firebase ID-token Bearer authentication to the Express API. The Gemini key and assessment HMAC secret are server configuration, not frontend settings.

### Deployment architecture

- `vite.config.ts` configures React and Tailwind and has a build hook to copy `src/assets` if that directory exists.
- `server.ts` runs Vite middleware locally. In production it can serve the built `dist` SPA alongside `/api/*` handlers.
- The README also describes deploying the frontend to Vercel and the Express API to a separate Node host. `VITE_API_BASE_URL` connects the frontend to that API when it is not same-origin.
- `vercel.json` contains Firebase Auth helper-path and SPA fallback rewrites; it does not define a proxy to the Express API. A Vercel-only deployment therefore still needs the separately hosted API configuration for AI/assessment calls.
- Firebase services remain external dependencies in either deployment shape.
- Assessment answer tokens are HMAC-sealed server-side. If `ASSESSMENT_HMAC_SECRET` is absent, the server falls back to a process-random secret, so tokens will not remain verifiable across a server restart; the README recommends configuring a stable secret (its value is not included here).
- `package.json` still uses the scaffold name `react-example`; the browser title and visible product name are PathCraft Learning.

Relevant environment-variable **names** documented by the project include `GEMINI_API_KEY`, `ASSESSMENT_HMAC_SECRET`, `CORS_ORIGINS`, `VITE_API_BASE_URL`, `GEMINI_MODEL`, `PORT`, and `DISABLE_HMR`. Values are intentionally omitted.

## 3. PROJECT DIRECTORY STRUCTURE

This is the relevant application source/configuration tree. Generated output, dependency directories, private environment values, and unrelated text documents are intentionally omitted.

```text
pathcraft-learning/
├── src/
│   ├── App.tsx                         # Route table and provider composition
│   ├── main.tsx                        # React root
│   ├── index.css                       # Tailwind import, theme tokens, shared and lesson styles
│   ├── components/
│   │   ├── AIAssistantWidget.tsx       # Contextual tutor drawer/chat
│   │   ├── BrandHomeLink.tsx           # Role-aware PathCraft home link
│   │   ├── ConfirmDialog.tsx           # Reusable confirmation dialog
│   │   ├── ErrorBoundary.tsx           # Unhandled React render error fallback
│   │   ├── GlobalNavbar.tsx            # Learner top navigation/breadcrumbs/actions
│   │   ├── LessonCodeBlock.tsx         # Lesson code display/copy
│   │   ├── LoadingSkeleton.tsx         # Loading placeholders
│   │   ├── PagePrimitives.tsx          # Shared page headers/containers
│   │   └── ThemeToggle.tsx             # Theme control
│   ├── constants/
│   │   └── studyContent.ts             # Learning-content cache version
│   ├── context/
│   │   ├── AuthContext.tsx             # Firebase auth/profile/admin state
│   │   └── ThemeContext.tsx            # Theme state and persistence
│   ├── data/
│   │   ├── prebuiltRoadmaps.ts         # Bundled roadmaps and prebuilt resources
│   │   └── extraPrebuiltRoadmaps.ts    # Additional bundled templates
│   ├── firebase/
│   │   ├── config.ts                   # Firebase app/service initialization
│   │   ├── errorHandling.ts            # Firebase error translation/helpers
│   │   └── schemaConstants.ts          # Collection/field constraints
│   ├── layouts/
│   │   ├── AdminLayout.tsx             # Administrator workspace shell
│   │   └── DashboardLayout.tsx         # Learner shell (also exported as AppShell)
│   ├── pages/
│   │   ├── LandingPage.tsx
│   │   ├── LoginPage.tsx
│   │   ├── AdminLoginPage.tsx
│   │   ├── SignupPage.tsx
│   │   ├── ForgotPasswordPage.tsx
│   │   ├── StudentDashboardPage.tsx    # Dashboard and query-param roadmap library
│   │   ├── CreateRoadmapHubPage.tsx
│   │   ├── CreateSkillRoadmapPage.tsx
│   │   ├── CreateSyllabusRoadmapPage.tsx
│   │   ├── RoadmapViewPage.tsx
│   │   ├── TopicLearningPage.tsx       # Topic and subtopic lesson routes
│   │   ├── TopicAssessmentPage.tsx
│   │   ├── AssistantPage.tsx
│   │   ├── ProfilePage.tsx
│   │   └── admin/
│   │       ├── AdminOverviewPage.tsx
│   │       ├── AdminUsersPage.tsx
│   │       ├── AdminResourcesPage.tsx
│   │       ├── AdminTopicsPage.tsx
│   │       └── AdminReportsPage.tsx
│   ├── routes/
│   │   └── ProtectedRoute.tsx          # Signed-in/admin route gate
│   ├── services/
│   │   ├── apiClient.ts                # Authenticated frontend API calls
│   │   ├── firestoreService.ts         # Firestore CRUD, progress, admin operations
│   │   └── generatedContentCache.ts    # Generated content cache support
│   ├── types/
│   │   └── models.ts                   # Roadmap, lesson, assessment and resource models
│   └── utils/
│       ├── cn.ts                       # Class/URL helpers
│       ├── errorFormat.ts              # Friendly error messages
│       ├── roadmapCurriculum.ts        # Curriculum normalization/default learning plan
│       └── routeNavigation.ts          # Route-aware back links/breadcrumbs
├── server.ts                            # Express API, Vite dev middleware, production SPA
├── firestore.rules                      # Firestore authorization/schema constraints
├── firestore.rules.test.ts              # Static adversarial-payload case definitions
├── security_spec.md                     # Security requirements/specification
├── firebase-blueprint.json              # Firebase data/config blueprint
├── firebase-applet-config.json          # Firebase client configuration (values excluded)
├── index.html                           # Browser metadata/font loading/root element
├── package.json / package-lock.json
├── tsconfig.json
├── vite.config.ts
├── vercel.json
├── eslint.config.js
├── .gitignore
├── bun.lock
├── .env.example                         # Variable names/examples only; values excluded
└── README.md                            # Setup/deployment documentation
```

Additional inventory notes:

- No standalone `src/hooks`, `src/assets`, `src/styles`, or `src/api` directory was found. There are no separate custom hook files; context hooks are exported from their context modules.
- `.env.local` exists in the workspace but was deliberately not read or reproduced.
- `run-project.bat` was present as a workspace-local helper and was untracked at inspection time; it is not treated as canonical application source in this tree.

## 4. COMPLETE FEATURE INVENTORY

| Feature | Purpose / entry point | Role and data dependencies | Status |
|---|---|---|---|
| Public product landing and sample journey | `/`; marketing sections, mode explanation, featured templates, interactive sample learning preview | Public; bundled roadmap data and hand-authored preview example | **Implemented.** Preview content is illustrative static content, not a user’s live progress. |
| Email/password and Google sign-in | `/login`; Firebase Auth; route return state where supplied | Learner and administrator accounts; AuthContext/profile records | **Implemented.** |
| Registration and email verification | `/signup`; creates Firebase user/profile and sends verification email | Public visitor becoming learner; Firebase Auth and `users/{uid}` | **Implemented.** Learners can use learning routes without verified email; verification is prompted in account UI. |
| Password reset | `/forgot-password`; Firebase reset email | Public/signed-in account holder | **Implemented.** |
| Administrator authorization | Admin login `/admin/login`; protected `/admin/*` pages | Bootstrap administrator check or `admins/{uid}` Firestore record; also enforced in Firestore rules | **Implemented.** Role is an application permission, not a separate Firebase Auth account type. |
| Skill roadmap templates | Create hub and skill creator | Learner; bundled templates and admin-shared `roadmapTemplates` | **Implemented.** Templates are normalized from bundled data plus shared records. |
| AI skill roadmap generation | `/create-roadmap/skill`; enter skill/goal, generate, preview, save | Learner; authenticated `/api/ai/skill-roadmap`, Gemini, roadmap/topic/subtopic documents | **Implemented.** A custom goal can change generated-content cache scope. |
| Save generated shared template | Skill roadmap preview | Administrator; shared roadmap template collection | **Implemented for administrator users.** No dedicated full template management page; deletion service exists but is not exposed as a page workflow. |
| Academic roadmap templates | Create hub and syllabus creator | Learner; bundled academic templates/shared roadmap records | **Implemented.** |
| Syllabus extraction and editing | `/create-roadmap/syllabus`; text or PDF input, extraction, preview/edit, save | Learner; authenticated `/api/ai/extract-syllabus`; PDF validation, Firebase Storage on save | **Implemented.** PDF maximum is 10 MB in the client flow. |
| Roadmap library and management | Dashboard `?view=roadmaps`; search/filter by mode, open, delete | Learner; user-owned roadmaps and related topic data | **Implemented.** Roadmaps can be deleted; a general roadmap rename/edit flow was not found. |
| Roadmap timeline and topic gates | `/roadmaps/:roadmapId`; unit/stage timeline, filters, expand/collapse, status/actions | Learner; roadmap, topics, prerequisites, attempts/progress | **Implemented.** Locked topics are visible but not openable as lessons. |
| Subtopic learning content | Topic/subtopic routes; generated/cached continuous lesson sections | Learner; topic/subtopic documents, generated content/cache | **Implemented.** Lesson sections render conditionally when the content has data. |
| Learning resources | Lesson resource area; bundled resources and AI suggestions | Learner; prebuilt resources, per-user/topic resources, `/api/ai/topic-resources` | **Implemented.** The admin catalog is managed separately and is not directly queried by the lesson resource flow found in the inspected pages. |
| Lesson regeneration | Rewrite action in the learning navbar | Learner; `/api/ai/topic-content`; Firestore/cache | **Implemented.** Regeneration is a user-triggered content action, distinct from initial generation. |
| Practice tasks and projects | Lesson content sections | Learner; generated/prebuilt lesson content | **Implemented where content exists.** |
| Topic assessments | `/roadmaps/:roadmapId/topics/:topicId/assessment`; generate and answer questions | Learner; `/api/ai/generate-assessment`, topic learning objectives/subtopics | **Implemented.** Client requests five questions; backend enforces its supported question-count bounds. |
| Assessment grading and progress unlocks | Submit assessment; show result, explanation, attempts, retake/review | Learner; `/api/assessments/grade`, HMAC-sealed answer token, Firestore attempt/topic/roadmap records | **Implemented.** Server performs authoritative grading; default passing threshold is 70%, with UI choices 70/80/90%. |
| Weak-concept analysis/revision | Dashboard Revision tab and failed-assessment recommendations | Learner; assessment attempts, question concept labels, topic/resource data | **Implemented.** Weak concepts are derived from attempt outcomes; topics with a passed attempt are excluded from weak-concept aggregation. |
| Learning progress | Dashboard, roadmap timeline, sidebar contextual section | Learner; topic/subtopic/attempt state and derived progress fields | **Implemented.** Progress/status derives from saved learning state; topic completion is coupled to passing an assessment and prerequisite unlocking. |
| Dashboard activity and insights | `/dashboard`; statistics, continue card, seven-day attempts, roadmaps, insight tabs | Learner; roadmaps, topics, subtopics, assessment attempts | **Implemented.** Weekly chart is CSS-rendered; roadmap rows and insight results are limited with an in-page show-more/all control. |
| AI Tutor | Navbar action/drawer or `/assistant`; contextual chat and suggested prompts | Learner; current topic context where supplied, `conversations` records, `/api/ai/assistant` | **Implemented, with a reopening inconsistency on `/assistant` described below.** Chat history is persisted and bounded. |
| Profile/account controls | `/profile` and global sidebar account section | Signed-in user; Firebase profile/auth | **Implemented.** Profile editing and account information exist; no self-service account deletion flow was found. |
| Theme | Global toggle in public pages and authenticated workspaces | Public and signed-in; ThemeContext/local persistence | **Implemented.** Light/dark themes. |
| Admin dashboard and template sync | `/admin`; aggregate metrics and shared template synchronization | Administrator; Firestore counts and template data | **Implemented.** |
| Admin user and role management | `/admin/users`; list user records and grant/revoke admin permission | Administrator; `users`, `admins` | **Implemented.** |
| Admin topic catalog | `/admin/topics`; add/list/delete standard topic entries | Administrator; `catalogTopics` | **Partially implemented.** The page has add/delete, not an edit-existing workflow. |
| Admin resource catalog | `/admin/resources`; add/list/delete reference entries and choose verification status | Administrator; `learningResources` catalog records | **Partially implemented.** The page has add/delete, not an edit-existing workflow; lesson pages use their own bundled/user/AI resource sources. |
| Resource reporting and moderation | Lesson report form; `/admin/reports` review and status actions | Learner reporter and administrator; `reports` | **Implemented.** Reports can be marked reviewing/resolved/dismissed; moderation is a small workflow, not a broader ticket system. |
| Firestore security checks | `firestore.rules`, `security_spec.md`, `firestore.rules.test.ts` | All users/admins; ownership, role, schema, status, and timestamp constraints | **Partially implemented as test infrastructure.** Rules and a 15-case payload fixture exist; no test runner/script is wired in `package.json`. |
| Notifications, community, certificates, payments, reminders | No runtime entry point found | — | **Not found.** Do not treat as planned. |

### Main data dependencies

The primary models are in `src/types/models.ts`; collection names/constraints are in `src/firebase/schemaConstants.ts`; read/write behavior is in `src/services/firestoreService.ts`.

| Collection / service data | Product role |
|---|---|
| `users`, `admins` | Account profile and administrator permission records. |
| `roadmaps`, `topics`, `subtopics` | Learner-owned curriculum hierarchy and status/progress. |
| `assessments`, `assessmentAttempts` | Generated assessments and authoritative outcomes/history. |
| `learningProgress` | Derived progress summaries. Dashboard views also calculate from the loaded roadmap/topic/attempt data. |
| `learningResources` | User/topic resources and administrator catalog records. |
| `reports` | Learner-submitted resource reports and admin moderation state. |
| `conversations` | Tutor chat history associated with learning context. |
| `roadmapTemplates`, `catalogTopics` | Shared/admin-curated roadmap templates and standard-topic records. |
| `generatedContentCache` | Cached generated content with shared/private scope rules. |
| Firebase Storage | Saved syllabus PDF files. |

The frontend calls Express through `src/services/apiClient.ts`. The API handlers in `server.ts` include `/api/health`, `/api/ai/skill-roadmap`, `/api/ai/extract-syllabus`, `/api/ai/topic-content`, `/api/ai/topic-resources`, `/api/ai/generate-assessment`, `/api/assessments/grade`, and `/api/ai/assistant`.

## 5. USER ROLES AND WORKSPACES

### Public workspace

- **Routes:** `/`, `/login`, `/admin/login`, `/signup`, `/forgot-password`.
- **Entry:** direct public visit, sign-in/sign-up links, or authentication redirects.
- **Layout:** landing page has its own marketing navigation; authentication pages use their own compact branded header/theme control. They do not use the authenticated sidebar/navbar.
- **Access:** no prior sign-in required. A signed-in user can still load public routes briefly, but page effects/guards may redirect them.

### Learner workspace

- **Routes:** `/dashboard`, `/create-roadmap*`, `/roadmaps/*`, `/assistant`, `/profile`.
- **Entry/default landing:** general sign-in defaults to `/dashboard`, subject to `location.state.from`.
- **Layout:** `DashboardLayout` (also named `AppShell`) with the learner sidebar, global navbar, scrollable content, and tutor widget.
- **Authorization:** any signed-in Firebase user can enter the ordinary protected routes. Email verification is encouraged but is not a general learner-route gate.

### Administrator workspace

- **Routes:** `/admin`, `/admin/users`, `/admin/resources`, `/admin/topics`, `/admin/reports`.
- **Entry/default landing:** `/admin/login` for the administrator sign-in flow; successful admin sign-in routes to `/admin`.
- **Layout:** `AdminLayout`, separate from `DashboardLayout`; administrator pages do not use the learner sidebar.
- **Authorization:** `ProtectedRoute requireAdmin` consults `AuthContext.isAdmin`; Firestore rules also enforce administrator permissions on protected data.

### How administrator permissions are determined

`AuthContext` resolves the Firebase user/profile and checks administrator status through the configured verified bootstrap-admin identity or an `admins/{uid}` Firestore record. The specific bootstrap identifier is intentionally omitted. Firestore rules independently enforce admin access; client-side visibility is not the only authorization boundary.

### Can one Firebase account use both workspaces?

**Yes.** An administrator is still a signed-in Firebase user. Learner route protection checks for a user, not `isAdmin`, so an administrator can also enter learner routes. Admin routes add the role check.

The workspace is therefore determined by the current route/layout, while `isAdmin` determines access to admin routes and some role-aware navigation. There is no separate login/account switch or distinct learner/admin identity.

### Role switching, logo navigation, and redirects

- Admin navigation includes a **Student Workspace** link to `/dashboard`.
- The shared `BrandHomeLink` sends an administrator to `/admin`, a non-admin signed-in user to `/dashboard`, and a public visitor to `/`.
- This is role-aware home navigation, not a persistent active-workspace selector. An administrator on a learner route can return to the admin home with the brand link.
- General login uses `location.state.from` when present, otherwise `/dashboard`. Protected-route state records the requested pathname; query string/hash preservation is not guaranteed by that state.
- Admin login routes authorized accounts to `/admin`; a signed-in non-admin is told they lack access and can go to the student workspace.
- Unauthenticated access to protected learner routes is redirected to login; admin-only access is redirected to the admin-login flow.
- The wildcard route redirects to `/` rather than rendering a dedicated not-found page.
- In-app back/breadcrumb actions are route-aware links from `src/utils/routeNavigation.ts`; browser back remains normal browser history. No React Router navigation blocker, `beforeunload`, or unsaved-assessment guard was found.

## 6. COMPLETE ROUTE INVENTORY

All routes are declared at the top level in `src/App.tsx`; there are no nested URL route hierarchies. `ProtectedRoute` wraps the page elements rather than acting as a URL parent route.

| Route | Page component | Workspace | Authentication required | Purpose | Parent route | Layout |
|---|---|---|---|---|---|---|
| `/` | `LandingPage` | Public | No | Product overview, sample preview, template discovery and entry CTAs | None | Page-owned public header/footer |
| `/login` | `LoginPage` | Public/auth | No | Email/password and Google sign-in | None | Page-owned auth header |
| `/admin/login` | `AdminLoginPage` | Public/auth | No | Admin sign-in and non-admin handling | None | Page-owned auth header |
| `/signup` | `SignupPage` | Public/auth | No | Create an account and send verification email | None | Page-owned auth header |
| `/forgot-password` | `ForgotPasswordPage` | Public/auth | No | Request password reset email | None | Page-owned auth header |
| `/dashboard` | `StudentDashboardPage` | Learner | Yes | Learning dashboard | None | `DashboardLayout` |
| `/dashboard?view=roadmaps` | `StudentDashboardPage` | Learner | Yes | Roadmap library mode within dashboard component | None | `DashboardLayout` |
| `/dashboard?view=roadmaps&mode=skill` | `StudentDashboardPage` | Learner | Yes | Skill roadmap filter/view | None | `DashboardLayout` |
| `/dashboard?view=roadmaps&mode=academic` | `StudentDashboardPage` | Learner | Yes | Academic roadmap filter/view | None | `DashboardLayout` |
| `/create-roadmap` | `CreateRoadmapHubPage` | Learner | Yes | Choose a creation mode/template | None | `DashboardLayout` |
| `/create-roadmap/skill` | `CreateSkillRoadmapPage` | Learner | Yes | Select/generate and save a skill roadmap | None | `DashboardLayout` |
| `/create-roadmap/syllabus` | `CreateSyllabusRoadmapPage` | Learner | Yes | Select template or extract/edit syllabus | None | `DashboardLayout` |
| `/roadmaps/:roadmapId` | `RoadmapViewPage` | Learner | Yes | Roadmap timeline, topic states, filters, actions | None | `DashboardLayout` |
| `/roadmaps/:roadmapId/topics/:topicId` | `TopicLearningPage` | Learner | Yes | Topic learning and selected/current subtopic | None | `DashboardLayout` with learning context |
| `/roadmaps/:roadmapId/topics/:topicId/subtopics/:subtopicId` | `TopicLearningPage` | Learner | Yes | Direct subtopic selection in same learning page | None | `DashboardLayout` with learning context |
| `/roadmaps/:roadmapId/topics/:topicId/assessment` | `TopicAssessmentPage` | Learner | Yes | Topic assessment, grading, result, attempt history | None | `DashboardLayout` |
| `/assistant` | `AssistantPage` | Learner | Yes | Dedicated assistant surface that opens the tutor drawer | None | `DashboardLayout` |
| `/profile` | `ProfilePage` | Learner | Yes | Profile/account settings | None | `DashboardLayout` |
| `/admin` | `AdminOverviewPage` | Administrator | Yes + admin | Admin overview and template synchronization | None | `AdminLayout` |
| `/admin/users` | `AdminUsersPage` | Administrator | Yes + admin | User listing and admin permission management | None | `AdminLayout` |
| `/admin/resources` | `AdminResourcesPage` | Administrator | Yes + admin | Learning-resource catalog | None | `AdminLayout` |
| `/admin/topics` | `AdminTopicsPage` | Administrator | Yes + admin | Topic/prerequisite catalog | None | `AdminLayout` |
| `/admin/reports` | `AdminReportsPage` | Administrator | Yes + admin | Review resource reports | None | `AdminLayout` |
| `*` | React Router `Navigate` | Public fallback | No | Redirect unknown URLs to `/` with replacement | None | None |

### Route parameters, query state, and navigation notes

- `roadmapId`, `topicId`, and `subtopicId` select Firestore-backed learning entities in route paths.
- Dashboard `view=roadmaps` switches the dashboard page into its library view; `mode=skill|academic` filters that view. These are query parameters, not separate React pages.
- The tutor reads optional `roadmapId`, `topicId`, and `prompt` query parameters on `/assistant`; the prompt is capped at 500 characters before it seeds the input. Roadmap/topic context can also be supplied by the learning page.
- `routeNavigation.ts` centralizes route labels, back destinations, and breadcrumbs; pages can supply route-specific breadcrumb/action overrides.
- Dashboard library navigation is encoded in the URL, so browser history can distinguish dashboard and library views. Other filter/tab state is generally local component state.
- The auth redirect captures the requested pathname. Since a protected route can originate from a query-param view, review whether the whole location should be preserved if return-to-view behavior is required.
- There is no dedicated `/404` or error route. Unmatched URLs return to the public landing page.

## 7. APPLICATION SHELL AND GLOBAL LAYOUT

### Provider and component hierarchy

```text
src/main.tsx
└── App
    └── ErrorBoundary
        └── ThemeProvider
            └── AuthProvider
                └── BrowserRouter
                    └── Routes
                        ├── Public page (page-owned layout)
                        ├── ProtectedRoute
                        │   └── Learner page
                        │       └── DashboardLayout / AppShell
                        │           ├── learner sidebar
                        │           ├── workspace column
                        │           │   ├── GlobalNavbar
                        │           │   └── scrollable page content
                        │           └── AIAssistantWidget overlay
                        └── ProtectedRoute(requireAdmin)
                            └── Admin page
                                └── AdminLayout
                                    ├── admin sidebar
                                    └── navbar + scrollable page content
```

### Learner shell

- `DashboardLayout.tsx` provides the shared authenticated learner shell.
- Desktop sidebar is **272px expanded** and **68px collapsed**. It uses viewport-height flex layout; branding/global navigation and account controls do not scroll with the learning content.
- The sidebar contains the role-aware brand link, Dashboard, Create Roadmap, My Roadmaps, Profile, contextual Current Learning on topic/subtopic lesson routes, and account controls.
- The **Current Learning** region has `min-h-0 flex-1 overflow-y-auto`; this is the intentional independently scrollable sidebar region for long subtopic lists.
- The workspace uses a flexible column and `min-w-0`; the **64px (`h-16`) navbar** is a non-scrolling sibling above the main `overflow-y-auto` page region. The shell uses viewport-height/hidden-overflow utilities to keep document scrolling inside the main workspace.
- At mobile widths the sidebar becomes a drawer (`w-72`, capped around `85vw`) with a backdrop; there is no separate permanent mobile subtopic sidebar.
- The content width is page-dependent. The lesson reading column is centered and capped near 900px; dashboard/roadmap pages use wider containers.

### Administrator shell

- `AdminLayout.tsx` is an independent shell rather than a role variant of `DashboardLayout`.
- Desktop admin sidebar is **256px** and has no collapse control. Its navigation list may scroll independently; the account controls remain at the bottom.
- Mobile uses an approximately 288px (`w-72`) drawer/backdrop.
- The administrator workspace has a 64px navbar above its own scrollable main content. It includes admin-specific breadcrumbs/status and Student Workspace navigation.
- The tutor drawer is part of the learner shell; the admin pages use their own layout.

### Shell styling, scroll, and responsive behavior

- Authenticated application pages are viewport-oriented (`h-dvh`/full-height shell with hidden outer overflow). Main page content is the primary vertical scroll region.
- The top navigation stays visible because it is outside the scrolling `<main>`; it is not necessary to make the content and header one scroll container.
- Learning code blocks can scroll horizontally to preserve code formatting. The tutor drawer has its own message-history scroll by design. Dialogs may constrain their own contents.
- Public/auth pages do not use the authenticated fixed shell and follow normal document flow.
- Tailwind responsive variants (`sm`, `md`, `lg`, `xl`) adapt navigation labels, grids, and drawers. The admin sidebar becomes a drawer below its desktop breakpoint; learner sidebar has expanded/collapsed desktop states and a mobile drawer.
- Light/dark values are applied through a root theme class and CSS variables in `src/index.css`; `ThemeToggle` is reused in public/auth and authenticated account controls.
- There is no separate notification center identified. Feedback is mostly inline status/error text, badges, dialogs, and action results.

### Overlays and positioning

- `AIAssistantWidget` is a right-side overlay drawer, about **430px maximum width** on desktop and full-width on small screens; it overlays rather than permanently taking width from lesson content.
- The tutor supports close, Escape, focus handling, suggested questions, message scrolling, and saved chat context/history.
- Mobile navigation uses a backdrop and higher stacking order than the workspace. The tutor drawer is layered above normal page content; its z-index is deliberately above navigation.
- `ConfirmDialog` is used for roadmap deletion. `TopicLearningPage` has a resource-issue-report form dialog. Both use modal/backdrop semantics; the topic report dialog is page-owned rather than a shared dialog primitive. Some admin delete controls are direct actions.
- The reusable confirmation dialog has explicit title/description and cancel/confirm actions; the topic report dialog collects a report reason/details and submits to the reports service.
- There is no evidence of a shared toast/notification provider.

## 8. GLOBAL SIDEBAR ANALYSIS

### Learner sidebar

| Section | Contents and behavior |
|---|---|
| Branding | PathCraft icon/name and “Learning Workspace” identity. `BrandHomeLink` wraps branding in one role-aware link; collapse control is a separate button. Expanded and collapsed states retain an accessible home label. |
| Workspace navigation | Dashboard, Create Roadmap, My Roadmaps, Profile. Current route is highlighted; My Roadmaps is also active for roadmap/topic/assessment paths and the library query view. |
| Current Learning | Shown only when the topic/subtopic learning page provides its context. Contains Back to Roadmap, topic name/progress/completed subtopic count, and ordered subtopic navigation with current/completed/locked states. Subtopic labels wrap rather than relying on ellipsis. |
| Account | User avatar/initials, display name and account identity, theme control, and logout. Email verification messaging/resend is available when relevant. Account controls stay at the bottom of the viewport shell. |

### Administrator sidebar

- Brand is administrator-specific.
- Navigation includes admin overview, Users, Resources, Topics, Reports, and Student Workspace.
- Active states follow admin route paths; the sidebar does not collapse on desktop.
- Admin account/logout/theme controls are separate from the learner sidebar.

### Navigation and contextual behavior

- Active navigation is route-derived, not stored as a separate global selection.
- Collapsed learner navigation uses icon controls and accessible labels/title text; mobile navigation uses a drawer rather than a second learning sidebar.
- Current Learning is not shown on the topic assessment route. This means the sidebar’s direct ordered lesson navigation is unavailable while answering/reviewing a quiz.
- The admin and learner shells are intentionally distinct; a signed-in administrator can move between them using Student Workspace and role-aware brand navigation.

### Evidence-based discoverability/consistency observations

- Workspace switching is link-based and asymmetric: admin has an explicit Student Workspace link, while the learner workspace relies on the brand link to return an admin account to `/admin`.
- The admin shell has no collapse affordance while the learner shell does; account/profile identity treatment is not identical between shells.
- The topic lesson has contextual sidebar navigation, but the assessment route is outside that contextual state.
- Sidebar scroll is constrained to Current Learning (learner) and the admin navigation list (admin); account and global navigation are kept separate from those regions.

## 9. GLOBAL NAVBAR ANALYSIS

### Shared learner navbar

- Implemented in `GlobalNavbar.tsx`; standard height **64px (`h-16`)**.
- Uses route-aware back action and breadcrumbs from `routeNavigation.ts`, plus optional page-supplied breadcrumbs/status/actions.
- Breadcrumbs truncate within bounded widths and expose a title tooltip; long labels can be visually shortened.
- Header remains on screen because only the main content sibling scrolls.
- Action labels/icons adapt at breakpoints. The header does not become a second full-page scroll region.
- On the dashboard the primary action is New Roadmap, with Ask AI Tutor as the global action. Pages can replace/hide these with route-specific actions.

### Navbar configuration by route

| Page/route | Back/breadcrumb treatment | Actions/status |
|---|---|---|
| Landing `/` | Public marketing header; not `GlobalNavbar` | Sign in, create account; theme control is available in the public page chrome |
| Login `/login` | Auth-page brand links to `/`; not `GlobalNavbar` | Theme toggle in header; body links to forgot password, signup, and admin login |
| Signup `/signup` | Auth-page brand links to `/`; not `GlobalNavbar` | Theme toggle in header; body link to login |
| Forgot password `/forgot-password` | Auth-page brand links to `/`; not `GlobalNavbar` | Theme toggle in header; form has a return-to-login link |
| Admin login `/admin/login` | Auth-page brand links to `/`; not `GlobalNavbar` | Theme toggle in header; body links to forgot password and learner login; signed-in non-admin state offers Student Workspace |
| Dashboard `/dashboard` | Dashboard breadcrumb; no back control | New Roadmap and Ask AI Tutor |
| Roadmap library `/dashboard?view=roadmaps` | Back to Dashboard; Dashboard / My Roadmaps breadcrumb (mode-specific label when filtered) | Ask AI Tutor in navbar; Add Roadmap is a page-body action |
| Create roadmap hub `/create-roadmap` | Back to Dashboard; Dashboard / Create Roadmap breadcrumb | Ask AI Tutor |
| Skill creator `/create-roadmap/skill` | Back to Create Roadmap; Dashboard / Create Roadmap / Skill-Based Roadmap | Ask AI Tutor |
| Syllabus creator `/create-roadmap/syllabus` | Back to Create Roadmap; Dashboard / Create Roadmap / Academic Syllabus | Ask AI Tutor |
| Roadmap detail `/roadmaps/:roadmapId` | Back destination respects supplied `location.state.from`, otherwise roadmap library; My Roadmaps / roadmap title | Page-supplied Ask AI Tutor link with roadmap context; generic tutor trigger is suppressed |
| Topic/subtopic `/roadmaps/:roadmapId/topics/:topicId[/subtopics/:subtopicId]` | Compact back action; roadmap/topic/active-subtopic breadcrumbs | Rewrite Content, contextual Ask AI Tutor, and Take Topic Quiz or locked/completed assessment status |
| Topic assessment `/roadmaps/:roadmapId/topics/:topicId/assessment` | Back to Study Material unless return state overrides it; roadmap/topic/Assessment breadcrumbs | Global Ask AI Tutor |
| Assistant `/assistant` | Back to Dashboard, or to the roadmap when `roadmapId` is supplied; AI Tutor breadcrumb | Drawer opens on route entry; normal global tutor trigger is hidden |
| Profile `/profile` | Back to Dashboard; Dashboard / Profile breadcrumb | Ask AI Tutor |
| Admin overview `/admin` | Admin Console / Overview; no back link | Administrator status; mobile navigation control; no learner navbar actions |
| Admin users `/admin/users` | Back to Admin Overview; Admin Console / Users | Administrator status; mobile navigation control; page actions in content |
| Admin resources `/admin/resources` | Back to Admin Overview; Admin Console / Resources | Administrator status; mobile navigation control; page actions in content |
| Admin topics `/admin/topics` | Back to Admin Overview; Admin Console / Topic Catalog | Administrator status; mobile navigation control; page actions in content |
| Admin reports `/admin/reports` | Back to Admin Overview; Admin Console / Reported Issues | Administrator status; mobile navigation control; page actions in content |

Public and auth pages have page-owned headers. The admin navbar is part of `AdminLayout`, not the learner `GlobalNavbar`.

### Navbar review notes

- The learning page deliberately avoids repeating every title in a large header: breadcrumb labels carry hierarchy, while lesson content contains the reading title.
- On narrow screens the back label and action labels become icon-only or hide text; accessible button labels remain important for icon-only affordances.
- Assessment’s global tutor action does not receive the lesson’s Current Learning sidebar context in the same way as the topic/subtopic page.
- `/assistant` opens the drawer on entry and hides the normal trigger. The page copy suggests a floating reopen action, but `AIAssistantWidget` does not render a separate floating trigger. After the drawer is closed, no obvious in-page control is present to reopen it.

## 10. COMPLETE PAGE-BY-PAGE ANALYSIS

### 10.1 Public landing — `LandingPage`

- **Route/workspace:** `/`, public.
- **Purpose and structure:** product hero and sign-in/create-account CTAs; skill and academic mode explanations; featured bundled roadmaps; learning preview and benefits/steps; footer links and theme control.
- **Data:** `PREBUILT_ROADMAP_TEMPLATES` feeds featured roadmap discovery. The interactive lesson preview is local, hand-authored sample content and does not read a learner’s account.
- **Interactions:** visitors can explore featured roadmap content/mode information and go to login/signup. Theme toggle is available.
- **Status:** implemented public marketing/entry flow. The preview should not be mistaken for live generated lesson output.

### 10.2 Learner login — `LoginPage`

- **Route/workspace:** `/login`, public/auth.
- **Purpose:** sign in with Firebase email/password or Google.
- **Data/flow:** Firebase Auth updates `AuthContext`; success navigates to the requested `location.state.from` destination when supplied, otherwise `/dashboard`.
- **Status/consideration:** implemented. Return state is pathname-oriented in the protected-route flow and may not restore a previous query view exactly.

### 10.3 Administrator login — `AdminLoginPage`

- **Route/workspace:** `/admin/login`, public/auth.
- **Purpose:** authenticate an existing account and allow entry only if administrator permission is resolved.
- **Data/flow:** Firebase Auth, then admin check; authorized users go to `/admin`. A non-admin signed-in user sees the access limitation and a Student Workspace path.
- **Status:** implemented, sharing the same Firebase identity system as learner routes.

### 10.4 Registration — `SignupPage`

- **Route/workspace:** `/signup`, public/auth.
- **Purpose:** create an account with email/password or Google and begin profile onboarding.
- **Data/flow:** creates the Firebase Auth account, synchronizes profile through auth state, sends verification email, then routes into the learner workspace.
- **Status:** implemented. Email verification is sent but does not generally block learner use.

### 10.5 Password reset — `ForgotPasswordPage`

- **Route/workspace:** `/forgot-password`, public/auth.
- **Purpose:** submit an email address for Firebase password-reset instructions.
- **Status:** implemented; depends on Firebase Auth delivery/configuration.

### 10.6 Dashboard and roadmap library — `StudentDashboardPage`

- **Routes/workspace:** `/dashboard`; `?view=roadmaps` and optional `&mode=skill|academic`; learner.
- **Purpose:** summarize learning and provide the roadmap list without a separate route component.
- **Dashboard content:** four overview measures (roadmaps, completed topics, overall progress, quiz average); Continue Learning feature; seven-day quiz-attempt activity chart; roadmap rows; Revision, Quiz History, and Topics insight tabs.
- **Data:** roadmaps/topics/subtopics/assessment attempts are loaded from Firestore-backed services. The weekly chart counts attempts by local calendar day over the last seven days and uses CSS bars with an accessible text description.
- **Continue Learning:** chooses a roadmap based on recent learning activity, then surfaces the next available topic and roadmap progress. It is not necessarily a user-pinned active roadmap; if activity has not yet been recorded, the feature may have no selection even when roadmaps exist.
- **Roadmap library mode:** search/filter and skill/academic views; opens roadmap detail; roadmap deletion uses `ConfirmDialog`. The dashboard displays a limited number per mode before its view-all/list affordance.
- **Insights:** weak concepts/missed answers, recent quiz results, and topic status counts; limited visible entries can be expanded within the page.
- **Status:** implemented. Layout is viewport-aware with responsive scrolling as a fallback; no claim is made here about a fresh browser measurement at specific resolutions.

### 10.7 Create-roadmap hub — `CreateRoadmapHubPage`

- **Route/workspace:** `/create-roadmap`, learner.
- **Purpose:** choose skill or academic creation and browse/select available templates.
- **Data:** bundled templates plus shared template data; mode/search/filter state.
- **Interactions:** starts a template-based route or routes into the appropriate creator. This is a hub, not a separate persisted roadmap.
- **Status:** implemented.

### 10.8 Skill roadmap creator — `CreateSkillRoadmapPage`

- **Route/workspace:** `/create-roadmap/skill`, learner.
- **Purpose:** use a suitable template or ask the AI to create a skill curriculum around a selected skill/goal.
- **Flow:** input/selection → authenticated API generation → inspectable preview → save roadmap and child topics/subtopics. The generated stage/topic preview is not an inline editor. Admin users can save a generated result as a shared roadmap template.
- **Data:** Gemini through `/api/ai/skill-roadmap`, bundled/shared templates, Firestore roadmap hierarchy, generated-content cache.
- **Status:** implemented. Shared-template creation exists, but there is no complete admin template editor/list/delete page. The shared-template service supports deletion, but no corresponding admin page flow was found.

### 10.9 Academic syllabus creator — `CreateSyllabusRoadmapPage`

- **Route/workspace:** `/create-roadmap/syllabus`, learner.
- **Purpose:** start from an academic template or convert supplied syllabus text/PDF into a roadmap.
- **Flow:** choose template or enter/upload source → validate file/input → call syllabus extraction API → inspect/edit units, topics, and prerequisites → save. A PDF is uploaded to Firebase Storage when saving.
- **Data:** `/api/ai/extract-syllabus`, Gemini, Firebase Storage, Firestore roadmap/topic/subtopic documents.
- **Status:** implemented. PDF client limit is 10 MB; extraction output is editable before persistence. Prerequisite bridge topics are separate from original syllabus unit numbering.

### 10.10 Roadmap detail — `RoadmapViewPage`

- **Route/workspace:** `/roadmaps/:roadmapId`, learner.
- **Purpose:** show roadmap progress and the ordered learning journey.
- **Structure/interactions:** compact roadmap summary and progress; All/Current/Completed filters; Expand All/Collapse All; stage/unit milestones; actual topics as flat expandable rows; subtopic details and prerequisite information; start/continue/review actions; assessment result where available.
- **Data:** roadmap, ordered topic records, subtopics, prerequisite/status/progress fields and attempts.
- **Behavior:** current/unlocked topics can be entered; locked topics are shown with lock/status treatment and cannot be opened. The first active stage is expanded by default when possible.
- **Status:** implemented for skill and academic roadmaps. Filtered stages can disappear when they contain no topics matching the current filter.

### 10.11 Topic and subtopic learning — `TopicLearningPage`

- **Routes/workspace:** `/roadmaps/:roadmapId/topics/:topicId` and `/roadmaps/:roadmapId/topics/:topicId/subtopics/:subtopicId`, learner.
- **Purpose:** provide a continuous reading/practice area and contextual lesson navigation.
- **Structure:** lesson number/position, title, optional description, completion state, then available content sections. The section set can include introductory question, overview, objectives, why it matters, theory/core concepts, applications/use cases, code examples, exercises/hints/solutions, practical tasks/projects, resources, summary, revision points, and previous/next lesson controls.
- **Data:** roadmap/topic/subtopic documents; initial/generated lesson content and versioned cache; bundled, saved, and AI resources; assessment history for weak-concept context.
- **Interactions:** select accessible subtopics from Current Learning; mark/advance through subtopics; rewrite content; open tutor; report a resource; use code copy control; go to topic assessment when all required subtopics are complete.
- **Status:** implemented. Lesson content is generated or loaded based on available stored content; not every section appears for every lesson.

### 10.12 Topic assessment — `TopicAssessmentPage`

- **Route/workspace:** `/roadmaps/:roadmapId/topics/:topicId/assessment`, learner.
- **Purpose:** test understanding after the topic learning requirements are met.
- **Gates:** locked topics or incomplete required subtopics cannot start the assessment.
- **Flow:** choose passing threshold (70/80/90) → request generated questions → answer → submit to server grading → show score, explanations, pass/fail, attempt history, retake/review/continue actions.
- **Data:** topic objectives/subtopics, generated assessment and answer token, server grading endpoint, Firestore attempts/topic/roadmap progress.
- **Status:** implemented. Passing unlocks eligible dependent topics; failed results feed weak-concept/revision behavior. No navigation warning for unsaved in-progress answers was found.

### 10.13 AI Tutor page — `AssistantPage`

- **Route/workspace:** `/assistant`, learner.
- **Purpose:** dedicated entry to the same tutor drawer used elsewhere.
- **Flow/data:** page opens `AIAssistantWidget`; context and history depend on provided learning context/Firestore conversation records and `/api/ai/assistant`.
- **Status:** partially complete UX. The drawer itself is implemented, but closing it on this route leaves no separate floating reopen trigger even though page guidance describes one.

### 10.14 Profile — `ProfilePage`

- **Route/workspace:** `/profile`, learner shell; an administrator can reach it as a signed-in user.
- **Purpose:** edit display name, preferred learning language, primary learning goal, and study-background notes. Email, role, and verification state are displayed as account information.
- **Data:** Firebase Auth and user profile record.
- **Status:** implemented for the listed profile fields; no account deletion or comprehensive identity/workspace switch was found. Verification reminders/resend are handled in the shared account UI where applicable, not as editable Profile fields.

### 10.15 Admin overview — `AdminOverviewPage`

- **Route/workspace:** `/admin`, admin-only.
- **Purpose:** administrator landing surface with user/roadmap/resource/report metrics and shared template synchronization controls.
- **Data:** Firestore aggregate/list operations and bundled/shared roadmap templates.
- **Status:** implemented. This is a lightweight operational dashboard rather than a full analytics/reporting suite.

### 10.16 Admin users — `AdminUsersPage`

- **Route/workspace:** `/admin/users`, admin-only.
- **Purpose:** inspect user records and grant/revoke administrator status.
- **Data:** user profiles and `admins` permission records; protected by frontend gate and Firestore rules.
- **Status:** implemented. Admin changes may require the affected user’s auth/profile state to refresh before all clients reflect the new role.

### 10.17 Admin resources — `AdminResourcesPage`

- **Route/workspace:** `/admin/resources`, admin-only.
- **Purpose:** add and list catalog resources with title, type, platform/source, URL, relevant topic, description, and verification state; delete existing entries.
- **Data:** catalog records in Firestore.
- **Status:** partially implemented. The service accepts an existing record ID for updates, but the page does not expose edit-existing; delete is a direct action rather than the shared confirmation dialog. The inspected learner resource flow does not directly consume this catalog collection.

### 10.18 Admin topic catalog — `AdminTopicsPage`

- **Route/workspace:** `/admin/topics`, admin-only.
- **Purpose:** add standard topic records with category, level, prerequisites, and description; list and delete them.
- **Data:** `catalogTopics`.
- **Status:** partially implemented. The service accepts an existing record ID for updates, but the UI does not expose edit-existing, and the learner roadmap creator’s inspected flow does not use this catalog as its source of curriculum.

### 10.19 Admin reports — `AdminReportsPage`

- **Route/workspace:** `/admin/reports`, admin-only.
- **Purpose:** review learner-submitted resource reports and set moderation status/notes.
- **Data:** `reports`; learner’s report flow associates reports with the resource/context.
- **Status:** implemented as a focused review queue. This is the only explicit reporting/moderation workflow identified.

## 11. CROSS-CUTTING REVIEW FINDINGS

These are evidence-based observations for a downstream UI/UX review, not changes made by this document task.

1. **Workspace model:** one Firebase account may use both layouts. The route chooses the workspace while admin permission gates only admin routes; logo navigation is role-aware but there is no explicit active-workspace selector.
2. **Assessment context:** topic/subtopic lesson routes have contextual sidebar and tutor information; the assessment route does not use the same contextual sidebar state and exposes the global tutor action.
3. **Tutor reopening:** `/assistant` opens the drawer and suppresses the normal trigger, but the widget has no floating reopen button after close.
4. **Navigation guards:** source search found no `useBlocker`, `beforeunload`, or equivalent unsaved-change guard. This applies to syllabus editing and an in-progress assessment unless another browser-level mechanism is added elsewhere.
5. **Not-found behavior:** unknown URLs redirect to the landing page, which does not explain that the requested destination was invalid.
6. **Dashboard continuation rule:** the selected roadmap is based on recent activity, not an explicit pinned/current-roadmap preference. A learner with roadmaps but no qualifying activity may see a continue-learning empty state.
7. **Admin catalog scope:** resources/topics have add/list/delete UI; service functions support more than the page currently exposes in some cases, but there is no comprehensive admin edit workflow. Resource catalog records are not the same source as the learner’s bundled, saved, and generated resources.
8. **Deletion confirmation consistency:** roadmap deletion uses a reusable confirmation dialog; admin resource/topic deletion is initiated directly in the page.
9. **Test execution:** `firestore.rules.test.ts` is a typed payload fixture, not a configured test runner. `package.json` has no test script. `security_spec.md` is a specification and should not be read as proof that its cases have been executed.
10. **Deployment/setup:** the app can be deployed as a combined Express/static host or as a Vercel frontend plus separately hosted API. The API base URL and server environment must match that choice. `start` and `clean` scripts use POSIX shell syntax, which is a portability concern for native Windows shells.
11. **Content distinction:** public landing preview text is hand-authored sample content; learner lessons are stored/generated content. Keep those data paths distinct in any product review.
12. **No unsupported roadmap assumptions:** no runtime functionality for notifications, collaboration, certificates, billing, or scheduled reminders was identified. These are absent from this implementation inventory, not asserted as planned.
