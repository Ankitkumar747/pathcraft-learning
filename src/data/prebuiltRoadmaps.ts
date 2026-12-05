import type {
  PrebuiltResourceItem,
  RoadmapMode,
  RoadmapTemplate,
  RoadmapTemplateStage,
  RoadmapTemplateTopic,
  TopicContent,
} from '../types/models';
import { EXTRA_PREBUILT_ROADMAP_TEMPLATES } from './extraPrebuiltRoadmaps';
import { standardizeRoadmapTemplate } from '../utils/roadmapCurriculum';

const RAW_PREBUILT_ROADMAP_TEMPLATES: RoadmapTemplate[] = [
  // =========================================================================
  // SKILL-BASED ROADMAPS (10)
  // =========================================================================
  {
    id: 'tpl_skill_frontend',
    title: 'Frontend Web Development Mastery',
    mode: 'skill',
    subjectOrSkill: 'Frontend Development',
    skillLevel: 'Beginner',
    category: 'Web Development',
    description:
      'Go from semantic HTML and modern CSS layouts to JavaScript, TypeScript, and production React applications.',
    learningGoal: 'Build accessible, responsive, production-grade React web applications.',
    preferredLanguage: 'English',
    estimatedHours: 60,
    topicsCount: 10,
    stagesOrUnits: [
      {
        id: 'fe_stg_1',
        title: 'Web Foundations & Responsive Layout',
        description: 'Master semantic HTML5 structure, CSS box model, Flexbox, Grid, and responsive design.',
        order: 0,
        topics: [
          {
            id: 'fe_top_1',
            title: 'Semantic HTML5 & Document Structure',
            description: 'Structure web documents meaningfully for browsers, screen readers, and search engines.',
            subtopics: [
              'HTML5 Document Anatomy',
              'Semantic Landmark Elements',
              'Document Outline and Heading Hierarchy',
              'Accessible HTML Forms',
              'HTML5 Input Types and Validation',
              'Accessible Images and Alt Attributes',
              'Figure and Figcaption',
              'Audio, Video and Captions',
            ],
            prerequisiteTitles: [],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Structure pages using semantic landmarks instead of generic divs',
              'Build accessible forms with labels, fieldsets, and native validation',
              'Audit keyboard focus order and basic ARIA attributes',
            ],
            practicalTasks: [
              'Build a multi-section portfolio landing page using only semantic HTML5',
              'Create a registration form navigable entirely with the Tab key',
            ],
            suggestedProjects: ['Accessible Personal Portfolio Shell'],
          },
          {
            id: 'fe_top_2',
            title: 'Modern CSS, Flexbox & CSS Grid',
            description: 'Design adaptive multi-device layouts using Flexbox, Grid, custom properties, and media queries.',
            subtopics: ['Box model & specificity', 'Flexbox alignment', 'CSS Grid templates', 'Responsive breakpoints'],
            prerequisiteTitles: ['Semantic HTML5 & Document Structure'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Control layout sizing and spacing predictably using the CSS box model',
              'Build 1D navigation bars with Flexbox and 2D dashboards with CSS Grid',
              'Implement mobile-first responsive rules with fluid units',
            ],
            practicalTasks: [
              'Recreate a 3-column pricing grid that collapses cleanly on mobile screens',
              'Implement light/dark theme tokens with CSS custom properties',
            ],
            suggestedProjects: ['Responsive Editorial Magazine Layout'],
          },
          {
            id: 'fe_top_3',
            title: 'Utility-First Styling with Tailwind CSS',
            description: 'Compose maintainable component interfaces quickly using utility classes and design tokens.',
            subtopics: ['Utility composition', 'Responsive modifiers', 'Hover/focus states', 'Consistent spacing scales'],
            prerequisiteTitles: ['Modern CSS, Flexbox & CSS Grid'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Translate design spacing and typography tokens into Tailwind utility classes',
              'Build responsive component cards and navigation drawers without naming collisions',
            ],
            practicalTasks: [
              'Style a responsive SaaS analytics card grid using Tailwind utilities',
            ],
            suggestedProjects: ['Design System Component Sheet'],
          },
        ],
      },
      {
        id: 'fe_stg_2',
        title: 'JavaScript Core & Browser APIs',
        description: 'Understand execution mechanics, DOM manipulation, and asynchronous HTTP workflows.',
        order: 1,
        topics: [
          {
            id: 'fe_top_4',
            title: 'Modern JavaScript (ES6+) Fundamentals',
            description: 'Write clean JavaScript using closures, array methods, destructuring, and modules.',
            subtopics: ['let/const & scope', 'Closures & higher-order functions', 'map/filter/reduce', 'ES Modules'],
            prerequisiteTitles: ['Utility-First Styling with Tailwind CSS'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Explain lexical scoping and closures with practical examples',
              'Transform complex arrays and objects immutably using ES6+ features',
            ],
            practicalTasks: [
              'Write a pure shopping-cart state utility module using reduce and map',
            ],
            suggestedProjects: ['Interactive Expense Calculator CLI/Script'],
          },
          {
            id: 'fe_top_5',
            title: 'DOM Manipulation & Browser Events',
            description: 'Connect user interactions to dynamic UI updates and browser storage.',
            subtopics: ['Event delegation', 'DOM traversal', 'Form handling', 'localStorage & URL state'],
            prerequisiteTitles: ['Modern JavaScript (ES6+) Fundamentals'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Handle dynamic lists efficiently with event delegation',
              'Persist client-side preferences safely in Web Storage',
            ],
            practicalTasks: [
              'Build a keyboard-accessible filterable task board in vanilla JavaScript',
            ],
            suggestedProjects: ['Vanilla JS Kanban Board'],
          },
          {
            id: 'fe_top_6',
            title: 'Asynchronous JavaScript & REST APIs',
            description: 'Work confidently with Promises, async/await, Fetch API, and error handling.',
            subtopics: ['Event loop & microtasks', 'Promises & async/await', 'Fetch API & JSON', 'Loading/error states'],
            prerequisiteTitles: ['DOM Manipulation & Browser Events'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Trace microtask vs macrotask execution in the browser event loop',
              'Fetch remote JSON data cleanly with AbortController and error boundaries',
            ],
            practicalTasks: [
              'Build a debounced search widget that fetches and caches API results',
            ],
            suggestedProjects: ['Live Weather & City Explorer'],
          },
        ],
      },
      {
        id: 'fe_stg_3',
        title: 'TypeScript & React Component Architecture',
        description: 'Build predictable, component-driven single-page applications with React and TypeScript.',
        order: 2,
        topics: [
          {
            id: 'fe_top_7',
            title: 'TypeScript for Frontend Engineers',
            description: 'Eliminate runtime type bugs using interfaces, unions, generics, and type narrowing.',
            subtopics: ['Primitive & object types', 'Union & literal types', 'Generics', 'Discriminated unions'],
            prerequisiteTitles: ['Asynchronous JavaScript & REST APIs'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Model API payloads and component props with strict TypeScript interfaces',
              'Use discriminated unions for exhaustive loading/success/error state handling',
            ],
            practicalTasks: [
              'Convert an existing JS utility library to strict TypeScript',
            ],
            suggestedProjects: ['Type-Safe Form Validator Library'],
          },
          {
            id: 'fe_top_8',
            title: 'React Components, Hooks & Rendering',
            description: 'Master JSX, props composition, useState, useEffect, and derived state patterns.',
            subtopics: ['Component composition', 'useState & immutability', 'useEffect cleanup', 'Custom hooks'],
            prerequisiteTitles: ['TypeScript for Frontend Engineers'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Avoid unnecessary effects by computing derived state during render',
              'Extract reusable stateful behavior into typed custom React hooks',
            ],
            practicalTasks: [
              'Create a reusable useDebouncedValue hook and usePagination hook',
            ],
            suggestedProjects: ['Interactive Course Catalog Browser'],
          },
        ],
      },
      {
        id: 'fe_stg_4',
        title: 'Routing, State & Production Delivery',
        description: 'Ship multi-view applications with client routing, testing, and web performance optimization.',
        order: 3,
        topics: [
          {
            id: 'fe_top_9',
            title: 'Client-Side Routing & Global State',
            description: 'Manage multi-page navigation, protected routes, and shared application context.',
            subtopics: ['React Router routes & params', 'Protected route guards', 'Context API patterns', 'Optimistic updates'],
            prerequisiteTitles: ['React Components, Hooks & Rendering'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Design clean nested routes and URL-driven filters with React Router',
              'Keep Context providers scoped to prevent unnecessary subtree re-renders',
            ],
            practicalTasks: [
              'Implement URL-synced filter tabs and a protected dashboard route layout',
            ],
            suggestedProjects: ['Multi-Page Learning Tracker SPA'],
          },
          {
            id: 'fe_top_10',
            title: 'Web Performance, Testing & Deployment',
            description: 'Optimize bundle size, Core Web Vitals, unit/integration tests, and production builds.',
            subtopics: ['Code splitting & lazy loading', 'Core Web Vitals (LCP/CLS)', 'Component testing', 'Vite build & CI deploy'],
            prerequisiteTitles: ['Client-Side Routing & Global State'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Reduce initial JS payload using route-based lazy loading',
              'Write component tests verifying user interactions and error states',
            ],
            practicalTasks: [
              'Audit a React app with Lighthouse and eliminate layout shifts and oversized chunks',
            ],
            suggestedProjects: ['Production-Deployed Full Frontend Capstone'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_skill_backend',
    title: 'Backend Engineering with Node.js & APIs',
    mode: 'skill',
    subjectOrSkill: 'Backend Development',
    skillLevel: 'Beginner',
    category: 'Backend & APIs',
    description:
      'Learn HTTP protocols, Node.js, REST API architecture, relational databases, authentication, and scalable backend services.',
    learningGoal: 'Design, secure, test, and deploy reliable server-side APIs.',
    preferredLanguage: 'English',
    estimatedHours: 55,
    topicsCount: 9,
    stagesOrUnits: [
      {
        id: 'be_stg_1',
        title: 'Networking, HTTP & Node.js Runtime',
        description: 'Understand how servers handle requests, streams, and asynchronous I/O.',
        order: 0,
        topics: [
          {
            id: 'be_top_1',
            title: 'HTTP Protocol, DNS & API Fundamentals',
            description: 'Master HTTP methods, status codes, headers, cookies, and TLS basics.',
            subtopics: ['Request/response lifecycle', 'Status codes (2xx/4xx/5xx)', 'Headers & CORS', 'JSON serialization'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Choose semantically accurate HTTP methods and status codes for API endpoints',
              'Diagnose CORS preflight failures and header misconfigurations',
            ],
            practicalTasks: [
              'Inspect live API requests with curl and document header/status behavior',
            ],
            suggestedProjects: ['HTTP Request Inspector Script'],
          },
          {
            id: 'be_top_2',
            title: 'Node.js Runtime, Modules & Async I/O',
            description: 'Build command-line and server utilities using Node event loop, fs, and environment config.',
            subtopics: ['Node event loop', 'Async fs & streams', 'Environment variables', 'Process lifecycle'],
            prerequisiteTitles: ['HTTP Protocol, DNS & API Fundamentals'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Process large files efficiently using Node.js streams instead of buffering whole payloads',
              'Manage secrets safely with environment configuration and graceful shutdown hooks',
            ],
            practicalTasks: [
              'Create a streaming log parser CLI tool in Node.js',
            ],
            suggestedProjects: ['Log Analyzer & Summary CLI'],
          },
        ],
      },
      {
        id: 'be_stg_2',
        title: 'Express & RESTful API Design',
        description: 'Structure clean controllers, middleware pipelines, and input validation.',
        order: 1,
        topics: [
          {
            id: 'be_top_3',
            title: 'Express Routing & Middleware Architecture',
            description: 'Compose request validation, logging, and centralized error-handling middleware.',
            subtopics: ['Router modularization', 'Middleware execution order', 'Error-handling middleware', 'Request timeouts'],
            prerequisiteTitles: ['Node.js Runtime, Modules & Async I/O'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Organize routes, controllers, and service layers cleanly',
              'Implement centralized Express error middleware returning structured JSON errors',
            ],
            practicalTasks: [
              'Build a modular REST API with request-id logging and error normalization',
            ],
            suggestedProjects: ['RESTful Bookmark Manager API'],
          },
          {
            id: 'be_top_4',
            title: 'Schema Validation & Defensive API Contracts',
            description: 'Validate all incoming payloads, query params, and rate limits before touching business logic.',
            subtopics: ['Input schema validation', 'Pagination & filtering', 'Rate limiting', 'Idempotency'],
            prerequisiteTitles: ['Express Routing & Middleware Architecture'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Reject malformed inputs at the API boundary with clear 400 validation messages',
              'Implement cursor/offset pagination and basic IP rate limiting',
            ],
            practicalTasks: [
              'Add strict payload validation and pagination to a multi-resource Express router',
            ],
            suggestedProjects: ['Hardened Public Catalog API'],
          },
        ],
      },
      {
        id: 'be_stg_3',
        title: 'Databases, Authentication & Security',
        description: 'Persist structured data safely and enforce authentication and authorization rules.',
        order: 2,
        topics: [
          {
            id: 'be_top_5',
            title: 'Database Modeling & Parameterized Queries',
            description: 'Design normalized schemas, indexes, and injection-proof queries.',
            subtopics: ['SQL vs NoSQL tradeoffs', 'Foreign keys & indexes', 'Parameterized queries', 'Transactions'],
            prerequisiteTitles: ['Schema Validation & Defensive API Contracts'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Prevent SQL/NoSQL injection using strict parameterized bindings',
              'Wrap multi-step balance or inventory updates inside atomic transactions',
            ],
            practicalTasks: [
              'Design a schema for users, orders, and line items with ACID checkout transaction',
            ],
            suggestedProjects: ['Inventory & Order Ledger Service'],
          },
          {
            id: 'be_top_6',
            title: 'Authentication, Password Hashing & RBAC',
            description: 'Verify user identity using bcrypt/Argon2, JWT or session tokens, and role checks.',
            subtopics: ['Password hashing & salting', 'JWT & token verification', 'Role-based access control', 'OAuth 2.0 overview'],
            prerequisiteTitles: ['Database Modeling & Parameterized Queries'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Never store plaintext passwords; verify credentials via salted adaptive hashes',
              'Enforce ownership and role checks in every protected route handler',
            ],
            practicalTasks: [
              'Implement bearer-token verification middleware with ownership enforcement',
            ],
            suggestedProjects: ['Multi-Role Task & Team API'],
          },
          {
            id: 'be_top_7',
            title: 'API Security Hardening & OWASP Top 10',
            description: 'Protect services against CSRF, SSRF, broken object-level auth, and secret leaks.',
            subtopics: ['Security headers (Helmet)', 'BOLA/IDOR prevention', 'Safe outbound requests', 'Audit logging'],
            prerequisiteTitles: ['Authentication, Password Hashing & RBAC'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Identify and remediate Broken Object Level Authorization (IDOR) bugs',
              'Configure strict CORS origins and security headers for API servers',
            ],
            practicalTasks: [
              'Perform a security checklist audit against an Express backend',
            ],
            suggestedProjects: ['Security-Hardened Auth Gateway'],
          },
        ],
      },
      {
        id: 'be_stg_4',
        title: 'Caching, Testing & Cloud Operations',
        description: 'Scale APIs reliably with caching, background jobs, automated tests, and monitoring.',
        order: 3,
        topics: [
          {
            id: 'be_top_8',
            title: 'Caching Strategies & Background Jobs',
            description: 'Reduce database load using cache-aside patterns, TTL invalidation, and job queues.',
            subtopics: ['Cache-aside pattern', 'TTL & cache invalidation', 'Async job queues', 'Retries & backoff'],
            prerequisiteTitles: ['API Security Hardening & OWASP Top 10'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Select appropriate cache TTLs and avoid stale-data pitfalls',
              'Offload slow email/PDF processing to asynchronous workers',
            ],
            practicalTasks: [
              'Add an in-memory/Redis cache layer with explicit invalidation on writes',
            ],
            suggestedProjects: ['High-Throughput URL Shortener API'],
          },
          {
            id: 'be_top_9',
            title: 'API Testing, Health Checks & Deployment',
            description: 'Write integration tests, structured logs, readiness probes, and container builds.',
            subtopics: ['Integration test suites', 'Structured logging', 'Health & readiness probes', 'Containerization'],
            prerequisiteTitles: ['Caching Strategies & Background Jobs'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Test API endpoints end-to-end including auth failures and validation errors',
              'Expose clean /api/health diagnostics without leaking secrets',
            ],
            practicalTasks: [
              'Build a reproducible Dockerfile and automated test suite for a Node API',
            ],
            suggestedProjects: ['Containerized Production REST Service'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_skill_fullstack',
    title: 'Full-Stack Web Engineering (React + Node + DB)',
    mode: 'skill',
    subjectOrSkill: 'Full-Stack Development',
    skillLevel: 'Intermediate',
    category: 'Web Development',
    description:
      'Bridge frontend React architecture with backend APIs, authentication, databases, file uploads, and cloud deployment.',
    learningGoal: 'Architect and ship end-to-end full-stack web applications solo.',
    preferredLanguage: 'English',
    estimatedHours: 70,
    topicsCount: 8,
    stagesOrUnits: [
      {
        id: 'fs_stg_1',
        title: 'End-to-End Architecture & Type Contracts',
        description: 'Design unified TypeScript domain models shared across client UI and backend routes.',
        order: 0,
        topics: [
          {
            id: 'fs_top_1',
            title: 'Full-Stack System Architecture & Shared Types',
            description: 'Map user journeys across browser UI, API layer, auth boundary, and database collections.',
            subtopics: ['Client-server boundaries', 'Shared DTO schemas', 'Monorepo/unified Vite+Express', 'Error envelopes'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Design clean request/response TypeScript types shared between React and Express',
              'Separate public metadata from server-enforced secrets and private fields',
            ],
            practicalTasks: ['Draft an architecture diagram and shared models.ts for a SaaS app'],
            suggestedProjects: ['Full-Stack Architecture Blueprint'],
          },
          {
            id: 'fs_top_2',
            title: 'Server-Verified Auth & Session Lifecycle',
            description: 'Synchronize client auth state with backend token verification on every protected call.',
            subtopics: ['Bearer ID token flow', 'Auth context sync', 'Protected API middleware', 'Role verification'],
            prerequisiteTitles: ['Full-Stack System Architecture & Shared Types'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Pass verified auth tokens from React clients to Express middleware cleanly',
              'Handle expired tokens and unauthenticated redirects gracefully',
            ],
            practicalTasks: ['Wire Firebase/JWT verification middleware to a React AuthContext'],
            suggestedProjects: ['Authenticated User Workspace Shell'],
          },
        ],
      },
      {
        id: 'fs_stg_2',
        title: 'Data Persistence & Reactive UI Flows',
        description: 'Connect forms, mutations, optimistic UI, and relational/document storage.',
        order: 1,
        topics: [
          {
            id: 'fs_top_3',
            title: 'Database Modeling & Atomic Mutations',
            description: 'Model one-to-many and many-to-many entities with batch writes and consistency rules.',
            subtopics: ['Schema normalization', 'Batch/transactional writes', 'Index planning', 'Pagination queries'],
            prerequisiteTitles: ['Server-Verified Auth & Session Lifecycle'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Avoid N+1 queries and partial updates using atomic batches or SQL transactions',
            ],
            practicalTasks: ['Implement cascade delete and progress rollup updates in a single workflow'],
            suggestedProjects: ['Project & Milestone Tracker Backend'],
          },
          {
            id: 'fs_top_4',
            title: 'Data Fetching, Caching & Form UX',
            description: 'Build resilient client data layers with loading skeletons, inline validation, and retries.',
            subtopics: ['Controlled vs schema forms', 'Optimistic updates', 'Error recovery UI', 'Skeleton loading states'],
            prerequisiteTitles: ['Database Modeling & Atomic Mutations'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Keep UI state synchronized with server mutations without stale views',
            ],
            practicalTasks: ['Build an inline-validated editor with optimistic save feedback'],
            suggestedProjects: ['Collaborative Notes & Bookmark App'],
          },
        ],
      },
      {
        id: 'fs_stg_3',
        title: 'Files, AI/External Integrations & Security',
        description: 'Safely proxy third-party APIs, handle file uploads, and enforce security boundaries.',
        order: 2,
        topics: [
          {
            id: 'fs_top_5',
            title: 'Server-Side API Proxies & Structured Outputs',
            description: 'Keep private API keys on the server while streaming or returning validated JSON to React.',
            subtopics: ['Proxy route design', 'Payload size caps', 'Schema validation', 'Graceful fallback errors'],
            prerequisiteTitles: ['Data Fetching, Caching & Form UX'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Ensure zero sensitive API keys appear in client bundles',
            ],
            practicalTasks: ['Create an /api/* endpoint returning validated structured JSON'],
            suggestedProjects: ['Server-Proxied Smart Analyzer Tool'],
          },
          {
            id: 'fs_top_6',
            title: 'File Uploads, Object Storage & Validation',
            description: 'Upload PDFs and images safely with MIME checks, size limits, and signed URLs.',
            subtopics: ['FileReader & multipart', 'MIME & size verification', 'Cloud Storage buckets', 'Metadata records'],
            prerequisiteTitles: ['Server-Side API Proxies & Structured Outputs'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Validate file size and extension on both client and server/storage rules',
            ],
            practicalTasks: ['Build a PDF upload dropzone connected to cloud object storage'],
            suggestedProjects: ['Document Vault & Previewer'],
          },
        ],
      },
      {
        id: 'fs_stg_4',
        title: 'Observability, Testing & Deployment',
        description: 'Prepare full-stack apps for real users with build pipelines and reliability checks.',
        order: 3,
        topics: [
          {
            id: 'fs_top_7',
            title: 'End-to-End Testing & Error Boundaries',
            description: 'Catch client crashes with React ErrorBoundaries and verify critical paths end-to-end.',
            subtopics: ['React ErrorBoundary', 'Friendly error formatting', 'API contract tests', 'Smoke checks'],
            prerequisiteTitles: ['File Uploads, Object Storage & Validation'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Replace raw technical exceptions with actionable user-friendly messages',
            ],
            practicalTasks: ['Add global error formatting and integration smoke checks'],
            suggestedProjects: ['Resilient Production App Suite'],
          },
          {
            id: 'fs_top_8',
            title: 'Production Builds, Environment Config & Release',
            description: 'Bundle client assets, serve static + API routes cleanly, and verify live environments.',
            subtopics: ['Vite production build', 'Express static serving', 'Env var separation', 'Post-deploy verification'],
            prerequisiteTitles: ['End-to-End Testing & Error Boundaries'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Configure single-origin dev and production server builds cleanly',
            ],
            practicalTasks: ['Verify npm run build and production server startup on port 3000'],
            suggestedProjects: ['Shipped Full-Stack Portfolio Application'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_skill_python',
    title: 'Python Programming & Practical Automation',
    mode: 'skill',
    subjectOrSkill: 'Python Development',
    skillLevel: 'Beginner',
    category: 'Programming Languages',
    description:
      'Build a strong foundation in Python syntax, data structures, OOP, file automation, REST APIs, and FastAPI web services.',
    learningGoal: 'Write clean, idiomatic Python scripts, automation tools, and backend APIs.',
    preferredLanguage: 'English',
    estimatedHours: 50,
    topicsCount: 9,
    stagesOrUnits: [
      {
        id: 'py_stg_1',
        title: 'Python Core Syntax & Problem Solving',
        description: 'Learn variables, control flow, functions, and clean Pythonic coding habits.',
        order: 0,
        topics: [
          {
            id: 'py_top_1',
            title: 'Variables, Types & Control Flow in Python',
            description: 'Understand dynamic typing, strings, conditionals, and iteration patterns.',
            subtopics: ['int/float/str/bool', 'f-strings', 'if/elif/else', 'for & while loops'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Write readable branching and looping logic following PEP 8 style',
              'Format outputs cleanly using f-strings and string methods',
            ],
            practicalTasks: ['Build an interactive unit & currency converter CLI'],
            suggestedProjects: ['CLI Smart Study Timer & Planner'],
          },
          {
            id: 'py_top_2',
            title: 'Functions, Scope & Error Handling',
            description: 'Decompose programs into modular functions with type hints and exception handling.',
            subtopics: ['def, args & kwargs', 'Type hints', 'try/except/finally', 'Virtual environments (venv)'],
            prerequisiteTitles: ['Variables, Types & Control Flow in Python'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Isolate project dependencies inside Python virtual environments',
              'Handle expected failures explicitly with specific exception classes',
            ],
            practicalTasks: ['Refactor a script into typed helper functions with robust input validation'],
            suggestedProjects: ['Fault-Tolerant CSV Validator'],
          },
        ],
      },
      {
        id: 'py_stg_2',
        title: 'Built-in Data Structures & OOP',
        description: 'Choose the right Python collections and design clean classes.',
        order: 1,
        topics: [
          {
            id: 'py_top_3',
            title: 'Lists, Tuples, Sets & Dictionaries',
            description: 'Leverage Python collections and comprehensions for fast, expressive data processing.',
            subtopics: ['List & dict comprehensions', 'Set operations', 'Hash lookup efficiency', 'collections module'],
            prerequisiteTitles: ['Functions, Scope & Error Handling'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Replace nested loops with O(1) dictionary or set lookups',
              'Write readable list and dictionary comprehensions',
            ],
            practicalTasks: ['Compute word frequency and unique tag analytics from text logs'],
            suggestedProjects: ['Text Corpus Analyzer'],
          },
          {
            id: 'py_top_4',
            title: 'Object-Oriented Python & Dataclasses',
            description: 'Model real-world entities cleanly using classes, inheritance, and @dataclass.',
            subtopics: ['Classes & __init__', 'Encapsulation & properties', 'Inheritance vs composition', 'dataclasses'],
            prerequisiteTitles: ['Lists, Tuples, Sets & Dictionaries'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Use @dataclass to reduce boilerplate in domain models',
              'Favor composition over deep inheritance hierarchies',
            ],
            practicalTasks: ['Design a library inventory model with Member, Book, and Loan dataclasses'],
            suggestedProjects: ['Library Inventory Engine'],
          },
        ],
      },
      {
        id: 'py_stg_3',
        title: 'Files, APIs & Automation',
        description: 'Automate spreadsheets, JSON workflows, and external HTTP integrations.',
        order: 2,
        topics: [
          {
            id: 'py_top_5',
            title: 'File I/O, Pathlib, CSV & JSON Processing',
            description: 'Read, transform, and export structured files safely using context managers.',
            subtopics: ['with open() context managers', 'pathlib.Path', 'csv & json modules', 'Batch file automation'],
            prerequisiteTitles: ['Object-Oriented Python & Dataclasses'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Navigate cross-platform file paths reliably with pathlib',
              'Parse and serialize CSV and JSON reports safely',
            ],
            practicalTasks: ['Automate organizing messy Downloads folders by file type and date'],
            suggestedProjects: ['Automated Expense CSV-to-JSON Pipeline'],
          },
          {
            id: 'py_top_6',
            title: 'Working with External APIs in Python',
            description: 'Consume REST APIs with httpx/requests, pagination, retries, and env secrets.',
            subtopics: ['HTTP GET/POST with httpx', 'Query params & headers', 'Rate-limit handling', 'dotenv secrets'],
            prerequisiteTitles: ['File I/O, Pathlib, CSV & JSON Processing'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Handle non-2xx API responses and network timeouts gracefully',
            ],
            practicalTasks: ['Fetch GitHub repository metrics and export a Markdown summary'],
            suggestedProjects: ['API Digest & Notification Script'],
          },
        ],
      },
      {
        id: 'py_stg_4',
        title: 'Testing, Packaging & Web Services',
        description: 'Verify correctness with pytest and expose Python logic via FastAPI.',
        order: 3,
        topics: [
          {
            id: 'py_top_7',
            title: 'Automated Testing with Pytest',
            description: 'Write unit tests, fixtures, parametrized cases, and mocks.',
            subtopics: ['Test discovery', 'Fixtures & setup', 'Parametrized tests', 'Mocking HTTP calls'],
            prerequisiteTitles: ['Working with External APIs in Python'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Verify edge cases efficiently using @pytest.mark.parametrize',
            ],
            practicalTasks: ['Write a 15-test pytest suite covering edge cases for a parser'],
            suggestedProjects: ['Test-Verified Utility Package'],
          },
          {
            id: 'py_top_8',
            title: 'Building REST APIs with FastAPI & Pydantic',
            description: 'Create high-performance typed Python web APIs with automatic validation.',
            subtopics: ['FastAPI route decorators', 'Pydantic models', 'Dependency injection', 'Async endpoints'],
            prerequisiteTitles: ['Automated Testing with Pytest'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Validate request bodies automatically with Pydantic schemas',
            ],
            practicalTasks: ['Build a CRUD FastAPI service with interactive OpenAPI docs'],
            suggestedProjects: ['Student Notes FastAPI Backend'],
          },
          {
            id: 'py_top_9',
            title: 'Python Packaging, Logging & Deployment',
            description: 'Structure pyproject.toml packages, structured logging, and deployable services.',
            subtopics: ['pyproject.toml', 'logging module', 'CLI with argparse/Typer', 'Deploying FastAPI'],
            prerequisiteTitles: ['Building REST APIs with FastAPI & Pydantic'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Replace print debugging with configurable structured logging',
            ],
            practicalTasks: ['Package an application cleanly with pyproject.toml and run tests in CI'],
            suggestedProjects: ['Deployable Python Microservice'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_skill_java',
    title: 'Java Programming & Object-Oriented Systems',
    mode: 'skill',
    subjectOrSkill: 'Java Programming',
    skillLevel: 'Beginner',
    category: 'Programming Languages',
    description:
      'Master Java syntax, OOP architecture, Collections Framework, Streams, concurrency, and Spring Boot API basics.',
    learningGoal: 'Build well-structured, strongly typed object-oriented Java applications and services.',
    preferredLanguage: 'English',
    estimatedHours: 60,
    topicsCount: 9,
    stagesOrUnits: [
      {
        id: 'jv_stg_1',
        title: 'Core Java & JVM Foundations',
        description: 'Understand compilation, strong static typing, control flow, and methods.',
        order: 0,
        topics: [
          {
            id: 'jv_top_1',
            title: 'JVM Architecture, Types & Control Flow',
            description: 'Learn how bytecode runs on the JVM alongside Java primitives, arrays, and loops.',
            subtopics: ['JDK vs JRE vs JVM', 'Primitive vs reference types', 'Conditionals & loops', 'Arrays & Strings'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Differentiate stack primitive values from heap object references',
              'Avoid String concatenation overhead using StringBuilder',
            ],
            practicalTasks: ['Write a console grade-book analyzer using arrays and methods'],
            suggestedProjects: ['Console Student Grade Calculator'],
          },
          {
            id: 'jv_top_2',
            title: 'Methods, Packages & Memory Fundamentals',
            description: 'Organize classes into packages, overload methods, and understand garbage collection.',
            subtopics: ['Method overloading', 'Package structure', 'Static vs instance members', 'Garbage collection basics'],
            prerequisiteTitles: ['JVM Architecture, Types & Control Flow'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Separate utility static methods from stateful object methods cleanly',
            ],
            practicalTasks: ['Structure a multi-package Java Maven/Gradle project'],
            suggestedProjects: ['Modular CLI Banking Simulator'],
          },
        ],
      },
      {
        id: 'jv_stg_2',
        title: 'Object-Oriented Programming & SOLID',
        description: 'Design extensible systems using encapsulation, interfaces, and polymorphism.',
        order: 1,
        topics: [
          {
            id: 'jv_top_3',
            title: 'Classes, Encapsulation & Inheritance',
            description: 'Protect invariants via access modifiers, constructors, and clean class hierarchies.',
            subtopics: ['Access modifiers', 'Constructors & this/super', 'Method overriding', 'equals & hashCode'],
            prerequisiteTitles: ['Methods, Packages & Memory Fundamentals'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Override equals() and hashCode() consistently for value objects',
            ],
            practicalTasks: ['Implement an Account hierarchy with Savings and Checking rules'],
            suggestedProjects: ['Object-Oriented Banking Core'],
          },
          {
            id: 'jv_top_4',
            title: 'Interfaces, Polymorphism & SOLID Principles',
            description: 'Decouple business logic using interfaces, records, and dependency inversion.',
            subtopics: ['Interfaces & default methods', 'Abstract classes', 'Java Records', 'SOLID design rules'],
            prerequisiteTitles: ['Classes, Encapsulation & Inheritance'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Program to interfaces to make components swappable and testable',
            ],
            practicalTasks: ['Refactor a tightly coupled notification class using a MessageSender interface'],
            suggestedProjects: ['Plugin-Based Payment Processor'],
          },
        ],
      },
      {
        id: 'jv_stg_3',
        title: 'Collections, Generics & Functional Java',
        description: 'Process data cleanly using generics, collections, exceptions, and Streams.',
        order: 2,
        topics: [
          {
            id: 'jv_top_5',
            title: 'Generics & Java Collections Framework',
            description: 'Choose correctly among ArrayList, LinkedList, HashMap, TreeMap, and HashSet.',
            subtopics: ['Type parameters & bounds', 'List vs Set vs Map', 'Comparable & Comparator', 'Time complexities'],
            prerequisiteTitles: ['Interfaces, Polymorphism & SOLID Principles'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Pick the optimal Collection implementation based on lookup and ordering needs',
            ],
            practicalTasks: ['Build an in-memory course catalog indexed by HashMap and sorted with Comparator'],
            suggestedProjects: ['In-Memory Search & Ranking Index'],
          },
          {
            id: 'jv_top_6',
            title: 'Exceptions, Lambdas & Stream API',
            description: 'Handle checked/unchecked errors and write declarative data pipelines.',
            subtopics: ['Checked vs unchecked exceptions', 'try-with-resources', 'Lambdas & Optional', 'Stream map/filter/collect'],
            prerequisiteTitles: ['Generics & Java Collections Framework'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Use Optional safely to eliminate NullPointerException chains',
              'Aggregate collections declaratively with Stream collectors',
            ],
            practicalTasks: ['Process order datasets with Streams to compute category revenue reports'],
            suggestedProjects: ['Sales Analytics Stream Engine'],
          },
        ],
      },
      {
        id: 'jv_stg_4',
        title: 'Concurrency, Persistence & Spring Boot',
        description: 'Build multi-threaded, database-backed Java REST services tested with JUnit.',
        order: 3,
        topics: [
          {
            id: 'jv_top_7',
            title: 'Multithreading & ExecutorService',
            description: 'Run concurrent tasks safely without race conditions or deadlocks.',
            subtopics: ['Thread lifecycle', 'Synchronized & locks', 'ExecutorService', 'CompletableFuture'],
            prerequisiteTitles: ['Exceptions, Lambdas & Stream API'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Use thread pools via ExecutorService instead of spawning unmanaged threads',
            ],
            practicalTasks: ['Run parallel file checksum computations using CompletableFuture'],
            suggestedProjects: ['Concurrent Web Link Checker'],
          },
          {
            id: 'jv_top_8',
            title: 'JUnit Testing & JDBC Persistence',
            description: 'Verify Java components with JUnit 5 and interact safely with SQL databases.',
            subtopics: ['JUnit 5 assertions', 'PreparedStatement', 'Connection pooling', 'Transaction rollback'],
            prerequisiteTitles: ['Multithreading & ExecutorService'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Prevent SQL injection in Java using JDBC PreparedStatement',
            ],
            practicalTasks: ['Write JUnit 5 tests for a DAO repository class'],
            suggestedProjects: ['Tested Inventory DAO Layer'],
          },
          {
            id: 'jv_top_9',
            title: 'Spring Boot REST APIs & Dependency Injection',
            description: 'Create production-ready REST endpoints using Spring IoC, controllers, and JPA.',
            subtopics: ['IoC container & beans', '@RestController', 'Spring Data JPA', 'DTO validation'],
            prerequisiteTitles: ['JUnit Testing & JDBC Persistence'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Build layered Spring Boot APIs separating Controller, Service, and Repository layers',
            ],
            practicalTasks: ['Create a Spring Boot REST API with validation and H2/PostgreSQL persistence'],
            suggestedProjects: ['Campus Event Management Spring API'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_skill_android',
    title: 'Android App Development with Kotlin & Compose',
    mode: 'skill',
    subjectOrSkill: 'Android Development',
    skillLevel: 'Beginner',
    category: 'Mobile Development',
    description:
      'Build modern native Android apps using Kotlin, Jetpack Compose, MVVM architecture, Room local storage, and Retrofit.',
    learningGoal: 'Design and build clean, offline-capable native Android applications.',
    preferredLanguage: 'English',
    estimatedHours: 65,
    topicsCount: 9,
    stagesOrUnits: [
      {
        id: 'an_stg_1',
        title: 'Kotlin & Android Studio Fundamentals',
        description: 'Learn Kotlin null safety, coroutines basics, and Android project structure.',
        order: 0,
        topics: [
          {
            id: 'an_top_1',
            title: 'Kotlin Language & Null Safety Essentials',
            description: 'Master Kotlin val/var, nullable types, data classes, and extension functions.',
            subtopics: ['Null safety (?., ?:, let)', 'Data & sealed classes', 'Higher-order functions', 'Scope functions'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Eliminate null pointer crashes at compile time using Kotlin nullable types',
              'Model UI states cleanly using sealed interfaces',
            ],
            practicalTasks: ['Build a Kotlin console state machine using sealed classes'],
            suggestedProjects: ['Kotlin Quiz Engine Logic'],
          },
          {
            id: 'an_top_2',
            title: 'Android App Lifecycle & Project Anatomy',
            description: 'Understand Activities, Manifest permissions, Gradle builds, and configuration changes.',
            subtopics: ['Activity lifecycle callbacks', 'AndroidManifest.xml', 'Gradle dependencies', 'Logcat debugging'],
            prerequisiteTitles: ['Kotlin Language & Null Safety Essentials'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Handle screen rotations and process death cleanly without losing user state',
            ],
            practicalTasks: ['Log lifecycle transitions across rotation and backgrounding'],
            suggestedProjects: ['Lifecycle Diagnostics Starter App'],
          },
        ],
      },
      {
        id: 'an_stg_2',
        title: 'Declarative UI with Jetpack Compose',
        description: 'Build responsive Material 3 interfaces with state hoisting and Navigation.',
        order: 1,
        topics: [
          {
            id: 'an_top_3',
            title: 'Jetpack Compose Basics & Material 3',
            description: 'Compose layouts with Column, Row, Box, Modifiers, and Material 3 components.',
            subtopics: ['@Composable functions', 'Modifiers order', 'Material 3 theming', 'LazyColumn lists'],
            prerequisiteTitles: ['Android App Lifecycle & Project Anatomy'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Build smooth scrollable feeds with LazyColumn and proper item keys',
            ],
            practicalTasks: ['Create an adaptive course card list using Material 3 and LazyColumn'],
            suggestedProjects: ['Study Flashcards Compose UI'],
          },
          {
            id: 'an_top_4',
            title: 'State Hoisting & Compose Navigation',
            description: 'Keep composables stateless and wire type-safe multi-screen navigation.',
            subtopics: ['remember & rememberSaveable', 'State hoisting pattern', 'NavHost & routes', 'Deep links'],
            prerequisiteTitles: ['Jetpack Compose Basics & Material 3'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Follow unidirectional data flow by hoisting state out of leaf composables',
            ],
            practicalTasks: ['Connect a list screen to a detail screen using Jetpack Navigation'],
            suggestedProjects: ['Multi-Screen Campus Guide App'],
          },
        ],
      },
      {
        id: 'an_stg_3',
        title: 'Architecture, Coroutines & Networking',
        description: 'Structure scalable MVVM apps with StateFlow and asynchronous API clients.',
        order: 2,
        topics: [
          {
            id: 'an_top_5',
            title: 'MVVM, ViewModel & StateFlow',
            description: 'Separate UI rendering from business logic using ViewModel and reactive Kotlin Flows.',
            subtopics: ['ViewModel lifecycle', 'StateFlow vs SharedFlow', 'Unidirectional data flow', 'Repository pattern'],
            prerequisiteTitles: ['State Hoisting & Compose Navigation'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Expose immutable UiState via StateFlow collected safely with collectAsStateWithLifecycle',
            ],
            practicalTasks: ['Refactor screen state into a ViewModel with Loading/Success/Error states'],
            suggestedProjects: ['MVVM Habit Tracker'],
          },
          {
            id: 'an_top_6',
            title: 'Kotlin Coroutines & Retrofit Networking',
            description: 'Fetch remote JSON safely off the main thread using suspend functions and structured concurrency.',
            subtopics: ['Dispatchers (Main/IO)', 'viewModelScope', 'Retrofit + Kotlinx Serialization', 'Error mapping'],
            prerequisiteTitles: ['MVVM, ViewModel & StateFlow'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Execute network requests safely inside viewModelScope without blocking the UI thread',
            ],
            practicalTasks: ['Connect an Android screen to a public REST API with pull-to-refresh'],
            suggestedProjects: ['Offline-Friendly Tech News Reader'],
          },
        ],
      },
      {
        id: 'an_stg_4',
        title: 'Local Persistence, Testing & Release',
        description: 'Store offline data with Room, write tests, and prepare signed app bundles.',
        order: 3,
        topics: [
          {
            id: 'an_top_7',
            title: 'Offline Storage with Room & DataStore',
            description: 'Cache structured SQLite data with Room DAOs and user preferences with DataStore.',
            subtopics: ['Room @Entity & @Dao', 'Flow queries', 'Preferences DataStore', 'Offline-first sync'],
            prerequisiteTitles: ['Kotlin Coroutines & Retrofit Networking'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Observe live SQLite updates reactively via Room Flow queries',
            ],
            practicalTasks: ['Persist bookmarked articles locally in Room'],
            suggestedProjects: ['Offline-First Study Planner'],
          },
          {
            id: 'an_top_8',
            title: 'Dependency Injection & Automated Testing',
            description: 'Manage dependencies cleanly with Hilt and test ViewModels and Compose UI.',
            subtopics: ['Hilt modules & @Inject', 'ViewModel unit tests', 'Compose UI testing', 'Fake repositories'],
            prerequisiteTitles: ['Offline Storage with Room & DataStore'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Test ViewModels deterministically by injecting fake Repository implementations',
            ],
            practicalTasks: ['Write unit tests for a ViewModel and UI tests for a login form'],
            suggestedProjects: ['Tested Android Notes App'],
          },
          {
            id: 'an_top_9',
            title: 'Performance Profiling & Play Store Readiness',
            description: 'Reduce recompositions, configure R8 shrinking, and generate signed App Bundles.',
            subtopics: ['Recomposition profiling', 'WorkManager background sync', 'R8/ProGuard', 'Signed AAB builds'],
            prerequisiteTitles: ['Dependency Injection & Automated Testing'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Inspect Compose stability and reduce jank in scrolling lists',
            ],
            practicalTasks: ['Configure release minifyEnabled and inspect APK/AAB size'],
            suggestedProjects: ['Release-Ready Android Capstone'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_skill_dsa_career',
    title: 'Data Structures, Algorithms & Coding Mastery',
    mode: 'skill',
    subjectOrSkill: 'Data Structures & Algorithms',
    skillLevel: 'Intermediate',
    category: 'Algorithms & CS',
    description:
      'Build systematic problem-solving instincts across complexity analysis, hashing, trees, graphs, and dynamic programming.',
    learningGoal: 'Solve algorithmic coding challenges efficiently and explain time/space tradeoffs clearly.',
    preferredLanguage: 'English',
    estimatedHours: 75,
    topicsCount: 10,
    stagesOrUnits: [
      {
        id: 'dsac_stg_1',
        title: 'Complexity & Core Linear Patterns',
        description: 'Analyze runtime rigorously and master array, pointer, and hash map techniques.',
        order: 0,
        topics: [
          {
            id: 'dsac_top_1',
            title: 'Asymptotic Analysis & Big-O Tradeoffs',
            description: 'Evaluate time and auxiliary space complexity for iterative and recursive solutions.',
            subtopics: ['Big-O, Theta, Omega', 'Amortized analysis', 'Space-time tradeoffs', 'Recurrence intuition'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Derive tight time and space bounds from loop structures and recursion trees',
            ],
            practicalTasks: ['Benchmark O(n^2) vs O(n log n) vs O(n) implementations on 100k inputs'],
            suggestedProjects: ['Complexity Benchmarking Notebook'],
          },
          {
            id: 'dsac_top_2',
            title: 'Arrays, Two Pointers & Sliding Window',
            description: 'Turn brute-force O(n^2) array scans into linear-time pointer techniques.',
            subtopics: ['Prefix sums', 'Opposite-direction pointers', 'Fixed & variable sliding windows', 'In-place partitioning'],
            prerequisiteTitles: ['Asymptotic Analysis & Big-O Tradeoffs'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Identify monotonic window invariants to shrink/expand sliding windows in O(n)',
            ],
            practicalTasks: ['Solve 5 canonical sliding window and prefix sum problems'],
            suggestedProjects: ['Windowed Metrics Stream Analyzer'],
          },
          {
            id: 'dsac_top_3',
            title: 'Hash Maps, Sets & Frequency Counting',
            description: 'Achieve O(1) average lookup for grouping, deduplication, and complement search.',
            subtopics: ['Hash collisions & load factor', 'Complement lookup', 'Anagram grouping', 'LRU cache intuition'],
            prerequisiteTitles: ['Arrays, Two Pointers & Sliding Window'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Design an O(1) LRU Cache combining a hash map and doubly linked list',
            ],
            practicalTasks: ['Implement an LRU Cache class with unit tests'],
            suggestedProjects: ['Custom O(1) LRU Cache Engine'],
          },
        ],
      },
      {
        id: 'dsac_stg_2',
        title: 'Linked Structures, Stacks & Binary Search',
        description: 'Master pointer manipulation, monotonic stacks, and search space reduction.',
        order: 1,
        topics: [
          {
            id: 'dsac_top_4',
            title: 'Linked Lists & Fast-Slow Pointers',
            description: 'Reverse lists in place, detect cycles, and merge sorted linked chains.',
            subtopics: ['Dummy head pattern', 'In-place reversal', 'Floyd cycle detection', 'Merge k lists'],
            prerequisiteTitles: ['Hash Maps, Sets & Frequency Counting'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Use dummy sentinel nodes to eliminate head-pointer edge cases',
            ],
            practicalTasks: ['Implement in-place list reversal and cycle entry detection'],
            suggestedProjects: ['Playlist Doubly-Linked Queue'],
          },
          {
            id: 'dsac_top_5',
            title: 'Stacks, Queues & Monotonic Stacks',
            description: 'Solve next-greater-element, bracket matching, and BFS queue problems cleanly.',
            subtopics: ['Parentheses & expression parsing', 'Monotonic stack pattern', 'Deque sliding maximum', 'Call stack'],
            prerequisiteTitles: ['Linked Lists & Fast-Slow Pointers'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Apply monotonic stacks to solve span and histogram area problems in O(n)',
            ],
            practicalTasks: ['Build an arithmetic expression evaluator using two stacks'],
            suggestedProjects: ['Expression Parser & Evaluator'],
          },
          {
            id: 'dsac_top_6',
            title: 'Binary Search & Search on Answer Space',
            description: 'Apply binary search beyond sorted arrays to monotonic optimization problems.',
            subtopics: ['Lower/upper bound invariants', 'Rotated sorted arrays', 'Binary search on answer', 'Overflow safety'],
            prerequisiteTitles: ['Stacks, Queues & Monotonic Stacks'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Formulate feasibility predicates to binary search capacity/speed bounds',
            ],
            practicalTasks: ['Solve capacity-to-ship and rotated array search cleanly without off-by-one bugs'],
            suggestedProjects: ['Fast Sorted Log Timestamp Locator'],
          },
        ],
      },
      {
        id: 'dsac_stg_3',
        title: 'Trees, Heaps & Graph Algorithms',
        description: 'Traverse hierarchical and networked structures systematically.',
        order: 2,
        topics: [
          {
            id: 'dsac_top_7',
            title: 'Binary Trees, BSTs & Recursive DFS/BFS',
            description: 'Master preorder/inorder/postorder, level-order traversal, and BST invariants.',
            subtopics: ['DFS recursive state', 'BFS level-order', 'BST validation', 'Lowest common ancestor'],
            prerequisiteTitles: ['Binary Search & Search on Answer Space'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Choose cleanly between bottom-up DFS return values and top-down BFS queues',
            ],
            practicalTasks: ['Implement tree serialization/deserialization and LCA finder'],
            suggestedProjects: ['Autocomplete Trie & Tree Visualizer'],
          },
          {
            id: 'dsac_top_8',
            title: 'Heaps, Priority Queues & Top-K Patterns',
            description: 'Track streaming medians, task schedulers, and top-K elements in O(n log k).',
            subtopics: ['Min-heap & max-heap', 'Heapify O(n)', 'Top-K elements', 'Two-heap median'],
            prerequisiteTitles: ['Binary Trees, BSTs & Recursive DFS/BFS'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Maintain streaming medians using balanced min-heap and max-heap halves',
            ],
            practicalTasks: ['Implement a priority task scheduler with cooldown intervals'],
            suggestedProjects: ['Real-Time Leaderboard & Scheduler'],
          },
          {
            id: 'dsac_top_9',
            title: 'Graph Traversal, Topological Sort & Shortest Paths',
            description: 'Solve connected components, prerequisite ordering, and weighted shortest paths.',
            subtopics: ['Adjacency list vs matrix', 'BFS shortest path', 'Topological sort (Kahn)', 'Dijkstra & Union-Find'],
            prerequisiteTitles: ['Heaps, Priority Queues & Top-K Patterns'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Detect cycles in directed graphs and compute valid prerequisite orderings',
            ],
            practicalTasks: ['Build a course-prerequisite cycle detector using Kahn topological sort'],
            suggestedProjects: ['Dependency Resolver & Route Finder'],
          },
        ],
      },
      {
        id: 'dsac_stg_4',
        title: 'Backtracking & Dynamic Programming',
        description: 'Solve combinatorial search and overlapping-subproblem optimization cleanly.',
        order: 3,
        topics: [
          {
            id: 'dsac_top_10',
            title: 'Backtracking & Dynamic Programming Patterns',
            description: 'Move from recursive state trees to memoization, bottom-up DP, and space compression.',
            subtopics: ['Subsets & permutations', '1D/2D DP states', 'Knapsack & LCS', 'Greedy vs DP'],
            prerequisiteTitles: ['Graph Traversal, Topological Sort & Shortest Paths'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Identify overlapping subproblems and define clear DP state transitions',
            ],
            practicalTasks: ['Convert top-down memoized DP solutions to space-optimized bottom-up tables'],
            suggestedProjects: ['Edit-Distance Spellchecker Engine'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_skill_ml_ds',
    title: 'Machine Learning & Data Science Foundations',
    mode: 'skill',
    subjectOrSkill: 'Machine Learning',
    skillLevel: 'Intermediate',
    category: 'AI & Data Science',
    description:
      'Learn NumPy, Pandas data wrangling, supervised ML models, validation methodology, ensembles, and neural network basics.',
    learningGoal: 'Train, evaluate, and deploy trustworthy machine learning models without data leakage.',
    preferredLanguage: 'English',
    estimatedHours: 70,
    topicsCount: 8,
    stagesOrUnits: [
      {
        id: 'ml_stg_1',
        title: 'Scientific Python & Exploratory Data Analysis',
        description: 'Prepare clean, leak-free datasets using vectorized NumPy and Pandas pipelines.',
        order: 0,
        topics: [
          {
            id: 'ml_top_1',
            title: 'NumPy Vectorization & Linear Algebra Basics',
            description: 'Perform fast matrix operations, broadcasting, and dot products in NumPy.',
            subtopics: ['ndarrays & broadcasting', 'Matrix multiplication', 'Vectorized statistics', 'Random seeding'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Replace slow Python loops with vectorized NumPy operations',
            ],
            practicalTasks: ['Implement cosine similarity across embedding matrices using pure NumPy'],
            suggestedProjects: ['Vector Similarity Search Utility'],
          },
          {
            id: 'ml_top_2',
            title: 'Pandas Data Wrangling & EDA',
            description: 'Clean missing values, inspect distributions, detect outliers, and summarize features.',
            subtopics: ['DataFrames & indexing', 'Missing data strategies', 'GroupBy aggregations', 'Distribution plots'],
            prerequisiteTitles: ['NumPy Vectorization & Linear Algebra Basics'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Audit datasets for duplicates, skewed targets, and suspicious leakage columns',
            ],
            practicalTasks: ['Produce a reproducible EDA report on a tabular housing or churn dataset'],
            suggestedProjects: ['Automated Data Quality Profiler'],
          },
        ],
      },
      {
        id: 'ml_stg_2',
        title: 'Supervised Learning Core',
        description: 'Train regression and classification models and evaluate them honestly.',
        order: 1,
        topics: [
          {
            id: 'ml_top_3',
            title: 'Linear & Logistic Regression + Gradient Descent',
            description: 'Understand cost functions, regularization (L1/L2), and probability thresholds.',
            subtopics: ['MSE & Cross-Entropy loss', 'Gradient descent', 'Ridge & Lasso', 'Decision boundaries'],
            prerequisiteTitles: ['Pandas Data Wrangling & EDA'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Explain how L1/L2 regularization reduces variance and overfitting',
            ],
            practicalTasks: ['Implement gradient descent from scratch on synthetic regression data'],
            suggestedProjects: ['House Price Baseline Regressor'],
          },
          {
            id: 'ml_top_4',
            title: 'Train/Validation Splits, Leakage & Metrics',
            description: 'Prevent evaluation mistakes with scikit-learn Pipelines and appropriate metrics.',
            subtopics: ['Train/val/test splits', 'K-Fold cross-validation', 'Precision/Recall/F1/ROC-AUC', 'Pipeline fitting'],
            prerequisiteTitles: ['Linear & Logistic Regression + Gradient Descent'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Prevent preprocessing data leakage by wrapping scalers inside scikit-learn Pipelines',
            ],
            practicalTasks: ['Evaluate an imbalanced fraud classifier using PR-AUC instead of raw accuracy'],
            suggestedProjects: ['Leak-Free Churn Prediction Pipeline'],
          },
        ],
      },
      {
        id: 'ml_stg_3',
        title: 'Tree Ensembles & Unsupervised Learning',
        description: 'Boost tabular accuracy with Random Forests, Gradient Boosting, and clustering.',
        order: 2,
        topics: [
          {
            id: 'ml_top_5',
            title: 'Decision Trees, Random Forests & Gradient Boosting',
            description: 'Combine weak learners via bagging and boosting for state-of-the-art tabular performance.',
            subtopics: ['Gini & entropy splits', 'Bagging vs boosting', 'XGBoost/LightGBM concepts', 'Hyperparameter tuning'],
            prerequisiteTitles: ['Train/Validation Splits, Leakage & Metrics'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Control tree depth and learning rate to balance bias and variance',
            ],
            practicalTasks: ['Compare Logistic Regression vs Random Forest vs Gradient Boosting on tabular benchmarks'],
            suggestedProjects: ['Credit Risk Ensemble Scorer'],
          },
          {
            id: 'ml_top_6',
            title: 'Clustering & Dimensionality Reduction',
            description: 'Discover natural customer segments and compress high-dimensional features.',
            subtopics: ['K-Means & Elbow method', 'DBSCAN', 'PCA variance explained', 'Feature scaling impact'],
            prerequisiteTitles: ['Decision Trees, Random Forests & Gradient Boosting'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Interpret PCA principal components and choose cluster counts rigorously',
            ],
            practicalTasks: ['Segment customer behavior using K-Means and visualize with PCA'],
            suggestedProjects: ['Customer Segmentation Dashboard'],
          },
        ],
      },
      {
        id: 'ml_stg_4',
        title: 'Neural Networks & Model Deployment',
        description: 'Understand deep learning fundamentals and serve trained models via APIs.',
        order: 3,
        topics: [
          {
            id: 'ml_top_7',
            title: 'Neural Networks & Backpropagation Basics',
            description: 'Train multi-layer perceptrons using activations, loss functions, and Adam.',
            subtopics: ['Perceptrons & ReLU', 'Backpropagation & chain rule', 'Dropout & BatchNorm', 'PyTorch/Keras basics'],
            prerequisiteTitles: ['Clustering & Dimensionality Reduction'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Debug vanishing gradients and overfitting in small neural networks',
            ],
            practicalTasks: ['Train a PyTorch MLP classifier and inspect training vs validation loss curves'],
            suggestedProjects: ['Handwritten Digit Neural Classifier'],
          },
          {
            id: 'ml_top_8',
            title: 'Model Serialization, Serving & Drift Monitoring',
            description: 'Package models with schema validation and monitor prediction drift in production.',
            subtopics: ['Artifact versioning', 'FastAPI inference service', 'Input schema checks', 'Data drift monitoring'],
            prerequisiteTitles: ['Neural Networks & Backpropagation Basics'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Serve deterministic model predictions behind a typed API endpoint',
            ],
            practicalTasks: ['Expose a scikit-learn Pipeline via a FastAPI /predict endpoint'],
            suggestedProjects: ['Production ML Inference Microservice'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_skill_sql_db',
    title: 'SQL & Relational Database Engineering',
    mode: 'skill',
    subjectOrSkill: 'SQL & Databases',
    skillLevel: 'Beginner',
    category: 'Databases & Data',
    description:
      'Go from SELECT basics and multi-table JOINs to normalization, window functions, indexing, and ACID query tuning.',
    learningGoal: 'Write fast analytical SQL queries and design normalized, reliable relational databases.',
    preferredLanguage: 'English',
    estimatedHours: 40,
    topicsCount: 8,
    stagesOrUnits: [
      {
        id: 'sql_stg_1',
        title: 'Relational Foundations & Core Querying',
        description: 'Query, filter, and sort single-table datasets accurately.',
        order: 0,
        topics: [
          {
            id: 'sql_top_1',
            title: 'Relational Tables, Keys & Core SELECT Queries',
            description: 'Understand primary keys, data types, filtering with WHERE, and NULL semantics.',
            subtopics: ['Tables, rows & columns', 'WHERE predicates', 'Three-valued NULL logic', 'ORDER BY & LIMIT'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Handle NULL comparisons accurately using IS NULL / COALESCE',
            ],
            practicalTasks: ['Write 10 analytical filtering queries on a sample e-commerce orders table'],
            suggestedProjects: ['E-Commerce Sales Filter Explorer'],
          },
          {
            id: 'sql_top_2',
            title: 'Aggregations, GROUP BY & HAVING',
            description: 'Summarize metrics by category, time period, and threshold conditions.',
            subtopics: ['COUNT/SUM/AVG/MIN/MAX', 'GROUP BY rules', 'WHERE vs HAVING', 'CASE expressions'],
            prerequisiteTitles: ['Relational Tables, Keys & Core SELECT Queries'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Distinguish row-level WHERE filtering from post-aggregation HAVING filtering',
            ],
            practicalTasks: ['Build a monthly cohort revenue summary query using CASE and GROUP BY'],
            suggestedProjects: ['Monthly KPI SQL Reporting Pack'],
          },
        ],
      },
      {
        id: 'sql_stg_2',
        title: 'Multi-Table Joins & Analytical SQL',
        description: 'Combine normalized tables and run advanced window rankings.',
        order: 1,
        topics: [
          {
            id: 'sql_top_3',
            title: 'INNER, LEFT, RIGHT & SELF JOIN Mastery',
            description: 'Combine related entities cleanly without accidental row multiplication.',
            subtopics: ['INNER vs LEFT JOIN', 'Anti-joins (finding missing rows)', 'Self-joins', 'Many-to-many join tables'],
            prerequisiteTitles: ['Aggregations, GROUP BY & HAVING'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Detect missing relationships (e.g., customers with zero orders) using LEFT JOIN + IS NULL',
            ],
            practicalTasks: ['Query multi-table student enrollments, courses, and instructors cleanly'],
            suggestedProjects: ['University Enrollment Query Suite'],
          },
          {
            id: 'sql_top_4',
            title: 'CTEs, Subqueries & Window Functions',
            description: 'Write readable multi-step analytics with WITH CTEs, ROW_NUMBER, RANK, and LAG.',
            subtopics: ['Common Table Expressions (WITH)', 'Correlated vs non-correlated subqueries', 'OVER (PARTITION BY)', 'Running totals & LAG/LEAD'],
            prerequisiteTitles: ['INNER, LEFT, RIGHT & SELF JOIN Mastery'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Rank top-N items per category cleanly using ROW_NUMBER() and CTEs',
            ],
            practicalTasks: ['Compute 7-day rolling revenue and top-3 products per category'],
            suggestedProjects: ['Executive Analytics SQL Workbook'],
          },
        ],
      },
      {
        id: 'sql_stg_3',
        title: 'Schema Design & Data Integrity',
        description: 'Model clean relational schemas that prevent anomalies and invalid data.',
        order: 2,
        topics: [
          {
            id: 'sql_top_5',
            title: 'ER Modeling & Foreign Key Constraints',
            description: 'Translate business entities into 1:1, 1:N, and M:N tables with referential integrity.',
            subtopics: ['Entity-Relationship diagrams', 'Foreign keys & ON DELETE', 'CHECK & UNIQUE constraints', 'Composite keys'],
            prerequisiteTitles: ['CTEs, Subqueries & Window Functions'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Enforce business invariants directly in schema constraints',
            ],
            practicalTasks: ['Design DDL scripts for a multi-tenant SaaS billing database'],
            suggestedProjects: ['Normalized SaaS Billing Schema'],
          },
          {
            id: 'sql_top_6',
            title: 'Normalization (1NF, 2NF, 3NF, BCNF)',
            description: 'Eliminate update, insertion, and deletion anomalies systematically.',
            subtopics: ['Functional dependencies', '1NF, 2NF, 3NF', 'BCNF decomposition', 'Strategic denormalization'],
            prerequisiteTitles: ['ER Modeling & Foreign Key Constraints'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Identify transitive and partial dependencies and decompose tables into 3NF',
            ],
            practicalTasks: ['Normalize a denormalized spreadsheet order log into 3NF tables'],
            suggestedProjects: ['Legacy Schema Normalization Refactor'],
          },
        ],
      },
      {
        id: 'sql_stg_4',
        title: 'Indexing, Transactions & Query Tuning',
        description: 'Keep queries fast and transactions safe under concurrent load.',
        order: 3,
        topics: [
          {
            id: 'sql_top_7',
            title: 'B-Tree Indexes & EXPLAIN Query Plans',
            description: 'Read EXPLAIN ANALYZE output to replace slow sequential scans with targeted indexes.',
            subtopics: ['B-Tree structure', 'Composite index column order', 'EXPLAIN ANALYZE', 'Index write tradeoffs'],
            prerequisiteTitles: ['Normalization (1NF, 2NF, 3NF, BCNF)'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Design composite indexes matching high-selectivity WHERE and ORDER BY clauses',
            ],
            practicalTasks: ['Benchmark a slow filter query before and after adding a composite index'],
            suggestedProjects: ['Query Performance Tuning Case Study'],
          },
          {
            id: 'sql_top_8',
            title: 'ACID Transactions & Isolation Levels',
            description: 'Prevent race conditions, lost updates, and deadlocks using transactions and locks.',
            subtopics: ['BEGIN/COMMIT/ROLLBACK', 'ACID guarantees', 'Read Committed vs Serializable', 'Row locking (FOR UPDATE)'],
            prerequisiteTitles: ['B-Tree Indexes & EXPLAIN Query Plans'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Prevent double-spending or overselling inventory with row-level locks or optimistic versioning',
            ],
            practicalTasks: ['Simulate concurrent seat bookings and fix race conditions with transactions'],
            suggestedProjects: ['Concurrency-Safe Ticket Reservation DB'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_skill_devops_cloud',
    title: 'DevOps, Docker & Cloud Engineering',
    mode: 'skill',
    subjectOrSkill: 'DevOps & Cloud Engineering',
    skillLevel: 'Intermediate',
    category: 'Cloud & DevOps',
    description:
      'Master Linux shell scripting, Docker containers, CI/CD pipelines, Infrastructure as Code, and cloud observability.',
    learningGoal: 'Automate reproducible builds, containerized deployments, and reliable production monitoring.',
    preferredLanguage: 'English',
    estimatedHours: 55,
    topicsCount: 8,
    stagesOrUnits: [
      {
        id: 'do_stg_1',
        title: 'Linux, Shell & Networking Foundations',
        description: 'Navigate servers, processes, permissions, and network diagnostics fluently.',
        order: 0,
        topics: [
          {
            id: 'do_top_1',
            title: 'Linux CLI, Permissions & Process Management',
            description: 'Use bash pipelines, file permissions, systemd services, and resource monitors.',
            subtopics: ['chmod/chown', 'grep/awk/sed pipes', 'ps, top & systemd', 'Bash scripting'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Diagnose CPU, memory, and disk bottlenecks on Linux hosts using CLI tools',
            ],
            practicalTasks: ['Write a bash health-check and automated log rotation script'],
            suggestedProjects: ['Server Diagnostic & Backup Script'],
          },
          {
            id: 'do_top_2',
            title: 'Networking, Reverse Proxies & TLS',
            description: 'Configure DNS records, Nginx reverse proxies, HTTPS certificates, and firewalls.',
            subtopics: ['Ports, DNS & TCP', 'Nginx reverse proxy', 'TLS/HTTPS basics', 'SSH key hardening'],
            prerequisiteTitles: ['Linux CLI, Permissions & Process Management'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Route traffic cleanly through a reverse proxy with TLS termination',
            ],
            practicalTasks: ['Write an Nginx config proxying /api/* to Node and / to static files'],
            suggestedProjects: ['TLS Reverse Proxy Gateway'],
          },
        ],
      },
      {
        id: 'do_stg_2',
        title: 'Containers with Docker',
        description: 'Package reproducible applications with multi-stage Dockerfiles and Compose.',
        order: 1,
        topics: [
          {
            id: 'do_top_3',
            title: 'Docker Images, Layers & Multi-Stage Builds',
            description: 'Craft small, secure, non-root container images with optimal layer caching.',
            subtopics: ['Dockerfile directives', 'Layer cache order', 'Multi-stage builds', 'Non-root container users'],
            prerequisiteTitles: ['Networking, Reverse Proxies & TLS'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Shrink production container images using multi-stage builds and .dockerignore',
            ],
            practicalTasks: ['Containerize a TypeScript/Node app under 200 MB running as a non-root user'],
            suggestedProjects: ['Hardened Multi-Stage App Container'],
          },
          {
            id: 'do_top_4',
            title: 'Docker Compose, Volumes & Local Stacks',
            description: 'Orchestrate multi-container app + database environments with health checks.',
            subtopics: ['Bridge networks', 'Named volumes', 'Healthchecks & depends_on', 'Env injection'],
            prerequisiteTitles: ['Docker Images, Layers & Multi-Stage Builds'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Persist database state across container restarts using named volumes',
            ],
            practicalTasks: ['Create a compose.yaml running API, Postgres, and Redis with healthchecks'],
            suggestedProjects: ['Reproducible Local Dev Stack'],
          },
        ],
      },
      {
        id: 'do_stg_3',
        title: 'CI/CD & Infrastructure as Code',
        description: 'Automate quality gates and declarative cloud provisioning.',
        order: 2,
        topics: [
          {
            id: 'do_top_5',
            title: 'CI/CD Pipelines with GitHub Actions',
            description: 'Run automated lint, typecheck, tests, and container builds on every pull request.',
            subtopics: ['Workflow triggers', 'Dependency caching', 'Secrets management', 'Artifact & image publishing'],
            prerequisiteTitles: ['Docker Compose, Volumes & Local Stacks'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Enforce zero-regression merges using gated CI checks and branch protections',
            ],
            practicalTasks: ['Author a GitHub Actions pipeline running lint, build, and Docker push'],
            suggestedProjects: ['Automated CI/CD Release Pipeline'],
          },
          {
            id: 'do_top_6',
            title: 'Infrastructure as Code (Terraform Basics)',
            description: 'Declare cloud networks, buckets, and compute declaratively with state tracking.',
            subtopics: ['Providers & resources', 'State files & remote locks', 'Variables & outputs', 'Plan vs Apply'],
            prerequisiteTitles: ['CI/CD Pipelines with GitHub Actions'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Preview infrastructure diffs safely with terraform plan before applying changes',
            ],
            practicalTasks: ['Define a reproducible storage bucket and Cloud Run service in Terraform'],
            suggestedProjects: ['Declarative Cloud Environment Blueprint'],
          },
        ],
      },
      {
        id: 'do_stg_4',
        title: 'Cloud Deployment & Reliability',
        description: 'Operate production workloads with metrics, alerts, and safe rollbacks.',
        order: 3,
        topics: [
          {
            id: 'do_top_7',
            title: 'Container Orchestration & Cloud Run / Kubernetes',
            description: 'Understand stateless scaling, pods/services, readiness probes, and zero-downtime rollouts.',
            subtopics: ['Stateless scaling', 'Rolling updates & rollbacks', 'Resource limits', 'Secrets & IAM'],
            prerequisiteTitles: ['Infrastructure as Code (Terraform Basics)'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Configure CPU/memory limits and readiness probes for zero-downtime deployments',
            ],
            practicalTasks: ['Deploy a containerized service with autoscaling and rollback test'],
            suggestedProjects: ['Zero-Downtime Cloud Deployment'],
          },
          {
            id: 'do_top_8',
            title: 'Observability, Logs, Metrics & Incident Response',
            description: 'Instrument structured logs, latency percentiles, SLIs/SLOs, and actionable alerts.',
            subtopics: ['Structured JSON logs', 'Golden signals (Latency/Errors)', 'SLIs & SLOs', 'Postmortems'],
            prerequisiteTitles: ['Container Orchestration & Cloud Run / Kubernetes'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Alert on symptom-based SLO burn rates rather than noisy CPU spikes',
            ],
            practicalTasks: ['Design a dashboard tracking p95 latency, 5xx error rate, and saturation'],
            suggestedProjects: ['Production Observability Starter Kit'],
          },
        ],
      },
    ],
  },

  // =========================================================================
  // ACADEMIC SYLLABUS-BASED ROADMAPS (4)
  // =========================================================================
  {
    id: 'tpl_acad_dsa',
    title: 'Data Structures & Algorithms — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Data Structures & Algorithms',
    skillLevel: 'Academic',
    category: 'Computer Science Core',
    description:
      'Complete semester-aligned university DSA syllabus with optional prerequisite bridge topics, mathematical proofs, and implementation labs.',
    learningGoal: 'Master core university Data Structures & Algorithms syllabus units for exams and labs.',
    preferredLanguage: 'English',
    estimatedHours: 65,
    topicsCount: 10,
    stagesOrUnits: [
      {
        id: 'ac_dsa_pre',
        title: 'AI-Suggested Prerequisite Concepts (Bridge)',
        description: 'Foundational programming concepts recommended before starting core university units.',
        order: 0,
        topics: [
          {
            id: 'ac_dsa_p1',
            title: 'Pointers, References & Dynamic Memory Basics',
            description: 'Understand memory addresses, node allocation, and function call stacks.',
            subtopics: ['Stack vs Heap memory', 'Object/pointer references', 'Pass-by-value vs reference'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: true,
            learningObjectives: [
              'Trace pointer/reference reassignments safely on paper and in code',
            ],
            practicalTasks: ['Draw memory diagrams for node insertion and deletion'],
            suggestedProjects: ['Pointer Trace Worksheet'],
          },
          {
            id: 'ac_dsa_p2',
            title: 'Mathematical Induction & Recursion Fundamentals',
            description: 'Formulate base cases, recursive steps, and verify correctness cleanly.',
            subtopics: ['Base vs inductive step', 'Call stack frames', 'Tail vs non-tail recursion'],
            prerequisiteTitles: ['Pointers, References & Dynamic Memory Basics'],
            isPrerequisiteBridge: true,
            learningObjectives: [
              'Trace recursive call trees and verify termination conditions',
            ],
            practicalTasks: ['Convert 3 iterative loops into recursive functions with base cases'],
            suggestedProjects: ['Recursion Call-Tree Workbook'],
          },
        ],
      },
      {
        id: 'ac_dsa_u1',
        title: 'Unit 1: Asymptotic Complexity & Linear Arrays',
        description: 'Formal time/space notation, recurrence relations, and array representations.',
        order: 1,
        topics: [
          {
            id: 'ac_dsa_t1',
            title: 'Asymptotic Notations (Big-O, Omega, Theta) & Recurrences',
            description: 'Analyze best, average, and worst-case algorithm performance using Master Theorem.',
            subtopics: ['O, Omega, Theta definitions', 'Loop summation bounds', 'Master Theorem', 'Space complexity'],
            prerequisiteTitles: ['Mathematical Induction & Recursion Fundamentals'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Solve divide-and-conquer recurrences cleanly using recursion trees and Master Theorem',
            ],
            practicalTasks: ['Derive time complexity bounds for 6 university exam recurrences'],
            suggestedProjects: ['Asymptotic Proof Sheet'],
          },
          {
            id: 'ac_dsa_t2',
            title: 'Arrays, Matrices & Searching Techniques',
            description: 'Compare linear vs binary search and represent sparse matrices efficiently.',
            subtopics: ['Row-major vs column-major order', 'Sparse matrix representation', 'Linear vs Binary Search'],
            prerequisiteTitles: ['Asymptotic Notations (Big-O, Omega, Theta) & Recurrences'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Calculate 2D array memory addresses in row-major and column-major layouts',
            ],
            practicalTasks: ['Implement triplet sparse matrix addition and binary search'],
            suggestedProjects: ['Sparse Matrix ADT Lab'],
          },
        ],
      },
      {
        id: 'ac_dsa_u2',
        title: 'Unit 2: Stacks, Queues & Linked Lists',
        description: 'Linear Abstract Data Types (ADTs), expression conversion, and dynamic node structures.',
        order: 2,
        topics: [
          {
            id: 'ac_dsa_t3',
            title: 'Stacks, Expression Conversion & Queues',
            description: 'Implement array/linked stacks, infix-to-postfix conversion, and circular queues.',
            subtopics: ['Stack ADT', 'Infix to Postfix evaluation', 'Circular Queue', 'Priority Queue & Deque'],
            prerequisiteTitles: ['Arrays, Matrices & Searching Techniques'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Convert and evaluate infix/postfix expressions step-by-step using a stack',
            ],
            practicalTasks: ['Implement a circular queue overcoming false-full array overflow'],
            suggestedProjects: ['Infix-to-Postfix Expression Engine'],
          },
          {
            id: 'ac_dsa_t4',
            title: 'Singly, Doubly & Circular Linked Lists',
            description: 'Implement insertion, deletion, polynomial representation, and traversal on linked nodes.',
            subtopics: ['Singly linked list ops', 'Doubly linked list', 'Circular linked list', 'Polynomial addition'],
            prerequisiteTitles: ['Stacks, Expression Conversion & Queues'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Compare array vs linked list complexity across random access and middle insertion',
            ],
            practicalTasks: ['Build a polynomial addition program using singly linked lists'],
            suggestedProjects: ['Linked-List Polynomial Calculator'],
          },
        ],
      },
      {
        id: 'ac_dsa_u3',
        title: 'Unit 3: Trees, Balanced BSTs & Heaps',
        description: 'Hierarchical structures, traversals, AVL rotations, and heap sort.',
        order: 3,
        topics: [
          {
            id: 'ac_dsa_t5',
            title: 'Binary Trees, Traversals & Binary Search Trees',
            description: 'Master preorder, inorder, postorder traversals and BST search/insert/delete.',
            subtopics: ['Tree terminology', 'Recursive & iterative traversals', 'BST deletion cases', 'Expression trees'],
            prerequisiteTitles: ['Singly, Doubly & Circular Linked Lists'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Reconstruct a unique binary tree from inorder + preorder traversal sequences',
            ],
            practicalTasks: ['Implement BST insertion, search, and all 3 deletion cases'],
            suggestedProjects: ['BST Directory Indexer'],
          },
          {
            id: 'ac_dsa_t6',
            title: 'AVL Balanced Trees & Binary Heaps',
            description: 'Maintain O(log n) height with LL/RR/LR/RL rotations and implement Heap Sort.',
            subtopics: ['Balance factor & rotations', 'B-Tree overview', 'Min/Max heapify', 'Heap Sort O(n log n)'],
            prerequisiteTitles: ['Binary Trees, Traversals & Binary Search Trees'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Apply LL, RR, LR, and RL rotations cleanly after AVL insertions',
            ],
            practicalTasks: ['Trace AVL rotations on an insertion sequence and implement Heap Sort'],
            suggestedProjects: ['Self-Balancing AVL & Heap Visualizer'],
          },
        ],
      },
      {
        id: 'ac_dsa_u4',
        title: 'Unit 4: Graphs, Sorting & Hashing',
        description: 'Graph traversals, Minimum Spanning Trees, shortest paths, and classic sorting.',
        order: 4,
        topics: [
          {
            id: 'ac_dsa_t7',
            title: 'Graph Representations, BFS, DFS & Shortest Paths',
            description: 'Traverse graphs and compute MSTs (Prim/Kruskal) and single-source paths (Dijkstra).',
            subtopics: ['Adjacency matrix vs list', 'BFS & DFS spanning trees', 'Prim & Kruskal MST', 'Dijkstra algorithm'],
            prerequisiteTitles: ['AVL Balanced Trees & Binary Heaps'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Compare Prim, Kruskal, and Dijkstra algorithms step-by-step on weighted graphs',
            ],
            practicalTasks: ['Implement BFS, DFS, and Kruskal MST with Disjoint Set Union'],
            suggestedProjects: ['Campus Shortest-Path & MST Lab'],
          },
          {
            id: 'ac_dsa_t8',
            title: 'Divide-and-Conquer Sorting & Hashing',
            description: 'Analyze Merge Sort, Quick Sort, Counting/Radix Sort, and hash collision resolution.',
            subtopics: ['Merge Sort & Quick Sort', 'Stability & lower bounds', 'Chaining vs Open Addressing', 'Linear & Quadratic Probing'],
            prerequisiteTitles: ['Graph Representations, BFS, DFS & Shortest Paths'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Compare stability, worst-case behavior, and space complexity across sorting algorithms',
            ],
            practicalTasks: ['Implement hash tables comparing separate chaining vs linear probing'],
            suggestedProjects: ['Sorting & Hashing Benchmark Report'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_acad_os',
    title: 'Operating Systems — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Operating Systems',
    skillLevel: 'Academic',
    category: 'Computer Science Core',
    description:
      'University Operating Systems curriculum covering process scheduling, synchronization, deadlocks, virtual memory, and file systems.',
    learningGoal: 'Understand OS kernel abstractions, concurrency problems, and memory/storage management.',
    preferredLanguage: 'English',
    estimatedHours: 60,
    topicsCount: 10,
    stagesOrUnits: [
      {
        id: 'ac_os_pre',
        title: 'AI-Suggested Prerequisite Concepts (Bridge)',
        description: 'Computer organization foundations helpful before OS kernel topics.',
        order: 0,
        topics: [
          {
            id: 'ac_os_p1',
            title: 'CPU Registers, Interrupts & Memory Hierarchy',
            description: 'Review how hardware interrupts, program counters, caches, and RAM interact.',
            subtopics: ['CPU registers & PC', 'Hardware vs software interrupts', 'Cache, RAM & disk speed'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: true,
            learningObjectives: [
              'Trace how an interrupt transfers CPU control to an OS service routine',
            ],
            practicalTasks: ['Diagram the fetch-decode-execute cycle with interrupt checking'],
            suggestedProjects: ['Hardware Interrupt Flow Diagram'],
          },
          {
            id: 'ac_os_p2',
            title: 'User Mode vs Kernel Mode & System Calls',
            description: 'Understand dual-mode CPU protection and how applications request OS services.',
            subtopics: ['Dual-mode execution', 'Privileged instructions', 'System call interface (fork/read/write)'],
            prerequisiteTitles: ['CPU Registers, Interrupts & Memory Hierarchy'],
            isPrerequisiteBridge: true,
            learningObjectives: [
              'Explain why user programs cannot access hardware or page tables directly',
            ],
            practicalTasks: ['Trace POSIX read() and fork() system calls using strace or pseudocode'],
            suggestedProjects: ['System Call Wrapper Mini-Lab'],
          },
        ],
      },
      {
        id: 'ac_os_u1',
        title: 'Unit 1: OS Overview, Processes & Threads',
        description: 'OS architectures, PCB internals, context switching, and multithreading models.',
        order: 1,
        topics: [
          {
            id: 'ac_os_t1',
            title: 'OS Structures, Process States & PCB',
            description: 'Compare monolithic vs microkernel designs and trace the 5-state process lifecycle.',
            subtopics: ['Monolithic vs Microkernel', 'Process Control Block (PCB)', 'Process state transitions', 'Context switch overhead'],
            prerequisiteTitles: ['User Mode vs Kernel Mode & System Calls'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Describe every field saved inside a PCB during a context switch',
            ],
            practicalTasks: ['Simulate a 5-state process queue transitioning between Ready, Running, and Waiting'],
            suggestedProjects: ['Process State Transition Simulator'],
          },
          {
            id: 'ac_os_t2',
            title: 'Threads, Multithreading Models & IPC',
            description: 'Compare processes vs threads, user vs kernel threads, and shared-memory vs message IPC.',
            subtopics: ['User vs kernel threads', 'Many-to-One / One-to-One', 'Pipes & shared memory IPC', 'Amdahl speedup'],
            prerequisiteTitles: ['OS Structures, Process States & PCB'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Explain what threads share (heap/code/files) vs keep private (stack/registers)',
            ],
            practicalTasks: ['Implement a multi-threaded producer-consumer pipe simulation'],
            suggestedProjects: ['POSIX Pipe IPC Lab'],
          },
        ],
      },
      {
        id: 'ac_os_u2',
        title: 'Unit 2: CPU Scheduling & Synchronization',
        description: 'Scheduling criteria, classic scheduling algorithms, mutexes, and semaphores.',
        order: 2,
        topics: [
          {
            id: 'ac_os_t3',
            title: 'CPU Scheduling Algorithms & Metrics',
            description: 'Compute waiting time and turnaround time for FCFS, SJF, SRTF, Priority, and Round Robin.',
            subtopics: ['Preemptive vs non-preemptive', 'FCFS & convoy effect', 'SJF / SRTF', 'Round Robin & MLFQ'],
            prerequisiteTitles: ['Threads, Multithreading Models & IPC'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Draw accurate Gantt charts and calculate average waiting/turnaround times',
            ],
            practicalTasks: ['Write a program comparing FCFS, SJF, and Round Robin on process traces'],
            suggestedProjects: ['CPU Scheduling Gantt Calculator'],
          },
          {
            id: 'ac_os_t4',
            title: 'Critical Section, Mutexes & Semaphores',
            description: 'Solve race conditions across Producer-Consumer, Readers-Writers, and Dining Philosophers.',
            subtopics: ['Race conditions', 'Peterson solution', 'Mutex locks & Semaphores', 'Classic sync problems'],
            prerequisiteTitles: ['CPU Scheduling Algorithms & Metrics'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Verify mutual exclusion, progress, and bounded waiting in synchronization code',
            ],
            practicalTasks: ['Solve Bounded-Buffer Producer-Consumer using semaphores and mutexes'],
            suggestedProjects: ['Semaphore Synchronization Lab'],
          },
        ],
      },
      {
        id: 'ac_os_u3',
        title: 'Unit 3: Deadlocks & Main Memory Management',
        description: 'Coffman deadlock conditions, Banker algorithm, paging, and segmentation.',
        order: 3,
        topics: [
          {
            id: 'ac_os_t5',
            title: 'Deadlock Characterization & Banker Algorithm',
            description: 'Identify the 4 deadlock conditions and apply prevention, avoidance, and recovery.',
            subtopics: ['4 Coffman conditions', 'Resource allocation graphs', 'Banker safety algorithm', 'Recovery strategies'],
            prerequisiteTitles: ['Critical Section, Mutexes & Semaphores'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Execute the Banker safety algorithm to determine safe vs unsafe resource states',
            ],
            practicalTasks: ['Implement Banker safety check for multi-resource process requests'],
            suggestedProjects: ['Banker Safety State Verifier'],
          },
          {
            id: 'ac_os_t6',
            title: 'Contiguous Allocation, Paging & TLB',
            description: 'Eliminate external fragmentation with paging and accelerate translation with TLBs.',
            subtopics: ['Internal vs external fragmentation', 'First/Best/Worst Fit', 'Page tables & TLB hit ratio', 'Segmentation'],
            prerequisiteTitles: ['Deadlock Characterization & Banker Algorithm'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Compute effective memory access time (EMAT) given TLB hit ratio and page table levels',
            ],
            practicalTasks: ['Translate logical addresses to physical frames using a simulated page table'],
            suggestedProjects: ['Paging & TLB Address Translator'],
          },
        ],
      },
      {
        id: 'ac_os_u4',
        title: 'Unit 4: Virtual Memory, File Systems & Disk I/O',
        description: 'Demand paging, page replacement policies, thrashing, file allocation, and disk scheduling.',
        order: 4,
        topics: [
          {
            id: 'ac_os_t7',
            title: 'Virtual Memory & Page Replacement Policies',
            description: 'Handle page faults with FIFO, Optimal, and LRU replacement while avoiding thrashing.',
            subtopics: ['Demand paging & page fault', 'Belady anomaly', 'FIFO, Optimal & LRU', 'Thrashing & working set'],
            prerequisiteTitles: ['Contiguous Allocation, Paging & TLB'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Compare page fault counts across FIFO, LRU, and Optimal for reference strings',
            ],
            practicalTasks: ['Simulate FIFO, LRU, and Optimal page replacement on reference strings'],
            suggestedProjects: ['Page Replacement Policy Simulator'],
          },
          {
            id: 'ac_os_t8',
            title: 'File Systems, Inodes & Disk Scheduling',
            description: 'Compare contiguous, linked, and indexed allocation alongside SCAN/C-SCAN scheduling.',
            subtopics: ['File directories & permissions', 'Inode indexed blocks', 'Free-space management', 'FCFS, SSTF, SCAN, C-SCAN'],
            prerequisiteTitles: ['Virtual Memory & Page Replacement Policies'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Calculate total disk head seek movement under SSTF, SCAN, and C-SCAN',
            ],
            practicalTasks: ['Compute max addressable file size from direct, single, and double indirect inode pointers'],
            suggestedProjects: ['Disk Arm & File Allocation Analyzer'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_acad_dbms',
    title: 'Database Management Systems (DBMS) — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Database Management Systems',
    skillLevel: 'Academic',
    category: 'Computer Science Core',
    description:
      'Complete university DBMS curriculum covering ER diagrams, relational algebra, SQL, normalization theory, B+ Trees, and ACID recovery.',
    learningGoal: 'Master relational theory, database design, query processing, and transaction concurrency.',
    preferredLanguage: 'English',
    estimatedHours: 55,
    topicsCount: 10,
    stagesOrUnits: [
      {
        id: 'ac_db_pre',
        title: 'AI-Suggested Prerequisite Concepts (Bridge)',
        description: 'Set theory and file storage basics supporting relational DBMS units.',
        order: 0,
        topics: [
          {
            id: 'ac_db_p1',
            title: 'Set Theory, Relations & Tuples Foundations',
            description: 'Review mathematical sets, Cartesian products, relations, and predicates.',
            subtopics: ['Sets & subsets', 'Cartesian product', 'Mathematical relations', 'First-order predicates'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: true,
            learningObjectives: [
              'Connect mathematical tuples and Cartesian products directly to SQL tables and joins',
            ],
            practicalTasks: ['Express 4 relation operations using set builder notation'],
            suggestedProjects: ['Relational Set-Theory Primer'],
          },
          {
            id: 'ac_db_p2',
            title: 'File Organizations vs DBMS Architecture',
            description: 'Understand why traditional flat-file storage suffers from redundancy and inconsistency.',
            subtopics: ['Data redundancy anomalies', '3-schema architecture', 'Logical vs physical independence'],
            prerequisiteTitles: ['Set Theory, Relations & Tuples Foundations'],
            isPrerequisiteBridge: true,
            learningObjectives: [
              'Differentiate logical data independence from physical data independence',
            ],
            practicalTasks: ['Identify update and deletion anomalies in an unnormalized flat CSV'],
            suggestedProjects: ['Flat-File vs DBMS Audit'],
          },
        ],
      },
      {
        id: 'ac_db_u1',
        title: 'Unit 1: ER Modeling & Relational Mapping',
        description: 'Design conceptual Entity-Relationship schemas and convert them into relational tables.',
        order: 1,
        topics: [
          {
            id: 'ac_db_t1',
            title: 'Entity-Relationship (ER) & Enhanced ER Modeling',
            description: 'Model entities, weak entities, cardinality ratios, participation, and ISA hierarchies.',
            subtopics: ['Strong vs weak entities', 'Cardinality & participation', 'Composite/multivalued attributes', 'Specialization/Generalization'],
            prerequisiteTitles: ['File Organizations vs DBMS Architecture'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Draw complete ER diagrams capturing cardinality and total/partial participation constraints',
            ],
            practicalTasks: ['Design a full ER diagram for a university hospital or library system'],
            suggestedProjects: ['Hospital Management ER Blueprint'],
          },
          {
            id: 'ac_db_t2',
            title: 'ER-to-Relational Schema Mapping & Keys',
            description: 'Translate ER diagrams into relational schemas with superkeys, candidate keys, and FKs.',
            subtopics: ['Superkey, Candidate & Primary key', 'Foreign key integrity', 'Mapping M:N & weak entities'],
            prerequisiteTitles: ['Entity-Relationship (ER) & Enhanced ER Modeling'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Convert any ER diagram systematically into minimal relational tables with foreign keys',
            ],
            practicalTasks: ['Translate a multi-entity ER diagram into PostgreSQL CREATE TABLE statements'],
            suggestedProjects: ['University ER-to-DDL Schema'],
          },
        ],
      },
      {
        id: 'ac_db_u2',
        title: 'Unit 2: Relational Algebra & SQL',
        description: 'Formal relational query operators alongside practical SQL queries and views.',
        order: 2,
        topics: [
          {
            id: 'ac_db_t3',
            title: 'Relational Algebra & Tuple Calculus',
            description: 'Write formal expressions using Select, Project, Union, Set Difference, Join, and Division.',
            subtopics: ['Sigma & Pi operators', 'Cartesian product & Natural join', 'Division operator', 'Relational calculus'],
            prerequisiteTitles: ['ER-to-Relational Schema Mapping & Keys'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Use the relational division operator to express "for all" queries cleanly',
            ],
            practicalTasks: ['Convert 6 English query prompts into equivalent Relational Algebra expressions'],
            suggestedProjects: ['Relational Algebra Problem Set'],
          },
          {
            id: 'ac_db_t4',
            title: 'SQL DDL, DML, Joins, Views & Triggers',
            description: 'Master SQL constraints, nested queries, aggregate views, and stored triggers.',
            subtopics: ['DDL & DML', 'Outer & self joins', 'Nested EXISTS / IN', 'Views & triggers'],
            prerequisiteTitles: ['Relational Algebra & Tuple Calculus'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Rewrite correlated subqueries cleanly with JOINs or EXISTS for clarity and speed',
            ],
            practicalTasks: ['Build a student transcript SQL view and audit-log trigger'],
            suggestedProjects: ['Academic Transcript SQL Lab'],
          },
        ],
      },
      {
        id: 'ac_db_u3',
        title: 'Unit 3: Functional Dependencies & Normalization',
        description: 'Eliminate redundancy formally using Armstrong axioms, candidate keys, and normal forms.',
        order: 3,
        topics: [
          {
            id: 'ac_db_t5',
            title: 'Functional Dependencies & Closure Algorithms',
            description: 'Compute attribute closures, minimal covers, and all candidate keys systematically.',
            subtopics: ['Armstrong axioms', 'Attribute closure X+', 'Minimal/canonical cover', 'Finding candidate keys'],
            prerequisiteTitles: ['SQL DDL, DML, Joins, Views & Triggers'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Compute canonical cover Fc and derive every candidate key of a relation R',
            ],
            practicalTasks: ['Find candidate keys and minimal covers for 5 university FD sets'],
            suggestedProjects: ['FD Closure & Candidate Key Solver'],
          },
          {
            id: 'ac_db_t6',
            title: '1NF, 2NF, 3NF, BCNF & Lossless Decomposition',
            description: 'Verify lossless join and dependency preservation across 3NF and BCNF decompositions.',
            subtopics: ['1NF/2NF/3NF/BCNF', 'Lossless-join property', 'Dependency preservation', '4NF & multivalued dependencies'],
            prerequisiteTitles: ['Functional Dependencies & Closure Algorithms'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Understand when BCNF trades away dependency preservation compared to 3NF',
            ],
            practicalTasks: ['Decompose a violating schema into lossless BCNF and 3NF relations'],
            suggestedProjects: ['Normalization Proof & Decomposition Lab'],
          },
        ],
      },
      {
        id: 'ac_db_u4',
        title: 'Unit 4: Transactions, Concurrency & Indexing',
        description: 'Ensure ACID reliability, serializability, recovery logs, and fast B+ Tree lookups.',
        order: 4,
        topics: [
          {
            id: 'ac_db_t7',
            title: 'Transactions, Conflict Serializability & 2PL',
            description: 'Test schedules with precedence graphs and enforce serializability via 2-Phase Locking.',
            subtopics: ['ACID properties', 'Conflict serializability', 'Precedence graph cycles', 'Strict 2PL & Deadlock'],
            prerequisiteTitles: ['1NF, 2NF, 3NF, BCNF & Lossless Decomposition'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Determine whether an interleaved schedule is conflict-serializable using precedence graphs',
            ],
            practicalTasks: ['Draw precedence graphs for 4 concurrent transaction schedules'],
            suggestedProjects: ['Schedule Serializability Checker'],
          },
          {
            id: 'ac_db_t8',
            title: 'Crash Recovery (WAL/ARIES) & B+ Tree Indexing',
            description: 'Preserve durability with Write-Ahead Logging checkpoints and optimize disk pages via B+ Trees.',
            subtopics: ['Write-Ahead Logging (Undo/Redo)', 'Checkpoints', 'B-Tree vs B+ Tree', 'Static & Extendible Hashing'],
            prerequisiteTitles: ['Transactions, Conflict Serializability & 2PL'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Trace Undo/Redo recovery lists after a crash using WAL log records and checkpoints',
            ],
            practicalTasks: ['Trace B+ Tree node splits and simulate WAL crash recovery'],
            suggestedProjects: ['B+ Tree & WAL Recovery Walkthrough'],
          },
        ],
      },
    ],
  },

  {
    id: 'tpl_acad_cn',
    title: 'Computer Networks — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Computer Networks',
    skillLevel: 'Academic',
    category: 'Computer Science Core',
    description:
      'University Computer Networks syllabus spanning OSI/TCP-IP layers, error control, IP subnetting, routing, TCP congestion, and security.',
    learningGoal: 'Master layered networking protocols, packet encapsulation, routing algorithms, and transport reliability.',
    preferredLanguage: 'English',
    estimatedHours: 55,
    topicsCount: 10,
    stagesOrUnits: [
      {
        id: 'ac_cn_pre',
        title: 'AI-Suggested Prerequisite Concepts (Bridge)',
        description: 'Binary math and signal fundamentals needed before subnetting and link protocols.',
        order: 0,
        topics: [
          {
            id: 'ac_cn_p1',
            title: 'Binary/Hex Arithmetic & Bitwise Masking',
            description: 'Convert between decimal, binary, and hex fluently and compute bitwise AND masks.',
            subtopics: ['Powers of 2 & CIDR bits', 'Bitwise AND/OR', 'Hexadecimal MAC notation'],
            prerequisiteTitles: [],
            isPrerequisiteBridge: true,
            learningObjectives: [
              'Perform instant binary-to-decimal octet conversions and CIDR subnet masking',
            ],
            practicalTasks: ['Solve 10 bitwise network mask and broadcast address drills'],
            suggestedProjects: ['Binary Subnetting Drill Sheet'],
          },
          {
            id: 'ac_cn_p2',
            title: 'Bandwidth, Latency & Packet Delay Components',
            description: 'Distinguish transmission, propagation, queuing, and processing delays cleanly.',
            subtopics: ['Throughput vs latency', 'Transmission delay (L/R)', 'Propagation delay (d/s)', 'Bandwidth-delay product'],
            prerequisiteTitles: ['Binary/Hex Arithmetic & Bitwise Masking'],
            isPrerequisiteBridge: true,
            learningObjectives: [
              'Compute end-to-end packet delivery delay across multi-hop links',
            ],
            practicalTasks: ['Calculate transmission vs propagation delay for fiber and satellite links'],
            suggestedProjects: ['Link Delay Calculator'],
          },
        ],
      },
      {
        id: 'ac_cn_u1',
        title: 'Unit 1: Network Models, Physical & Data Link Layer',
        description: 'OSI/TCP-IP layering, framing, CRC error detection, and MAC protocols.',
        order: 1,
        topics: [
          {
            id: 'ac_cn_t1',
            title: 'OSI vs TCP/IP Reference Models & Encapsulation',
            description: 'Trace how headers and trailers encapsulate data down the 5/7-layer protocol stack.',
            subtopics: ['OSI 7 layers', 'TCP/IP 4/5 layers', 'PDUs (Frame/Packet/Segment)', 'Switching topologies'],
            prerequisiteTitles: ['Bandwidth, Latency & Packet Delay Components'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Map network devices (Hub, Switch, Router) and protocols to their exact layers',
            ],
            practicalTasks: ['Trace packet encapsulation from HTTP request down to Ethernet frame'],
            suggestedProjects: ['Layered Encapsulation Diagram'],
          },
          {
            id: 'ac_cn_t2',
            title: 'Framing, CRC Error Control & MAC Protocols',
            description: 'Detect bit errors with CRC, regulate flow with Sliding Window, and share channels via CSMA.',
            subtopics: ['Byte/bit stuffing', 'Hamming & CRC polynomials', 'Stop-and-Wait / Go-Back-N / SR', 'CSMA/CD & CSMA/CA'],
            prerequisiteTitles: ['OSI vs TCP/IP Reference Models & Encapsulation'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Compute CRC remainder bits and compare Go-Back-N vs Selective Repeat retransmission',
            ],
            practicalTasks: ['Implement a CRC-8 remainder generator and verifier'],
            suggestedProjects: ['CRC & Sliding Window Simulator'],
          },
        ],
      },
      {
        id: 'ac_cn_u2',
        title: 'Unit 2: Network Layer, IPv4/IPv6 & Routing',
        description: 'CIDR subnetting, NAT, ARP, and Distance-Vector vs Link-State routing.',
        order: 2,
        topics: [
          {
            id: 'ac_cn_t3',
            title: 'IPv4 CIDR Subnetting, NAT, ARP & IPv6',
            description: 'Partition IP blocks with VLSM subnetting and resolve MAC addresses with ARP.',
            subtopics: ['Classless CIDR & VLSM', 'IPv4 header fields & fragmentation', 'ARP & DHCP', 'IPv6 header simplification'],
            prerequisiteTitles: ['Framing, CRC Error Control & MAC Protocols'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Allocate variable-length subnets (VLSM) without overlapping address ranges',
            ],
            practicalTasks: ['Design a VLSM subnet plan for 4 campus departments with different host counts'],
            suggestedProjects: ['CIDR/VLSM IP Planner'],
          },
          {
            id: 'ac_cn_t4',
            title: 'Routing Algorithms (RIP, OSPF & BGP)',
            description: 'Compare Bellman-Ford Distance Vector, Dijkstra Link-State, and Inter-AS BGP routing.',
            subtopics: ['Distance Vector & count-to-infinity', 'Link-State (OSPF)', 'Hierarchical AS & BGP', 'Longest prefix match'],
            prerequisiteTitles: ['IPv4 CIDR Subnetting, NAT, ARP & IPv6'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Execute Bellman-Ford and Dijkstra routing table updates across network graphs',
            ],
            practicalTasks: ['Trace routing table convergence over 4 iterations of Distance Vector'],
            suggestedProjects: ['Bellman-Ford vs OSPF Convergence Lab'],
          },
        ],
      },
      {
        id: 'ac_cn_u3',
        title: 'Unit 3: Transport Layer (UDP & TCP)',
        description: 'Port multiplexing, 3-way handshake, flow control, and TCP congestion control.',
        order: 3,
        topics: [
          {
            id: 'ac_cn_t5',
            title: 'UDP, Sockets & TCP 3-Way Handshake',
            description: 'Contrast connectionless UDP with reliable TCP sequence/ack numbering and teardown.',
            subtopics: ['Port multiplexing', 'UDP header & checksum', 'TCP 3-way handshake', '4-way close & TIME_WAIT'],
            prerequisiteTitles: ['Routing Algorithms (RIP, OSPF & BGP)'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Trace SYN, SYN-ACK, and ACK sequence numbers during TCP connection setup',
            ],
            practicalTasks: ['Capture and inspect a TCP 3-way handshake trace'],
            suggestedProjects: ['Client-Server Socket Chat Demo'],
          },
          {
            id: 'ac_cn_t6',
            title: 'TCP Flow Control & Congestion Control',
            description: 'Understand rwnd vs cwnd, Slow Start, Congestion Avoidance, and Fast Retransmit.',
            subtopics: ['Sliding receiver window (rwnd)', 'AIMD & cwnd', 'Slow Start vs Congestion Avoidance', 'TCP Tahoe vs Reno'],
            prerequisiteTitles: ['UDP, Sockets & TCP 3-Way Handshake'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Plot cwnd trajectory across Slow Start, triple-duplicate ACK, and timeout events',
            ],
            practicalTasks: ['Trace cwnd size over 20 RTTs given packet loss events'],
            suggestedProjects: ['TCP Congestion Window Plotter'],
          },
        ],
      },
      {
        id: 'ac_cn_u4',
        title: 'Unit 4: Application Layer & Network Security',
        description: 'DNS resolution, HTTP/HTTPS, email protocols, and cryptographic security.',
        order: 4,
        topics: [
          {
            id: 'ac_cn_t7',
            title: 'DNS, HTTP/HTTPS & Application Protocols',
            description: 'Trace recursive vs iterative DNS resolution, persistent HTTP, and SMTP/IMAP.',
            subtopics: ['DNS hierarchy & caching', 'HTTP/1.1 vs HTTP/2 vs HTTP/3', 'Cookies & CDNs', 'SMTP/DNS records'],
            prerequisiteTitles: ['TCP Flow Control & Congestion Control'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Trace all DNS queries from local resolver to root, TLD, and authoritative nameservers',
            ],
            practicalTasks: ['Inspect DNS A/MX/CNAME records and HTTP response headers with dig/curl'],
            suggestedProjects: ['Web Request End-to-End Trace Report'],
          },
          {
            id: 'ac_cn_t8',
            title: 'Cryptography, TLS/SSL & Firewalls',
            description: 'Combine symmetric/asymmetric crypto, digital certificates, and packet filtering.',
            subtopics: ['AES vs RSA/ECC', 'SHA hashes & HMAC', 'PKI & TLS handshake', 'Stateless vs stateful firewalls'],
            prerequisiteTitles: ['DNS, HTTP/HTTPS & Application Protocols'],
            isPrerequisiteBridge: false,
            learningObjectives: [
              'Explain why TLS uses asymmetric crypto for key exchange and symmetric crypto for bulk traffic',
            ],
            practicalTasks: ['Inspect a live X.509 certificate chain and verify signature hierarchy'],
            suggestedProjects: ['TLS Handshake & Firewall Policy Guide'],
          },
        ],
      },
    ],
  },
  ...EXTRA_PREBUILT_ROADMAP_TEMPLATES,
];

const prebuiltTemplatesById = new Map<string, RoadmapTemplate>();
for (const template of RAW_PREBUILT_ROADMAP_TEMPLATES) {
  prebuiltTemplatesById.set(template.id, standardizeRoadmapTemplate(template));
}

export const PREBUILT_ROADMAP_TEMPLATES = Array.from(prebuiltTemplatesById.values());

// =========================================================================
// Helper: Build rich starter TopicContent & curated canonical resources so
// cloned pre-built roadmaps are immediately study-ready without waiting for AI.
// =========================================================================

const CURATED_RESOURCES_BY_TOPIC_KEY: Record<string, PrebuiltResourceItem[]> = {
  frontend: [
    {
      title: 'MDN Web Docs — Learn Web Development',
      resourceType: 'documentation',
      platform: 'MDN Web Docs',
      url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
      relevantTopic: 'Frontend Web Development',
      description: 'Canonical guides on semantic HTML, CSS layouts, accessibility, and modern JavaScript.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'React Official Learn Guide',
      resourceType: 'documentation',
      platform: 'React Docs',
      url: 'https://react.dev/learn',
      relevantTopic: 'React Components & Hooks',
      description: 'Interactive documentation for thinking in React, managing state, and structuring components.',
      verificationStatus: 'ai_suggested',
    },
  ],
  html: [
    {
      title: 'MDN — Structuring Content with HTML',
      resourceType: 'documentation',
      platform: 'MDN Web Docs',
      url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content',
      relevantTopic: 'HTML',
      description: 'Practical guides to HTML document structure, semantic elements, links, lists, and forms.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'HTML Living Standard',
      resourceType: 'reference',
      platform: 'WHATWG',
      url: 'https://html.spec.whatwg.org/multipage/',
      relevantTopic: 'HTML',
      description: 'The current HTML standard, useful as the authoritative reference for document elements and behavior.',
      verificationStatus: 'ai_suggested',
    },
  ],
  css: [
    {
      title: 'MDN — CSS First Steps',
      resourceType: 'documentation',
      platform: 'MDN Web Docs',
      url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics',
      relevantTopic: 'CSS',
      description: 'A structured introduction to CSS syntax, selectors, cascade, and styling web pages.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'web.dev — Learn CSS',
      resourceType: 'tutorial',
      platform: 'web.dev',
      url: 'https://web.dev/learn/css/',
      relevantTopic: 'CSS',
      description: 'A modern course covering layout, responsive design, typography, and CSS fundamentals.',
      verificationStatus: 'ai_suggested',
    },
  ],
  javascript: [
    {
      title: 'MDN — JavaScript Guide',
      resourceType: 'documentation',
      platform: 'MDN Web Docs',
      url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide',
      relevantTopic: 'JavaScript',
      description: 'A comprehensive guide to JavaScript language features, objects, functions, and asynchronous code.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'The Modern JavaScript Tutorial',
      resourceType: 'tutorial',
      platform: 'javascript.info',
      url: 'https://javascript.info/',
      relevantTopic: 'JavaScript',
      description: 'A detailed, example-driven tutorial from language basics through browser APIs and advanced topics.',
      verificationStatus: 'ai_suggested',
    },
  ],
  react: [
    {
      title: 'React — Learn',
      resourceType: 'documentation',
      platform: 'React Docs',
      url: 'https://react.dev/learn',
      relevantTopic: 'React',
      description: 'The official React learning path for components, state, events, and UI composition.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'React API Reference',
      resourceType: 'reference',
      platform: 'React Docs',
      url: 'https://react.dev/reference/react',
      relevantTopic: 'React',
      description: 'The official reference for React APIs, hooks, and built-in components.',
      verificationStatus: 'ai_suggested',
    },
  ],
  backend: [
    {
      title: 'MDN — HTTP Overview & Status Codes',
      resourceType: 'documentation',
      platform: 'MDN Web Docs',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
      relevantTopic: 'HTTP & REST APIs',
      description: 'Clear reference explaining HTTP requests, headers, status codes, and statelessness.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'Node.js Official Learn Guides',
      resourceType: 'documentation',
      platform: 'Node.js Docs',
      url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs',
      relevantTopic: 'Node.js Runtime',
      description: 'Official guides covering asynchronous I/O, streams, modules, and production Node architecture.',
      verificationStatus: 'ai_suggested',
    },
  ],
  python: [
    {
      title: 'The Official Python Tutorial',
      resourceType: 'documentation',
      platform: 'Python.org',
      url: 'https://docs.python.org/3/tutorial/',
      relevantTopic: 'Python Programming',
      description: 'Official step-by-step introduction to Python syntax, data structures, modules, and exceptions.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'FastAPI Official User Guide',
      resourceType: 'tutorial',
      platform: 'FastAPI Docs',
      url: 'https://fastapi.tiangolo.com/tutorial/',
      relevantTopic: 'Python Web APIs',
      description: 'Guided tutorial on typed Python API endpoints, Pydantic validation, and OpenAPI.',
      verificationStatus: 'ai_suggested',
    },
  ],
  java: [
    {
      title: 'Oracle Java Tutorials — Language & OOP',
      resourceType: 'documentation',
      platform: 'Oracle Java Docs',
      url: 'https://docs.oracle.com/javase/tutorial/',
      relevantTopic: 'Java Programming',
      description: 'Authoritative reference covering Java fundamentals, classes, generics, collections, and concurrency.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'Spring Boot Official Guides',
      resourceType: 'tutorial',
      platform: 'Spring.io',
      url: 'https://spring.io/guides',
      relevantTopic: 'Spring Boot Services',
      description: 'Hands-on official guides for building RESTful web services and data access layers in Java.',
      verificationStatus: 'ai_suggested',
    },
  ],
  android: [
    {
      title: 'Android Developers — Jetpack Compose Courses',
      resourceType: 'tutorial',
      platform: 'Android Developers',
      url: 'https://developer.android.com/courses',
      relevantTopic: 'Android Development',
      description: 'Official Kotlin and Jetpack Compose training pathways covering MVVM, Room, and Navigation.',
      verificationStatus: 'ai_suggested',
    },
  ],
  sql: [
    {
      title: 'PostgreSQL Official SQL Tutorial',
      resourceType: 'documentation',
      platform: 'PostgreSQL Docs',
      url: 'https://www.postgresql.org/docs/current/tutorial.html',
      relevantTopic: 'SQL & Relational Databases',
      description: 'Canonical guide covering relational queries, joins, aggregates, transactions, and window functions.',
      verificationStatus: 'ai_suggested',
    },
  ],
  ml: [
    {
      title: 'Scikit-Learn User Guide',
      resourceType: 'documentation',
      platform: 'Scikit-Learn',
      url: 'https://scikit-learn.org/stable/user_guide.html',
      relevantTopic: 'Machine Learning',
      description: 'Detailed explanations of supervised models, cross-validation, pipelines, and clustering.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'PyTorch Beginner Tutorials',
      resourceType: 'tutorial',
      platform: 'PyTorch Docs',
      url: 'https://pytorch.org/tutorials/',
      relevantTopic: 'Neural Networks',
      description: 'Official guides on tensors, autograd, and training neural networks cleanly.',
      verificationStatus: 'ai_suggested',
    },
  ],
  devops: [
    {
      title: 'Docker Official Get Started Guide',
      resourceType: 'documentation',
      platform: 'Docker Docs',
      url: 'https://docs.docker.com/get-started/',
      relevantTopic: 'Containers & DevOps',
      description: 'Hands-on overview of containers, Dockerfiles, layer caching, and Docker Compose.',
      verificationStatus: 'ai_suggested',
    },
  ],
  academic_cs: [
    {
      title: 'MIT OpenCourseWare — Computer Science Lectures',
      resourceType: 'reference',
      platform: 'MIT OCW',
      url: 'https://ocw.mit.edu/search/?t=Computer+Science',
      relevantTopic: 'Core Computer Science',
      description: 'University lecture notes, problem sets, and conceptual walkthroughs for core CS courses.',
      verificationStatus: 'ai_suggested',
    },
  ],
  cpp: [
    {
      title: 'cppreference.com — Standard C++ Documentation',
      resourceType: 'documentation',
      platform: 'cppreference',
      url: 'https://en.cppreference.com/w/',
      relevantTopic: 'C++ & STL',
      description: 'Complete reference for modern C++ syntax, memory, smart pointers, and STL containers.',
      verificationStatus: 'ai_suggested',
    },
  ],
  typescript: [
    {
      title: 'TypeScript Official Handbook',
      resourceType: 'documentation',
      platform: 'TypeScript Docs',
      url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
      relevantTopic: 'TypeScript',
      description: 'Official guides on narrowing, generics, utility types, and compiler options.',
      verificationStatus: 'ai_suggested',
    },
  ],
  cybersecurity: [
    {
      title: 'OWASP Top 10 Web Application Security Risks',
      resourceType: 'documentation',
      platform: 'OWASP',
      url: 'https://owasp.org/www-project-top-ten/',
      relevantTopic: 'Web Security',
      description: 'Industry-standard guide to common web vulnerabilities and how to fix them.',
      verificationStatus: 'ai_suggested',
    },
  ],
  analytics: [
    {
      title: 'Pandas Official User Guide',
      resourceType: 'documentation',
      platform: 'Pandas Docs',
      url: 'https://pandas.pydata.org/docs/user_guide/index.html',
      relevantTopic: 'Data Analytics',
      description: 'Practical guides on DataFrames, grouping, merging, and cleaning datasets.',
      verificationStatus: 'ai_suggested',
    },
  ],
  genai: [
    {
      title: 'Google AI for Developers — Gemini API Docs',
      resourceType: 'documentation',
      platform: 'Google AI Docs',
      url: 'https://ai.google.dev/gemini-api/docs',
      relevantTopic: 'Generative AI & LLMs',
      description: 'Official docs covering structured JSON outputs, function calling, embeddings, and safety.',
      verificationStatus: 'ai_suggested',
    },
  ],
  flutter: [
    {
      title: 'Flutter Official Documentation & Cookbook',
      resourceType: 'documentation',
      platform: 'Flutter.dev',
      url: 'https://docs.flutter.dev/',
      relevantTopic: 'Flutter & Dart',
      description: 'Official step-by-step guides for Dart, widgets, navigation, state, and mobile builds.',
      verificationStatus: 'ai_suggested',
    },
  ],
  uiux: [
    {
      title: 'Figma Learn — Design & Prototyping Guides',
      resourceType: 'tutorial',
      platform: 'Figma Help Center',
      url: 'https://help.figma.com/hc/en-us/categories/360002051613-Get-started',
      relevantTopic: 'UI/UX & Figma',
      description: 'Official guides covering frames, Auto Layout, components, variants, and prototyping.',
      verificationStatus: 'ai_suggested',
    },
  ],
  git: [
    {
      title: 'Pro Git Book (Official Free Edition)',
      resourceType: 'documentation',
      platform: 'Git-SCM',
      url: 'https://git-scm.com/book/en/v2',
      relevantTopic: 'Git & Linux',
      description: 'Clear official guide to commits, branching, merging, rebasing, and collaborating.',
      verificationStatus: 'ai_suggested',
    },
  ],
  aws: [
    {
      title: 'AWS Cloud Documentation & Getting Started',
      resourceType: 'documentation',
      platform: 'AWS Docs',
      url: 'https://docs.aws.amazon.com/',
      relevantTopic: 'AWS Cloud',
      description: 'Official documentation for IAM, VPC, EC2, S3, RDS, Lambda, and CloudWatch.',
      verificationStatus: 'ai_suggested',
    },
  ],
  csharp: [
    {
      title: 'Microsoft Learn — C# & ASP.NET Core Docs',
      resourceType: 'documentation',
      platform: 'Microsoft Learn',
      url: 'https://learn.microsoft.com/en-us/aspnet/core/',
      relevantTopic: 'C# & .NET',
      description: 'Official tutorials and API guides for modern C#, LINQ, ASP.NET Core, and EF Core.',
      verificationStatus: 'ai_suggested',
    },
  ],
  go: [
    {
      title: 'Go Documentation & Tutorials',
      resourceType: 'documentation',
      platform: 'Go.dev',
      url: 'https://go.dev/doc/',
      relevantTopic: 'Go Programming',
      description: 'Official Go documentation with guided tutorials for modules, testing, and web services.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'A Tour of Go',
      resourceType: 'tutorial',
      platform: 'Go.dev',
      url: 'https://go.dev/tour/welcome/1',
      relevantTopic: 'Go Programming',
      description: 'Interactive introduction to Go syntax, methods, interfaces, and concurrency.',
      verificationStatus: 'ai_suggested',
    },
  ],
  rust: [
    {
      title: 'The Rust Programming Language',
      resourceType: 'documentation',
      platform: 'Rust Project',
      url: 'https://doc.rust-lang.org/book/',
      relevantTopic: 'Rust Programming',
      description: 'The official Rust book, covering ownership, types, error handling, and concurrency.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'Rustlings Exercises',
      resourceType: 'tutorial',
      platform: 'Rust Project',
      url: 'https://rustlings.cool/',
      relevantTopic: 'Rust Programming',
      description: 'Small hands-on exercises that reinforce Rust concepts as you work through the language.',
      verificationStatus: 'ai_suggested',
    },
  ],
  vue: [
    {
      title: 'Vue 3 Official Guide',
      resourceType: 'documentation',
      platform: 'Vue.js',
      url: 'https://vuejs.org/guide/introduction.html',
      relevantTopic: 'Vue 3',
      description: 'Official guide to Vue 3 components, reactivity, Composition API, and application patterns.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'Vue 3 Interactive Tutorial',
      resourceType: 'tutorial',
      platform: 'Vue.js',
      url: 'https://vuejs.org/tutorial/',
      relevantTopic: 'Vue 3',
      description: 'Practice Vue concepts directly in an interactive browser-based tutorial.',
      verificationStatus: 'ai_suggested',
    },
  ],
  angular: [
    {
      title: 'Angular Tutorials',
      resourceType: 'tutorial',
      platform: 'Angular',
      url: 'https://angular.dev/tutorials',
      relevantTopic: 'Angular',
      description: 'Official hands-on tutorials for building modern Angular applications.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'Angular Documentation',
      resourceType: 'documentation',
      platform: 'Angular',
      url: 'https://angular.dev/overview',
      relevantTopic: 'Angular',
      description: 'Official concepts and reference material for components, dependency injection, routing, and forms.',
      verificationStatus: 'ai_suggested',
    },
  ],
  react_native: [
    {
      title: 'React Native Documentation',
      resourceType: 'documentation',
      platform: 'React Native',
      url: 'https://reactnative.dev/docs/getting-started',
      relevantTopic: 'React Native',
      description: 'Official documentation for native components, styling, navigation concepts, and platform APIs.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'Expo Tutorial',
      resourceType: 'tutorial',
      platform: 'Expo',
      url: 'https://docs.expo.dev/tutorial/introduction/',
      relevantTopic: 'React Native',
      description: 'A guided project for building and running a React Native app with Expo.',
      verificationStatus: 'ai_suggested',
    },
  ],
  playwright: [
    {
      title: 'Playwright Test Documentation',
      resourceType: 'documentation',
      platform: 'Playwright',
      url: 'https://playwright.dev/docs/intro',
      relevantTopic: 'Browser Testing',
      description: 'Official guide to setup, locators, assertions, fixtures, and running browser tests.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'Playwright Best Practices',
      resourceType: 'tutorial',
      platform: 'Playwright',
      url: 'https://playwright.dev/docs/best-practices',
      relevantTopic: 'Browser Testing',
      description: 'Practical guidance for resilient locators, isolated tests, and reliable test data.',
      verificationStatus: 'ai_suggested',
    },
  ],
  data_engineering: [
    {
      title: 'dbt Documentation',
      resourceType: 'documentation',
      platform: 'dbt',
      url: 'https://docs.getdbt.com/docs/introduction',
      relevantTopic: 'Data Engineering',
      description: 'Official documentation for modular SQL transformations, testing, and documentation.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'Apache Airflow Tutorials',
      resourceType: 'tutorial',
      platform: 'Apache Airflow',
      url: 'https://airflow.apache.org/docs/apache-airflow/stable/tutorial/',
      relevantTopic: 'Data Engineering',
      description: 'Official tutorials for defining, scheduling, and monitoring data workflows.',
      verificationStatus: 'ai_suggested',
    },
  ],
  kubernetes: [
    {
      title: 'Kubernetes Tutorials',
      resourceType: 'tutorial',
      platform: 'Kubernetes',
      url: 'https://kubernetes.io/docs/tutorials/',
      relevantTopic: 'Kubernetes',
      description: 'Official hands-on tutorials for deploying, scaling, and operating workloads.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'Kubernetes Concepts',
      resourceType: 'documentation',
      platform: 'Kubernetes',
      url: 'https://kubernetes.io/docs/concepts/',
      relevantTopic: 'Kubernetes',
      description: 'Reference guide to Kubernetes workloads, services, configuration, and cluster concepts.',
      verificationStatus: 'ai_suggested',
    },
  ],
  mlops: [
    {
      title: 'MLflow Documentation',
      resourceType: 'documentation',
      platform: 'MLflow',
      url: 'https://mlflow.org/docs/latest/',
      relevantTopic: 'MLOps',
      description: 'Guides for experiment tracking, model packaging, evaluation, and lifecycle management.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'DVC Documentation',
      resourceType: 'tutorial',
      platform: 'DVC',
      url: 'https://dvc.org/doc',
      relevantTopic: 'MLOps',
      description: 'Hands-on guides to data and model versioning and reproducible machine-learning pipelines.',
      verificationStatus: 'ai_suggested',
    },
  ],
  swiftui: [
    {
      title: 'Introducing SwiftUI',
      resourceType: 'tutorial',
      platform: 'Apple Developer',
      url: 'https://developer.apple.com/tutorials/swiftui',
      relevantTopic: 'SwiftUI',
      description: 'Apple’s guided introduction to building interfaces with SwiftUI.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'SwiftUI Documentation',
      resourceType: 'documentation',
      platform: 'Apple Developer',
      url: 'https://developer.apple.com/documentation/swiftui',
      relevantTopic: 'SwiftUI',
      description: 'Official API reference for SwiftUI views, state, layout, and platform integrations.',
      verificationStatus: 'ai_suggested',
    },
  ],
  azure: [
    {
      title: 'Microsoft Learn — Azure Training',
      resourceType: 'tutorial',
      platform: 'Microsoft Learn',
      url: 'https://learn.microsoft.com/en-us/training/azure/',
      relevantTopic: 'Azure Cloud',
      description: 'Role-based learning paths and hands-on modules for Azure cloud services.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'Azure Documentation',
      resourceType: 'documentation',
      platform: 'Microsoft Learn',
      url: 'https://learn.microsoft.com/en-us/azure/',
      relevantTopic: 'Azure Cloud',
      description: 'Official product documentation for Azure identity, compute, networking, data, and monitoring.',
      verificationStatus: 'ai_suggested',
    },
  ],
  web_accessibility: [
    {
      title: 'MDN Accessibility Guides',
      resourceType: 'documentation',
      platform: 'MDN Web Docs',
      url: 'https://developer.mozilla.org/en-US/docs/Web/Accessibility',
      relevantTopic: 'Web Accessibility',
      description: 'Practical guides to accessible web structure, interaction, forms, and assistive technology.',
      verificationStatus: 'ai_suggested',
    },
    {
      title: 'web.dev — Learn Accessibility',
      resourceType: 'tutorial',
      platform: 'web.dev',
      url: 'https://web.dev/learn/accessibility/',
      relevantTopic: 'Web Accessibility',
      description: 'A structured course on accessibility fundamentals and inclusive web implementation.',
      verificationStatus: 'ai_suggested',
    },
  ],
};

function getDomainBucketKey(template: RoadmapTemplate): string {
  const id = template.id;
  if (id.includes('web_accessibility')) return 'web_accessibility';
  if (id.includes('react_native')) return 'react_native';
  if (id.includes('playwright')) return 'playwright';
  if (id.includes('data_engineering')) return 'data_engineering';
  if (id.includes('kubernetes')) return 'kubernetes';
  if (id.includes('mlops')) return 'mlops';
  if (id.includes('swiftui')) return 'swiftui';
  if (id.includes('azure')) return 'azure';
  if (id.includes('go_backend')) return 'go';
  if (id.includes('rust')) return 'rust';
  if (id.includes('vue')) return 'vue';
  if (id.includes('angular')) return 'angular';
  if (id.includes('frontend') || id.includes('fullstack') || id.includes('react_next') || id.includes('web_tech')) return 'frontend';
  if (id.includes('typescript')) return 'typescript';
  if (id.includes('backend') || id.includes('system_design')) return 'backend';
  if (id.includes('python')) return 'python';
  if (id.includes('java') || id.includes('oops')) return 'java';
  if (id.includes('cpp')) return 'cpp';
  if (id.includes('android')) return 'android';
  if (id.includes('flutter')) return 'flutter';
  if (id.includes('sql')) return 'sql';
  if (id.includes('ml')) return 'ml';
  if (id.includes('analytics')) return 'analytics';
  if (id.includes('genai')) return 'genai';
  if (id.includes('devops')) return 'devops';
  if (id.includes('aws')) return 'aws';
  if (id.includes('cybersecurity')) return 'cybersecurity';
  if (id.includes('uiux')) return 'uiux';
  if (id.includes('git')) return 'git';
  if (id.includes('csharp')) return 'csharp';
  return 'academic_cs';
}

function isConceptualNonCodingTopic(topic: RoadmapTemplateTopic): boolean {
  const lower = topic.title.toLowerCase();
  return (
    lower.includes('er modeling') ||
    lower.includes('normalization') ||
    lower.includes('osi vs tcp') ||
    lower.includes('deadlock') ||
    lower.includes('file organizations') ||
    lower.includes('architecture & shared types') ||
    lower.includes('system call')
  );
}

function buildDomainCodeSnippet(subjectOrSkill: string, subtopicTitle: string, parentTopicTitle: string): {
  isProgramming: boolean;
  codeSnippet?: string;
  expectedOutput?: string;
  scenarioContext?: string;
} {
  const hay = `${subjectOrSkill} ${parentTopicTitle} ${subtopicTitle}`.toLowerCase();
  if (
    hay.includes('er modeling') ||
    hay.includes('normalization') ||
    hay.includes('osi vs tcp') ||
    hay.includes('deadlock') ||
    hay.includes('coffman') ||
    hay.includes('scheduling') ||
    hay.includes('paging')
  ) {
    return {
      isProgramming: false,
      scenarioContext: `Trace "${subtopicTitle}" step-by-step on a concrete sample problem, checking every constraint and boundary condition.`,
    };
  }

  if (hay.includes('html') || hay.includes('landmark') || hay.includes('heading') || hay.includes('figcaption') || hay.includes('alt attribute') || hay.includes('captions')) {
    if (hay.includes('anatomy')) {
      return {
        isProgramming: true,
        codeSnippet: `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>HTML5 Document Anatomy</title>\n</head>\n<body>\n  <main><h1>Hello Semantic Web</h1></main>\n</body>\n</html>`,
        expectedOutput: 'Browser renders in standards mode with UTF-8 encoding and mobile-friendly viewport scaling.',
      };
    }
    if (hay.includes('landmark')) {
      return {
        isProgramming: true,
        codeSnippet: `<header><nav aria-label="Primary"><a href="/">Home</a></nav></header>\n<main>\n  <article>\n    <h1>Semantic Landmarks</h1>\n    <section><p>Core article content.</p></section>\n  </article>\n  <aside><p>Related links</p></aside>\n</main>\n<footer><p>&copy; 2026 PathCraft</p></footer>`,
        expectedOutput: 'Screen readers expose navigable header, nav, main, aside, and footer regions automatically.',
      };
    }
    if (hay.includes('form') || hay.includes('input')) {
      return {
        isProgramming: true,
        codeSnippet: `<form>\n  <label for="email">Work Email</label>\n  <input id="email" name="email" type="email" required />\n  <label for="age">Years Experience</label>\n  <input id="age" name="age" type="number" min="0" max="50" />\n  <button type="submit">Continue</button>\n</form>`,
        expectedOutput: 'Labels bind click focus to inputs and browsers enforce email/numeric range validation natively.',
      };
    }
    if (hay.includes('figure') || hay.includes('figcaption')) {
      return {
        isProgramming: true,
        codeSnippet: `<figure>\n  <img src="/chart.png" alt="Monthly active learners rising from 120 to 480" />\n  <figcaption>Figure 1: Q1–Q4 learner growth across skill tracks.</figcaption>\n</figure>`,
        expectedOutput: 'Associates the image and its visible caption semantically as a single self-contained unit.',
      };
    }
    if (hay.includes('audio') || hay.includes('video') || hay.includes('caption')) {
      return {
        isProgramming: true,
        codeSnippet: `<video controls width="640">\n  <source src="/lesson.mp4" type="video/mp4" />\n  <track kind="captions" src="/lesson-en.vtt" srclang="en" label="English" default />\n</video>`,
        expectedOutput: 'Video player displays native controls with synchronized English closed captions.',
      };
    }
    return {
      isProgramming: true,
      codeSnippet: `<main>\n  <article>\n    <h1>${subtopicTitle}</h1>\n    <img src="/diagram.png" alt="Annotated diagram illustrating ${subtopicTitle}" />\n  </article>\n</main>`,
      expectedOutput: 'Clean semantic markup accessible to both assistive technology and search crawlers.',
    };
  }

  if (hay.includes('css') || hay.includes('flexbox') || hay.includes('grid') || hay.includes('tailwind')) {
    return {
      isProgramming: true,
      codeSnippet: `.card-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));\n  gap: 1rem;\n}`,
      expectedOutput: 'Responsive grid automatically adapts column count across mobile, tablet, and desktop viewports.',
    };
  }

  if (hay.includes('python') || hay.includes('fastapi') || hay.includes('pytest') || hay.includes('machine learning') || hay.includes('pytorch')) {
    return {
      isProgramming: true,
      codeSnippet: `def apply_concept(items: list[str]) -> list[str]:\n    cleaned = [item.strip() for item in items if item.strip()]\n    return cleaned\n\nprint(apply_concept(["  ${subtopicTitle}  ", ""]))`,
      expectedOutput: `['${subtopicTitle}']`,
    };
  }

  if (hay.includes('sql') || hay.includes('join') || hay.includes('query') || hay.includes('index') || hay.includes('database') || hay.includes('dbms')) {
    return {
      isProgramming: true,
      codeSnippet: `SELECT topic_id, COUNT(*) AS completed_subtopics\nFROM subtopics\nWHERE status = 'completed'\nGROUP BY topic_id\nHAVING COUNT(*) >= 1;`,
      expectedOutput: 'Returns grouped count of completed subtopics per parent topic.',
    };
  }

  if (hay.includes('java') || hay.includes('spring')) {
    return {
      isProgramming: true,
      codeSnippet: `public record StudyItem(String title, boolean completed) {}\nvar item = new StudyItem("${subtopicTitle}", true);\nSystem.out.println(item.title() + " -> " + item.completed());`,
      expectedOutput: `${subtopicTitle} -> true`,
    };
  }

  if (hay.includes('docker') || hay.includes('kubernetes') || hay.includes('ci/cd') || hay.includes('devops')) {
    return {
      isProgramming: true,
      codeSnippet: `FROM node:20-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --only=production\nCOPY . .\nCMD ["node", "dist/server.js"]`,
      expectedOutput: 'Builds a reproducible, layered production container image.',
    };
  }

  return {
    isProgramming: true,
    codeSnippet: `// Practical pattern: ${subtopicTitle}\nfunction evaluateSubtopic(input: string): string {\n  const normalized = input.trim();\n  if (!normalized) throw new Error('Input required');\n  return \`Applied: \${normalized}\`;\n}`,
    expectedOutput: `Applied: ${subtopicTitle}`,
  };
}

export function buildStarterSubtopicContent(params: {
  subjectOrSkill: string;
  category?: string;
  learningGoal?: string;
  parentTopicTitle: string;
  subtopicTitle: string;
  nextSubtopicTitle?: string;
  practicalTask?: string;
  suggestedProject?: string;
}): TopicContent {
  const {
    subjectOrSkill,
    learningGoal,
    parentTopicTitle,
    subtopicTitle,
    nextSubtopicTitle,
    practicalTask,
    suggestedProject,
  } = params;
  const examplePayload = buildDomainCodeSnippet(subjectOrSkill, subtopicTitle, parentTopicTitle);
  const practicalUse = practicalTask?.trim().replace(/[.!?]+$/, '');

  return {
    overview: {
      curiosityHook: `What would be harder in ${subjectOrSkill} if ${subtopicTitle} did not exist?`,
      introduction: `${subtopicTitle} is an essential part of ${parentTopicTitle}. Learning it helps you understand how ${subjectOrSkill} works step by step.`,
      detailedExplanation: `In ${parentTopicTitle}, ${subtopicTitle} gives you a clear way to structure or solve a specific problem. Focus on the basic rules, keep things clean, and test small examples as you go.`,
      importantConcepts: [
        `Basic idea of ${subtopicTitle}`,
        'Common mistakes to avoid',
        `How it fits into ${parentTopicTitle}`,
      ],
    },
    whyLearn: {
      importance: practicalUse
        ? `Learning ${subtopicTitle} helps you ${practicalUse.charAt(0).toLowerCase()}${practicalUse.slice(1)}.`
        : `Learning ${subtopicTitle} helps you apply ${parentTopicTitle} to practical ${subjectOrSkill} tasks.`,
      knowledgeProvided: `You will be able to use and check ${subtopicTitle} on your own.`,
      goalContribution: learningGoal || `Helps you build real ${subjectOrSkill} projects.`,
      dependentFutureTopics: nextSubtopicTitle ? [nextSubtopicTitle] : [`${parentTopicTitle} Quiz`],
      problemItSolves: `${subtopicTitle} provides a way to handle a specific need within ${parentTopicTitle}.`,
      whyItWasNeeded: `It gives learners a shared way to reason about and apply ${subtopicTitle} in ${subjectOrSkill}.`,
      whatIfMissing: `Without it, explaining, applying, or troubleshooting ${subtopicTitle} in ${subjectOrSkill} would be harder.`,
    },
    realLifeApplications: {
      useCases: [
        `Using ${subtopicTitle} in everyday ${subjectOrSkill} projects`,
        `Fixing bugs related to ${subtopicTitle}`,
      ],
      industryApplications: `Used daily when building real websites, apps, and tools.`,
      projectExamples: suggestedProject || `${parentTopicTitle} Mini Project`,
    },
    practicalExamples: {
      isProgramming: examplePayload.isProgramming,
      examples: [
        examplePayload.isProgramming
          ? {
              title: `Simple Example: ${subtopicTitle}`,
              explanation: `Look at how ${subtopicTitle} works in this short example:`,
              codeSnippet: examplePayload.codeSnippet,
              expectedOutput: examplePayload.expectedOutput,
            }
          : {
              title: `Simple Example: ${subtopicTitle}`,
              explanation: `Walk through how ${subtopicTitle} works in a real situation:`,
              scenarioContext: examplePayload.scenarioContext,
            },
      ],
    },
    studyMaterials: {
      topicNotes: `Review what ${subtopicTitle} does, try the example yourself, and finish the quick practice below before moving to ${nextSubtopicTitle || 'the topic quiz'}.`,
      revisionPoints: [
        `Explain ${subtopicTitle} in your own words`,
        `Try the example and check the result`,
        `Finish the quick practice question`,
      ],
    },
    practiceExercises: [
      {
        title: `Try It: ${subtopicTitle}`,
        prompt: practicalTask
          ? `Use ${subtopicTitle} to do this: ${practicalTask}`
          : `Write or trace a small example of ${subtopicTitle} and test what happens with empty or wrong input.`,
        hint: `Keep it short and focus only on ${subtopicTitle}.`,
        sampleSolution: `A short working example of ${subtopicTitle} that handles both normal and empty input.`,
      },
    ],
  };
}

export function getPrebuiltSubtopicResources(
  subjectOrSkill: string,
  parentTopicTitle: string,
  subtopicTitle: string,
  bucketHint = 'academic_cs'
): PrebuiltResourceItem[] {
  const topicContext = `${parentTopicTitle} ${subtopicTitle}`;
  const bucket = getTopicResourceBucket(bucketHint, `${subjectOrSkill} ${topicContext}`);
  const base = CURATED_RESOURCES_BY_TOPIC_KEY[bucket] || CURATED_RESOURCES_BY_TOPIC_KEY.academic_cs;
  const videoQuery = encodeURIComponent(getStandardVideoQuery(subjectOrSkill, topicContext));
  return [
    {
      title: `Recommended YouTube lessons: ${subtopicTitle}`,
      resourceType: 'youtube',
      platform: 'YouTube',
      url: `https://www.youtube.com/results?search_query=${videoQuery}`,
      relevantTopic: subtopicTitle,
      description: `Targeted YouTube walkthroughs explaining ${subtopicTitle} (${parentTopicTitle}).`,
      verificationStatus: 'ai_suggested',
    },
    ...base.slice(0, 2).map((item) => ({
      ...item,
      relevantTopic: subtopicTitle,
    })),
  ];
}

export function buildStarterTopicContent(
  template: RoadmapTemplate,
  _stage: RoadmapTemplateStage,
  topic: RoadmapTemplateTopic,
  nextTopicTitle?: string
): TopicContent {
  const subList = topic.subtopics.length > 0 ? topic.subtopics : [topic.title];
  return buildStarterSubtopicContent({
    subjectOrSkill: template.subjectOrSkill,
    category: template.category,
    learningGoal: template.learningGoal,
    parentTopicTitle: topic.title,
    subtopicTitle: subList[0],
    nextSubtopicTitle: subList[1] || nextTopicTitle,
    practicalTask: topic.practicalTasks?.[0],
    suggestedProject: topic.suggestedProjects?.[0],
  });
}

export function getPrebuiltTopicResources(
  template: RoadmapTemplate,
  topic: RoadmapTemplateTopic
): PrebuiltResourceItem[] {
  const bucket = getTopicResourceBucket(getDomainBucketKey(template), topic.title);
  const base = CURATED_RESOURCES_BY_TOPIC_KEY[bucket] || CURATED_RESOURCES_BY_TOPIC_KEY.academic_cs;
  const videoQuery = encodeURIComponent(getStandardVideoQuery(template.subjectOrSkill, topic.title));
  return [
    {
      title: `Recommended YouTube lessons: ${topic.title}`,
      resourceType: 'youtube',
      platform: 'YouTube',
      url: `https://www.youtube.com/results?search_query=${videoQuery}`,
      relevantTopic: topic.title,
      description: `Targeted video lectures & walkthroughs covering ${topic.subtopics.slice(0, 2).join(' & ') || topic.title}.`,
      verificationStatus: 'ai_suggested',
    },
    ...base.slice(0, 2).map((item) => ({
      ...item,
      relevantTopic: topic.title,
    })),
  ];
}

function getTopicResourceBucket(bucket: string, topicContext: string): string {
  const topic = topicContext.toLowerCase();
  if (bucket === 'frontend' || bucket === 'academic_cs') {
    if (/\bhtml5?\b|semantic|document structure|accessible forms/.test(topic)) return 'html';
    if (/\bcss\b|flexbox|responsive|tailwind|styling|grid layout/.test(topic)) return 'css';
    if (/javascript|ecmascript|\bdom\b|browser api/.test(topic)) return 'javascript';
    if (/\breact\b|jsx|\bhooks?\b|component architecture/.test(topic)) return 'react';
    if (/\bpython\b|django|flask|fastapi/.test(topic)) return 'python';
    if (/\bjava\b|spring boot/.test(topic)) return 'java';
    if (/\bsql\b|postgres|database|relational/.test(topic)) return 'sql';
    if (/node\.?js|express|backend api/.test(topic)) return 'backend';
    if (/machine learning|scikit.learn|neural network/.test(topic)) return 'ml';
  }
  return bucket;
}

function getStandardVideoQuery(subjectOrSkill: string, topicContext: string): string {
  const topic = topicContext.toLowerCase();
  if (/\bhtml5?\b|semantic|document structure|accessible forms/.test(topic)) {
    return `freeCodeCamp HTML ${topicContext} tutorial`;
  }
  if (/\bcss\b|flexbox|responsive|tailwind|styling|grid layout/.test(topic)) {
    return `Kevin Powell CSS ${topicContext} tutorial`;
  }
  if (/javascript|ecmascript|\bdom\b|browser api/.test(topic)) {
    return `freeCodeCamp JavaScript ${topicContext} tutorial`;
  }
  if (/\breact\b|jsx|\bhooks?\b|component architecture/.test(topic)) {
    return `freeCodeCamp React ${topicContext} tutorial`;
  }
  return `freeCodeCamp ${subjectOrSkill} ${topicContext} tutorial`;
}

export function findMatchingPrebuiltTemplates(
  query: string,
  mode?: RoadmapMode
): RoadmapTemplate[] {
  const q = query.trim().toLowerCase();
  const pool = mode
    ? PREBUILT_ROADMAP_TEMPLATES.filter((t) => t.mode === mode)
    : PREBUILT_ROADMAP_TEMPLATES;
  if (!q) return pool;

  const terms = q.split(/\s+/).filter((w) => w.length >= 2);
  return pool
    .map((tpl) => {
      const hay = `${tpl.title} ${tpl.subjectOrSkill} ${tpl.category} ${tpl.description}`.toLowerCase();
      let score = 0;
      if (tpl.subjectOrSkill.toLowerCase() === q || tpl.title.toLowerCase() === q) score += 100;
      if (hay.includes(q)) score += 40;
      for (const term of terms) {
        if (hay.includes(term)) score += 10;
      }
      return { tpl, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.tpl);
}
