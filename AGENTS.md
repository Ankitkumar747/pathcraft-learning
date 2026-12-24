# PathCraft Learning

This guide applies to the PathCraft Learning repository. Use it as project context for new Codex sessions. The current user request defines the task. Historical preferences below are not a backlog. Check the local checkout for changes before relying on filenames, scripts or deployment assumptions.

## Working with Ankit

- Use clear Hinglish for discussion unless asked otherwise. Keep code, identifiers, and technical documentation in the project's existing style. Give Windows PowerShell commands when explaining local steps.
- When asked a question, explain first. For a review, report findings. For a prompt, provide the prompt. Edit files when the user asks for implementation or a fix.
- Keep changes limited to the request. Preserve working code and existing patterns. Avoid unrelated refactors, formatting churn, dependency upgrades and new features.
- For UI-only work, preserve educational wording, lesson order, code examples, hints, answers, AI prompts, API contracts, grading, access control and persistence.
- Start with `git status --short --branch` and inspect relevant diffs. Ankit may have local edits from another session. Preserve them. Do not reset, discard, stash or overwrite unrelated work. Stage only requested changes when a commit is requested.
- Default to local work. Only commit, push, merge, deploy or change cloud settings when the user requests that action. A push to main can deploy both services. Do not ask twice for an action already authorized.
- Keep the project free to operate. Do not enable billing, upgrade Firebase Spark, add paid services or increase live API usage for tests. Explain any cost implications before a change that would require payment.

## Product and code map

PathCraft creates personalized skill and academic roadmaps. Learners can enter a skill or submit a syllabus, review topics and subtopics, study lessons, use resources, ask the AI Tutor, take assessments and track progress. Administrators manage users, catalogs, templates, resources and reports.

| Area | Start here |
| --- | --- |
| Web app | React, TypeScript, Vite, Tailwind and React Router. Inspect src/pages, src/components and existing layout components. |
| Server | Node and Express in server.ts with supporting modules in server/. Check request validation, quotas and authentication before changing an endpoint. |
| Lessons | server/topicContentPrompt.ts, src/utils/topicContentQuality.ts, src/utils/topicContentSerialization.ts, src/pages/TopicLearningPage.tsx and src/components/LessonFrameworkContent.tsx |
| Generation and resources | server/aiProviderService.ts, server/youtubeResourceDiscovery.ts and src/services/generatedContentCache.ts |
| Assessments | server/assessmentService.ts and the assessment routes in server.ts |
| Data and identity | Firebase Auth, Firestore, firestore.rules and storage.rules. Check actual availability before relying on Firebase Storage. |

Important data includes users, admins, roadmaps, topics, subtopics, assessments, assessmentAttempts, learningProgress, learningResources, conversations, reports, catalogTopics and roadmapTemplates. Follow existing document paths, ownership checks and cache keys. Maintain compatibility with saved lessons and roadmaps.

## Behavior to preserve

- Keep learner and admin navigation separate, including for accounts eligible for both. A learner clicking the logo should stay in the learner experience. Enforce permissions through existing backend and Rules checks.
- Keep skill and academic roadmaps distinct. A newly saved roadmap should appear in the correct list and update totals. Keep academic syllabus review editable before saving.
- Preserve prerequisites and sequential unlocking. Use the existing pass criteria and persisted progress. Do not hard-code a new threshold or unlock lessons through UI state alone.
- Keep assessment answers private before submission. Grade on the server, preserve attempt restoration, weak-concept calculation and progress updates. Avoid duplicate writes on retry.
- Retain topic-aware conversations, resource verification and reporting. Never invent verified links or generated learner progress.

## UI preferences for requested design work

