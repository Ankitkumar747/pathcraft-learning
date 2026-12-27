/**
 * Payload-First Security TDD Spec Runner for PathCraft Learning
 * Verifies that all "Dirty Dozen" adversarial payloads are rejected by firestore.rules.
 */
import assert from 'node:assert/strict';
import { resourceDocument } from './src/services/resourcePersistencePolicy';
import { serializeTopicContentForFirestore, deserializeTopicContentFromFirestore } from './src/utils/topicContentSerialization';
import { TOPIC_CONTENT_VERSION } from './src/constants/studyContent';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

if (!process.env.FIRESTORE_EMULATOR_HOST || !(process.env.GCLOUD_PROJECT || '').startsWith('demo-')) {
  throw new Error('Firestore Rules tests must run in the demo-project Firestore emulator.');
}

const PROJECT_ID = process.env.GCLOUD_PROJECT!;
const testEnv: Promise<RulesTestEnvironment> = initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: {
    host: process.env.FIRESTORE_EMULATOR_HOST.split(':')[0],
    port: Number(process.env.FIRESTORE_EMULATOR_HOST.split(':')[1]),
    rules: readFileSync(fileURLToPath(new URL('./firestore.rules', import.meta.url)), 'utf8'),
  },
});

const testTimestamp = new Date();

function validRoadmap() {
  return {
    id: 'roadmap1',
    userId: 'student1',
    title: 'Test Roadmap',
    mode: 'skill',
    subjectOrSkill: 'Testing',
    skillLevel: 'Beginner',
    totalTopics: 1,
    completedTopics: 0,
    progressPercent: 0,
    stagesOrUnits: [{ id: 'stage1', title: 'Stage 1', order: 0 }],
    createdAt: testTimestamp,
    updatedAt: testTimestamp,
  };
}

function validUserProfile(uid = 'student1') {
  return {
    uid,
    displayName: 'Test Learner',
    email: `${uid}@example.test`,
    createdAt: testTimestamp,
    updatedAt: testTimestamp,
  };
}

function validTopic(status: 'locked' | 'unlocked' | 'completed' | 'skipped' = 'unlocked') {
  return {
    id: 'topic1',
    userId: 'student1',
    roadmapId: 'roadmap1',
    stageOrUnitId: 'stage1',
    stageOrUnitTitle: 'Stage 1',
    orderIndex: 0,
    title: 'Topic 1',
    subtopics: ['Subtopic 1'],
    prerequisites: [],
    prerequisiteTitles: [],
    isPrerequisiteBridge: false,
    learningObjectives: ['Understand the test'],
    status,
    passingScore: 70,
    bestScore: 0,
    attemptsCount: 0,
    contentCached: false,
    createdAt: testTimestamp,
    updatedAt: testTimestamp,
  };
}

function validConversation() {
  return {
    id: 'conversation1',
    userId: 'student1',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    topicTitle: 'Topic 1',
    messages: [],
    createdAt: testTimestamp,
    updatedAt: testTimestamp,
  };
}

function validLearningProgress(uid = 'student1') {
  return {
    id: uid,
    userId: uid,
    totalRoadmaps: 1,
    totalTopics: 1,
    completedTopics: 0,
    totalAttempts: 0,
    averageScore: 0,
    updatedAt: testTimestamp,
  };
}

function validStudyPlanner(uid = 'student1') {
  return {
    userId: uid,
    preferences: {
      availableDays: [],
      studyHoursPerDay: 1,
      preferredTimeSlots: [],
      sessionDuration: 30,
      roadmapPriorities: {},
      breakDuration: 5,
      startDate: '2026-12-21',
      selectedRoadmaps: [],
      timeSlotStarts: [],
      timeSlotEnds: [],
    },
    sessions: [],
    weekStartDate: '2026-12-21',
    createdAt: testTimestamp,
    updatedAt: testTimestamp,
  };
}

before(async () => {
  await testEnv;
});

after(async () => {
  await (await testEnv).cleanup();
});

beforeEach(async () => {
  await (await testEnv).clearFirestore();
});

