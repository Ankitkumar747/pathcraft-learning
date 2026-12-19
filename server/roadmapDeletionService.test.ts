import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { AssessmentService, type GeneratedQuestion, type GenerateQuestionsResult } from './assessmentService';
import { RoadmapDeletionError, RoadmapDeletionService } from './roadmapDeletionService';

if (!process.env.FIRESTORE_EMULATOR_HOST || !(process.env.GCLOUD_PROJECT || '').startsWith('demo-')) {
  throw new Error('Roadmap deletion tests must run against the isolated Firestore emulator.');
}

const app = initializeApp(
  { projectId: process.env.GCLOUD_PROJECT },
  `roadmap-deletion-tests-${process.pid}`,
);
const db = getFirestore(app);
const collectionsToClear = [
  'admins',
  'roadmaps',
  'topics',
  'subtopics',
  'assessmentSessions',
  'activeAssessmentSessions',
  'assessmentAttempts',
  'assessments',
  'learningResources',
  'conversations',
  'learningProgress',
  'reports',
  'roadmapTemplates',
  'aiUsageDaily',
];
let storageDeletes: string[] = [];
let failStorageDelete = false;

function createService(firestore: Firestore = db) {
  return new RoadmapDeletionService(
    firestore,
    async (storagePath) => {
      storageDeletes.push(storagePath);
      if (failStorageDelete) throw new Error('storage is temporarily unavailable');
    },
    'demo-pathcraft.appspot.com',
  );
}

async function clearCollections() {
  for (const collectionName of collectionsToClear) {
    const snapshot = await db.collection(collectionName).get();
    for (let index = 0; index < snapshot.docs.length; index += 400) {
      const batch = db.batch();
      for (const document of snapshot.docs.slice(index, index + 400)) {
        batch.delete(document.ref);
      }
      if (snapshot.docs.length > 0) await batch.commit();
    }
  }
}

function roadmap(userId: string, id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    userId,
    title: `Roadmap ${id}`,
    mode: 'academic',
    subjectOrSkill: 'Systems',
    skillLevel: 'Academic',
    totalTopics: 1,
    completedTopics: 0,
    progressPercent: 0,
    stagesOrUnits: [],
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    ...overrides,
  };
}

function validQuestions(count: number): GeneratedQuestion[] {
  return Array.from({ length: count }, (_, index) => ({
    prompt: `Question ${index + 1}`,
    questionType: 'multiple_choice',
    options: ['First', 'Second', 'Third', 'Fourth'],
    correctIndex: 0,
    explanation: 'A clear explanation.',
    conceptTag: 'Core',
  }));
}

