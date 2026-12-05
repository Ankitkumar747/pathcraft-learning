/**
 * Payload-First Security TDD Spec Runner for PathCraft Learning
 * Verifies that all "Dirty Dozen" adversarial payloads are rejected by firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list';
  payload: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on User Profile',
    collection: 'users/student1',
    operation: 'create',
    payload: { uid: 'student1', displayName: 'Alice', email: 'a@example.com', isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Self-Admin Escalation',
    collection: 'admins/student1',
    operation: 'create',
    payload: { uid: 'student1', email: 'a@example.com', grantedBy: 'student1' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-User Roadmap Creation',
    collection: 'roadmaps/rm1',
    operation: 'create',
    payload: { id: 'rm1', userId: 'victim_uid', title: 'Hijack', mode: 'skill' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Pre-Completed Roadmap Bypass',
    collection: 'roadmaps/rm1',
    operation: 'create',
    payload: { id: 'rm1', userId: 'student1', completedTopics: 5, progressPercent: 100 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Direct Topic Completion Bypass',
    collection: 'topics/t1',
    operation: 'update',
    payload: { status: 'completed' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Failed Assessment Completion Bypass',
    collection: 'topics/t1',
    operation: 'update',
    payload: { status: 'completed', passedAttemptId: 'failedAttempt1' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Prerequisite Skip Attack',
    collection: 'topics/t2',
    operation: 'update',
    payload: { status: 'unlocked' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphan Topic Creation',
    collection: 'topics/t1',
    operation: 'create',
    payload: { id: 't1', userId: 'student1', roadmapId: 'non_existent_rm' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Attempt Tampering',
    collection: 'assessmentAttempts/att1',
    operation: 'update',
    payload: { passed: true, score: 100 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'PII Cross-User Scraping',
    collection: 'users/victim_uid',
    operation: 'get',
    payload: {},
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'ID Poisoning',
    collection: 'roadmaps/' + 'x'.repeat(200),
    operation: 'create',
    payload: { id: 'x'.repeat(200), userId: 'student1' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client Timestamp Forgery',
    collection: 'roadmaps/rm1',
    operation: 'create',
    payload: { id: 'rm1', userId: 'student1', createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Malformed Shared Generated Cache Entry',
    collection: 'generatedContentCache/gcache_1',
    operation: 'create',
    payload: { id: 'gcache_1', kind: 'topic-content', scope: 'shared', payload: 'unvalidated content' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Private Cache Entry Without Owner',
    collection: 'generatedContentCache/gcache_2',
    operation: 'create',
    payload: { id: 'gcache_2', kind: 'syllabus-extraction', scope: 'private', payload: {} },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Generated Cache Enumeration',
    collection: 'generatedContentCache',
    operation: 'list',
    payload: {},
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