test('authenticated owners can access private records without a verified email', async () => {
  const env = await testEnv;
  const pending = env.authenticatedContext('student1', { email_verified: false }).firestore();
  const missingClaim = env.authenticatedContext('student1').firestore();
  const other = env.authenticatedContext('student2', { email_verified: false }).firestore();
  await assertSucceeds(pending.doc('users/student1').get());
  await assertSucceeds(pending.doc('studyPlanners/student1').get());
  await assertSucceeds(pending.collection('roadmaps').where('userId', '==', 'student1').get());
  await assertSucceeds(pending.collection('topics').where('userId', '==', 'student1').get());
  await assertSucceeds(pending.collection('subtopics').where('userId', '==', 'student1').get());
  await assertSucceeds(pending.collection('assessmentAttempts').where('userId', '==', 'student1').get());
  await assertSucceeds(pending.doc('learningProgress/student1').get());
  await assertSucceeds(pending.doc('learningProgress/student1').set({
    ...validLearningProgress(),
    totalRoadmaps: 0,
    totalTopics: 0,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
  }));
  await assertSucceeds(pending.doc('studyPlanners/student1').set({
    ...validStudyPlanner(),
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
  }));
  await assertSucceeds(pending.doc('users/student1').set({
    ...validUserProfile(),
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
  }));
  await assertSucceeds(missingClaim.doc('studyPlanners/student1').get());
  await assertFails(other.doc('users/student1').get());
});

test('existing unverified learners can read their own dashboard data only', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    for (const uid of ['student1', 'student2']) {
      await db.doc(`users/${uid}`).set(validUserProfile(uid));
      await db.doc(`roadmaps/${uid}-roadmap`).set({
        ...validRoadmap(),
        id: `${uid}-roadmap`,
        userId: uid,
      });
      await db.doc(`topics/${uid}-topic`).set({
        ...validTopic(),
        id: `${uid}-topic`,
        userId: uid,
        roadmapId: `${uid}-roadmap`,
      });
      await db.doc(`subtopics/${uid}-subtopic`).set({
        id: `${uid}-subtopic`,
        userId: uid,
        roadmapId: `${uid}-roadmap`,
        topicId: `${uid}-topic`,
        orderIndex: 0,
        title: 'Subtopic',
        status: 'pending',
        contentCached: false,
        createdAt: testTimestamp,
        updatedAt: testTimestamp,
      });
      await db.doc(`learningProgress/${uid}`).set(validLearningProgress(uid));
      await db.doc(`studyPlanners/${uid}`).set(validStudyPlanner(uid));
    }
  });

  const learner = env.authenticatedContext('student1', { email_verified: false }).firestore();
  const otherLearner = env.authenticatedContext('student2', { email_verified: false }).firestore();

  await assertSucceeds(learner.doc('users/student1').get());
  await assertSucceeds(learner.collection('roadmaps').where('userId', '==', 'student1').get());
  await assertSucceeds(learner.collection('topics').where('userId', '==', 'student1').get());
  await assertSucceeds(learner.collection('subtopics').where('userId', '==', 'student1').get());
  await assertSucceeds(learner.doc('learningProgress/student1').get());
  await assertSucceeds(learner.doc('studyPlanners/student1').get());

  await assertFails(otherLearner.doc('users/student1').get());
  await assertFails(otherLearner.collection('roadmaps').where('userId', '==', 'student1').get());
  await assertFails(otherLearner.collection('topics').where('userId', '==', 'student1').get());
  await assertFails(otherLearner.collection('subtopics').where('userId', '==', 'student1').get());
  await assertFails(otherLearner.doc('learningProgress/student1').get());
  await assertFails(otherLearner.doc('studyPlanners/student1').get());
});

test('only owners and admins can read missing planners, create them and read saved planners', async () => {
  const env = await testEnv;
  const path = 'studyPlanners/newStudent';
  const owner = env.authenticatedContext('newStudent', { email_verified: true }).firestore().doc(path);
  const other = env.authenticatedContext('student2', { email_verified: true }).firestore().doc(path);
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('admins/verifiedAdmin').set({ uid: 'verifiedAdmin' });
  });
  const admin = env.authenticatedContext('verifiedAdmin', { email_verified: true }).firestore();
  const planner = {
    userId: 'newStudent',
    preferences: {
      availableDays: [], studyHoursPerDay: 1, preferredTimeSlots: [], sessionDuration: 30,
      roadmapPriorities: {}, breakDuration: 5, startDate: '2026-12-21', selectedRoadmaps: [],
      timeSlotStarts: [], timeSlotEnds: [],
    },
    sessions: [],
    weekStartDate: '2026-12-21',
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
  };

  assert.equal((await assertSucceeds(owner.get())).exists, false);
  await assertFails(other.get());
  await assertFails(other.set(planner));
  await assertFails(owner.set({ ...planner, userId: 'student2' }));
  await assertSucceeds(owner.set(planner));
  assert.equal((await assertSucceeds(owner.get())).data()?.userId, 'newStudent');
  await assertFails(other.get());
  await assertFails(env.unauthenticatedContext().firestore().doc(path).get());
  await assertSucceeds(admin.doc(path).get());
  await assertSucceeds(admin.doc('studyPlanners/student2').set({ ...planner, userId: 'student2' }));
});