async function seedFullRoadmap() {
  await db.collection('roadmaps').doc('roadmap1').set(
    roadmap('alice', 'roadmap1', {
      syllabusStoragePath: 'syllabi/alice/roadmap1.pdf',
    }),
  );
  await db.collection('roadmaps').doc('roadmap2').set(
    roadmap('alice', 'roadmap2', {
      totalTopics: 1,
      completedTopics: 1,
      progressPercent: 100,
    }),
  );
  await db.collection('roadmaps').doc('foreign-roadmap').set(roadmap('bob', 'foreign-roadmap'));

  await db.collection('topics').doc('topic1').set({
    id: 'topic1',
    userId: 'alice',
    roadmapId: 'roadmap1',
    status: 'unlocked',
  });
  await db.collection('topics').doc('topic2').set({
    id: 'topic2',
    userId: 'alice',
    roadmapId: 'roadmap2',
    status: 'unlocked',
  });
  await db.collection('topics').doc('foreign-topic').set({
    id: 'foreign-topic',
    userId: 'bob',
    roadmapId: 'roadmap1',
    status: 'unlocked',
  });

  await db.collection('subtopics').doc('subtopic1').set({
    userId: 'alice',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
  });
  await db.collection('subtopics').doc('foreign-subtopic').set({
    userId: 'bob',
    roadmapId: 'roadmap1',
    topicId: 'foreign-topic',
  });

  await db.collection('assessmentSessions').doc('session1').set({
    userId: 'alice',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
  });
  await db.collection('assessmentSessions').doc('legacy-session').set({
    userId: 'alice',
    topicId: 'topic1',
  });
  await db.collection('assessmentSessions').doc('foreign-session').set({
    userId: 'bob',
    roadmapId: 'roadmap1',
    topicId: 'foreign-topic',
  });
  await db.collection('activeAssessmentSessions').doc('pointer1').set({
    userId: 'alice',
    topicId: 'topic1',
    assessmentId: 'session1',
  });
  await db.collection('activeAssessmentSessions').doc('foreign-pointer').set({
    userId: 'bob',
    topicId: 'foreign-topic',
    assessmentId: 'foreign-session',
  });

  await db.collection('assessmentAttempts').doc('attempt1').set({
    userId: 'alice',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    score: 40,
  });
  await db.collection('assessmentAttempts').doc('legacy-attempt').set({
    userId: 'alice',
    topicId: 'topic1',
    score: 50,
  });
  await db.collection('assessmentAttempts').doc('foreign-attempt').set({
    userId: 'bob',
    roadmapId: 'roadmap1',
    topicId: 'foreign-topic',
    score: 0,
  });
  await db.collection('assessmentAttempts').doc('sibling-attempt').set({
    userId: 'alice',
    roadmapId: 'roadmap2',
    topicId: 'topic2',
    score: 80,
  });

  await db.collection('assessments').doc('legacy-assessment').set({
    userId: 'alice',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
  });
  await db.collection('learningResources').doc('owned-resource').set({
    userId: 'alice',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    isCatalogItem: false,
  });
  await db.collection('learningResources').doc('shared-resource').set({
    userId: 'alice',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    isCatalogItem: true,
  });
  await db.collection('learningResources').doc('foreign-resource').set({
    userId: 'bob',
    roadmapId: 'roadmap1',
    topicId: 'foreign-topic',
    isCatalogItem: false,
  });
  await db.collection('conversations').doc('conversation1').set({
    userId: 'alice',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
  });
  await db.collection('conversations').doc('foreign-conversation').set({
    userId: 'bob',
    roadmapId: 'roadmap1',
    topicId: 'foreign-topic',
  });
  await db.collection('reports').doc('report1').set({
    userId: 'alice',
    roadmapId: 'roadmap1',
  });
  await db.collection('roadmapTemplates').doc('template1').set({ id: 'template1' });
  await db.collection('aiUsageDaily').doc('quota1').set({ userId: 'alice' });
  await db.collection('learningProgress').doc('alice').set({
    id: 'alice',
    userId: 'alice',
    totalRoadmaps: 3,
    totalTopics: 3,
    completedTopics: 1,
    totalAttempts: 4,
    averageScore: 43,
    lastActivityTitle: 'Keep this activity label',
  });
}

beforeEach(async () => {
  await clearCollections();
  storageDeletes = [];
  failStorageDelete = false;
});

after(async () => {
  await clearCollections();
  await deleteApp(app);
});

test('deletion removes only roadmap-owned records and recomputes the learner summary', async () => {
  await seedFullRoadmap();

  await createService().deleteRoadmap(
    { uid: 'alice', email: 'alice@example.test', emailVerified: false },
    'roadmap1',
  );

  assert.equal((await db.collection('roadmaps').doc('roadmap1').get()).exists, false);
  assert.equal((await db.collection('topics').doc('topic1').get()).exists, false);
  assert.equal((await db.collection('subtopics').doc('subtopic1').get()).exists, false);
  assert.equal((await db.collection('assessmentSessions').doc('session1').get()).exists, false);
  assert.equal((await db.collection('assessmentSessions').doc('legacy-session').get()).exists, false);
  assert.equal((await db.collection('activeAssessmentSessions').doc('pointer1').get()).exists, false);
  assert.equal((await db.collection('assessmentAttempts').doc('attempt1').get()).exists, false);
  assert.equal((await db.collection('assessmentAttempts').doc('legacy-attempt').get()).exists, false);
  assert.equal((await db.collection('assessments').doc('legacy-assessment').get()).exists, false);
  assert.equal((await db.collection('learningResources').doc('owned-resource').get()).exists, false);
  assert.equal((await db.collection('conversations').doc('conversation1').get()).exists, false);

  for (const preserved of [
    'roadmaps/roadmap2',
    'roadmaps/foreign-roadmap',
    'topics/topic2',
    'topics/foreign-topic',
    'subtopics/foreign-subtopic',
    'assessmentSessions/foreign-session',
    'activeAssessmentSessions/foreign-pointer',
    'assessmentAttempts/foreign-attempt',
    'assessmentAttempts/sibling-attempt',
    'learningResources/shared-resource',
    'learningResources/foreign-resource',
    'conversations/foreign-conversation',
    'reports/report1',
    'roadmapTemplates/template1',
    'aiUsageDaily/quota1',
  ]) {
    const [collectionName, documentId] = preserved.split('/');
    assert.equal((await db.collection(collectionName).doc(documentId).get()).exists, true, preserved);
  }

  assert.deepEqual(storageDeletes, ['syllabi/alice/roadmap1.pdf']);
  const progress = (await db.collection('learningProgress').doc('alice').get()).data();
  assert.equal(progress?.totalRoadmaps, 1);
  assert.equal(progress?.totalTopics, 1);
  assert.equal(progress?.completedTopics, 1);
  assert.equal(progress?.totalAttempts, 1);
  assert.equal(progress?.averageScore, 80);
  assert.equal(progress?.lastActivityTitle, 'Keep this activity label');
});

