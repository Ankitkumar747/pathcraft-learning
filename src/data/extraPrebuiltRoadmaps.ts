import type { RoadmapTemplate } from '../types/models';

type CuratedTopicSeed = readonly [
  title: string,
  description: string,
  subtopics: string[],
  learningObjectives: string[],
  practicalTask: string,
  suggestedProject: string,
  prerequisiteTitle?: string,
];

type CuratedStageSeed = {
  title: string;
  description: string;
  topics: CuratedTopicSeed[];
  project?: string;
};

type CuratedTemplateSeed = {
  id: string;
  title: string;
  subjectOrSkill: string;
  category: string;
  description: string;
  learningGoal: string;
  skillLevel: 'Beginner' | 'Intermediate';
  estimatedHours: number;
  stages: CuratedStageSeed[];
};

function createCuratedTemplate(seed: CuratedTemplateSeed): Omit<RoadmapTemplate, 'createdAt' | 'updatedAt'> {
  const stagesOrUnits = seed.stages.map((stage, stageIndex) => ({
    id: `${seed.id}_stage_${stageIndex + 1}`,
    title: stage.title,
    description: stage.description,
    order: stageIndex,
    topics: stage.topics.map((topic, topicIndex) => {
      const [title, description, subtopics, learningObjectives, practicalTask, suggestedProject, prerequisiteTitle] = topic;
      return {
        id: `${seed.id}_topic_${stageIndex + 1}_${topicIndex + 1}`,
        title,
        description,
        subtopics,
        ...(prerequisiteTitle ? { prerequisiteTitles: [prerequisiteTitle] } : {}),
        learningObjectives,
        practicalTasks: [practicalTask],
        suggestedProjects: [stage.project || suggestedProject],
      };
    }),
  }));

  return {
    id: seed.id,
    title: seed.title,
    mode: 'skill',
    subjectOrSkill: seed.subjectOrSkill,
    skillLevel: seed.skillLevel,
    category: seed.category,
    description: seed.description,
    learningGoal: seed.learningGoal,
    preferredLanguage: 'English',
    estimatedHours: seed.estimatedHours,
    topicsCount: stagesOrUnits.reduce((total, stage) => total + stage.topics.length, 0),
    stagesOrUnits,
  };
}

function fullStackTopic(
  title: string,
  subtopics: string[],
  prerequisiteTitle?: string,
): CuratedTopicSeed {
  return [
    title,
    `Learn ${title.toLowerCase()} and apply it to practical full-stack web development.`,
    subtopics,
    [
      `Explain the core concepts behind ${title}.`,
      `Apply ${title} in a working web application.`,
    ],
    `Complete a focused implementation exercise for ${title} and verify the result.`,
    'Complete Full Stack Capstone',
    prerequisiteTitle,
  ];
}

