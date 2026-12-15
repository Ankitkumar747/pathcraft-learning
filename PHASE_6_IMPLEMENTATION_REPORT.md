# Phase 6 - AI Tutor & Profile UI/UX Implementation Report

## Implementation Summary
Redesigned the dedicated AI Tutor as a full chat workspace, integrated the Tutor into the contextual learning panel, and refreshed the Profile experience. Existing AI behavior, authorization, conversation data shape, and learning rules remain in use.

## Files Created and Modified
- `src/components/AIAssistantWidget.tsx` - shared Tutor workspace, contextual panel, owner-scoped conversation history, context selection, and conversation actions.
- `src/components/AssistantMessageContent.tsx` - safe React-based rendering for assistant Markdown-style content.
- `src/components/TutorMessageList.tsx` - shared message list, copy actions, and scroll behavior.
- `src/layouts/DashboardLayout.tsx` - contextual Tutor panel integration and full-height Tutor workspace layout.
- `src/pages/AssistantPage.tsx` - dedicated Tutor workspace entry point.
- `src/pages/ProfilePage.tsx` - redesigned profile form, save/discard behavior, and unsaved-change protection.
- `src/services/firestoreService.ts` - owner-filtered conversation history and creation with the existing conversation document shape.
- `src/index.css` - Tutor workspace, history, contextual panel, and responsive layout styles.

## Tutor Experience
- Reuses the existing AI request and conversation persistence flow.
- Shows the signed-in user's conversations, supports history search and new conversations, and keeps unresolved historical conversations readable without attaching them to a different topic.
- Uses the existing topic and roadmap data for context selection; locked topics are excluded.
- Reuses `LessonCodeBlock` for code output. Assistant text is rendered as React elements rather than injected HTML, and external links are limited to HTTP(S).
- The contextual Tutor replaces the learning navigation panel while open. Its mounted state preserves drafts and messages when closed; hidden contextual mode does not load or create a conversation.
- The Tutor widget remains suppressed on assessment routes.

## Profile Experience
- Refreshes the profile layout and account preferences while retaining the existing profile data and save service.
- Adds discard confirmation for navigation with unsaved edits and browser unload protection.
- Falls back to initials when the profile image is unavailable.

## Compatibility and Data Boundaries
- No Firestore schema, Security Rules, backend API, prompt, auth, assessment restrictions, or learning progression logic were changed.
- Conversation history queries are scoped to the authenticated user's ID.
- New conversations use the existing conversation fields.

## Tests Performed
- `npm run lint` - passed.
- `npm run build` - passed.
- `git diff --check` - passed.
- Authenticated browser layout and interaction checks were performed at desktop and mobile viewport sizes. Checks included responsive history access, profile unsaved-change confirmation, Tutor open/close panel behavior, article scroll preservation, and safe rendering of existing assistant content.
- Profile discard was tested without saving changes. AI send, new-conversation creation, and profile writes were not exercised against live services.
- No test script is defined in `package.json`.

## Known Limitations
- Live AI requests and Firestore writes were deliberately not triggered during verification.
- Some existing conversation records reference topics or roadmaps that are no longer available; these remain readable but cannot be resumed with a mismatched learning context.
- The production build reports existing Vite configuration and large-chunk warnings; the build succeeds.