test('unauthorized deletion is rejected and verified administrators retain server deletion access', async () => {
  await seedFullRoadmap();

  await assert.rejects(
    createService().deleteRoadmap(
      { uid: 'bob', email: 'bob@example.test', emailVerified: false },
      'roadmap1',
    ),
    (error: unknown) =>
      error instanceof RoadmapDeletionError &&
      error.status === 403 &&
      error.code === 'ROADMAP_DELETE_FORBIDDEN',
  );
  assert.equal((await db.collection('roadmaps').doc('roadmap1').get()).exists, true);

  await db.collection('admins').doc('admin1').set({ uid: 'admin1' });
  await createService().deleteRoadmap(
    { uid: 'admin1', email: 'admin@example.test', emailVerified: true },
    'roadmap1',
  );
  assert.equal((await db.collection('roadmaps').doc('roadmap1').get()).exists, false);
});

test('partial cleanup remains marked and a retry safely finishes the deletion', async () => {
  await seedFullRoadmap();
  failStorageDelete = true;
  const service = createService();
  const requester = { uid: 'alice', email: 'alice@example.test', emailVerified: false };

  await assert.rejects(
    service.deleteRoadmap(requester, 'roadmap1'),
    (error: unknown) =>
      error instanceof RoadmapDeletionError &&
      error.status === 503 &&
      error.code === 'ROADMAP_DELETE_INCOMPLETE',
  );
  const pendingRoadmap = await db.collection('roadmaps').doc('roadmap1').get();
  assert.equal(pendingRoadmap.data()?.deletionStatus, 'cleanup_pending');
  assert.equal((await db.collection('topics').doc('topic1').get()).exists, false);

  failStorageDelete = false;
  await service.deleteRoadmap(requester, 'roadmap1');
  assert.equal((await db.collection('roadmaps').doc('roadmap1').get()).exists, false);
  assert.deepEqual(storageDeletes, [
    'syllabi/alice/roadmap1.pdf',
    'syllabi/alice/roadmap1.pdf',
  ]);
  await service.deleteRoadmap(requester, 'roadmap1');
});

test('deletion removes an owned legacy Storage object without using its bearer token', async () => {
  const legacyPath = 'syllabi/alice/1700000000000_course.pdf';
  const legacyUrl =
    `https://firebasestorage.googleapis.com/v0/b/demo-pathcraft.appspot.com/o/${encodeURIComponent(legacyPath)}` +
    '?alt=media&token=legacy-bearer-token';
  await db.collection('roadmaps').doc('roadmap1').set(
    roadmap('alice', 'roadmap1', { syllabusStorageUrl: legacyUrl }),
  );

  await createService().deleteRoadmap(
    { uid: 'alice', email: 'alice@example.test', emailVerified: false },
    'roadmap1',
  );

  assert.deepEqual(storageDeletes, [legacyPath]);
  assert.equal((await db.collection('roadmaps').doc('roadmap1').get()).exists, false);
});