test('topic lesson caches are private to the learner who created them', async () => {
  const env = await testEnv;
  const owner = env.authenticatedContext('student1', { email_verified: true }).firestore();
  const otherUser = env.authenticatedContext('student2', { email_verified: true }).firestore();
  const lessonPayload = {
    lesson: {
      title: 'Private lesson',
      description: 'Learner-specific lesson content.',
      learningObjectives: ['Understand private material'],
      prerequisites: ['Basic knowledge'],
      sections: [],
      commonMistakes: [],
    },
    overview: {
      introduction: 'Private overview.',
      detailedExplanation: 'Private detailed explanation.',
      importantConcepts: ['Private concept'],
    },
    whyLearn: {
      importance: 'Private importance.',
      knowledgeProvided: 'Private knowledge.',
      goalContribution: 'Private goal.',
      dependentFutureTopics: [],
    },
    realLifeApplications: {
      useCases: ['Private use case'],
      industryApplications: 'Private application.',
      projectExamples: 'Private project.',
    },
    practicalExamples: {
      isProgramming: true,
      examples: [],
    },
    studyMaterials: {
      topicNotes: 'Private study notes.',
      revisionPoints: [],
    },
    practiceExercises: [],
  };

  await assertSucceeds(
    owner.doc('generatedContentCache/gcache_topic_private').set({
      id: 'gcache_topic_private',
      kind: 'topic-content',
      scope: 'private',
      version: 'topic-content-v6',
      createdBy: 'student1',
      payload: lessonPayload,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertSucceeds(owner.doc('generatedContentCache/gcache_topic_private').get());
  await assertFails(otherUser.doc('generatedContentCache/gcache_topic_private').get());
  await assertFails(
    env.authenticatedContext('student2', { email_verified: true }).firestore()
      .doc('generatedContentCache/gcache_topic_private')
      .set({
        id: 'gcache_topic_private',
        kind: 'topic-content',
        scope: 'private',
        version: 'topic-content-v6',
        createdBy: 'student2',
        payload: lessonPayload,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      }),
  );
});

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

test('learners can read historical attempts but cannot create or change outcomes', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('assessmentAttempts/attempt1').set({ userId: 'student1', score: 80 });
  });
  const db = env.authenticatedContext('student1', { email_verified: true }).firestore();
  await assertSucceeds(db.doc('assessmentAttempts/attempt1').get());
  await assertFails(
    db.doc('assessmentAttempts/forgedAttempt').set({
      id: 'forgedAttempt',
      userId: 'student1',
      roadmapId: 'roadmap1',
      topicId: 'topic1',
      assessmentId: 'assessment1',
      score: 100,
      passed: true,
      attemptNumber: 1,
      weakConcepts: [],
      resultsSummary: [],
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(db.doc('assessmentAttempts/attempt1').update({ score: 100 }));
});

test('learners cannot create completed topics or change authoritative progression fields', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('roadmaps/roadmap1').set(validRoadmap());
    await context.firestore().doc('topics/topic1').set(validTopic());
  });
  const db = env.authenticatedContext('student1', { email_verified: true }).firestore();
  await assertFails(
    db.doc('topics/topic1').update({
      status: 'completed',
      attemptsCount: 1,
      bestScore: 100,
      passedAttemptId: 'forgedAttempt',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(
    db.doc('topics/topic1').update({
      status: 'skipped',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(
    db.doc('topics/topic2').set({
      ...validTopic('completed'),
      id: 'topic2',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(
    db.doc('topics/topic2').set({
      ...validTopic('unlocked'),
      id: 'topic2',
      orderIndex: 1,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(
    db.doc('roadmaps/roadmap1').update({
      completedTopics: 1,
      progressPercent: 100,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
});

test('owners can read skipped topics without gaining client-side status write access', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('roadmaps/roadmap1').set(validRoadmap());
    await context.firestore().doc('topics/topic1').set(validTopic('skipped'));
  });

  const owner = env.authenticatedContext('student1', { email_verified: true }).firestore();
  await assertSucceeds(owner.doc('topics/topic1').get());
  await assertSucceeds(
    owner.doc('topics/topic1').update({
      content: { overview: { introduction: 'Review this topic later.' } },
      contentCached: true,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(
    owner.doc('topics/topic1').update({
      status: 'unlocked',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
});

test('assessment sessions and legacy answer-token documents are private to the server', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await db.doc('assessmentSessions/private1').set({ userId: 'student1', answerKey: [{ correctIndex: 1 }] });
    await db.doc('activeAssessmentSessions/private1').set({ userId: 'student1' });
    await db.doc('assessments/legacy1').set({ userId: 'student1', answerToken: 'legacy-token' });
  });
  const db = env.authenticatedContext('student1', { email_verified: true }).firestore();
  await assertFails(db.doc('assessmentSessions/private1').get());
  await assertFails(db.doc('activeAssessmentSessions/private1').get());
  await assertFails(db.doc('assessments/legacy1').get());
  await assertFails(db.doc('assessmentSessions/forged1').set({ answerKey: [] }));
});

test('owners can still create the first unlocked topic', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('roadmaps/roadmap1').set(validRoadmap());
  });
  const db = env.authenticatedContext('student1', { email_verified: true }).firestore();
  const topic = validTopic();
  await assertSucceeds(
    db.doc('topics/topic1').set({
      ...topic,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
});

test('AI usage budgets and concurrency leases are server-only', async () => {
  const db = (await testEnv).authenticatedContext('student1', { email_verified: true }).firestore();
  await assertFails(db.doc('aiUsageDaily/user_2026-12-15_abc').get());
  await assertFails(db.doc('aiUsageDaily/user_2026-12-15_abc').set({ units: 1 }));
  await assertFails(db.doc('aiConcurrencyLeases/user_abc').get());
  await assertFails(db.doc('aiConcurrencyLeases/user_abc').set({ leases: {} }));
});

test('anonymous and cross-user reads are denied for private learner records', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await db.doc('users/student1').set(validUserProfile());
    await db.doc('roadmaps/roadmap1').set(validRoadmap());
    await db.doc('topics/topic1').set(validTopic());
    await db.doc('assessmentAttempts/attempt1').set({ userId: 'student1', score: 80 });
    await db.doc('conversations/conversation1').set(validConversation());
  });

  const paths = [
    'users/student1',
    'roadmaps/roadmap1',
    'topics/topic1',
    'assessmentAttempts/attempt1',
    'conversations/conversation1',
  ];
  const owner = env.authenticatedContext('student1', { email_verified: true }).firestore();
  const otherUser = env.authenticatedContext('student2', { email_verified: true }).firestore();
  const anonymous = env.unauthenticatedContext().firestore();

  for (const path of paths) {
    await assertSucceeds(owner.doc(path).get());
    await assertFails(otherUser.doc(path).get());
    await assertFails(anonymous.doc(path).get());
  }
});

test('owners can create profiles and edit preferences without changing account identity', async () => {
  const db = (await testEnv).authenticatedContext('student1', { email_verified: true }).firestore();
  const profile = db.doc('users/student1');
  await assertSucceeds(
    profile.set({
      ...validUserProfile(),
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertSucceeds(
    profile.update({
      displayName: 'Updated Learner',
      preferredLanguage: 'Hindi',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(
    profile.update({
      email: 'changed@example.test',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
});

test('conversation owners can save messages while other users remain denied', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('roadmaps/roadmap1').set(validRoadmap());
    await context.firestore().doc('topics/topic1').set(validTopic());
  });
  const owner = env.authenticatedContext('student1', { email_verified: true }).firestore();
  const conversation = owner.doc('conversations/conversation1');
  await assertSucceeds(
    conversation.set({
      ...validConversation(),
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertSucceeds(
    conversation.update({
      messages: [{ role: 'user', text: 'Help me understand this topic.' }],
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(
    env.authenticatedContext('student2', { email_verified: true }).firestore()
      .doc('conversations/conversation1')
      .get(),
  );
  await assertFails(
    env.authenticatedContext('student2', { email_verified: true }).firestore()
      .doc('conversations/conversation1')
      .update({ messages: [], updatedAt: firebase.firestore.FieldValue.serverTimestamp() }),
  );
});

test('learners can look up only their own missing deterministic Tutor conversation', async () => {
  const env = await testEnv;
  const owner = env.authenticatedContext('student1', { email_verified: true }).firestore();
  const otherUser = env.authenticatedContext('student2', { email_verified: true }).firestore();

  await assertSucceeds(owner.doc('conversations/conv_student1_topic1').get());
  await assertFails(otherUser.doc('conversations/conv_student1_topic1').get());
  await assertFails(owner.doc('conversations/conv_student2_topic1').get());
});

test('a roadmap marked for deletion rejects client updates and direct cascade bypasses', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('roadmaps/roadmap1').set({
      ...validRoadmap(),
      deletionStatus: 'cleanup_pending',
      deletionUpdatedAt: testTimestamp,
      deletionRequestedBy: 'student1',
    });
    await context.firestore().doc('topics/topic1').set(validTopic());
    await context.firestore().doc('conversations/conversation1').set(validConversation());
  });

  const owner = env.authenticatedContext('student1', { email_verified: true }).firestore();
  await assertSucceeds(owner.doc('roadmaps/roadmap1').get());
  await assertFails(
    owner.doc('roadmaps/roadmap1').update({
      title: 'Updated while deleting',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(owner.doc('roadmaps/roadmap1').delete());
  await assertFails(
    owner.doc('topics/topic1').update({
      content: { overview: { introduction: 'New content' } },
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(owner.doc('topics/topic1').delete());
  await assertFails(
    owner.doc('conversations/conversation1').update({
      messages: [{ role: 'user', text: 'Write during deletion.' }],
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
  await assertFails(
    owner.doc('topics/topic2').set({
      ...validTopic(),
      id: 'topic2',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    }),
  );
});

test('verified admin documents grant privileges but unverified records do not', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await db.doc('admins/verifiedAdmin').set({ uid: 'verifiedAdmin' });
    await db.doc('admins/unverifiedAdmin').set({ uid: 'unverifiedAdmin' });
    await db.doc('users/student1').set(validUserProfile());
    await db.doc('users/unverifiedAdmin').set(validUserProfile('unverifiedAdmin'));
  });

  const verifiedAdmin = env.authenticatedContext('verifiedAdmin', {
    email: 'admin@example.test',
    email_verified: true,
  }).firestore();
  const unverifiedAdmin = env.authenticatedContext('unverifiedAdmin', {
    email: 'admin@example.test',
    email_verified: false,
  }).firestore();

  await assertSucceeds(verifiedAdmin.doc('users/student1').get());
  await assertFails(verifiedAdmin.doc('admins/verifiedAdmin').delete());
  await assertFails(verifiedAdmin.doc('admins/student1').set({
    uid: 'student1', email: 'student1@example.test', grantedBy: 'verifiedAdmin',
    grantedAt: firebase.firestore.FieldValue.serverTimestamp(),
  }));
  await assertFails(verifiedAdmin.doc('users/student1').delete());
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('accountLocks/verifiedAdmin').set({ state: 'disabled' });
  });
  await assertFails(verifiedAdmin.doc('accountLocks/verifiedAdmin').delete());
  await assertFails(verifiedAdmin.doc('users/student1').get());
  await assertFails(verifiedAdmin.doc('studyPlanners/verifiedAdmin').get());
  await assertSucceeds(unverifiedAdmin.doc('users/unverifiedAdmin').get());
  await assertFails(unverifiedAdmin.doc('admins/unverifiedAdmin').get());
  await assertFails(unverifiedAdmin.doc('users/student1').get());
});

test('lesson persistence succeeds for the owner after an immutable cache write fails', async () => {
  const env = await testEnv;
  const owner = env.authenticatedContext('student1', { email_verified: true }).firestore();
  const other = env.authenticatedContext('student2', { email_verified: true }).firestore();
  const path = 'subtopics/topic1_sub_1';
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.doc('roadmaps/roadmap1').set(validRoadmap());
    await db.doc('topics/topic1').set(validTopic());
    await db.doc(path).set({
      id: 'topic1_sub_1', topicId: 'topic1', roadmapId: 'roadmap1', userId: 'student1',
      title: 'Variable declaration and scope', orderIndex: 1, status: 'current',
      contentCached: false, createdAt: testTimestamp, updatedAt: testTimestamp,
    });
  });
  const content = {
    lesson: { sections: [{ table: { headers: ['Name', 'Value'], rows: [['count', '3']] } }] },
    overview: {}, whyLearn: {}, realLifeApplications: {}, practicalExamples: {},
    studyMaterials: {}, practiceExercises: [],
  };
  const payload = serializeTopicContentForFirestore(content as unknown as import('./src/types/models').TopicContent);
  const cache = owner.doc('generatedContentCache/gcache_scope');
  const entry = {
    id: 'gcache_scope', kind: 'topic-content', scope: 'private', createdBy: 'student1',
    version: 'topic-content-v6', payload, createdAt: firebase.firestore.FieldValue.serverTimestamp(),
  };
  await assertSucceeds(cache.set(entry));
  await assertFails(cache.set(entry));
  const update = {
    content: { ...payload, contentVersion: TOPIC_CONTENT_VERSION }, contentCached: true,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
  };
  await assertFails(other.doc(path).update(update));
  await assertSucceeds(owner.doc(path).update(update));
  const saved = (await owner.doc(path).get({ source: 'server' })).data()!;
  assert.equal(saved.contentCached, true);
  assert.deepEqual(deserializeTopicContentFromFirestore(saved.content), {
    ...content, contentVersion: TOPIC_CONTENT_VERSION,
  });
});

test('learners can list owned and shared learning resources without crossing ownership', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const base = {
      title: 'Resource',
      resourceType: 'article',
      platform: 'Docs',
      url: 'https://example.test/resource',
      relevantTopic: 'Topic',
      description: '',
      verificationStatus: 'verified',
      createdAt: testTimestamp,
      updatedAt: testTimestamp,
    };
    await db.doc('learningResources/owned').set({
      ...base, id: 'owned', userId: 'student1', topicId: 'topic1', isCatalogItem: false,
    });
    await db.doc('learningResources/legacy-owned').set({
      ...base, id: 'legacy-owned', userId: 'student1', topicId: 'topic1',
    });
    await db.doc('learningResources/shared').set({
      ...base, id: 'shared', userId: 'admin1', topicId: 'topic1', isCatalogItem: true,
    });
    await db.doc('learningResources/other-user').set({
      ...base, id: 'other-user', userId: 'student2', topicId: 'topic1', isCatalogItem: false,
    });
  });

  const learner = env.authenticatedContext('student1', { email_verified: false }).firestore();
  await assertSucceeds(
    learner.collection('learningResources').where('userId', '==', 'student1').get(),
  );
  await assertSucceeds(
    learner.collection('learningResources').where('isCatalogItem', '==', true).get(),
  );
  await assertFails(
    learner.collection('learningResources').where('userId', '==', 'student2').get(),
  );
});

test('YouTube metadata stays out of restricted learning resource documents', async () => {
  const env = await testEnv;
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().doc('roadmaps/roadmap1').set(validRoadmap());
  });
  const db = env.authenticatedContext('student1', { email_verified: true }).firestore();
  const ref = db.doc('learningResources/res_video');
  const video = {
    id: 'res_video', userId: 'student1', roadmapId: 'roadmap1', topicId: 'topic1', subtopicId: 'sub1',
    title: 'Variable scope', resourceType: 'youtube' as const, platform: 'YouTube',
    url: 'https://www.youtube.com/watch?v=AbCd1234567', relevantTopic: 'Scope',
    description: 'C# scope', verificationStatus: 'verified' as const, isCatalogItem: false,
    thumbnailUrl: 'https://example.test/image', verificationDetail: 'reachable', viewCount: 15,
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
  };
  await assertFails(ref.set(video));
  await assertSucceeds(ref.set(resourceDocument(video)));
  assert.equal((await ref.get()).data()?.url, video.url);
});