- Follow current design tokens and typography. Google Sans is a preference for font work. Do not introduce a font change during unrelated tasks.
- Keep Dashboard, My Roadmaps, Create Roadmap and AI Tutor easy to reach. Avoid duplicate primary actions and repeated View all links. Distinguish recent previews from the full library.
- Use consistent back navigation, compact headings, balanced spacing and a centered reading column. Avoid nested scrollbars for the same content.
- Preserve the latest approved lesson layout. Keep global navigation separate from lesson navigation. Preserve compact progress, locked states, section navigation, focus mode and the tutor panel where present.
- Check desktop and mobile widths, keyboard access, loading, empty and error states. Verify long code blocks and tables do not cause page-wide overflow.

## AI providers and API contracts

- Gemini is primary. Groq is the fallback for eligible text requests. Existing Groq model setting is `GROQ_MODEL=openai/gpt-oss-120b`. Preserve the configured models unless asked to switch.
- Keep GEMINI_API_KEY and GROQ_API_KEY server-side. Never print secrets, commit .env, put keys in VITE_ variables or log user documents, full prompts or generated lessons. Use placeholders in .env.example.
- Use the existing provider service. Preserve provider retry limits, timeouts and application quotas. Do not start parallel provider calls or double-charge app quota for a fallback.
- Distinguish provider throttling, timeouts and temporary outages from application quotas, authentication failures, invalid input, safety refusals and content validation errors. Do not bypass application restrictions through fallback.
- PDF syllabus extraction currently depends on Gemini. Do not silently drop files or multimodal context. Missing Groq credentials must not break a working Gemini path.
- Existing AI POST routes under /api/ai/ include skill-roadmap, extract-syllabus, topic-content, topic-resources, generate-assessment and assistant. Assessment routes under /api/assessments/ include restore, progress and grade. Preserve request and response shapes.

### Troubleshooting lesson generation

For “A complete, relevant lesson could not be generated. Please retry.” trace the actual failing request. Previous investigations identified possible failure modes. Check the current files before applying any prior fix.

1. Distinguish provider failure, empty or malformed JSON, truncation, schema mismatch and failed content validation. Use safe metadata such as provider, finish reason and failedRule. Do not assume the live cause from this message alone.
2. Compare the Gemini response schema with what Groq actually receives. JSON object mode alone does not communicate required field names. Keep a single source of truth for the lesson structure.
3. Check prompt instructions against getTopicContentQualityFailure, including required lengths, counts, topic focus, language and domain-specific examples. Distinguish strict generation checks from reading saved lessons.
4. Test absent and empty optional fields such as steps and formula. Reject malformed nonempty values. Preserve required sections, correct language and code syntax, worked mathematics examples and meaningful exercises.
5. Add a regression test for the reproduced failure and a negative test. Never suppress all validation, fabricate content or add retry loops to hide errors.

## Local verification

Use the repository root containing package.json and server.ts. Check package.json for the current scripts. Use npm ci for a clean checkout when dependencies are missing. It replaces node_modules, so avoid unnecessary reinstalls.

| Command | Purpose |
| --- | --- |
| npm run dev | Start the local development entry point through tsx server.ts |
| npm run lint | TypeScript check with tsc --noEmit |
| npm run test:utilities | Utilities, provider fallback, lesson quality and related tests |
| npm run build | Vite production build |
| npm run lint:rules | Check Firestore and Storage rules |
| npm test | Utilities and Firebase emulator suites |

For lesson work, start with `npx --no-install tsx --test src/utils/topicContentQuality.test.ts server/aiProviderService.test.ts` when dependencies are installed. Use mock responses by default. Run broader checks appropriate to the change. Firebase emulator suites require local tooling including Java. Use the repository's demo project scripts, never production data for tests.

## Deployment context and reporting

The last known setup uses Vercel for the frontend and Render for the backend, both tracking main. Confirm current settings before deployment work. Local .env changes do not update Render. Keep backend secrets on Render. Do not change branch tracking, CI, hosting, Firebase rules or production data as a side effect of a local fix.

Finish with the cause or remaining uncertainty, files changed, tests passed or blocked, and any necessary local verification. Distinguish mocked tests from live provider checks and local changes from deployed changes. Keep the summary short.