test('cleanup paginates large dependent collections without a 500-write batch', async () => {
  await db.collection('roadmaps').doc('roadmap1').set(roadmap('alice', 'roadmap1'));
  const batch = db.batch();
  for (let index = 0; index < 405; index += 1) {
    batch.set(db.collection('learningResources').doc(`resource${index}`), {
      userId: 'alice',
      roadmapId: 'roadmap1',
      topicId: 'legacy-topic',
      isCatalogItem: false,
    });
  }
  await batch.commit();

  await createService().deleteRoadmap(
    { uid: 'alice', email: 'alice@example.test', emailVerified: false },
    'roadmap1',
  );

  const remaining = await db
    .collection('learningResources')
    .where('roadmapId', '==', 'roadmap1')
    .get();
  assert.equal(remaining.size, 0);
});

test('a topic generation already in flight cannot create a session after deletion starts', async () => {
  await db.collection('roadmaps').doc('roadmap1').set(roadmap('alice', 'roadmap1'));
  await db.collection('topics').doc('topic1').set({
    id: 'topic1',
    userId: 'alice',
    roadmapId: 'roadmap1',
    title: 'Topic 1',
    status: 'unlocked',
    subtopics: ['Lesson 1'],
    prerequisites: [],
    learningObjectives: ['Understand the test'],
    passingScore: 70,
    bestScore: 0,
    attemptsCount: 0,
  });
  await db.collection('subtopics').doc('subtopic1').set({
    id: 'subtopic1',
    userId: 'alice',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    orderIndex: 0,
    title: 'Lesson 1',
    status: 'completed',
  });

  let releaseGeneration: () => void = () => {};
  let notifyGenerationStarted: () => void = () => {};
  const generationStarted = new Promise<void>((resolve) => {
    notifyGenerationStarted = resolve;
  });
  const generationGate = new Promise<void>((resolve) => {
    releaseGeneration = resolve;
  });
  const assessmentService = new AssessmentService(db, async ({ questionCount }): Promise<GenerateQuestionsResult> => {
    notifyGenerationStarted();
    await generationGate;
    return { questions: validQuestions(questionCount), attempts: 1 };
  });
  const startPromise = assessmentService.startAssessment('alice', 'topic1');
  await generationStarted;

  await createService().deleteRoadmap(
    { uid: 'alice', email: 'alice@example.test', emailVerified: false },
    'roadmap1',
  );
  releaseGeneration();

  await assert.rejects(startPromise);
  assert.equal((await db.collection('assessmentSessions').get()).size, 0);
  assert.equal((await db.collection('activeAssessmentSessions').get()).size, 0);
});

test('grading racing with deletion cannot leave assessment state behind', async () => {
  await db.collection('roadmaps').doc('roadmap1').set(roadmap('alice', 'roadmap1'));
  await db.collection('topics').doc('topic1').set({
    id: 'topic1',
    userId: 'alice',
    roadmapId: 'roadmap1',
    title: 'Topic 1',
    status: 'unlocked',
    subtopics: ['Lesson 1'],
    prerequisites: [],
    learningObjectives: ['Understand the test'],
    passingScore: 70,
    bestScore: 0,
    attemptsCount: 0,
  });
  await db.collection('subtopics').doc('subtopic1').set({
    id: 'subtopic1',
    userId: 'alice',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    orderIndex: 0,
    title: 'Lesson 1',
    status: 'completed',
  });
  const assessmentService = new AssessmentService(db, async ({ questionCount }): Promise<GenerateQuestionsResult> =>
    ({ questions: validQuestions(questionCount), attempts: 1 }),
  );
  const { session } = await assessmentService.startAssessment('alice', 'topic1');
  const answers = Object.fromEntries(session.questions.map((question) => [question.id, 0]));

  const [, deletionResult] = await Promise.allSettled([
    assessmentService.gradeAssessment('alice', session.assessmentId, answers),
    createService().deleteRoadmap(
      { uid: 'alice', email: 'alice@example.test', emailVerified: false },
      'roadmap1',
    ),
  ]);

  assert.equal(deletionResult.status, 'fulfilled');
  assert.equal((await db.collection('roadmaps').doc('roadmap1').get()).exists, false);
  assert.equal((await db.collection('assessmentAttempts').get()).size, 0);
  assert.equal((await db.collection('assessmentSessions').get()).size, 0);
  assert.equal((await db.collection('activeAssessmentSessions').get()).size, 0);
});