const ADDITIONAL_CURATED_TEMPLATES: Array<Omit<RoadmapTemplate, 'createdAt' | 'updatedAt'>> = [
  createCuratedTemplate({
    id: 'tpl_skill_go_backend',
    title: 'Go Backend Engineering',
    subjectOrSkill: 'Go Backend Development',
    category: 'Backend & APIs',
    description: 'Build reliable Go services, REST APIs, concurrent workers, and production-ready deployments.',
    learningGoal: 'Design, test, and deploy maintainable backend services with Go.',
    skillLevel: 'Beginner',
    estimatedHours: 42,
    stages: [
      {
        title: 'Go Foundations',
        description: 'Learn Go syntax, packages, types, and the standard toolchain.',
        topics: [
          ['Go Syntax, Types & Control Flow', 'Write clear Go programs using its core types and control structures.', ['Variables and constants', 'Functions and control flow', 'Arrays, slices, and maps'], ['Use Go types deliberately', 'Structure small programs into readable functions'], 'Build a command-line utility that parses and summarizes a CSV file.', 'CSV Insights CLI'],
          ['Packages, Modules & Error Handling', 'Organize code into modules and handle errors explicitly.', ['Modules and package layout', 'Errors as values', 'Interfaces and composition'], ['Create reusable packages', 'Return actionable errors instead of hiding failures'], 'Split the CLI into packages and add input validation.', 'Reusable Go Utilities', 'Go Syntax, Types & Control Flow'],
        ],
      },
      {
        title: 'Services & Persistence',
        description: 'Create HTTP services and persist data with clear boundaries.',
        topics: [
          ['HTTP APIs with net/http', 'Build REST endpoints using Go standard-library HTTP primitives.', ['Handlers and routing', 'JSON request and response types', 'Context and request timeouts'], ['Validate incoming JSON', 'Return consistent HTTP status codes'], 'Build a versioned REST API for a small catalog.', 'Go Catalog API', 'Packages, Modules & Error Handling'],
          ['SQL, Migrations & Repository Design', 'Connect Go services to relational data safely.', ['database/sql', 'Parameterized queries', 'Transactions and migrations'], ['Prevent SQL injection with parameters', 'Separate persistence from HTTP handlers'], 'Persist API records in PostgreSQL and add migrations.', 'Persistent Catalog Service', 'HTTP APIs with net/http'],
        ],
      },
      {
        title: 'Production Go',
        description: 'Test, secure, observe, and ship Go services.',
        topics: [
          ['Testing, Concurrency & Resilience', 'Use Go tests and concurrency primitives without compromising reliability.', ['Table-driven tests', 'Goroutines and channels', 'Race detection and cancellation'], ['Test success and failure paths', 'Coordinate workers with context cancellation'], 'Create a bounded worker pool and test its cancellation behavior.', 'Concurrent Job Processor', 'SQL, Migrations & Repository Design'],
          ['Configuration, Containers & Deployment', 'Package a Go API for repeatable deployment.', ['Environment configuration', 'Structured logging and health checks', 'Build and container basics'], ['Expose readiness and liveness endpoints', 'Build a small reproducible container image'], 'Containerize and document deployment of the API.', 'Deployed Go Service', 'Testing, Concurrency & Resilience'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_rust',
    title: 'Rust Systems Programming',
    subjectOrSkill: 'Rust Programming',
    category: 'Programming Languages',
    description: 'Progress from Rust fundamentals and ownership to robust command-line and concurrent applications.',
    learningGoal: 'Write reliable Rust programs and understand memory safety, traits, and concurrency.',
    skillLevel: 'Beginner',
    estimatedHours: 48,
    stages: [
      {
        title: 'Language Foundations',
        description: 'Build confidence with Cargo, types, functions, and ownership.',
        topics: [
          ['Rust Syntax, Cargo & Types', 'Use Cargo projects, expressions, functions, and Rust’s type system.', ['Cargo projects and modules', 'Scalar and compound types', 'Control flow and pattern matching'], ['Compile and run a multi-module project', 'Use pattern matching for explicit control flow'], 'Create a CLI that validates and summarizes structured input.', 'Rust Input Inspector'],
          ['Ownership, Borrowing & Slices', 'Understand how Rust manages values and references at compile time.', ['Move and copy semantics', 'References and borrowing rules', 'Slices and lifetimes basics'], ['Choose owned or borrowed data appropriately', 'Resolve borrow-checker errors by reasoning about scope'], 'Implement a text analyzer without unnecessary data copies.', 'Borrowed Text Analyzer', 'Rust Syntax, Cargo & Types'],
        ],
      },
      {
        title: 'Reusable Rust',
        description: 'Model domain data and errors with enums, traits, and collections.',
        topics: [
          ['Structs, Enums & Error Handling', 'Represent application states and failures explicitly.', ['Structs and methods', 'Enums and match', 'Result, Option, and ?'], ['Model invalid states with enums', 'Propagate errors with useful context'], 'Build a configuration parser with explicit validation errors.', 'Typed Configuration Parser', 'Ownership, Borrowing & Slices'],
          ['Traits, Generics & Collections', 'Write reusable abstractions and select appropriate collections.', ['Traits and implementations', 'Generic functions', 'Vec, HashMap, and iterators'], ['Apply trait bounds to generic code', 'Transform collections with iterators'], 'Create a generic in-memory index with trait-based formatting.', 'Generic Search Index', 'Structs, Enums & Error Handling'],
        ],
      },
      {
        title: 'Applications & Concurrency',
        description: 'Build tested applications and use concurrency safely.',
        topics: [
          ['Testing, Modules & CLI Applications', 'Organize Rust applications and verify behavior at multiple levels.', ['Unit and integration tests', 'Module visibility', 'CLI argument parsing'], ['Write tests for edge cases', 'Keep public APIs small and intentional'], 'Turn the analyzer into a tested command-line application.', 'Tested Rust CLI', 'Traits, Generics & Collections'],
          ['Threads, Channels & Async Concepts', 'Coordinate concurrent work while respecting ownership guarantees.', ['Threads and message passing', 'Shared state with synchronization', 'Async runtime concepts'], ['Choose message passing or shared state appropriately', 'Avoid unbounded work and lock contention'], 'Process independent files concurrently and report failures cleanly.', 'Parallel File Processor', 'Testing, Modules & CLI Applications'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_vue',
    title: 'Vue 3 Application Development',
    subjectOrSkill: 'Vue 3 Development',
    category: 'Web Development',
    description: 'Build accessible Vue 3 interfaces using Composition API, routing, state, testing, and deployment.',
    learningGoal: 'Create maintainable, tested Vue applications from reusable components.',
    skillLevel: 'Beginner',
    estimatedHours: 36,
    stages: [
      {
        title: 'Vue & Web Foundations',
        description: 'Learn Vue single-file components and reactive state.',
        topics: [
          ['Vue 3 Components & Templates', 'Compose interfaces with templates, props, events, and single-file components.', ['Template syntax and directives', 'Props and emitted events', 'Slots and component composition'], ['Break a page into focused reusable components', 'Pass data down and emit intent upward'], 'Build a responsive searchable catalog from sample data.', 'Vue Component Catalog'],
          ['Reactivity, Computed State & Watchers', 'Model changing UI state with Vue’s reactivity primitives.', ['ref and reactive', 'Computed properties', 'Watchers and lifecycle hooks'], ['Derive display state instead of duplicating it', 'Use watchers for side effects only'], 'Add reactive filters and URL-synced sorting to the catalog.', 'Reactive Catalog Filters', 'Vue 3 Components & Templates'],
        ],
      },
      {
        title: 'Application Architecture',
        description: 'Use Composition API, routing, and shared state for multi-page apps.',
        topics: [
          ['Composition API & Composables', 'Extract reusable behavior into composables with clear inputs and outputs.', ['setup and script setup', 'Typed composables', 'Lifecycle and cleanup'], ['Create composables with predictable state ownership', 'Clean up subscriptions and browser events'], 'Extract search and pagination behavior into composables.', 'Reusable Vue Composables', 'Reactivity, Computed State & Watchers'],
          ['Vue Router & Shared State', 'Build nested routes and manage shared application state.', ['Route params and nested views', 'Navigation guards', 'Pinia store fundamentals'], ['Keep navigation state in the URL when appropriate', 'Scope shared state to real cross-page needs'], 'Add detail routes, saved items, and a Pinia store.', 'Vue Learning Library', 'Composition API & Composables'],
        ],
      },
      {
        title: 'Quality & Delivery',
        description: 'Test user-visible behavior and prepare a production build.',
        topics: [
          ['Forms, API Data & Component Testing', 'Handle asynchronous data and verify forms and components.', ['Form validation', 'Loading and error states', 'Component and composable tests'], ['Show actionable loading and failure states', 'Test interactions rather than implementation details'], 'Add an API-backed form with validation and focused tests.', 'Tested Vue Data Form', 'Vue Router & Shared State'],
          ['Accessibility, Performance & Deployment', 'Ship an accessible Vue application with a reliable build.', ['Keyboard and screen-reader basics', 'Lazy-loaded routes', 'Production build and deployment'], ['Audit labels, focus, and heading order', 'Split large route bundles where useful'], 'Deploy the learning library and document a performance check.', 'Production Vue Learning Library', 'Forms, API Data & Component Testing'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_angular',
    title: 'Angular Application Engineering',
    subjectOrSkill: 'Angular Development',
    category: 'Web Development',
    description: 'Learn modern Angular components, dependency injection, routing, forms, HTTP, and testing.',
    learningGoal: 'Build structured, accessible Angular applications with a clear testing strategy.',
    skillLevel: 'Beginner',
    estimatedHours: 42,
    stages: [
      {
        title: 'Angular Fundamentals',
        description: 'Create components and understand modern Angular templates.',
        topics: [
          ['Angular Components & Templates', 'Build UI with standalone components, templates, and data binding.', ['Standalone components', 'Template control flow', 'Inputs, outputs, and composition'], ['Decompose pages into reusable components', 'Use template control flow for clear states'], 'Build a searchable directory with reusable cards.', 'Angular Directory'],
          ['TypeScript, Signals & Dependency Injection', 'Use TypeScript and Angular services to organize application behavior.', ['Typed component state', 'Signals and computed values', 'Injectable services'], ['Model UI state with signals', 'Move shared logic into injectable services'], 'Create a typed filtering service and integrate it with signals.', 'Reactive Directory Filters', 'Angular Components & Templates'],
        ],
      },
      {
        title: 'Routing & Data',
        description: 'Connect routes, forms, and HTTP services.',
        topics: [
          ['Routing, Navigation & Guards', 'Structure multi-view applications with route configuration.', ['Route params and nested routes', 'Lazy loading', 'Route guards'], ['Design routes around user tasks', 'Protect views without hiding authorization failures'], 'Add detail routes and a guarded learner profile view.', 'Angular Learning Portal', 'TypeScript, Signals & Dependency Injection'],
          ['Forms, Validation & HTTP Client', 'Build validated forms and communicate with APIs.', ['Reactive forms', 'Validation messages', 'HTTP requests and interceptors'], ['Provide field-level validation feedback', 'Handle API loading and error states'], 'Create a validated enrollment form backed by an API.', 'Angular Enrollment Flow', 'Routing, Navigation & Guards'],
        ],
      },
      {
        title: 'Production Quality',
        description: 'Test behavior, accessibility, and performance before release.',
        topics: [
          ['Angular Testing & RxJS Basics', 'Test components and services while using observable streams responsibly.', ['Component and service tests', 'Observable subscriptions', 'Async pipe and cleanup'], ['Test services independently from components', 'Avoid unmanaged subscriptions'], 'Add tests for search, loading, and API error states.', 'Tested Angular Directory', 'Forms, Validation & HTTP Client'],
          ['Accessibility, Performance & Deployment', 'Prepare Angular applications for accessible production delivery.', ['Keyboard navigation and ARIA', 'Bundle analysis and lazy routes', 'Production configuration'], ['Audit semantic markup and focus behavior', 'Use lazy loading to keep initial routes lean'], 'Build and deploy the portal with a short release checklist.', 'Deployed Angular Learning Portal', 'Angular Testing & RxJS Basics'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_react_native',
    title: 'React Native Mobile App Development',
    subjectOrSkill: 'React Native Development',
    category: 'Mobile Development',
    description: 'Create cross-platform mobile applications with React Native, navigation, native APIs, and testing.',
    learningGoal: 'Ship a polished Android and iOS app with reliable data handling and accessible interactions.',
    skillLevel: 'Beginner',
    estimatedHours: 40,
    stages: [
      {
        title: 'Mobile Foundations',
        description: 'Understand React Native components and the development environment.',
        topics: [
          ['React Native Components & Layout', 'Build mobile screens with native primitives and responsive layout.', ['View, Text, Image, and Pressable', 'Flexbox on mobile', 'Safe areas and platform differences'], ['Compose screens from accessible native primitives', 'Handle different screen sizes and insets'], 'Create a two-screen profile and activity interface.', 'Mobile Profile Starter'],
          ['State, Lists & User Input', 'Handle user input and efficiently render dynamic mobile lists.', ['Hooks and state updates', 'FlatList performance', 'TextInput and keyboard behavior'], ['Use stable list keys and virtualization', 'Design clear empty and input states'], 'Build a searchable offline-friendly task list.', 'Mobile Task Manager', 'React Native Components & Layout'],
        ],
      },
      {
        title: 'Navigation & Data',
        description: 'Connect screens to navigation, APIs, and device storage.',
        topics: [
          ['Navigation & Screen Lifecycle', 'Implement stack and tab navigation with predictable screen state.', ['Stack and tab patterns', 'Route params', 'Focus and lifecycle effects'], ['Keep route parameters serializable', 'Refresh screen data at intentional lifecycle points'], 'Add tab navigation and a task detail screen.', 'Tabbed Task Planner', 'State, Lists & User Input'],
          ['Networking, Storage & Device APIs', 'Fetch remote data and use platform capabilities safely.', ['Fetch and error states', 'Secure vs ordinary storage', 'Permissions and device APIs'], ['Handle network failures and retries', 'Request permissions only when needed'], 'Persist preferences and add a permission-aware device feature.', 'Connected Mobile Planner', 'Navigation & Screen Lifecycle'],
        ],
      },
      {
        title: 'Testing & Release',
        description: 'Verify app behavior and prepare a store-ready release.',
        topics: [
          ['Mobile Testing & Accessibility', 'Test user flows and make controls usable with assistive technology.', ['Component and interaction tests', 'Accessibility labels and roles', 'Manual device checks'], ['Test interactions and failure states', 'Verify touch targets and screen-reader labels'], 'Write tests for creating, editing, and completing a task.', 'Accessible Tested Planner', 'Networking, Storage & Device APIs'],
          ['Builds, Updates & App Release', 'Prepare repeatable mobile builds and release documentation.', ['Debug and release builds', 'App identifiers and signing concepts', 'Crash reporting and release checks'], ['Separate development and production configuration', 'Document platform-specific release steps'], 'Create a release checklist and prepare a signed test build.', 'Release-Ready Mobile Planner', 'Mobile Testing & Accessibility'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_playwright_testing',
    title: 'QA Automation with Playwright',
    subjectOrSkill: 'Playwright Test Automation',
    category: 'Testing & Quality',
    description: 'Design reliable browser tests with Playwright fixtures, assertions, API checks, and CI workflows.',
    learningGoal: 'Automate critical web journeys with maintainable tests and useful failure diagnostics.',
    skillLevel: 'Beginner',
    estimatedHours: 30,
    stages: [
      {
        title: 'Testing Foundations',
        description: 'Learn test design and Playwright’s core browser automation model.',
        topics: [
          ['Test Strategy & Playwright Setup', 'Choose test layers and create a repeatable Playwright project.', ['Unit vs integration vs end-to-end tests', 'Browser projects and configuration', 'Test isolation'], ['Select stable high-value user journeys', 'Keep tests independent and deterministic'], 'Set up a browser test for a key application journey.', 'First Playwright Test Suite'],
          ['Locators, Actions & Web Assertions', 'Interact with pages using resilient locators and user-facing assertions.', ['Role and label locators', 'Actions and auto-waiting', 'Web-first assertions'], ['Prefer accessible locators over brittle selectors', 'Assert observable user outcomes'], 'Test form validation and successful submission.', 'Reliable Form Journey', 'Test Strategy & Playwright Setup'],
        ],
      },
      {
        title: 'Maintainable Test Suites',
        description: 'Organize setup, test data, and network behavior.',
        topics: [
          ['Fixtures, Hooks & Page Composition', 'Share setup without coupling tests to implementation details.', ['Fixtures and test hooks', 'Reusable page helpers', 'Authentication state'], ['Keep helpers focused on user actions', 'Reuse authenticated state safely'], 'Create an authenticated dashboard test fixture.', 'Authenticated Dashboard Suite', 'Locators, Actions & Web Assertions'],
          ['API Testing, Mocking & Test Data', 'Combine API checks and controlled network conditions.', ['APIRequestContext', 'Route interception', 'Seed and cleanup data'], ['Mock only external or nondeterministic boundaries', 'Make test data unique and cleanable'], 'Test a UI flow against seeded API data and an offline response.', 'Resilient API-Backed Tests', 'Fixtures, Hooks & Page Composition'],
        ],
      },
      {
        title: 'CI & Diagnostics',
        description: 'Run browser tests efficiently and diagnose flaky failures.',
        topics: [
          ['Parallel Runs, Retries & Debugging', 'Use traces and reports to investigate failures instead of masking them.', ['Parallel workers and sharding', 'Trace viewer and screenshots', 'Flake triage'], ['Use retries as diagnostics, not as a substitute for fixes', 'Capture actionable failure artifacts'], 'Reproduce and remove a deliberately flaky test.', 'Stable Regression Suite', 'API Testing, Mocking & Test Data'],
          ['Continuous Integration & Release Gates', 'Run a focused browser suite as part of a CI pipeline.', ['Headless browser dependencies', 'CI caching and artifacts', 'Smoke tests and release gates'], ['Separate fast smoke checks from broader regression runs', 'Publish traces only when useful'], 'Configure a CI job that runs and reports the smoke suite.', 'Automated Release Smoke Checks', 'Parallel Runs, Retries & Debugging'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_data_engineering',
    title: 'Data Engineering Foundations',
    subjectOrSkill: 'Data Engineering',
    category: 'Data & AI',
    description: 'Build dependable batch data pipelines with SQL, Python, orchestration, transformations, and quality checks.',
    learningGoal: 'Design observable, reproducible pipelines that deliver trustworthy analytics data.',
    skillLevel: 'Beginner',
    estimatedHours: 44,
    stages: [
      {
        title: 'Data & Pipeline Basics',
        description: 'Model data and write reliable ingestion code.',
        topics: [
          ['SQL Modeling & Data Warehouse Basics', 'Understand analytical data models and write effective SQL transformations.', ['Fact and dimension tables', 'Keys and grain', 'Joins, aggregates, and windows'], ['Define the grain before designing a table', 'Validate joins against expected row counts'], 'Model a small learning-events warehouse and write key metrics.', 'Learning Analytics Warehouse'],
          ['Python Ingestion & File Formats', 'Read, validate, and transform common data formats with Python.', ['CSV, JSON, and Parquet concepts', 'Schema and type checks', 'Idempotent ingestion'], ['Validate records before loading', 'Make repeated ingestion safe'], 'Build a command-line importer with validation and an audit summary.', 'Validated Data Importer', 'SQL Modeling & Data Warehouse Basics'],
        ],
      },
      {
        title: 'Transforms & Orchestration',
        description: 'Make transformations modular and schedule dependencies.',
        topics: [
          ['Data Transformations with dbt', 'Organize SQL transformations as tested, documented models.', ['Staging and mart layers', 'Model dependencies', 'Schema and data tests'], ['Separate raw cleanup from business logic', 'Document model assumptions'], 'Create tested models and a small analytics mart.', 'Documented dbt Analytics Mart', 'Python Ingestion & File Formats'],
          ['Workflow Orchestration with Airflow', 'Represent and monitor dependent data tasks as workflows.', ['DAGs and task dependencies', 'Retries and schedules', 'Backfills and run state'], ['Make tasks idempotent and observable', 'Choose retry behavior based on failure type'], 'Schedule an ingest-transform-report workflow.', 'Scheduled Analytics Pipeline', 'Data Transformations with dbt'],
        ],
      },
      {
        title: 'Quality & Scale',
        description: 'Improve reliability, performance, and data governance.',
        topics: [
          ['Data Quality, Lineage & Observability', 'Detect schema drift and communicate pipeline health.', ['Freshness and completeness checks', 'Lineage and ownership', 'Logs and alert thresholds'], ['Define measurable data-quality expectations', 'Make failures visible to data consumers'], 'Add freshness checks and a concise pipeline health report.', 'Observable Data Platform', 'Workflow Orchestration with Airflow'],
          ['Distributed Processing & Cost Awareness', 'Recognize when distributed processing is useful and control its costs.', ['Partitioning and file sizing', 'Spark DataFrame basics', 'Incremental processing'], ['Avoid unnecessary full-table recomputation', 'Choose partitioning based on query patterns'], 'Process a larger sample incrementally and compare execution plans.', 'Incremental Event Processing', 'Data Quality, Lineage & Observability'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_kubernetes',
    title: 'Kubernetes & Cloud-Native Operations',
    subjectOrSkill: 'Kubernetes',
    category: 'DevOps & Cloud',
    description: 'Deploy containerized applications with Kubernetes workloads, networking, configuration, and observability.',
    learningGoal: 'Operate a small Kubernetes application safely and understand its deployment lifecycle.',
    skillLevel: 'Intermediate',
    estimatedHours: 38,
    stages: [
      {
        title: 'Containers & Kubernetes Core',
        description: 'Prepare container images and understand cluster resources.',
        topics: [
          ['Container Images & Local Clusters', 'Build small images and practice against a local Kubernetes cluster.', ['Image layers and tags', 'Local cluster choices', 'kubectl contexts'], ['Tag images reproducibly', 'Verify the active cluster context before changes'], 'Containerize a small API and run it locally.', 'Local Cloud-Native API'],
          ['Pods, Deployments & Probes', 'Run applications as managed workloads with health checks.', ['Pods and ReplicaSets', 'Deployments and rollouts', 'Readiness and liveness probes'], ['Use Deployments rather than managing standalone Pods', 'Set probes that reflect actual service readiness'], 'Deploy the API with multiple replicas and verify rollout recovery.', 'Resilient Kubernetes Deployment', 'Container Images & Local Clusters'],
        ],
      },
      {
        title: 'Networking & Configuration',
        description: 'Expose services and manage runtime configuration.',
        topics: [
          ['Services, Ingress & Service Discovery', 'Route traffic to workloads inside and outside a cluster.', ['ClusterIP and external services', 'DNS-based service discovery', 'Ingress concepts'], ['Choose service exposure intentionally', 'Trace a request from ingress to a pod'], 'Expose the API and document its request path.', 'Routed Kubernetes API', 'Pods, Deployments & Probes'],
          ['ConfigMaps, Secrets & Resource Controls', 'Separate configuration from images and limit workload resources.', ['ConfigMaps and Secret handling', 'Requests and limits', 'Namespaces and access basics'], ['Avoid embedding credentials in images', 'Set resource requests based on observed workload needs'], 'Configure separate app settings and resource limits.', 'Configured Multi-Environment App', 'Services, Ingress & Service Discovery'],
        ],
      },
      {
        title: 'Delivery & Operations',
        description: 'Ship changes and troubleshoot cluster behavior.',
        topics: [
          ['Persistent Data, Security & Policies', 'Reason about stateful workloads and apply least-privilege controls.', ['Persistent volumes and claims', 'Service accounts and RBAC', 'Network policy concepts'], ['Distinguish durable data from ephemeral container state', 'Grant workloads only the permissions they need'], 'Deploy a stateful service with a documented access boundary.', 'Secure Stateful Workload', 'ConfigMaps, Secrets & Resource Controls'],
          ['Helm, Rollouts & Observability', 'Package configuration and monitor a deployed application.', ['Helm chart values', 'Rollback and release strategy', 'Logs, metrics, and events'], ['Review rendered manifests before applying changes', 'Use events and logs to narrow operational failures'], 'Package the API chart and document a rollback drill.', 'Observable Helm Release', 'Persistent Data, Security & Policies'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_mlops',
    title: 'MLOps & Model Deployment',
    subjectOrSkill: 'MLOps',
    category: 'Data & AI',
    description: 'Make machine-learning work reproducible with tracked experiments, versioned data, testing, and deployment.',
    learningGoal: 'Package and monitor a machine-learning model with repeatable training and release workflows.',
    skillLevel: 'Intermediate',
    estimatedHours: 40,
    stages: [
      {
        title: 'Reproducible ML',
        description: 'Create reliable data and training workflows.',
        topics: [
          ['ML Project Structure & Data Validation', 'Organize model code and validate inputs before training.', ['Project layout and configuration', 'Train/validation/test splits', 'Schema and leakage checks'], ['Keep evaluation data isolated from training', 'Fail fast on invalid input data'], 'Build a reproducible preprocessing and validation pipeline.', 'Validated Model Dataset'],
          ['Experiment Tracking & Model Evaluation', 'Record training runs and compare models against meaningful metrics.', ['Experiment parameters and metrics', 'Baselines and error analysis', 'Artifact tracking'], ['Compare to a baseline before claiming improvement', 'Record the exact inputs used for evaluation'], 'Track and compare two candidate models with an error report.', 'Tracked Model Experiments', 'ML Project Structure & Data Validation'],
        ],
      },
      {
        title: 'Versioning & Delivery',
        description: 'Version pipeline inputs and serve models through a stable interface.',
        topics: [
          ['Data and Pipeline Versioning', 'Make training inputs and pipeline outputs traceable.', ['Dataset snapshots', 'Pipeline stages and caching', 'Reproducibility metadata'], ['Re-run a pipeline from declared inputs', 'Track changes to data and code together'], 'Version a small dataset and reproduce a training run.', 'Reproducible Training Pipeline', 'Experiment Tracking & Model Evaluation'],
          ['Model Packaging & API Serving', 'Package preprocessing and inference behind a versioned service.', ['Model serialization', 'Input validation', 'Inference API contracts'], ['Keep preprocessing consistent between train and serve', 'Reject invalid inference payloads explicitly'], 'Serve a model behind a tested prediction endpoint.', 'Versioned Prediction API', 'Data and Pipeline Versioning'],
        ],
      },
      {
        title: 'Monitoring & Governance',
        description: 'Test deployed models and plan safe updates.',
        topics: [
          ['CI for Data and Model Changes', 'Automate checks that catch broken data and model releases.', ['Unit and data tests', 'Model performance gates', 'Build artifacts and promotion'], ['Use representative data for release checks', 'Promote only versioned model artifacts'], 'Add a CI workflow that validates and packages a candidate model.', 'Model Release Pipeline', 'Model Packaging & API Serving'],
          ['Monitoring, Drift & Responsible Use', 'Monitor service health and detect changes that need human review.', ['Latency and error metrics', 'Data and prediction drift', 'Privacy and model documentation'], ['Separate service degradation from model quality changes', 'Document limitations and appropriate use'], 'Create a monitoring dashboard and model change review checklist.', 'Monitored Model Service', 'CI for Data and Model Changes'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_swiftui',
    title: 'iOS Development with SwiftUI',
    subjectOrSkill: 'SwiftUI Development',
    category: 'Mobile Development',
    description: 'Build native iOS interfaces with Swift, SwiftUI, state management, persistence, and testing.',
    learningGoal: 'Create a polished iOS app with accessible views and dependable data persistence.',
    skillLevel: 'Beginner',
    estimatedHours: 40,
    stages: [
      {
        title: 'Swift & SwiftUI Basics',
        description: 'Learn Swift language fundamentals and declarative interface composition.',
        topics: [
          ['Swift Types, Functions & Collections', 'Use Swift values, functions, optionals, and collections safely.', ['Value types and optionals', 'Functions and closures', 'Arrays and dictionaries'], ['Handle optional values intentionally', 'Choose value types for simple model data'], 'Build a small command-line tracker for practice data.', 'Swift Habit Tracker Core'],
          ['SwiftUI Views, State & Layout', 'Compose adaptive interfaces and manage local view state.', ['View composition', 'State and bindings', 'Stacks, lists, and modifiers'], ['Keep view bodies focused and composable', 'Use bindings to express child-to-parent state updates'], 'Build a list and detail interface for the tracker.', 'SwiftUI Habit Screens', 'Swift Types, Functions & Collections'],
        ],
      },
      {
        title: 'App Architecture & Data',
        description: 'Connect screens, navigation, and persistent data.',
        topics: [
          ['Navigation, Forms & Accessibility', 'Create navigation flows and forms that work for diverse users.', ['NavigationStack and destinations', 'Form validation', 'VoiceOver labels and Dynamic Type'], ['Validate before saving user input', 'Support system text sizing and accessible labels'], 'Add an accessible habit creation flow.', 'Accessible Habit Creation', 'SwiftUI Views, State & Layout'],
          ['Networking, Persistence & Concurrency', 'Load remote data and persist local app state.', ['URLSession and Codable', 'Local persistence choices', 'async/await and task cancellation'], ['Represent loading and failure states explicitly', 'Cancel work when a view no longer needs it'], 'Add a cancellable data refresh and save user preferences.', 'Connected SwiftUI Tracker', 'Navigation, Forms & Accessibility'],
        ],
      },
      {
        title: 'Testing & Release',
        description: 'Test app logic and prepare release-ready builds.',
        topics: [
          ['Swift Testing & App Architecture', 'Keep app logic testable and verify important behavior.', ['Unit tests for model logic', 'Dependency boundaries', 'Preview-driven iteration'], ['Test business rules without launching the UI', 'Use previews for focused layout iteration'], 'Test completion rules and empty-state behavior.', 'Tested Habit Tracker', 'Networking, Persistence & Concurrency'],
          ['Performance, Privacy & App Store Readiness', 'Review performance, privacy, and release requirements.', ['Instruments basics', 'Privacy declarations and permissions', 'Signing and release checklist'], ['Request sensitive permissions only with clear context', 'Check performance before optimizing'], 'Prepare a release checklist and app privacy summary.', 'Release-Ready iOS Tracker', 'Swift Testing & App Architecture'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_azure',
    title: 'Microsoft Azure Cloud Engineering',
    subjectOrSkill: 'Azure Cloud',
    category: 'DevOps & Cloud',
    description: 'Learn Azure identity, networking, compute, storage, databases, monitoring, and secure deployments.',
    learningGoal: 'Deploy a small cloud application using least privilege and clear operational monitoring.',
    skillLevel: 'Beginner',
    estimatedHours: 36,
    stages: [
      {
        title: 'Cloud & Identity',
        description: 'Understand cloud building blocks and secure access.',
        topics: [
          ['Cloud Concepts & Azure Resource Organization', 'Map cloud responsibilities to Azure subscriptions, resource groups, and regions.', ['Shared responsibility model', 'Subscriptions and resource groups', 'Azure CLI and portal basics'], ['Organize resources by environment and lifecycle', 'Estimate cost before provisioning'], 'Draw and create a minimal development resource layout.', 'Azure Resource Blueprint'],
          ['Microsoft Entra ID, RBAC & Key Vault', 'Control identity and secret access for cloud workloads.', ['Identity and service principals', 'Role-based access control', 'Key Vault secret references'], ['Apply least privilege to human and workload access', 'Keep secrets out of source control and deployment logs'], 'Create a role and secret-access plan for a sample application.', 'Least-Privilege Azure Access', 'Cloud Concepts & Azure Resource Organization'],
        ],
      },
      {
        title: 'Infrastructure & Data',
        description: 'Connect application compute to storage and managed services.',
        topics: [
          ['Virtual Networks, DNS & Network Security', 'Plan private network segments and controlled service access.', ['Virtual networks and subnets', 'Name resolution', 'Network security groups'], ['Trace allowed traffic between application components', 'Avoid exposing management services publicly'], 'Design and document a private app-to-data network path.', 'Secure Azure Network Layout', 'Microsoft Entra ID, RBAC & Key Vault'],
          ['Compute, Storage & Managed Databases', 'Choose appropriate managed services for a small application.', ['App Service and container options', 'Blob storage access', 'Managed database connectivity'], ['Select services based on workload requirements', 'Use managed identity where supported'], 'Deploy a small service with managed data and object storage.', 'Azure-Hosted Application', 'Virtual Networks, DNS & Network Security'],
        ],
      },
      {
        title: 'Operations & Delivery',
        description: 'Automate provisioning and monitor a deployed solution.',
        topics: [
          ['Infrastructure as Code & CI/CD', 'Version infrastructure and automate safe application releases.', ['Bicep template basics', 'Environment parameters', 'Deployment stages and approvals'], ['Review infrastructure changes before applying them', 'Keep environment-specific values outside shared source'], 'Create a repeatable deployment for a development environment.', 'Automated Azure Deployment', 'Compute, Storage & Managed Databases'],
          ['Azure Monitor, Resilience & Cost Control', 'Observe service health and plan recovery and cost checks.', ['Metrics, logs, and alerts', 'Backup and recovery objectives', 'Budgets and resource cleanup'], ['Alert on user-visible service failures', 'Set a recovery target and verify backup assumptions'], 'Create a dashboard, alert, and monthly cost review checklist.', 'Observable Azure Service', 'Infrastructure as Code & CI/CD'],
        ],
      },
    ],
  }),
  createCuratedTemplate({
    id: 'tpl_skill_web_accessibility',
    title: 'Web Accessibility & Performance',
    subjectOrSkill: 'Web Accessibility and Performance',
    category: 'Web Development',
    description: 'Create inclusive, fast websites with semantic HTML, keyboard support, accessible forms, and performance budgets.',
    learningGoal: 'Audit and improve a website using accessibility standards and measurable performance practices.',
    skillLevel: 'Beginner',
    estimatedHours: 28,
    stages: [
      {
        title: 'Accessible Foundations',
        description: 'Use semantic structure and keyboard-friendly interaction patterns.',
        topics: [
          ['Semantic HTML & Accessible Names', 'Build meaningful document structure and understandable control labels.', ['Landmarks and heading hierarchy', 'Accessible names and labels', 'Images and alternative text'], ['Choose native semantics before adding ARIA', 'Write useful alternatives based on image purpose'], 'Audit a page structure and fix missing or misleading names.', 'Accessible Content Page'],
          ['Keyboard Access, Focus & Interaction', 'Ensure all functionality can be used without a pointer.', ['Tab order and visible focus', 'Dialogs and menus', 'Skip links and focus management'], ['Keep focus visible and predictable', 'Return focus when a dialog closes'], 'Make a menu and dialog usable with keyboard alone.', 'Keyboard-First Interface', 'Semantic HTML & Accessible Names'],
        ],
      },
      {
        title: 'Forms & Assistive Technology',
        description: 'Support clear form workflows and test with accessibility tools.',
        topics: [
          ['Accessible Forms & Error Recovery', 'Help users enter information and recover from invalid submissions.', ['Labels and field groups', 'Instructions and validation errors', 'Status and error announcements'], ['Associate errors with their fields', 'Preserve entered values after validation failures'], 'Build a multi-step form with actionable error summaries.', 'Accessible Registration Flow', 'Keyboard Access, Focus & Interaction'],
          ['ARIA Patterns & Accessibility Testing', 'Use ARIA carefully and combine automated and manual checks.', ['Roles, states, and properties', 'Screen-reader smoke checks', 'Automated audit limitations'], ['Avoid redundant or contradictory ARIA', 'Use automation as one layer of an audit'], 'Test a custom widget with keyboard and a screen reader.', 'Accessible Widget Test Plan', 'Accessible Forms & Error Recovery'],
        ],
      },
      {
        title: 'Performance & Verification',
        description: 'Measure real user experience and make evidence-based improvements.',
        topics: [
          ['Core Web Vitals & Performance Budgets', 'Use field metrics and budgets to identify user-visible performance issues.', ['LCP, INP, and CLS', 'Image and font loading', 'Performance budgets'], ['Prioritize issues using measured user impact', 'Avoid layout shifts from late-loading content'], 'Measure a page and fix its largest avoidable layout shift.', 'Web Performance Audit', 'ARIA Patterns & Accessibility Testing'],
          ['Responsive Design, Motion & Final Audit', 'Verify usability across viewport sizes and motion preferences.', ['Responsive reflow and zoom', 'Reduced motion preferences', 'Keyboard and contrast review'], ['Support zoom without losing content', 'Respect reduced-motion settings'], 'Publish an accessibility and performance audit with before/after evidence.', 'Inclusive, Fast Landing Page', 'Core Web Vitals & Performance Budgets'],
        ],
      },
    ],
  }),
];

const COMPLETE_FULL_STACK_2026_TEMPLATE = createCuratedTemplate({
  id: 'tpl_skill_fullstack',
  title: 'Complete Full Stack Web Development Roadmap 2026',
  subjectOrSkill: 'Full-Stack Development',
  category: 'Web Development',
  description:
    'A progressive 15-phase curriculum from internet fundamentals to production-ready full-stack applications, with focused lessons and project milestones.',
  learningGoal:
    'Design, build, test, secure, and deploy a complete web application using modern frontend and backend practices.',
  skillLevel: 'Beginner',
  estimatedHours: 240,
  stages: [
    {
      title: '1. Internet & Development Foundations',
      description: 'Understand how the web works and set up a productive development environment.',
      project: 'Web Foundations Notes',
      topics: [
        fullStackTopic('How the Internet and Web Work', ['Clients and servers', 'IP addresses, DNS, and domain names', 'HTTP requests and responses', 'HTTPS and TLS basics']),
        fullStackTopic('Command Line & Developer Tools', ['Terminal navigation and file operations', 'Environment variables and paths', 'Browser developer tools', 'Editor setup and extensions'], 'How the Internet and Web Work'),
        fullStackTopic('Web Architecture & the Request Lifecycle', ['Browser rendering overview', 'Client-side and server-side responsibilities', 'Static and dynamic websites', 'Localhost and ports'], 'Command Line & Developer Tools'),
      ],
    },
    {
      title: '2. HTML5 & Accessible Structure',
      description: 'Build valid, semantic documents with accessible content and forms.',
      project: 'Semantic Documentation Website',
      topics: [
        fullStackTopic('HTML Document Structure', ['Doctype and document language', 'Head metadata and page title', 'Elements, attributes, and nesting', 'Validation and source inspection'], 'Web Architecture & the Request Lifecycle'),
        fullStackTopic('Text, Lists, Links & Navigation', ['Headings and paragraphs', 'Ordered and unordered lists', 'Relative and absolute links', 'Navigation landmarks'], 'HTML Document Structure'),
        fullStackTopic('Images, Audio & Video', ['Image formats and responsive images', 'Alternative text by image purpose', 'Audio and video elements', 'Captions and transcripts'], 'Text, Lists, Links & Navigation'),
        fullStackTopic('Tables & Accessible Forms', ['Data table headers and captions', 'Labels and fieldsets', 'Input types and constraints', 'Form submission and validation'], 'Images, Audio & Video'),
        fullStackTopic('Semantic HTML & Accessibility', ['Landmarks and heading hierarchy', 'Native elements before ARIA', 'Keyboard interaction', 'Accessible names and status messages'], 'Tables & Accessible Forms'),
      ],
    },
    {
      title: '3. CSS3 & Responsive Design',
      description: 'Style pages with predictable layouts, reusable styles, and responsive behavior.',
      project: 'Responsive Product Landing Page',
      topics: [
        fullStackTopic('CSS Syntax, Selectors & Cascade', ['Rules, selectors, and declarations', 'Specificity and inheritance', 'Cascade layers and custom properties', 'Organizing stylesheets'], 'Semantic HTML & Accessibility'),
        fullStackTopic('Box Model, Units & Typography', ['Content, padding, border, and margin', 'Sizing and overflow', 'Relative and viewport units', 'Web fonts and readable type scales'], 'CSS Syntax, Selectors & Cascade'),
        fullStackTopic('Flexbox & Component Layout', ['Main and cross axes', 'Alignment and distribution', 'Wrapping and gaps', 'Common navigation and card layouts'], 'Box Model, Units & Typography'),
        fullStackTopic('CSS Grid & Page Layout', ['Tracks and implicit grids', 'Areas and responsive columns', 'Grid and Flexbox tradeoffs', 'Nested layout patterns'], 'Flexbox & Component Layout'),
        fullStackTopic('Responsive Design, States & Motion', ['Mobile-first media queries', 'Fluid sizing and breakpoints', 'Hover, focus, and disabled states', 'Transitions and reduced motion'], 'CSS Grid & Page Layout'),
      ],
    },
    {
      title: '4. JavaScript Programming',
      description: 'Learn the language and browser APIs needed to build interactive interfaces.',
      project: 'Interactive Task Manager',
      topics: [
        fullStackTopic('JavaScript Values, Types & Control Flow', ['Variables and scope basics', 'Primitive and reference values', 'Operators and conditionals', 'Loops and iteration'], 'Responsive Design, States & Motion'),
        fullStackTopic('Functions, Scope & Modules', ['Function declarations and expressions', 'Parameters, returns, and closures', 'ES modules and imports', 'Pure functions and composition'], 'JavaScript Values, Types & Control Flow'),
        fullStackTopic('Arrays, Objects & Data Transformation', ['Object properties and destructuring', 'Array methods and iteration', 'Spread and rest syntax', 'JSON serialization'], 'Functions, Scope & Modules'),
        fullStackTopic('DOM, Events & Browser Storage', ['DOM selection and updates', 'Event propagation and delegation', 'Forms and input events', 'Storage APIs and serialization'], 'Arrays, Objects & Data Transformation'),
        fullStackTopic('Asynchronous JavaScript & Fetch', ['Promises and async/await', 'Fetch requests and JSON', 'Loading, empty, and error states', 'Cancellation and race conditions'], 'DOM, Events & Browser Storage'),
        fullStackTopic('Errors, Debugging & Code Quality', ['Exceptions and error boundaries', 'Browser debugger and breakpoints', 'Input validation', 'Readable naming and refactoring'], 'Asynchronous JavaScript & Fetch'),
      ],
    },
    {
      title: '5. Git, GitHub & Package Management',
      description: 'Track changes, collaborate safely, and manage project dependencies.',
      project: 'Versioned Portfolio Repository',
      topics: [
        fullStackTopic('Git Fundamentals & History', ['Repositories and working tree', 'Stage, commit, and inspect changes', 'Ignore files and repository hygiene', 'Restore and revert safely'], 'Errors, Debugging & Code Quality'),
        fullStackTopic('Branches, Remotes & Collaboration', ['Branching and merging', 'GitHub remotes and pull requests', 'Merge conflict resolution', 'Review and commit conventions'], 'Git Fundamentals & History'),
        fullStackTopic('Node.js Tooling & npm', ['Node.js and npm roles', 'package.json and lockfiles', 'Installing and updating dependencies', 'Scripts and environment configuration'], 'Branches, Remotes & Collaboration'),
      ],
    },
    {
      title: '6. React Fundamentals & Applications',
      description: 'Compose reusable interfaces and manage application state with React.',
      project: 'React Habit Tracker',
      topics: [
        fullStackTopic('React, JSX & Component Design', ['JSX expressions and rendering', 'Function components', 'Component composition', 'Project setup with a modern build tool'], 'Node.js Tooling & npm'),
        fullStackTopic('Props, State & Events', ['Props and one-way data flow', 'State with useState', 'Event handlers', 'State-driven rendering'], 'React, JSX & Component Design'),
        fullStackTopic('Lists, Forms & Conditional UI', ['Stable list keys', 'Controlled inputs', 'Form validation and submission', 'Empty, loading, and error states'], 'Props, State & Events'),
        fullStackTopic('Effects, Data Fetching & Custom Hooks', ['Effect lifecycle and dependencies', 'Fetching and cleanup', 'Reusable custom hooks', 'Avoiding derived state bugs'], 'Lists, Forms & Conditional UI'),
        fullStackTopic('Routing & Multi-Page Experiences', ['Route and layout composition', 'URL parameters and query strings', 'Not-found and nested routes', 'Navigation and route-level loading'], 'Effects, Data Fetching & Custom Hooks'),
        fullStackTopic('React State, Accessibility & UI Quality', ['Lifting and sharing state', 'Context for cross-cutting state', 'Accessible component behavior', 'Component boundaries and performance basics'], 'Routing & Multi-Page Experiences'),
      ],
    },
    {
      title: '7. TypeScript for Full-Stack Development',
      description: 'Use static types to make application data and component contracts safer.',
      project: 'Typed React Dashboard',
      topics: [
        fullStackTopic('TypeScript Fundamentals & Inference', ['Primitive and object types', 'Arrays, tuples, and inference', 'Functions and return types', 'Strict compiler options'], 'React State, Accessibility & UI Quality'),
        fullStackTopic('Unions, Narrowing & Generics', ['Union and literal types', 'Discriminated unions', 'Type guards and narrowing', 'Generic functions and utility types'], 'TypeScript Fundamentals & Inference'),
        fullStackTopic('Type-Safe React & API Data', ['Typed props and events', 'Component state types', 'Typed API responses', 'Runtime validation versus compile-time types'], 'Unions, Narrowing & Generics'),
      ],
    },
    {
      title: '8. Node.js Backend Foundations',
      description: 'Build server-side programs and understand runtime, modules, and asynchronous work.',
      project: 'Node.js Notes API',
      topics: [
        fullStackTopic('Node.js Runtime & Core Modules', ['Event loop overview', 'File system and path APIs', 'Process arguments and environment', 'CommonJS and ES modules'], 'Type-Safe React & API Data'),
        fullStackTopic('Asynchronous I/O & Error Handling', ['Callbacks, promises, and async/await', 'Non-blocking I/O', 'Error-first handling patterns', 'Graceful process shutdown'], 'Node.js Runtime & Core Modules'),
        fullStackTopic('Configuration, Logging & Validation', ['Environment-based configuration', 'Secret handling', 'Structured logs', 'Input validation and safe parsing'], 'Asynchronous I/O & Error Handling'),
      ],
    },
    {
      title: '9. Express.js & REST APIs',
      description: 'Create maintainable HTTP APIs with validation, middleware, and consistent errors.',
      project: 'Versioned REST API',
      topics: [
        fullStackTopic('HTTP & REST API Design', ['Methods and status codes', 'Resource-oriented URLs', 'Request and response formats', 'Pagination and filtering'], 'Configuration, Logging & Validation'),
        fullStackTopic('Express Routing & Middleware', ['Routers and route parameters', 'Middleware ordering', 'Authentication and request context', 'CORS and security headers'], 'HTTP & REST API Design'),
        fullStackTopic('Validation, Errors & API Documentation', ['Schema-based validation', 'Central error middleware', 'Consistent error responses', 'OpenAPI documentation'], 'Express Routing & Middleware'),
        fullStackTopic('API Versioning & Reliability', ['Versioning strategies', 'Rate limiting', 'Timeouts and retries', 'Health and readiness endpoints'], 'Validation, Errors & API Documentation'),
      ],
    },
    {
      title: '10. Databases & Data Modeling',
      description: 'Design, query, and evolve persistent data using relational and document databases.',
      project: 'Database-Backed Catalog',
      topics: [
        fullStackTopic('Database Design & Data Modeling', ['Entities and relationships', 'Normalization and constraints', 'Document versus relational modeling', 'Indexes and query plans'], 'API Versioning & Reliability'),
        fullStackTopic('MongoDB & Mongoose', ['Documents and collections', 'Schema validation and references', 'Queries, indexes, and pagination', 'Mongoose models and population'], 'Database Design & Data Modeling'),
        fullStackTopic('SQL & Relational Databases', ['Tables and constraints', 'Joins and aggregation', 'Parameterized queries', 'Transactions and isolation basics'], 'MongoDB & Mongoose'),
        fullStackTopic('Migrations, ORM Patterns & Data Access', ['Schema migrations', 'Repository boundaries', 'Connection pooling', 'Backup and restore basics'], 'SQL & Relational Databases'),
      ],
    },
    {
      title: '11. Authentication & Application Security',
      description: 'Protect accounts, data, and application boundaries using secure defaults.',
      project: 'Secure Account and Roles Flow',
      topics: [
        fullStackTopic('Authentication, Sessions & Passwords', ['Authentication versus authorization', 'Secure password hashing', 'Session lifecycle and cookies', 'Account recovery considerations'], 'Migrations, ORM Patterns & Data Access'),
        fullStackTopic('JWT, OAuth & Identity Flows', ['Token structure and expiry', 'Refresh and revocation tradeoffs', 'OAuth authorization code flow', 'Secure token storage considerations'], 'Authentication, Sessions & Passwords'),
        fullStackTopic('Authorization, Validation & Common Threats', ['Role and resource-based access', 'OWASP Top 10 overview', 'Injection and cross-site scripting prevention', 'CSRF, rate limits, and safe errors'], 'JWT, OAuth & Identity Flows'),
      ],
    },
    {
      title: '12. API Integration & Real-Time Features',
      description: 'Connect services and add event-driven capabilities with clear failure handling.',
      project: 'Real-Time Collaboration Feature',
      topics: [
        fullStackTopic('Third-Party API Integration', ['API keys and secret storage', 'Timeouts and retry policies', 'Rate limits and caching', 'Upstream failure handling'], 'Authorization, Validation & Common Threats'),
        fullStackTopic('Webhooks & Background Jobs', ['Webhook signatures', 'Idempotent event processing', 'Queues and retries', 'Scheduled jobs'], 'Third-Party API Integration'),
        fullStackTopic('WebSockets & Real-Time Updates', ['Connection lifecycle', 'Rooms and authorization', 'Presence and event payloads', 'Reconnect and delivery behavior'], 'Webhooks & Background Jobs'),
      ],
    },
    {
      title: '13. Testing & Quality Assurance',
      description: 'Verify business behavior at unit, API, and browser levels.',
      project: 'Automated Full-Stack Test Suite',
      topics: [
        fullStackTopic('Unit Testing & Testable Design', ['Test boundaries and behavior', 'Arrange-act-assert', 'Mocking external dependencies', 'Coverage limits and meaningful assertions'], 'WebSockets & Real-Time Updates'),
        fullStackTopic('API & Database Integration Testing', ['HTTP endpoint tests', 'Test database setup and cleanup', 'Authentication and authorization cases', 'Failure and validation paths'], 'Unit Testing & Testable Design'),
        fullStackTopic('End-to-End & Accessibility Testing', ['Browser automation concepts', 'Critical user journeys', 'Keyboard and accessibility checks', 'Stable fixtures and selectors'], 'API & Database Integration Testing'),
        fullStackTopic('Quality Gates & Continuous Integration', ['Linting and type checks', 'Test execution in CI', 'Build verification', 'Pull request quality gates'], 'End-to-End & Accessibility Testing'),
      ],
    },
    {
      title: '14. Deployment, DevOps & Cloud',
      description: 'Ship repeatable releases and operate applications with monitoring and recovery plans.',
      project: 'Deployed and Observable Web App',
      topics: [
        fullStackTopic('Linux, DNS & Web Hosting Basics', ['Processes and shell basics', 'DNS records and domains', 'Reverse proxies and TLS', 'Static and server hosting options'], 'Quality Gates & Continuous Integration'),
        fullStackTopic('Docker & Environment Management', ['Images and containers', 'Dockerfiles and compose', 'Configuration per environment', 'Health checks and non-root runtime'], 'Linux, DNS & Web Hosting Basics'),
        fullStackTopic('CI/CD & Safe Releases', ['Build and deploy pipelines', 'Secrets in CI', 'Preview and production environments', 'Rollback and migration sequencing'], 'Docker & Environment Management'),
        fullStackTopic('Cloud Services, Storage & Scaling', ['Managed compute and databases', 'Object storage and CDN', 'Horizontal scaling basics', 'Cost and resource limits'], 'CI/CD & Safe Releases'),
        fullStackTopic('Logging, Monitoring & Incident Readiness', ['Structured logs and metrics', 'Error and latency alerts', 'Backups and recovery objectives', 'Incident notes and follow-up'], 'Cloud Services, Storage & Scaling'),
      ],
    },
    {
      title: '15. Advanced Architecture & Capstone',
      description: 'Combine the full stack into a maintainable, performant, production-ready application.',
      project: 'Complete Full Stack Capstone',
      topics: [
        fullStackTopic('Next.js & Server Rendering', ['App routing and layouts', 'Server and client components', 'Rendering and caching choices', 'Metadata and deployment considerations'], 'Logging, Monitoring & Incident Readiness'),
        fullStackTopic('Architecture, Performance & Scalability', ['Layered boundaries and modular monoliths', 'Caching and database performance', 'Async work and bottleneck analysis', 'When distributed services are justified'], 'Next.js & Server Rendering'),
        fullStackTopic('Maintainability, Documentation & Team Practices', ['Technical decisions and tradeoffs', 'Code review and contribution workflow', 'API and setup documentation', 'Technical debt and refactoring'], 'Architecture, Performance & Scalability'),
        fullStackTopic('AI Integration & Responsible Product Design', ['Model API integration patterns', 'Privacy and secret management', 'Latency, cost, and failure handling', 'Human review and output evaluation'], 'Maintainability, Documentation & Team Practices'),
        fullStackTopic('Full-Stack Capstone Delivery', ['Product scope and milestones', 'Accessible frontend and typed API', 'Persistent data and secure identity', 'Automated tests, deployment, and operations'], 'AI Integration & Responsible Product Design'),
      ],
    },
  ],
});

export const EXTRA_PREBUILT_ROADMAP_TEMPLATES: Array<
  Omit<RoadmapTemplate, 'createdAt' | 'updatedAt'>
> = [
  // 11. C++ Programming & Competitive Coding
  {
    id: 'tpl_skill_cpp',
    title: 'C++ Programming & Competitive Coding',
    mode: 'skill',
    subjectOrSkill: 'C++ Programming',
    skillLevel: 'Beginner',
    category: 'Programming Languages',
    description:
      'Learn modern C++ from basic syntax, pointers, and OOP to STL containers and competitive problem solving.',
    learningGoal: 'Write fast, memory-safe C++ programs and solve coding interview problems with STL.',
    preferredLanguage: 'English',
    estimatedHours: 36,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_cpp_1',
        title: 'Stage 1: C++ Basics & Memory',
        order: 0,
        topics: [
          {
            id: 'top_cpp_1',
            title: 'C++ Syntax, Loops & Functions',
            description: 'Variables, input/output streams, conditions, loops, and pass-by-reference.',
            subtopics: [
              'Data types & cin/cout',
              'Loops & conditionals',
              'Functions & pass by value vs reference',
              'Arrays & strings',
            ],
            learningObjectives: ['Write clean C++ functions using references cleanly'],
            practicalTasks: ['Build a menu-driven calculator using functions and references'],
          },
          {
            id: 'top_cpp_2',
            title: 'Pointers, References & Dynamic Memory',
            description: 'Understand stack vs heap memory, pointers, and smart pointers.',
            subtopics: [
              'Pointer syntax & dereferencing',
              'Pointers vs references',
              'Stack vs heap allocation',
              'Smart pointers (unique_ptr, shared_ptr)',
            ],
            prerequisiteTitles: ['C++ Syntax, Loops & Functions'],
            learningObjectives: ['Manage dynamic objects safely without memory leaks'],
          },
        ],
      },
      {
        id: 'stg_cpp_2',
        title: 'Stage 2: OOP & Standard Template Library (STL)',
        order: 1,
        topics: [
          {
            id: 'top_cpp_3',
            title: 'Classes, Constructors & Inheritance in C++',
            description: 'Encapsulation, constructors/destructors, polymorphism, and virtual functions.',
            subtopics: [
              'Classes & access specifiers',
              'Constructors & destructors',
              'Inheritance & virtual functions',
              'Operator overloading basics',
            ],
            prerequisiteTitles: ['Pointers, References & Dynamic Memory'],
            learningObjectives: ['Model reusable C++ classes with runtime polymorphism'],
          },
          {
            id: 'top_cpp_4',
            title: 'STL Containers: Vector, Map, Set & Pair',
            description: 'Use standard containers to solve coding challenges quickly and cleanly.',
            subtopics: [
              'std::vector & dynamic arrays',
              'std::unordered_map & std::map',
              'std::set & std::unordered_set',
              'Iterators & range-based loops',
            ],
            prerequisiteTitles: ['Classes, Constructors & Inheritance in C++'],
            learningObjectives: ['Pick the fastest STL container for frequency, lookup, and sorting tasks'],
          },
        ],
      },
      {
        id: 'stg_cpp_3',
        title: 'Stage 3: STL Algorithms & Problem Solving',
        order: 2,
        topics: [
          {
            id: 'top_cpp_5',
            title: 'Sorting, Binary Search & Custom Comparators',
            description: 'Master std::sort, lower_bound, upper_bound, and lambda comparators.',
            subtopics: [
              'std::sort & lambda comparators',
              'lower_bound & upper_bound',
              'Two-pointer patterns',
              'Prefix sums & sliding window',
            ],
            prerequisiteTitles: ['STL Containers: Vector, Map, Set & Pair'],
            learningObjectives: ['Solve O(N log N) search and interval problems in C++'],
          },
          {
            id: 'top_cpp_6',
            title: 'Stacks, Queues & Priority Queues in Practice',
            description: 'Apply stack, queue, deque, and heap patterns to real coding problems.',
            subtopics: [
              'std::stack & monotonic stack',
              'std::queue & std::deque',
              'std::priority_queue (min/max heap)',
              'Time & space optimization tips',
            ],
            prerequisiteTitles: ['Sorting, Binary Search & Custom Comparators'],
            learningObjectives: ['Implement heap and monotonic stack problems cleanly'],
          },
        ],
      },
    ],
  },

  // 12. TypeScript Mastery
  {
    id: 'tpl_skill_typescript',
    title: 'TypeScript Mastery for JavaScript Developers',
    mode: 'skill',
    subjectOrSkill: 'TypeScript',
    skillLevel: 'Intermediate',
    category: 'Web Development',
    description:
      'Add strict static typing, generics, type narrowing, and safe API contracts to JavaScript and React apps.',
    learningGoal: 'Catch bugs before runtime and build self-documenting full-stack TypeScript code.',
    preferredLanguage: 'English',
    estimatedHours: 24,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_ts_1',
        title: 'Stage 1: Core Types & Narrowing',
        order: 0,
        topics: [
          {
            id: 'top_ts_1',
            title: 'Type Annotations, Interfaces & Type Aliases',
            description: 'Primitives, arrays, objects, optional properties, and union types.',
            subtopics: [
              'Primitives, any vs unknown',
              'interface vs type alias',
              'Union & intersection types',
              'Literal types & as const',
            ],
            learningObjectives: ['Replace unsafe any types with strict unknown and union checks'],
          },
          {
            id: 'top_ts_2',
            title: 'Type Narrowing & Discriminated Unions',
            description: 'Safely narrow union types using typeof, in, and custom type guards.',
            subtopics: [
              'typeof & instanceof narrowing',
              'Discriminated union pattern',
              'Exhaustiveness checking with never',
              'User-defined type predicates (is)',
            ],
            prerequisiteTitles: ['Type Annotations, Interfaces & Type Aliases'],
            learningObjectives: ['Model UI and API states cleanly without impossible state bugs'],
          },
        ],
      },
      {
        id: 'stg_ts_2',
        title: 'Stage 2: Generics & Utility Types',
        order: 1,
        topics: [
          {
            id: 'top_ts_3',
            title: 'Generic Functions, Components & Constraints',
            description: 'Write reusable typed utilities and React components using generics.',
            subtopics: [
              'Generic function parameters',
              'extends constraints & keyof',
              'Generic API response wrappers',
              'Typed React props & hooks',
            ],
            prerequisiteTitles: ['Type Narrowing & Discriminated Unions'],
            learningObjectives: ['Build reusable generic functions with full autocomplete'],
          },
          {
            id: 'top_ts_4',
            title: 'Built-in Utility Types & Mapped Types',
            description: 'Use Partial, Pick, Omit, Record, ReturnType, and Awaited effectively.',
            subtopics: [
              'Partial, Required & Readonly',
              'Pick, Omit & Record',
              'ReturnType & Parameters',
              'Mapped & conditional type basics',
            ],
            prerequisiteTitles: ['Generic Functions, Components & Constraints'],
            learningObjectives: ['Derive form and update DTO types without duplicating interfaces'],
          },
        ],
      },
      {
        id: 'stg_ts_3',
        title: 'Stage 3: Config, Validation & Production Patterns',
        order: 2,
        topics: [
          {
            id: 'top_ts_5',
            title: 'Runtime Validation & Schema Inference (Zod)',
            description: 'Validate external JSON payloads at runtime and infer TypeScript types.',
            subtopics: [
              'Why static types disappear at runtime',
              'Zod object & array schemas',
              'z.infer for shared contracts',
              'Friendly form & API validation errors',
            ],
            prerequisiteTitles: ['Built-in Utility Types & Mapped Types'],
            learningObjectives: ['Keep runtime validation and compile-time types synchronized'],
          },
          {
            id: 'top_ts_6',
            title: 'tsconfig.json & Strict Mode Migration',
            description: 'Configure strict compiler flags and migrate JS projects incrementally.',
            subtopics: [
              'strict, noUncheckedIndexedAccess & paths',
              'Declaration files (.d.ts)',
              'Module resolution & Vite/Node configs',
              'Gradual JS-to-TS migration plan',
            ],
            prerequisiteTitles: ['Runtime Validation & Schema Inference (Zod)'],
            learningObjectives: ['Set up zero-warning strict TypeScript builds'],
          },
        ],
      },
    ],
  },

  // 13. React & Next.js Modern Web Apps
  {
    id: 'tpl_skill_react_next',
    title: 'React & Next.js Modern Web Apps',
    mode: 'skill',
    subjectOrSkill: 'React & Next.js',
    skillLevel: 'Intermediate',
    category: 'Web Development',
    description:
      'Build fast SEO-friendly React applications using Next.js App Router, Server Components, and API actions.',
    learningGoal: 'Ship production web apps with React 19, server rendering, routing, and data mutations.',
    preferredLanguage: 'English',
    estimatedHours: 34,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_next_1',
        title: 'Stage 1: App Router & Rendering',
        order: 0,
        topics: [
          {
            id: 'top_next_1',
            title: 'File-Based Routing, Layouts & Dynamic Pages',
            description: 'Organize pages, nested layouts, loading states, and error boundaries.',
            subtopics: [
              'app/ folder & page.tsx routing',
              'Shared layout.tsx & templates',
              'Dynamic [id] route params',
              'loading.tsx & error.tsx boundaries',
            ],
            learningObjectives: ['Structure scalable multi-page apps with nested layouts'],
          },
          {
            id: 'top_next_2',
            title: 'Server Components vs Client Components',
            description: 'Choose where code runs for smaller bundles and direct data access.',
            subtopics: [
              'React Server Components (RSC) basics',
              'When to use "use client"',
              'Composing client islands inside server pages',
              'Avoiding hydration mismatches',
            ],
            prerequisiteTitles: ['File-Based Routing, Layouts & Dynamic Pages'],
            learningObjectives: ['Split UI cleanly between server rendering and browser interactivity'],
          },
        ],
      },
      {
        id: 'stg_next_2',
        title: 'Stage 2: Data Fetching, Actions & Caching',
        order: 1,
        topics: [
          {
            id: 'top_next_3',
            title: 'Data Fetching, Streaming & Suspense',
            description: 'Fetch data on the server and stream slow sections progressively.',
            subtopics: [
              'Parallel server fetches',
              'Suspense fallbacks & skeletons',
              'Static vs dynamic rendering',
              'Revalidation strategies',
            ],
            prerequisiteTitles: ['Server Components vs Client Components'],
            learningObjectives: ['Eliminate loading waterfalls with parallel server fetches'],
          },
          {
            id: 'top_next_4',
            title: 'Server Actions, Forms & Route Handlers',
            description: 'Handle form submissions, mutations, and REST endpoints cleanly.',
            subtopics: [
              'Server Actions & form handling',
              'Input validation & error messages',
              'revalidatePath after mutations',
              'Route handlers (route.ts)',
            ],
            prerequisiteTitles: ['Data Fetching, Streaming & Suspense'],
            learningObjectives: ['Mutate data safely and refresh UI state cleanly'],
          },
        ],
      },
      {
        id: 'stg_next_3',
        title: 'Stage 3: SEO, Middleware & Deployment',
        order: 2,
        topics: [
          {
            id: 'top_next_5',
            title: 'Metadata API, SEO & Protected Middleware',
            description: 'Configure dynamic page titles, OpenGraph cards, and auth redirects.',
            subtopics: [
              'Static & generateMetadata',
              'Middleware auth & route protection',
              'Environment variables safety',
              'Image & font optimization',
            ],
            prerequisiteTitles: ['Server Actions, Forms & Route Handlers'],
            learningObjectives: ['Protect private routes and optimize pages for search engines'],
          },
          {
            id: 'top_next_6',
            title: 'Production Build & Vercel Deployment',
            description: 'Audit bundles, catch build errors, and deploy live with preview URLs.',
            subtopics: [
              'next build & bundle checks',
              'Preview vs production environments',
              'Runtime logs & error monitoring',
              'Post-deploy smoke checks',
            ],
            prerequisiteTitles: ['Metadata API, SEO & Protected Middleware'],
            learningObjectives: ['Deploy a reliable production Next.js app'],
          },
        ],
      },
    ],
  },

  // 14. Cybersecurity & Ethical Hacking Basics
  {
    id: 'tpl_skill_cybersecurity',
    title: 'Cybersecurity & Ethical Hacking Foundations',
    mode: 'skill',
    subjectOrSkill: 'Cybersecurity',
    skillLevel: 'Beginner',
    category: 'Security & Networking',
    description:
      'Understand networking defense, cryptography basics, web vulnerabilities (OWASP), and safe security testing.',
    learningGoal: 'Identify common security risks and harden web apps, servers, and user accounts.',
    preferredLanguage: 'English',
    estimatedHours: 32,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_sec_1',
        title: 'Stage 1: Security Mindset & Networking',
        order: 0,
        topics: [
          {
            id: 'top_sec_1',
            title: 'CIA Triad, Threat Modeling & Networking Essentials',
            description: 'Confidentiality, integrity, availability, ports, DNS, and firewalls.',
            subtopics: [
              'CIA Triad & least privilege',
              'TCP/UDP ports & common protocols',
              'DNS, TLS/HTTPS & certificates',
              'Packet inspection basics',
            ],
            learningObjectives: ['Explain how traffic flows and where attackers look for gaps'],
          },
          {
            id: 'top_sec_2',
            title: 'Cryptography, Hashing & Password Safety',
            description: 'Symmetric vs asymmetric encryption, salted hashing, and digital signatures.',
            subtopics: [
              'AES symmetric encryption',
              'RSA/ECC public-key cryptography',
              'Salted password hashing (bcrypt/Argon2)',
              'Digital signatures & TLS handshakes',
            ],
            prerequisiteTitles: ['CIA Triad, Threat Modeling & Networking Essentials'],
            learningObjectives: ['Distinguish encryption, encoding, and cryptographic hashing'],
          },
        ],
      },
      {
        id: 'stg_sec_2',
        title: 'Stage 2: Web Application Security (OWASP)',
        order: 1,
        topics: [
          {
            id: 'top_sec_3',
            title: 'SQL Injection & Cross-Site Scripting (XSS)',
            description: 'Understand how injection attacks work and how parameterization stops them.',
            subtopics: [
              'How SQL injection breaks queries',
              'Parameterized queries defense',
              'Reflected vs stored XSS',
              'Output escaping & CSP headers',
            ],
            prerequisiteTitles: ['Cryptography, Hashing & Password Safety'],
            learningObjectives: ['Spot and fix injection and XSS flaws in web apps'],
          },
          {
            id: 'top_sec_4',
            title: 'Broken Access Control, CSRF & Session Security',
            description: 'Prevent IDOR, privilege escalation, and cookie hijacking.',
            subtopics: [
              'IDOR & server-side ownership checks',
              'HttpOnly, Secure & SameSite cookies',
              'CSRF tokens & origin verification',
              'Rate limiting & brute-force protection',
            ],
            prerequisiteTitles: ['SQL Injection & Cross-Site Scripting (XSS)'],
            learningObjectives: ['Verify server-side authorization on every API endpoint'],
          },
        ],
      },
      {
        id: 'stg_sec_3',
        title: 'Stage 3: Defensive Operations & Incident Response',
        order: 2,
        topics: [
          {
            id: 'top_sec_5',
            title: 'Linux Hardening & Vulnerability Scanning',
            description: 'File permissions, SSH keys, firewall rules, and dependency audits.',
            subtopics: [
              'Linux users, sudo & chmod permissions',
              'SSH key authentication & UFW firewall',
              'Dependency auditing (npm audit / CVE)',
              'Secret management & .env hygiene',
            ],
            prerequisiteTitles: ['Broken Access Control, CSRF & Session Security'],
            learningObjectives: ['Lock down a Linux host and scan packages for known vulnerabilities'],
          },
          {
            id: 'top_sec_6',
            title: 'Security Logging & Incident Playbooks',
            description: 'Detect suspicious logins, read audit logs, and respond safely.',
            subtopics: [
              'Auth & access log analysis',
              'Spotting credential stuffing & anomalies',
              'Key rotation & containment steps',
              'Responsible disclosure & reporting',
            ],
            prerequisiteTitles: ['Linux Hardening & Vulnerability Scanning'],
            learningObjectives: ['Triage a security alert and rotate compromised credentials cleanly'],
          },
        ],
      },
    ],
  },

  // 15. Data Analytics (Excel, SQL, Power BI & Python)
  {
    id: 'tpl_skill_data_analytics',
    title: 'Data Analytics (Excel, SQL, BI & Python)',
    mode: 'skill',
    subjectOrSkill: 'Data Analytics',
    skillLevel: 'Beginner',
    category: 'Data & AI',
    description:
      'Turn raw business spreadsheets and databases into clean insights, charts, and decision-ready dashboards.',
    learningGoal: 'Clean, analyze, and visualize real datasets using Excel, SQL, Python, and BI dashboards.',
    preferredLanguage: 'English',
    estimatedHours: 34,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_da_1',
        title: 'Stage 1: Spreadsheets & Statistics Basics',
        order: 0,
        topics: [
          {
            id: 'top_da_1',
            title: 'Excel Formulas, XLOOKUP & Pivot Tables',
            description: 'Clean messy tables, summarize sales/metrics, and slice data quickly.',
            subtopics: [
              'SUMIFS, COUNTIFS & IF logic',
              'XLOOKUP / VLOOKUP joins',
              'Pivot tables & grouping',
              'Data cleaning & duplicate removal',
            ],
            learningObjectives: ['Build interactive pivot summaries from raw CSV exports'],
          },
          {
            id: 'top_da_2',
            title: 'Descriptive Statistics & KPI Thinking',
            description: 'Mean, median, percentiles, growth rates, and avoiding misleading charts.',
            subtopics: [
              'Mean vs median & outliers',
              'Percentiles, variance & correlation',
              'Defining clear business KPIs',
              'Cohort & funnel basics',
            ],
            prerequisiteTitles: ['Excel Formulas, XLOOKUP & Pivot Tables'],
            learningObjectives: ['Choose right summary metrics when data is skewed'],
          },
        ],
      },
      {
        id: 'stg_da_2',
        title: 'Stage 2: SQL & Python Analysis',
        order: 1,
        topics: [
          {
            id: 'top_da_3',
            title: 'SQL Queries, Joins & Aggregations for Analysts',
            description: 'Pull exactly the rows and summaries you need directly from databases.',
            subtopics: [
              'SELECT, WHERE & ORDER BY',
              'INNER & LEFT JOINs',
              'GROUP BY & HAVING',
              'CTEs & window functions (ROW_NUMBER, SUM OVER)',
            ],
            prerequisiteTitles: ['Descriptive Statistics & KPI Thinking'],
            learningObjectives: ['Answer business questions directly using SQL joins and CTEs'],
          },
          {
            id: 'top_da_4',
            title: 'Data Cleaning & Exploration with Pandas',
            description: 'Load CSV/JSON data into DataFrames, fix missing values, and plot trends.',
            subtopics: [
              'DataFrames, filtering & indexing',
              'Handling nulls, dates & types',
              'groupby, merge & pivot_table',
              'Charts with Matplotlib & Seaborn',
            ],
            prerequisiteTitles: ['SQL Queries, Joins & Aggregations for Analysts'],
            learningObjectives: ['Write repeatable Python scripts for exploratory data analysis'],
          },
        ],
      },
      {
        id: 'stg_da_3',
        title: 'Stage 3: Dashboards & Storytelling',
        order: 2,
        topics: [
          {
            id: 'top_da_5',
            title: 'Interactive Dashboards (Power BI / Tableau)',
            description: 'Design clear multi-chart dashboards with slicers and drill-downs.',
            subtopics: [
              'Star schema data modeling',
              'Calculated measures & DAX basics',
              'Picking the right chart type',
              'Interactive filters & drill-through',
            ],
            prerequisiteTitles: ['Data Cleaning & Exploration with Pandas'],
            learningObjectives: ['Design clean, clutter-free executive dashboards'],
          },
          {
            id: 'top_da_6',
            title: 'Presenting Insights & Actionable Reports',
            description: 'Communicate findings clearly in plain English with clear recommendations.',
            subtopics: [
              'Structuring an executive summary',
              'Highlighting insights vs noise',
              'Validating numbers before sharing',
              'End-to-end analytics portfolio project',
            ],
            prerequisiteTitles: ['Interactive Dashboards (Power BI / Tableau)'],
            learningObjectives: ['Deliver clear data stories backed by verified queries'],
          },
        ],
      },
    ],
  },

  // 16. Generative AI & LLM App Development
  {
    id: 'tpl_skill_genai_llm',
    title: 'Generative AI & LLM App Development',
    mode: 'skill',
    subjectOrSkill: 'Generative AI & LLMs',
    skillLevel: 'Intermediate',
    category: 'Data & AI',
    description:
      'Build real AI-powered applications with structured JSON outputs, function calling, RAG, and evaluation.',
    learningGoal: 'Design reliable LLM workflows using APIs, embeddings, vector search, and safety guardrails.',
    preferredLanguage: 'English',
    estimatedHours: 28,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_genai_1',
        title: 'Stage 1: LLM Fundamentals & Prompting',
        order: 0,
        topics: [
          {
            id: 'top_genai_1',
            title: 'How LLMs Work: Tokens, Context & Sampling',
            description: 'Understand tokens, context windows, temperature, and latency tradeoffs.',
            subtopics: [
              'Tokens & context windows',
              'System instructions vs user prompts',
              'Temperature, top-p & determinism',
              'Cost & latency budgeting',
            ],
            learningObjectives: ['Choose appropriate model sizes and temperature settings per task'],
          },
          {
            id: 'top_genai_2',
            title: 'Structured JSON Outputs & Prompt Engineering',
            description: 'Get reliable typed JSON schemas from LLMs instead of messy free text.',
            subtopics: [
              'Few-shot prompting examples',
              'JSON Schema response constraints',
              'Handling refusals & parsing fallback',
              'Server-side API key protection',
            ],
            prerequisiteTitles: ['How LLMs Work: Tokens, Context & Sampling'],
            learningObjectives: ['Integrate LLM calls safely behind backend API routes'],
          },
        ],
      },
      {
        id: 'stg_genai_2',
        title: 'Stage 2: Tool Calling & RAG Systems',
        order: 1,
        topics: [
          {
            id: 'top_genai_3',
            title: 'Function Calling & AI Agents',
            description: 'Connect LLMs to real functions, databases, and external APIs safely.',
            subtopics: [
              'Defining tool schemas cleanly',
              'Multi-step tool execution loop',
              'Input validation on tool arguments',
              'Streaming responses to the UI',
            ],
            prerequisiteTitles: ['Structured JSON Outputs & Prompt Engineering'],
            learningObjectives: ['Build safe tool-calling workflows with strict parameter checks'],
          },
          {
            id: 'top_genai_4',
            title: 'Embeddings & Retrieval-Augmented Generation (RAG)',
            description: 'Ground AI answers in your own documents to reduce hallucinations.',
            subtopics: [
              'Document chunking & overlap strategies',
              'Text embeddings & cosine similarity',
              'Vector search + keyword hybrid search',
              'Citations & grounding verification',
            ],
            prerequisiteTitles: ['Function Calling & AI Agents'],
            learningObjectives: ['Build a document Q&A pipeline that cites exact source passages'],
          },
        ],
      },
      {
        id: 'stg_genai_3',
        title: 'Stage 3: Evaluation & Safety',
        order: 2,
        topics: [
          {
            id: 'top_genai_5',
            title: 'Evaluating LLM Quality & Hallucinations',
            description: 'Test prompts systematically with golden datasets instead of guesswork.',
            subtopics: [
              'Building test prompt datasets',
              'Automated schema & accuracy checks',
              'LLM-as-a-judge rubrics',
              'Tracking prompt regressions',
            ],
            prerequisiteTitles: ['Embeddings & Retrieval-Augmented Generation (RAG)'],
            learningObjectives: ['Measure prompt accuracy before shipping changes'],
          },
          {
            id: 'top_genai_6',
            title: 'Prompt Injection Defense & Guardrails',
            description: 'Protect AI features against abuse, cost spikes, and untrusted inputs.',
            subtopics: [
              'Prompt injection & jailbreak risks',
              'Separating instructions from user data',
              'Rate limiting & token caps',
              'Content moderation & fallback UX',
            ],
            prerequisiteTitles: ['Evaluating LLM Quality & Hallucinations'],
            learningObjectives: ['Harden AI endpoints against injection and runaway token spend'],
          },
        ],
      },
    ],
  },

  // 17. Flutter & Dart Mobile Apps
  {
    id: 'tpl_skill_flutter',
    title: 'Flutter & Dart Cross-Platform Apps',
    mode: 'skill',
    subjectOrSkill: 'Flutter Development',
    skillLevel: 'Beginner',
    category: 'Mobile Development',
    description:
      'Build smooth Android and iOS apps from a single Dart codebase with widgets, state management, and APIs.',
    learningGoal: 'Create responsive multi-screen mobile apps with Flutter, REST APIs, and local storage.',
    preferredLanguage: 'English',
    estimatedHours: 32,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_fl_1',
        title: 'Stage 1: Dart Language & Flutter Widgets',
        order: 0,
        topics: [
          {
            id: 'top_fl_1',
            title: 'Dart Fundamentals & Null Safety',
            description: 'Variables, sound null safety, classes, collections, and async Future.',
            subtopics: [
              'Null safety (?, !, late)',
              'Classes, constructors & mixins',
              'Lists, maps & collection-if',
              'async, await & Futures',
            ],
            learningObjectives: ['Write null-safe, strongly typed Dart code'],
          },
          {
            id: 'top_fl_2',
            title: 'Widget Tree, Layouts & Material Design',
            description: 'Stateless vs Stateful widgets, Row, Column, Stack, and ListView.',
            subtopics: [
              'StatelessWidget vs StatefulWidget',
              'Row, Column, Expanded & Flexible',
              'ListView.builder & GridView',
              'Theming & dark mode support',
            ],
            prerequisiteTitles: ['Dart Fundamentals & Null Safety'],
            learningObjectives: ['Build responsive mobile layouts without overflow errors'],
          },
        ],
      },
      {
        id: 'stg_fl_2',
        title: 'Stage 2: Navigation, State & Networking',
        order: 1,
        topics: [
          {
            id: 'top_fl_3',
            title: 'Navigation, Forms & User Input',
            description: 'Multi-screen routing, form validation, and interactive feedback.',
            subtopics: [
              'Navigator & GoRouter',
              'TextFormField & Form validation',
              'Dialogs, SnackBars & BottomSheets',
              'Custom reusable widgets',
            ],
            prerequisiteTitles: ['Widget Tree, Layouts & Material Design'],
            learningObjectives: ['Build validated forms and smooth multi-screen navigation'],
          },
          {
            id: 'top_fl_4',
            title: 'State Management & REST API Integration',
            description: 'Manage app state with Provider/Riverpod and parse JSON from APIs.',
            subtopics: [
              'Lifting state & ChangeNotifier',
              'Riverpod / Provider patterns',
              'HTTP requests & JSON serialization',
              'Loading, error & retry UI states',
            ],
            prerequisiteTitles: ['Navigation, Forms & User Input'],
            learningObjectives: ['Fetch live backend data cleanly with resilient loading states'],
          },
        ],
      },
      {
        id: 'stg_fl_3',
        title: 'Stage 3: Storage, Testing & Release',
        order: 2,
        topics: [
          {
            id: 'top_fl_5',
            title: 'Local Persistence & Firebase in Flutter',
            description: 'Save user preferences locally and sync cloud data with Firebase.',
            subtopics: [
              'SharedPreferences & local storage',
              'SQLite / Hive basics',
              'Firebase Auth & Firestore in Flutter',
              'Offline handling patterns',
            ],
            prerequisiteTitles: ['State Management & REST API Integration'],
            learningObjectives: ['Persist user data both locally and in Firestore'],
          },
          {
            id: 'top_fl_6',
            title: 'Widget Testing & App Store Builds',
            description: 'Test UI widgets, profile frame rates, and build release APK/IPA.',
            subtopics: [
              'Unit & widget tests',
              'Flutter DevTools performance checks',
              'App icons & splash screens',
              'Building signed Android APK/AAB',
            ],
            prerequisiteTitles: ['Local Persistence & Firebase in Flutter'],
            learningObjectives: ['Test and package a Flutter app ready for distribution'],
          },
        ],
      },
    ],
  },

  // 18. UI/UX Design & Figma
  {
    id: 'tpl_skill_uiux',
    title: 'UI/UX Design & Figma Product Design',
    mode: 'skill',
    subjectOrSkill: 'UI/UX Design',
    skillLevel: 'Beginner',
    category: 'Design & Product',
    description:
      'Design intuitive, accessible web and mobile interfaces in Figma from user flows to reusable design systems.',
    learningGoal: 'Create clear wireframes, component libraries, and clickable prototypes ready for developers.',
    preferredLanguage: 'English',
    estimatedHours: 24,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_ux_1',
        title: 'Stage 1: UX Research & Visual Foundations',
        order: 0,
        topics: [
          {
            id: 'top_ux_1',
            title: 'User Flows, Wireframing & Information Architecture',
            description: 'Plan screens, user journeys, and navigation before picking colors.',
            subtopics: [
              'User personas & problem statements',
              'Mapping clear user flows',
              'Low-fidelity paper & digital wireframes',
              'Navigation patterns & content hierarchy',
            ],
            learningObjectives: ['Organize screens around what users actually need to accomplish'],
          },
          {
            id: 'top_ux_2',
            title: 'Typography, Spacing Grids & Color Accessibility',
            description: 'Set clean type scales, 8px spacing systems, and readable contrast.',
            subtopics: [
              'Type scale & line-height pairing',
              '8px spacing & 12-column grids',
              '60-30-10 color balance',
              'WCAG contrast & color-blind checks',
            ],
            prerequisiteTitles: ['User Flows, Wireframing & Information Architecture'],
            learningObjectives: ['Build visually balanced layouts that pass AA accessibility contrast'],
          },
        ],
      },
      {
        id: 'stg_ux_2',
        title: 'Stage 2: Figma Mastery & Design Systems',
        order: 1,
        topics: [
          {
            id: 'top_ux_3',
            title: 'Figma Auto Layout, Frames & Constraints',
            description: 'Build responsive designs that adapt cleanly from mobile to desktop.',
            subtopics: [
              'Frames vs groups',
              'Auto Layout direction, padding & gap',
              'Fill container vs hug contents',
              'Responsive breakpoint frames',
            ],
            prerequisiteTitles: ['Typography, Spacing Grids & Color Accessibility'],
            learningObjectives: ['Construct responsive Figma cards and navbars using Auto Layout'],
          },
          {
            id: 'top_ux_4',
            title: 'Components, Variants & Design Tokens',
            description: 'Create reusable buttons, inputs, modals, and color/text styles.',
            subtopics: [
              'Master components & instances',
              'Variants (default, hover, disabled, error)',
              'Color & typography variables/tokens',
              'Icon & spacing consistency',
            ],
            prerequisiteTitles: ['Figma Auto Layout, Frames & Constraints'],
            learningObjectives: ['Maintain a scalable mini design system across multiple screens'],
          },
        ],
      },
      {
        id: 'stg_ux_3',
        title: 'Stage 3: Prototyping, Testing & Handoff',
        order: 2,
        topics: [
          {
            id: 'top_ux_5',
            title: 'Interactive Prototyping & Usability Testing',
            description: 'Link screens together and spot confusing steps with real users.',
            subtopics: [
              'Clickable flows & overlays',
              'Micro-interactions & Smart Animate',
              'Running 5-person usability checks',
              'Iterating on user feedback',
            ],
            prerequisiteTitles: ['Components, Variants & Design Tokens'],
            learningObjectives: ['Test an interactive prototype and fix friction points'],
          },
          {
            id: 'top_ux_6',
            title: 'Developer Handoff & Edge State Design',
            description: 'Design empty states, loading skeletons, errors, and clean specs.',
            subtopics: [
              'Designing empty, loading & error states',
              'Naming layers & specs for engineers',
              'Exporting SVGs & assets cleanly',
              'Building a clean UX case study',
            ],
            prerequisiteTitles: ['Interactive Prototyping & Usability Testing'],
            learningObjectives: ['Prepare complete developer-ready Figma files with all UI states'],
          },
        ],
      },
    ],
  },

  // 19. Git, GitHub & Linux Command Line
  {
    id: 'tpl_skill_git_linux',
    title: 'Git, GitHub & Linux Command Line Essentials',
    mode: 'skill',
    subjectOrSkill: 'Git & Linux',
    skillLevel: 'Beginner',
    category: 'Developer Tools',
    description:
      'Master everyday terminal navigation, shell scripting, Git branching, pull requests, and conflict resolution.',
    learningGoal: 'Work confidently in the Linux terminal and collaborate on codebases with Git and GitHub.',
    preferredLanguage: 'English',
    estimatedHours: 18,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_gl_1',
        title: 'Stage 1: Linux Terminal Essentials',
        order: 0,
        topics: [
          {
            id: 'top_gl_1',
            title: 'File System, Navigation & Text Tools',
            description: 'Move around directories, inspect logs, and search files from the terminal.',
            subtopics: [
              'pwd, ls, cd, cp, mv, rm',
              'cat, less, head, tail & grep',
              'Pipes (|) & output redirection (>)',
              'find & environment PATH',
            ],
            learningObjectives: ['Navigate folders and search files quickly without a GUI'],
          },
          {
            id: 'top_gl_2',
            title: 'Permissions, Processes & Shell Scripts',
            description: 'Manage file permissions, running processes, SSH keys, and basic bash scripts.',
            subtopics: [
              'chmod, chown & executable scripts',
              'ps, top, kill & background jobs',
              'SSH keys & remote login',
              'Simple bash automation scripts',
            ],
            prerequisiteTitles: ['File System, Navigation & Text Tools'],
            learningObjectives: ['Fix permission issues and automate repetitive shell tasks'],
          },
        ],
      },
      {
        id: 'stg_gl_2',
        title: 'Stage 2: Git Version Control',
        order: 1,
        topics: [
          {
            id: 'top_gl_3',
            title: 'Repositories, Commits, Status & Diff',
            description: 'Track code history cleanly with meaningful commits and .gitignore.',
            subtopics: [
              'git init, status, add, commit',
              'git diff & git log inspection',
              '.gitignore best practices',
              'Undoing mistakes (restore, reset, revert)',
            ],
            prerequisiteTitles: ['Permissions, Processes & Shell Scripts'],
            learningObjectives: ['Stage, commit, and safely undo local changes'],
          },
          {
            id: 'top_gl_4',
            title: 'Branching, Merging & Conflict Resolution',
            description: 'Work on features in isolated branches and resolve merge conflicts calmly.',
            subtopics: [
              'git branch, switch & checkout',
              'Fast-forward vs 3-way merge',
              'Resolving merge conflicts step by step',
              'git stash & cherry-pick',
            ],
            prerequisiteTitles: ['Repositories, Commits, Status & Diff'],
            learningObjectives: ['Branch safely and resolve conflicts without losing work'],
          },
        ],
      },
      {
        id: 'stg_gl_3',
        title: 'Stage 3: GitHub Collaboration',
        order: 2,
        topics: [
          {
            id: 'top_gl_5',
            title: 'Remotes, Pull Requests & Code Reviews',
            description: 'Push branches, open clear pull requests, and review teammate changes.',
            subtopics: [
              'git remote, push, pull & fetch',
              'Forks vs feature-branch workflow',
              'Writing clear PR descriptions',
              'Giving & applying code review feedback',
            ],
            prerequisiteTitles: ['Branching, Merging & Conflict Resolution'],
            learningObjectives: ['Collaborate smoothly on shared repositories via Pull Requests'],
          },
          {
            id: 'top_gl_6',
            title: 'Rebase, Tags & Clean Git History',
            description: 'Keep commit history tidy and tag software releases.',
            subtopics: [
              'git rebase vs git merge',
              'Interactive squash & commit cleanup',
              'Semantic versioning & git tag',
              'Recovering lost commits with reflog',
            ],
            prerequisiteTitles: ['Remotes, Pull Requests & Code Reviews'],
            learningObjectives: ['Maintain clean project history and recover from git mistakes'],
          },
        ],
      },
    ],
  },

  // 20. System Design & Scalable Architecture
  {
    id: 'tpl_skill_system_design',
    title: 'System Design & Scalable Architecture',
    mode: 'skill',
    subjectOrSkill: 'System Design',
    skillLevel: 'Advanced',
    category: 'Backend & Architecture',
    description:
      'Design high-availability distributed systems using load balancers, caching, sharding, queues, and CDNs.',
    learningGoal: 'Confidently architect scalable web backends and pass system design interviews.',
    preferredLanguage: 'English',
    estimatedHours: 36,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_sd_1',
        title: 'Stage 1: Scalability Building Blocks',
        order: 0,
        topics: [
          {
            id: 'top_sd_1',
            title: 'Latency, Throughput & Load Balancing',
            description: 'Vertical vs horizontal scaling, DNS, CDNs, and L4/L7 load balancers.',
            subtopics: [
              'Latency vs throughput & SLAs',
              'Vertical vs horizontal scaling',
              'Reverse proxies & load balancers',
              'CDNs for static & edge caching',
            ],
            learningObjectives: ['Eliminate single points of failure at the web tier'],
          },
          {
            id: 'top_sd_2',
            title: 'Caching Strategies & Redis Patterns',
            description: 'Speed up reads using cache-aside, write-through, eviction, and TTLs.',
            subtopics: [
              'Cache-aside & write-through',
              'LRU/LFU eviction & TTLs',
              'Cache stampede & invalidation',
              'In-memory stores (Redis)',
            ],
            prerequisiteTitles: ['Latency, Throughput & Load Balancing'],
            learningObjectives: ['Design cache layers that cut database read load safely'],
          },
        ],
      },
      {
        id: 'stg_sd_2',
        title: 'Stage 2: Data Partitioning & Messaging',
        order: 1,
        topics: [
          {
            id: 'top_sd_3',
            title: 'Database Replication, Sharding & CAP Theorem',
            description: 'Scale data tiers with read replicas, partitioning keys, and SQL vs NoSQL choices.',
            subtopics: [
              'Leader-follower replication & lag',
              'Horizontal sharding & consistent hashing',
              'CAP theorem & eventual consistency',
              'Choosing SQL vs NoSQL vs Search',
            ],
            prerequisiteTitles: ['Caching Strategies & Redis Patterns'],
            learningObjectives: ['Pick appropriate database scaling strategies for write-heavy vs read-heavy apps'],
          },
          {
            id: 'top_sd_4',
            title: 'Message Queues, Event Streams & Rate Limiting',
            description: 'Decouple slow jobs using queues and protect APIs with token buckets.',
            subtopics: [
              'Async queues (RabbitMQ / SQS / Kafka)',
              'Idempotency & dead-letter queues',
              'Rate limiting (token bucket / sliding window)',
              'WebSockets vs SSE vs polling',
            ],
            prerequisiteTitles: ['Database Replication, Sharding & CAP Theorem'],
            learningObjectives: ['Decouple background processing and enforce fair API rate limits'],
          },
        ],
      },
      {
        id: 'stg_sd_3',
        title: 'Stage 3: Real-World Case Studies',
        order: 2,
        topics: [
          {
            id: 'top_sd_5',
            title: 'Designing URL Shorteners, Feeds & Chat Systems',
            description: 'Apply back-of-the-envelope math and architecture diagrams to classic systems.',
            subtopics: [
              'Back-of-the-envelope capacity math',
              'Design a URL shortener',
              'Design a social news feed (fan-out)',
              'Design a real-time chat system',
            ],
            prerequisiteTitles: ['Message Queues, Event Streams & Rate Limiting'],
            learningObjectives: ['Walk through end-to-end designs explaining clear tradeoffs'],
          },
          {
            id: 'top_sd_6',
            title: 'Observability, Circuit Breakers & Resilience',
            description: 'Keep distributed systems healthy under partial failures.',
            subtopics: [
              'Structured logs, metrics & tracing',
              'Timeouts, retries with backoff & jitter',
              'Circuit breaker pattern',
              'Graceful degradation',
            ],
            prerequisiteTitles: ['Designing URL Shorteners, Feeds & Chat Systems'],
            learningObjectives: ['Prevent cascading outages across dependent microservices'],
          },
        ],
      },
    ],
  },

  // 21. AWS Cloud Foundations
  {
    id: 'tpl_skill_aws_cloud',
    title: 'AWS Cloud Foundations & Deployment',
    mode: 'skill',
    subjectOrSkill: 'AWS Cloud',
    skillLevel: 'Beginner',
    category: 'DevOps & Cloud',
    description:
      'Learn core AWS services—IAM, VPC, EC2, S3, RDS, Lambda, and CloudWatch—with cost and security best practices.',
    learningGoal: 'Deploy, secure, and monitor full-stack applications on AWS cloud infrastructure.',
    preferredLanguage: 'English',
    estimatedHours: 30,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_aws_1',
        title: 'Stage 1: Cloud Core, IAM & Networking',
        order: 0,
        topics: [
          {
            id: 'top_aws_1',
            title: 'Regions, Availability Zones & IAM Security',
            description: 'Set up root MFA, IAM roles, least-privilege policies, and billing alerts.',
            subtopics: [
              'Regions, AZs & edge locations',
              'IAM users, groups, roles & policies',
              'Least privilege & MFA setup',
              'AWS budgets & cost alarms',
            ],
            learningObjectives: ['Secure an AWS account properly before launching resources'],
          },
          {
            id: 'top_aws_2',
            title: 'VPC Networking, Subnets & Security Groups',
            description: 'Understand public vs private subnets, route tables, and firewall rules.',
            subtopics: [
              'VPC CIDR blocks & subnets',
              'Internet Gateway vs NAT Gateway',
              'Security Groups vs NACLs',
              'Application Load Balancers',
            ],
            prerequisiteTitles: ['Regions, Availability Zones & IAM Security'],
            learningObjectives: ['Isolate databases in private subnets while exposing web apps safely'],
          },
        ],
      },
      {
        id: 'stg_aws_2',
        title: 'Stage 2: Compute, Storage & Databases',
        order: 1,
        topics: [
          {
            id: 'top_aws_3',
            title: 'S3 Object Storage & CloudFront CDN',
            description: 'Store uploads safely in S3 buckets and serve static sites via CloudFront.',
            subtopics: [
              'S3 buckets, objects & storage classes',
              'Block public access & pre-signed URLs',
              'Versioning & lifecycle rules',
              'CloudFront caching & HTTPS',
            ],
            prerequisiteTitles: ['VPC Networking, Subnets & Security Groups'],
            learningObjectives: ['Host static assets and secure file uploads via S3 + CloudFront'],
          },
          {
            id: 'top_aws_4',
            title: 'EC2, Auto Scaling & Serverless Lambda',
            description: 'Run containers/servers on EC2 or event-driven functions on AWS Lambda.',
            subtopics: [
              'EC2 instance types & key pairs',
              'Auto Scaling groups & health checks',
              'AWS Lambda & API Gateway',
              'When to pick containers vs serverless',
            ],
            prerequisiteTitles: ['S3 Object Storage & CloudFront CDN'],
            learningObjectives: ['Choose right AWS compute service for web APIs and scheduled jobs'],
          },
        ],
      },
      {
        id: 'stg_aws_3',
        title: 'Stage 3: Managed Databases & Monitoring',
        order: 2,
        topics: [
          {
            id: 'top_aws_5',
            title: 'Amazon RDS, DynamoDB & Secrets Manager',
            description: 'Manage PostgreSQL on RDS, NoSQL on DynamoDB, and rotate secrets.',
            subtopics: [
              'RDS Multi-AZ & automated backups',
              'DynamoDB partition & sort keys',
              'Secrets Manager vs Parameter Store',
              'Connection pooling basics',
            ],
            prerequisiteTitles: ['EC2, Auto Scaling & Serverless Lambda'],
            learningObjectives: ['Connect cloud compute to managed databases without hardcoded credentials'],
          },
          {
            id: 'top_aws_6',
            title: 'CloudWatch Monitoring & Infrastructure as Code',
            description: 'Track metrics, logs, alarms, and reproducible templates.',
            subtopics: [
              'CloudWatch logs, metrics & alarms',
              'CloudTrail audit history',
              'IaC concepts (CloudFormation / Terraform)',
              'Deploying a sample app cleanly',
            ],
            prerequisiteTitles: ['Amazon RDS, DynamoDB & Secrets Manager'],
            learningObjectives: ['Monitor uptime, errors, and costs across AWS services'],
          },
        ],
      },
    ],
  },

  // 22. C# & .NET Backend Development
  {
    id: 'tpl_skill_csharp_dotnet',
    title: 'C# & .NET Backend Development',
    mode: 'skill',
    subjectOrSkill: 'C# & .NET',
    skillLevel: 'Beginner',
    category: 'Backend & Systems',
    description:
      'Build clean web APIs and enterprise services with modern C#, LINQ, ASP.NET Core, and Entity Framework.',
    learningGoal: 'Develop typed REST APIs, database models, and unit tests in the .NET ecosystem.',
    preferredLanguage: 'English',
    estimatedHours: 34,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'stg_cs_1',
        title: 'Stage 1: Modern C# Foundations',
        order: 0,
        topics: [
          {
            id: 'top_cs_1',
            title: 'C# Types, Classes, Records & OOP',
            description: 'Nullable reference types, records, interfaces, and pattern matching.',
            subtopics: [
              'Variables, nullable types & var',
              'Classes, records & properties',
              'Interfaces & polymorphism',
              'Pattern matching & switch expressions',
            ],
            learningObjectives: ['Write clean modern C# models with nullable safety enabled'],
          },
          {
            id: 'top_cs_2',
            title: 'Collections, LINQ & Async/Await',
            description: 'Query lists cleanly with LINQ and handle asynchronous I/O.',
            subtopics: [
              'List, Dictionary & IEnumerable',
              'LINQ Where, Select, GroupBy & FirstOrDefault',
              'Task & async/await patterns',
              'Exception handling & using statements',
            ],
            prerequisiteTitles: ['C# Types, Classes, Records & OOP'],
            learningObjectives: ['Transform collections declaratively with LINQ and non-blocking async calls'],
          },
        ],
      },
      {
        id: 'stg_cs_2',
        title: 'Stage 2: ASP.NET Core Web APIs & Data',
        order: 1,
        topics: [
          {
            id: 'top_cs_3',
            title: 'ASP.NET Core Controllers, Minimal APIs & DI',
            description: 'Build HTTP endpoints with built-in dependency injection and middleware.',
            subtopics: [
              'Minimal APIs vs Controllers',
              'Dependency injection lifetimes',
              'DTO validation & status codes',
              'Middleware & global error handling',
            ],
            prerequisiteTitles: ['Collections, LINQ & Async/Await'],
            learningObjectives: ['Structure modular ASP.NET Core APIs with clean DI services'],
          },
          {
            id: 'top_cs_4',
            title: 'Entity Framework Core & Migrations',
            description: 'Model relational tables, run migrations, and optimize EF Core queries.',
            subtopics: [
              'DbContext & DbSet configuration',
              'EF Core migrations',
              'Tracking vs AsNoTracking queries',
              'Avoiding N+1 queries with Include',
            ],
            prerequisiteTitles: ['ASP.NET Core Controllers, Minimal APIs & DI'],
            learningObjectives: ['Persist relational data safely using Entity Framework Core'],
          },
        ],
      },
      {
        id: 'stg_cs_3',
        title: 'Stage 3: Auth, Testing & Deployment',
        order: 2,
        topics: [
          {
            id: 'top_cs_5',
            title: 'Authentication, Authorization & Swagger',
            description: 'Protect endpoints with JWT/Identity policies and document APIs with OpenAPI.',
            subtopics: [
              'JWT Bearer auth setup',
              'Role & policy authorization',
              'OpenAPI / Swagger UI',
              'CORS & configuration secrets',
            ],
            prerequisiteTitles: ['Entity Framework Core & Migrations'],
            learningObjectives: ['Secure .NET endpoints with role-based policies'],
          },
          {
            id: 'top_cs_6',
            title: 'Testing with xUnit & Dockerizing .NET',
            description: 'Write unit/integration tests and containerize .NET apps for production.',
            subtopics: [
              'xUnit tests & mocking',
              'WebApplicationFactory integration tests',
              'Structured logging',
              'Multi-stage .NET Dockerfile',
            ],
            prerequisiteTitles: ['Authentication, Authorization & Swagger'],
            learningObjectives: ['Ship tested and containerized .NET Core web services'],
          },
        ],
      },
    ],
  },

  // =========================================================================
  // ACADEMIC SYLLABUS-BASED ROADMAPS (8 New University CS Subjects = 12 Total)
  // =========================================================================

  // Academic 5: Object-Oriented Programming (OOP)
  {
    id: 'tpl_acad_oops',
    title: 'Object-Oriented Programming (OOP) — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Object-Oriented Programming',
    skillLevel: 'Academic',
    category: 'Academic CS Core',
    description:
      'Complete university OOP syllabus covering classes, encapsulation, inheritance, polymorphism, exceptions, and templates.',
    learningGoal: 'Master OOP theory, UML class modeling, and exam problem solving.',
    preferredLanguage: 'English',
    estimatedHours: 36,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'unit_oop_1',
        title: 'Unit 1: Objects, Classes & Encapsulation',
        order: 0,
        topics: [
          {
            id: 'top_acad_oop_1',
            title: 'Procedural vs Object-Oriented Paradigm',
            description: 'Compare procedural programming with OOP principles and real-world modeling.',
            subtopics: [
              'Limitations of procedural code',
              'Abstraction, encapsulation, inheritance, polymorphism',
              'Classes vs objects',
              'UML class diagram basics',
            ],
            learningObjectives: ['Explain the 4 pillars of OOP with concrete examples'],
          },
          {
            id: 'top_acad_oop_2',
            title: 'Constructors, Destructors & Access Control',
            description: 'Object lifecycle, access modifiers, static members, and friend/helper scopes.',
            subtopics: [
              'Public, private & protected',
              'Default, parameterized & copy constructors',
              'Destructors & resource cleanup',
              'Static variables & static methods',
            ],
            prerequisiteTitles: ['Procedural vs Object-Oriented Paradigm'],
            learningObjectives: ['Trace constructor and destructor call order cleanly'],
          },
        ],
      },
      {
        id: 'unit_oop_2',
        title: 'Unit 2: Inheritance & Polymorphism',
        order: 1,
        topics: [
          {
            id: 'top_acad_oop_3',
            title: 'Types of Inheritance & Diamond Problem',
            description: 'Single, multilevel, hierarchical, multiple inheritance, and virtual base classes.',
            subtopics: [
              'Single, multilevel & hierarchical inheritance',
              'Multiple inheritance & diamond ambiguity',
              'Composition vs inheritance (has-a vs is-a)',
              'Protected members in subclasses',
            ],
            prerequisiteTitles: ['Constructors, Destructors & Access Control'],
            learningObjectives: ['Resolve multiple inheritance ambiguity and choose composition when better'],
          },
          {
            id: 'top_acad_oop_4',
            title: 'Compile-Time & Runtime Polymorphism',
            description: 'Function/operator overloading, method overriding, virtual functions, and abstract classes.',
            subtopics: [
              'Method & operator overloading',
              'Method overriding & dynamic dispatch',
              'Virtual tables (vtable) concept',
              'Abstract classes & interfaces',
            ],
            prerequisiteTitles: ['Types of Inheritance & Diamond Problem'],
            learningObjectives: ['Trace virtual vs non-virtual method calls accurately'],
          },
        ],
      },
      {
        id: 'unit_oop_3',
        title: 'Unit 3: Generics, Exceptions & File Streams',
        order: 2,
        topics: [
          {
            id: 'top_acad_oop_5',
            title: 'Exception Handling & Error Recovery',
            description: 'try, catch, throw, custom exception hierarchies, and resource safety.',
            subtopics: [
              'try-catch-finally flow',
              'Checked vs unchecked exceptions',
              'Custom exception classes',
              'RAII & clean error propagation',
            ],
            prerequisiteTitles: ['Compile-Time & Runtime Polymorphism'],
            learningObjectives: ['Handle runtime errors without crashing or leaking resources'],
          },
          {
            id: 'top_acad_oop_6',
            title: 'Templates, Generics & Stream I/O',
            description: 'Type-safe generic classes/functions and reading/writing object streams.',
            subtopics: [
              'Function & class templates / generics',
              'Generic collections overview',
              'Text vs binary file streams',
              'Serialization basics',
            ],
            prerequisiteTitles: ['Exception Handling & Error Recovery'],
            learningObjectives: ['Write reusable generic containers and persist data to files'],
          },
        ],
      },
    ],
  },

  // Academic 6: Software Engineering
  {
    id: 'tpl_acad_se',
    title: 'Software Engineering — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Software Engineering',
    skillLevel: 'Academic',
    category: 'Academic CS Core',
    description:
      'Complete academic Software Engineering syllabus: SDLC models, requirements SRS, UML design, testing, and maintenance.',
    learningGoal: 'Understand how real software teams plan, design, test, and maintain reliable software.',
    preferredLanguage: 'English',
    estimatedHours: 32,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'unit_se_1',
        title: 'Unit 1: SDLC Models & Requirements',
        order: 0,
        topics: [
          {
            id: 'top_acad_se_1',
            title: 'Software Process Models (Waterfall, Iterative & Agile)',
            description: 'Compare Waterfall, Spiral, Incremental, Scrum, and Kanban process models.',
            subtopics: [
              'Waterfall & V-Model',
              'Incremental & Spiral risk-driven model',
              'Agile Manifesto & Scrum sprints',
              'Choosing a model per project risk',
            ],
            learningObjectives: ['Compare strengths and tradeoffs of classic vs Agile SDLC models'],
          },
          {
            id: 'top_acad_se_2',
            title: 'Requirements Engineering & SRS Documentation',
            description: 'Elicit functional/non-functional requirements, user stories, and SRS specs.',
            subtopics: [
              'Functional vs non-functional requirements',
              'Elicitation techniques & user stories',
              'IEEE SRS document structure',
              'Use-case diagrams & DFDs',
            ],
            prerequisiteTitles: ['Software Process Models (Waterfall, Iterative & Agile)'],
            learningObjectives: ['Write unambiguous, testable requirements specifications'],
          },
        ],
      },
      {
        id: 'unit_se_2',
        title: 'Unit 2: Software Design & Project Estimation',
        order: 1,
        topics: [
          {
            id: 'top_acad_se_3',
            title: 'Modularity, Cohesion, Coupling & UML Design',
            description: 'Design maintainable modules with high cohesion, low coupling, and UML diagrams.',
            subtopics: [
              'Types of cohesion & coupling',
              'Architectural styles (Layered, MVC, Microservices)',
              'UML Sequence & Activity diagrams',
              'Design patterns overview',
            ],
            prerequisiteTitles: ['Requirements Engineering & SRS Documentation'],
            learningObjectives: ['Evaluate module quality using cohesion and coupling rules'],
          },
          {
            id: 'top_acad_se_4',
            title: 'Cost Estimation (COCOMO) & Risk Management',
            description: 'Estimate effort with Function Points and COCOMO, and plan risk mitigation.',
            subtopics: [
              'LOC vs Function Point estimation',
              'Basic & Intermediate COCOMO',
              'PERT / Gantt scheduling',
              'Risk identification & RMMM plan',
            ],
            prerequisiteTitles: ['Modularity, Cohesion, Coupling & UML Design'],
            learningObjectives: ['Compute effort estimates and prioritize technical risks'],
          },
        ],
      },
      {
        id: 'unit_se_3',
        title: 'Unit 3: Software Testing & Maintenance',
        order: 2,
        topics: [
          {
            id: 'top_acad_se_5',
            title: 'Black-Box, White-Box & Integration Testing',
            description: 'Equivalence partitioning, boundary values, cyclomatic complexity, and test levels.',
            subtopics: [
              'Unit, integration, system & UAT testing',
              'Equivalence class & boundary value analysis',
              'White-box path testing & cyclomatic complexity',
              'Regression testing & automation',
            ],
            prerequisiteTitles: ['Cost Estimation (COCOMO) & Risk Management'],
            learningObjectives: ['Compute cyclomatic complexity and design boundary test cases'],
          },
          {
            id: 'top_acad_se_6',
            title: 'Software Quality, Metrics & Maintenance',
            description: 'Corrective/adaptive/perfective maintenance, ISO/CMMI quality standards.',
            subtopics: [
              'Verification vs validation',
              'Types of software maintenance',
              'Legacy refactoring & technical debt',
              'ISO 9001 & CMMI levels',
            ],
            prerequisiteTitles: ['Black-Box, White-Box & Integration Testing'],
            learningObjectives: ['Distinguish verification from validation and classify maintenance tasks'],
          },
        ],
      },
    ],
  },

  // Academic 7: Theory of Computation & Automata
  {
    id: 'tpl_acad_toc',
    title: 'Theory of Computation & Automata — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Theory of Computation',
    skillLevel: 'Academic',
    category: 'Academic CS Core',
    description:
      'University TOC syllabus covering Finite Automata (DFA/NFA), Regular Expressions, Context-Free Grammars, PDA, and Turing Machines.',
    learningGoal: 'Master formal languages, automata conversions, pumping lemmas, and decidability.',
    preferredLanguage: 'English',
    estimatedHours: 38,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'unit_toc_1',
        title: 'Unit 1: Finite Automata & Regular Languages',
        order: 0,
        topics: [
          {
            id: 'top_acad_toc_1',
            title: 'Alphabets, Languages, DFA & NFA',
            description: 'Deterministic and non-deterministic finite automata and subset construction.',
            subtopics: [
              'Strings, alphabets & formal languages',
              'DFA transitions & state diagrams',
              'NFA & epsilon-NFA',
              'NFA to DFA conversion & minimization',
            ],
            learningObjectives: ['Design DFAs and convert NFAs into equivalent minimal DFAs'],
          },
          {
            id: 'top_acad_toc_2',
            title: 'Regular Expressions & Pumping Lemma for Regular Languages',
            description: 'Equivalence between regex and finite automata, closure properties, and non-regular proofs.',
            subtopics: [
              'Regular expression identities',
              'Arden theorem & FA-to-Regex',
              'Closure properties of regular languages',
              'Pumping lemma proofs',
            ],
            prerequisiteTitles: ['Alphabets, Languages, DFA & NFA'],
            learningObjectives: ['Prove whether a language is regular or non-regular'],
          },
        ],
      },
      {
        id: 'unit_toc_2',
        title: 'Unit 2: Context-Free Grammars & Pushdown Automata',
        order: 1,
        topics: [
          {
            id: 'top_acad_toc_3',
            title: 'Context-Free Grammars & Normal Forms',
            description: 'Derivations, parse trees, ambiguity removal, CNF, and GNF.',
            subtopics: [
              'Leftmost/rightmost derivations & parse trees',
              'Ambiguous grammars & removal',
              'Simplifying CFGs (useless/unit/null rules)',
              'Chomsky Normal Form (CNF)',
            ],
            prerequisiteTitles: ['Regular Expressions & Pumping Lemma for Regular Languages'],
            learningObjectives: ['Convert arbitrary CFGs cleanly into Chomsky Normal Form'],
          },
          {
            id: 'top_acad_toc_4',
            title: 'Pushdown Automata (PDA) & CFL Properties',
            description: 'Stack-based automata, acceptance by final state vs empty stack, and CFL pumping lemma.',
            subtopics: [
              'PDA definition & instantaneous descriptions',
              'DPDA vs NPDA power',
              'CFG to PDA construction',
              'Closure & pumping lemma for CFLs',
            ],
            prerequisiteTitles: ['Context-Free Grammars & Normal Forms'],
            learningObjectives: ['Construct PDAs for languages like a^n b^n and balanced parentheses'],
          },
        ],
      },
      {
        id: 'unit_toc_3',
        title: 'Unit 3: Turing Machines & Computability',
        order: 2,
        topics: [
          {
            id: 'top_acad_toc_5',
            title: 'Turing Machines & Chomsky Hierarchy',
            description: 'Tape head transitions, multi-tape variants, and the 4 grammar types.',
            subtopics: [
              'Turing Machine model & halting',
              'Multi-tape & non-deterministic TMs',
              'Recursive vs recursively enumerable languages',
              'Chomsky hierarchy summary',
            ],
            prerequisiteTitles: ['Pushdown Automata (PDA) & CFL Properties'],
            learningObjectives: ['Design basic Turing Machines and classify languages on the Chomsky hierarchy'],
          },
          {
            id: 'top_acad_toc_6',
            title: 'Decidability, Halting Problem & P vs NP',
            description: 'Reductions, Rice theorem overview, undecidable problems, and complexity classes.',
            subtopics: [
              'Decidable vs undecidable problems',
              'Halting problem diagonalization proof',
              'Reductions & Post Correspondence Problem',
              'P, NP & NP-Completeness intuition',
            ],
            prerequisiteTitles: ['Turing Machines & Chomsky Hierarchy'],
            learningObjectives: ['Explain why the Halting Problem cannot be solved by any algorithm'],
          },
        ],
      },
    ],
  },

  // Academic 8: Computer Organization & Architecture
  {
    id: 'tpl_acad_coa',
    title: 'Computer Organization & Architecture — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Computer Organization & Architecture',
    skillLevel: 'Academic',
    category: 'Academic CS Core',
    description:
      'Complete COA syllabus: digital data representation, ALU arithmetic, instruction cycles, pipelining, and cache memory.',
    learningGoal: 'Understand how CPUs execute instructions, pipeline work, and speed up memory access.',
    preferredLanguage: 'English',
    estimatedHours: 36,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'unit_coa_1',
        title: 'Unit 1: Data Representation & Computer Arithmetic',
        order: 0,
        topics: [
          {
            id: 'top_acad_coa_1',
            title: 'Number Systems, Two’s Complement & IEEE 754',
            description: 'Signed binary integers, overflow detection, and floating-point format.',
            subtopics: [
              'Binary, octal, hex conversions',
              '1’s & 2’s complement arithmetic',
              'Overflow detection rules',
              'IEEE 754 single & double precision',
            ],
            learningObjectives: ['Encode signed numbers and IEEE 754 floats accurately'],
          },
          {
            id: 'top_acad_coa_2',
            title: 'ALU Design, Booth’s Multiplication & Division',
            description: 'Adders, carry-lookahead, Booth multiplication, and restoring division.',
            subtopics: [
              'Ripple-carry vs carry-lookahead adder',
              'Booth’s multiplication algorithm',
              'Restoring & non-restoring division',
              'Status flags (Z, N, C, V)',
            ],
            prerequisiteTitles: ['Number Systems, Two’s Complement & IEEE 754'],
            learningObjectives: ['Trace signed multiplication using Booth’s algorithm step by step'],
          },
        ],
      },
      {
        id: 'unit_coa_2',
        title: 'Unit 2: CPU Control & Instruction Pipelining',
        order: 1,
        topics: [
          {
            id: 'top_acad_coa_3',
            title: 'Instruction Formats, Addressing Modes & Control Unit',
            description: 'RISC vs CISC, fetch-decode-execute cycle, hardwired vs microprogrammed control.',
            subtopics: [
              'Addressing modes (immediate, indirect, indexed)',
              'Fetch-decode-execute datapath',
              'Hardwired vs microprogrammed control',
              'RISC vs CISC tradeoffs',
            ],
            prerequisiteTitles: ['ALU Design, Booth’s Multiplication & Division'],
            learningObjectives: ['Calculate effective addresses across common CPU addressing modes'],
          },
          {
            id: 'top_acad_coa_4',
            title: 'Instruction Pipelining & Pipeline Hazards',
            description: '5-stage pipeline speedup, structural/data/control hazards, and forwarding.',
            subtopics: [
              '5-stage pipeline (IF, ID, EX, MEM, WB)',
              'Speedup, CPI & throughput math',
              'Data hazards & operand forwarding',
              'Control hazards & branch prediction',
            ],
            prerequisiteTitles: ['Instruction Formats, Addressing Modes & Control Unit'],
            learningObjectives: ['Compute pipeline speedup and resolve data/branch stalls'],
          },
        ],
      },
      {
        id: 'unit_coa_3',
        title: 'Unit 3: Memory Hierarchy & I/O Systems',
        order: 2,
        topics: [
          {
            id: 'top_acad_coa_5',
            title: 'Cache Mapping, Replacement & Hit Ratio Math',
            description: 'Direct, fully associative, and set-associative caches with write policies.',
            subtopics: [
              'Locality of reference & memory hierarchy',
              'Direct, associative & set-associative mapping',
              'Tag, index & block offset bits',
              'Write-through vs write-back & AMAT',
            ],
            prerequisiteTitles: ['Instruction Pipelining & Pipeline Hazards'],
            learningObjectives: ['Split memory addresses into tag, set/line, and offset fields cleanly'],
          },
          {
            id: 'top_acad_coa_6',
            title: 'I/O Organization, Interrupts & DMA',
            description: 'Programmed I/O, interrupt-driven I/O, and Direct Memory Access transfers.',
            subtopics: [
              'Memory-mapped vs isolated I/O',
              'Interrupt priority & daisy chaining',
              'DMA controller cycle stealing',
              'PCIe & bus arbitration basics',
            ],
            prerequisiteTitles: ['Cache Mapping, Replacement & Hit Ratio Math'],
            learningObjectives: ['Compare CPU overhead across polling, interrupts, and DMA'],
          },
        ],
      },
    ],
  },

  // Academic 9: Artificial Intelligence
  {
    id: 'tpl_acad_ai',
    title: 'Artificial Intelligence — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Artificial Intelligence',
    skillLevel: 'Academic',
    category: 'Academic CS Core',
    description:
      'University AI syllabus: intelligent agents, BFS/DFS/A* search, adversarial games, logic, and Bayesian reasoning.',
    learningGoal: 'Solve classical AI search, game tree, logic resolution, and uncertainty problems cleanly.',
    preferredLanguage: 'English',
    estimatedHours: 36,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'unit_ai_1',
        title: 'Unit 1: Agents & Search Algorithms',
        order: 0,
        topics: [
          {
            id: 'top_acad_ai_1',
            title: 'Intelligent Agents & Uninformed Search',
            description: 'PEAS environments, BFS, DFS, Uniform-Cost Search, and Iterative Deepening.',
            subtopics: [
              'Agent types & PEAS framework',
              'State space formulation',
              'BFS, DFS & UCS comparisons',
              'Depth-limited & Iterative Deepening (IDDFS)',
            ],
            learningObjectives: ['Evaluate search algorithms by completeness, optimality, time, and space'],
          },
          {
            id: 'top_acad_ai_2',
            title: 'Informed Heuristic Search & A* Algorithm',
            description: 'Admissible heuristics, Greedy Best-First, A*, and Constraint Satisfaction (CSP).',
            subtopics: [
              'Greedy Best-First vs A* search',
              'Admissibility & consistency of heuristics',
              'Hill climbing & simulated annealing',
              'Constraint Satisfaction (Backtracking & Arc Consistency)',
            ],
            prerequisiteTitles: ['Intelligent Agents & Uninformed Search'],
            learningObjectives: ['Trace A* search and prove why admissible heuristics guarantee optimal paths'],
          },
        ],
      },
      {
        id: 'unit_ai_2',
        title: 'Unit 2: Adversarial Search & Knowledge Logic',
        order: 1,
        topics: [
          {
            id: 'top_acad_ai_3',
            title: 'Game Playing: Minimax & Alpha-Beta Pruning',
            description: 'Optimal turn-based decisions and pruning branches safely in game trees.',
            subtopics: [
              'Two-player zero-sum game trees',
              'Minimax evaluation',
              'Alpha-Beta pruning cutoffs',
              'Evaluation functions for depth limits',
            ],
            prerequisiteTitles: ['Informed Heuristic Search & A* Algorithm'],
            learningObjectives: ['Compute Minimax values and identify pruned nodes in Alpha-Beta trees'],
          },
          {
            id: 'top_acad_ai_4',
            title: 'Propositional & First-Order Logic (FOL)',
            description: 'Knowledge representation, unification, CNF conversion, and resolution proofs.',
            subtopics: [
              'Propositional logic & truth tables',
              'First-Order Logic quantifiers',
              'Unification & Skolemization',
              'Resolution refutation proofs',
            ],
            prerequisiteTitles: ['Game Playing: Minimax & Alpha-Beta Pruning'],
            learningObjectives: ['Translate English statements to FOL and apply resolution'],
          },
        ],
      },
      {
        id: 'unit_ai_3',
        title: 'Unit 3: Probabilistic Reasoning & Learning Basics',
        order: 2,
        topics: [
          {
            id: 'top_acad_ai_5',
            title: 'Bayes’ Theorem & Bayesian Belief Networks',
            description: 'Reasoning under uncertainty using conditional probability and causal graphs.',
            subtopics: [
              'Conditional probability & Bayes’ rule',
              'Conditional independence',
              'Bayesian network topology & CPTs',
              'Exact inference basics',
            ],
            prerequisiteTitles: ['Propositional & First-Order Logic (FOL)'],
            learningObjectives: ['Compute posterior probabilities with Bayes’ theorem and belief networks'],
          },
          {
            id: 'top_acad_ai_6',
            title: 'Planning, MDPs & Machine Learning Overview',
            description: 'STRIPS planning, Markov Decision Processes, and inductive learning foundations.',
            subtopics: [
              'STRIPS state-space planning',
              'Markov Decision Processes (MDP) & rewards',
              'Decision trees & entropy',
              'AI ethics & safety considerations',
            ],
            prerequisiteTitles: ['Bayes’ Theorem & Bayesian Belief Networks'],
            learningObjectives: ['Connect classical planning with modern learning agents'],
          },
        ],
      },
    ],
  },

  // Academic 10: Compiler Design
  {
    id: 'tpl_acad_compiler',
    title: 'Compiler Design — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Compiler Design',
    skillLevel: 'Academic',
    category: 'Academic CS Core',
    description:
      'University Compiler Design syllabus: lexical analysis, LL/LR parsing, syntax-directed translation, TAC, and optimization.',
    learningGoal: 'Understand every compiler phase from tokenization and parsing to code generation.',
    preferredLanguage: 'English',
    estimatedHours: 36,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'unit_cd_1',
        title: 'Unit 1: Phases & Lexical Analysis',
        order: 0,
        topics: [
          {
            id: 'top_acad_cd_1',
            title: 'Compiler Phases & Lexical Analyzer',
            description: 'Front-end vs back-end phases, tokens, patterns, lexemes, and Lex/Flex.',
            subtopics: [
              '6 phases of a compiler',
              'Compiler vs interpreter',
              'Tokens, patterns & lexemes',
              'Input buffering & DFA-based scanners',
            ],
            learningObjectives: ['Trace how source text moves through all compiler phases'],
          },
          {
            id: 'top_acad_cd_2',
            title: 'Top-Down Parsing: FIRST, FOLLOW & LL(1)',
            description: 'Eliminate left recursion, left-factor grammars, and build LL(1) parsing tables.',
            subtopics: [
              'Left recursion elimination',
              'Left factoring grammars',
              'Computing FIRST & FOLLOW sets',
              'LL(1) predictive parsing table',
            ],
            prerequisiteTitles: ['Compiler Phases & Lexical Analyzer'],
            learningObjectives: ['Compute FIRST/FOLLOW sets accurately and check if a grammar is LL(1)'],
          },
        ],
      },
      {
        id: 'unit_cd_2',
        title: 'Unit 2: Bottom-Up Parsing & Semantic Analysis',
        order: 1,
        topics: [
          {
            id: 'top_acad_cd_3',
            title: 'Shift-Reduce, SLR(1), CLR & LALR(1) Parsing',
            description: 'LR(0) item sets, ACTION/GOTO tables, and shift-reduce conflict resolution.',
            subtopics: [
              'Handles & shift-reduce actions',
              'LR(0) items & SLR(1) table',
              'CLR(1) & LALR(1) states',
              'Operator-precedence parsing',
            ],
            prerequisiteTitles: ['Top-Down Parsing: FIRST, FOLLOW & LL(1)'],
            learningObjectives: ['Compare SLR(1), LALR(1), and CLR(1) power and table sizes'],
          },
          {
            id: 'top_acad_cd_4',
            title: 'Syntax-Directed Translation & Type Checking',
            description: 'Synthesized vs inherited attributes, S-attributed and L-attributed definitions.',
            subtopics: [
              'Annotated parse trees',
              'Synthesized vs inherited attributes',
              'Symbol table organization',
              'Static type checking rules',
            ],
            prerequisiteTitles: ['Shift-Reduce, SLR(1), CLR & LALR(1) Parsing'],
            learningObjectives: ['Evaluate S-attributed and L-attributed semantic rules on parse trees'],
          },
        ],
      },
      {
        id: 'unit_cd_3',
        title: 'Unit 3: Intermediate Code & Optimization',
        order: 2,
        topics: [
          {
            id: 'top_acad_cd_5',
            title: 'Three-Address Code & Runtime Storage',
            description: 'Generate quadruples/triples for expressions and understand stack activation records.',
            subtopics: [
              'ASTs & DAGs for expressions',
              'Three-Address Code (TAC), quadruples & triples',
              'Translating loops & boolean backpatching',
              'Activation records & stack frames',
            ],
            prerequisiteTitles: ['Syntax-Directed Translation & Type Checking'],
            learningObjectives: ['Translate high-level expressions and loops into Three-Address Code'],
          },
          {
            id: 'top_acad_cd_6',
            title: 'Code Optimization & Target Code Generation',
            description: 'Basic blocks, flow graphs, dead-code elimination, and register allocation.',
            subtopics: [
              'Basic blocks & control-flow graphs',
              'Constant folding & dead-code elimination',
              'Loop-invariant code motion',
              'Peephole optimization & register allocation',
            ],
            prerequisiteTitles: ['Three-Address Code & Runtime Storage'],
            learningObjectives: ['Optimize basic blocks using DAGs and common subexpression elimination'],
          },
        ],
      },
    ],
  },

  // Academic 11: Discrete Mathematics
  {
    id: 'tpl_acad_discrete_math',
    title: 'Discrete Mathematics — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Discrete Mathematics',
    skillLevel: 'Academic',
    category: 'Academic CS Core',
    description:
      'Essential Discrete Math syllabus: logic & proofs, sets & relations, combinatorics, recurrence relations, and graph theory.',
    learningGoal: 'Master mathematical logic, counting, induction, and graph theory used across CS.',
    preferredLanguage: 'English',
    estimatedHours: 34,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'unit_dm_1',
        title: 'Unit 1: Logic, Sets & Proof Techniques',
        order: 0,
        topics: [
          {
            id: 'top_acad_dm_1',
            title: 'Propositional Logic, Equivalences & Induction',
            description: 'Truth tables, implications, quantifiers, contradiction, and mathematical induction.',
            subtopics: [
              'Logical connectives & De Morgan’s laws',
              'Tautologies & rules of inference',
              'Predicate quantifiers',
              'Mathematical & strong induction',
            ],
            learningObjectives: ['Construct valid direct, contradiction, and induction proofs'],
          },
          {
            id: 'top_acad_dm_2',
            title: 'Sets, Relations, Equivalence & Posets',
            description: 'Set operations, relation properties, equivalence classes, Hasse diagrams, and lattices.',
            subtopics: [
              'Set identities & Cartesian products',
              'Reflexive, symmetric, transitive relations',
              'Equivalence relations & partitions',
              'Partial orders & Hasse diagrams',
            ],
            prerequisiteTitles: ['Propositional Logic, Equivalences & Induction'],
            learningObjectives: ['Classify relations and draw Hasse diagrams for posets'],
          },
        ],
      },
      {
        id: 'unit_dm_2',
        title: 'Unit 2: Functions, Counting & Recurrences',
        order: 1,
        topics: [
          {
            id: 'top_acad_dm_3',
            title: 'Functions, Pigeonhole Principle & Combinatorics',
            description: 'Injective/surjective/bijective maps, permutations, combinations, and inclusion-exclusion.',
            subtopics: [
              'One-to-one, onto & inverse functions',
              'Pigeonhole Principle applications',
              'Permutations, combinations & binomial theorem',
              'Inclusion-Exclusion Principle',
            ],
            prerequisiteTitles: ['Sets, Relations, Equivalence & Posets'],
            learningObjectives: ['Solve counting and inclusion-exclusion problems systematically'],
          },
          {
            id: 'top_acad_dm_4',
            title: 'Recurrence Relations & Generating Functions',
            description: 'Solve linear homogeneous/non-homogeneous recurrences cleanly.',
            subtopics: [
              'Modeling recursive sequences',
              'Characteristic equation method',
              'Non-homogeneous particular solutions',
              'Generating functions basics',
            ],
            prerequisiteTitles: ['Functions, Pigeonhole Principle & Combinatorics'],
            learningObjectives: ['Find closed-form solutions for linear recurrence relations'],
          },
        ],
      },
      {
        id: 'unit_dm_3',
        title: 'Unit 3: Algebraic Structures & Graph Theory',
        order: 2,
        topics: [
          {
            id: 'top_acad_dm_5',
            title: 'Graph Theory, Euler/Hamiltonian Paths & Planar Graphs',
            description: 'Degree sum theorem, isomorphism, Euler/Hamilton circuits, coloring, and trees.',
            subtopics: [
              'Handshaking theorem & graph isomorphism',
              'Eulerian vs Hamiltonian graphs',
              'Planar graphs & Euler’s formula (V - E + F = 2)',
              'Graph coloring & chromatic number',
            ],
            prerequisiteTitles: ['Recurrence Relations & Generating Functions'],
            learningObjectives: ['Check Eulerian/planar properties and compute chromatic bounds'],
          },
          {
            id: 'top_acad_dm_6',
            title: 'Groups, Rings & Boolean Algebra Basics',
            description: 'Semigroups, monoids, subgroups, Lagrange’s theorem, and Boolean simplification.',
            subtopics: [
              'Binary operations, monoids & groups',
              'Abelian & cyclic groups',
              'Subgroups & Lagrange’s theorem',
              'Boolean algebra & logic gates',
            ],
            prerequisiteTitles: ['Graph Theory, Euler/Hamiltonian Paths & Planar Graphs'],
            learningObjectives: ['Verify group axioms and apply Lagrange’s theorem to subgroup orders'],
          },
        ],
      },
    ],
  },

  // Academic 12: Web Technologies
  {
    id: 'tpl_acad_web_tech',
    title: 'Web Technologies — Academic Syllabus',
    mode: 'academic',
    subjectOrSkill: 'Web Technologies',
    skillLevel: 'Academic',
    category: 'Academic CS Core',
    description:
      'University Web Technologies syllabus: HTTP architecture, HTML5, CSS3, JavaScript DOM, XML/JSON, and server-side web apps.',
    learningGoal: 'Master client-server web protocols, semantic frontend standards, and backend session handling.',
    preferredLanguage: 'English',
    estimatedHours: 32,
    topicsCount: 6,
    stagesOrUnits: [
      {
        id: 'unit_wt_1',
        title: 'Unit 1: Web Architecture, HTML5 & CSS3',
        order: 0,
        topics: [
          {
            id: 'top_acad_wt_1',
            title: 'Internet Protocols, HTTP & Web Architecture',
            description: 'URLs, DNS resolution, HTTP request/response anatomy, and client-server model.',
            subtopics: [
              'DNS, URL structure & HTTP methods',
              'HTTP headers, cookies & status codes',
              'Client-server & 3-tier web architecture',
              'Web browsers & rendering engines',
            ],
            learningObjectives: ['Trace a full HTTP request/response lifecycle'],
          },
          {
            id: 'top_acad_wt_2',
            title: 'HTML5 Semantic Markup & CSS3 Styling',
            description: 'Document structure, forms, box model, selectors, Flexbox, and media queries.',
            subtopics: [
              'HTML5 semantic tags & forms',
              'CSS selectors & specificity',
              'Box model, positioning & Flexbox',
              'Responsive media queries',
            ],
            prerequisiteTitles: ['Internet Protocols, HTTP & Web Architecture'],
            learningObjectives: ['Build valid, responsive HTML5/CSS3 pages cleanly'],
          },
        ],
      },
      {
        id: 'unit_wt_2',
        title: 'Unit 2: JavaScript, DOM & Data Formats',
        order: 1,
        topics: [
          {
            id: 'top_acad_wt_3',
            title: 'Client-Side JavaScript, DOM & Event Handling',
            description: 'Scripting in the browser, DOM tree manipulation, events, and form validation.',
            subtopics: [
              'JavaScript syntax, functions & arrays',
              'DOM selection & node updates',
              'Event bubbling & form validation',
              'Browser storage (localStorage)',
            ],
            prerequisiteTitles: ['HTML5 Semantic Markup & CSS3 Styling'],
            learningObjectives: ['Update web page content dynamically using standard DOM APIs'],
          },
          {
            id: 'top_acad_wt_4',
            title: 'XML, JSON & Asynchronous AJAX / Fetch',
            description: 'Structured data interchange formats and background API calls without full page reloads.',
            subtopics: [
              'XML syntax, DTD & XML Schema',
              'JSON structure & parsing',
              'AJAX & modern Fetch API',
              'Handling async responses cleanly',
            ],
            prerequisiteTitles: ['Client-Side JavaScript, DOM & Event Handling'],
            learningObjectives: ['Compare XML vs JSON and fetch dynamic server data seamlessly'],
          },
        ],
      },
      {
        id: 'unit_wt_3',
        title: 'Unit 3: Server-Side Web Apps & Security',
        order: 2,
        topics: [
          {
            id: 'top_acad_wt_5',
            title: 'Server-Side Scripting, Sessions & Database Connectivity',
            description: 'Cookies vs server sessions, MVC web apps, and connecting web forms to SQL.',
            subtopics: [
              'Server-side request handling',
              'Cookies, sessions & state management',
              'MVC pattern in web apps',
              'Database queries from web backends',
            ],
            prerequisiteTitles: ['XML, JSON & Asynchronous AJAX / Fetch'],
            learningObjectives: ['Maintain user login sessions safely across stateless HTTP requests'],
          },
          {
            id: 'top_acad_wt_6',
            title: 'Web Security, REST Services & Deployment',
            description: 'CORS, HTTPS, XSS/CSRF prevention, REST API design, and web hosting.',
            subtopics: [
              'REST principles & JSON APIs',
              'Same-origin policy & CORS',
              'Preventing XSS, CSRF & SQL injection',
              'Hosting, DNS & TLS deployment',
            ],
            prerequisiteTitles: ['Server-Side Scripting, Sessions & Database Connectivity'],
            learningObjectives: ['Secure web apps against common browser and server attacks'],
          },
        ],
      },
    ],
  },

  ...ADDITIONAL_CURATED_TEMPLATES,
  COMPLETE_FULL_STACK_2026_TEMPLATE,
];
