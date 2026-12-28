import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import {
  AssessmentService,
  AssessmentServiceError,
  type GeneratedQuestion,
  type GenerateQuestionsResult,
} from './assessmentService';

if (!process.env.FIRESTORE_EMULATOR_HOST || !(process.env.GCLOUD_PROJECT || '').startsWith('demo-')) {
  throw new Error('Assessment tests must run in the demo-project Firestore emulator.');
}

const PROJECT_ID = process.env.GCLOUD_PROJECT!;
const app = initializeApp({ projectId: PROJECT_ID }, `assessment-tests-${process.pid}`);
const db = getFirestore(app);
let generationCalls = 0;

function makeQuestions(count: number): GeneratedQuestion[] {
  return Array.from({ length: count }, (_, index) => ({
    prompt: `Question ${index + 1}`,
    questionType: 'multiple_choice',
    options: ['First', 'Second', 'Third', 'Fourth'],
    correctIndex: index % 4,
    explanation: `Explanation ${index + 1}`,
    conceptTag: `Concept ${index + 1}`,
  }));
}

const service = new AssessmentService(db, async ({ questionCount }): Promise<GenerateQuestionsResult> => {
  generationCalls += 1;
  return { questions: makeQuestions(questionCount), attempts: 1 };
});

async function clearTestCollections(): Promise<void> {
  for (const name of [
    'roadmaps',
    'topics',
    'subtopics',
    'assessmentSessions',
    'activeAssessmentSessions',
    'assessmentAttempts',
  ]) {
    const snapshot = await db.collection(name).get();
    for (let index = 0; index < snapshot.docs.length; index += 400) {
      const batch = db.batch();
      snapshot.docs.slice(index, index + 400).forEach((document) => batch.delete(document.ref));
      await batch.commit();
    }
  }
}

async function seedRoadmap(
  topics: Array<{
    id: string;
    status: 'locked' | 'unlocked' | 'completed' | 'skipped';
    prerequisites?: string[];
    subtopics?: string[];
    isPrerequisiteBridge?: boolean;
  }>,
  mode: 'skill' | 'academic' = 'skill',
): Promise<void> {
  const timestamp = Timestamp.now();
  await db.collection('roadmaps').doc('roadmap1').set({
    id: 'roadmap1',
    userId: 'student1',
    title: 'Test Roadmap',
    mode,
    totalTopics: topics.length,
    completedTopics: 0,
    progressPercent: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  const batch = db.batch();
  for (const [orderIndex, item] of topics.entries()) {
    const topic = {
      id: item.id,
      userId: 'student1',
      roadmapId: 'roadmap1',
      stageOrUnitId: 'stage1',
      stageOrUnitTitle: 'Stage 1',
      orderIndex,
      title: item.id,
      subtopics: item.subtopics ?? (item.id === 'topic1' ? ['Lesson 1'] : []),
      prerequisites: item.prerequisites ?? [],
      isPrerequisiteBridge: item.isPrerequisiteBridge ?? false,
      learningObjectives: ['Understand the test'],
      status: item.status,
      passingScore: item.id === 'topic1' ? 80 : 70,
      bestScore: 0,
      attemptsCount: 0,
      contentCached: false,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    batch.set(db.collection('topics').doc(item.id), topic);
  }
  await batch.commit();
  await db.collection('subtopics').doc('subtopic1').set({
    id: 'subtopic1',
    userId: 'student1',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    orderIndex: 0,
    title: 'Lesson 1',
    status: 'completed',
    contentCached: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}

before(async () => {
  await clearTestCollections();
});

beforeEach(async () => {
  generationCalls = 0;
  await clearTestCollections();
});

after(async () => {
  await clearTestCollections();
  await deleteApp(app);
});

test('keeps answer keys private and grades, progresses, and retries atomically', async () => {
  await seedRoadmap([
    { id: 'topic1', status: 'unlocked' },
    { id: 'topic2', status: 'locked', prerequisites: ['topic1'] },
  ]);

  const { session } = await service.startAssessment('student1', 'topic1', 5);
  assert.equal(session.passingScore, 80);
  assert.equal(session.questions.length, 5);
  assert.ok(session.questions.every((question) => !('correctIndex' in question) && !('explanation' in question)));
  assert.deepEqual(session.answers, {});

  const privateSession = await db.collection('assessmentSessions').doc(session.assessmentId).get();
  assert.ok(privateSession.data()?.answerKey);

  const answerKey = privateSession.data()?.answerKey as GeneratedQuestion[];
  const answers = Object.fromEntries(
    answerKey.map((question, index) => [
      `q_${index + 1}`,
      index === answerKey.length - 1 ? (question.correctIndex + 1) % 4 : question.correctIndex,
    ]),
  );
  await service.saveProgress('student1', session.assessmentId, { q_1: answers.q_1, q_2: answers.q_2 });
  const restored = await service.restoreAssessment('student1', 'topic1');
  assert.deepEqual(restored?.answers, { q_1: answers.q_1, q_2: answers.q_2 });
  assert.equal(generationCalls, 1);

  const grade = await service.gradeAssessment('student1', session.assessmentId, answers);
  assert.equal(grade.score, 80);
  assert.equal(grade.passed, true);
  assert.deepEqual(grade.unlockedTopicTitles, ['topic2']);
  assert.equal(grade.attemptId, session.assessmentId);

  const [topic, nextTopic, roadmap, attempt, gradedSession] = await Promise.all([
    db.collection('topics').doc('topic1').get(),
    db.collection('topics').doc('topic2').get(),
    db.collection('roadmaps').doc('roadmap1').get(),
    db.collection('assessmentAttempts').doc(session.assessmentId).get(),
    db.collection('assessmentSessions').doc(session.assessmentId).get(),
  ]);
  assert.equal(topic.data()?.status, 'completed');
  assert.equal(topic.data()?.attemptsCount, 1);
  assert.equal(nextTopic.data()?.status, 'unlocked');
  assert.equal(roadmap.data()?.completedTopics, 1);
  assert.equal(roadmap.data()?.progressPercent, 50);
  assert.equal(attempt.data()?.passed, true);
  assert.equal(gradedSession.data()?.answerKey, undefined);

  const retriedGrade = await service.gradeAssessment(
    'student1',
    session.assessmentId,
    Object.fromEntries(Object.entries(answers).reverse()),
  );
  assert.deepEqual(retriedGrade, grade);
  assert.equal((await db.collection('assessmentAttempts').get()).size, 1);
});

test('rejects invalid answers without recording an attempt', async () => {
  await seedRoadmap([{ id: 'topic1', status: 'unlocked' }]);
  const { session } = await service.startAssessment('student1', 'topic1', 5);

  await assert.rejects(
    service.gradeAssessment('student1', session.assessmentId, { q_1: 4 }),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 400,
  );
  await assert.rejects(
    service.saveProgress('student1', session.assessmentId, { q_1: 4 }),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 400,
  );
  assert.equal((await db.collection('assessmentAttempts').get()).size, 0);

  await assert.rejects(
    service.restoreAssessment('anotherUser', 'topic1'),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 403,
  );
});

test('grades unanswered questions as zero using the full assessment total', async () => {
  await seedRoadmap([
    { id: 'topic1', status: 'unlocked' },
    { id: 'topic2', status: 'locked', prerequisites: ['topic1'] },
  ]);
  const { session } = await service.startAssessment('student1', 'topic1', 5);
  const privateSession = await db.collection('assessmentSessions').doc(session.assessmentId).get();
  const answerKey = privateSession.data()?.answerKey as GeneratedQuestion[];
  const answers = { q_1: answerKey[0].correctIndex };

  await service.saveProgress('student1', session.assessmentId, answers);
  const grade = await service.gradeAssessment('student1', session.assessmentId, answers);

  assert.equal(grade.correctCount, 1);
  assert.equal(grade.totalQuestions, 5);
  assert.equal(grade.score, 20);
  assert.equal(grade.passed, false);
  assert.equal(grade.resultsSummary[0].selectedText, answerKey[0].options[answerKey[0].correctIndex]);
  assert.ok(grade.resultsSummary.slice(1).every((result) => result.selectedText === 'Not answered'));
  assert.deepEqual(grade.unlockedTopicTitles, []);
  assert.equal((await db.collection('topics').doc('topic1').get()).data()?.status, 'unlocked');
  assert.equal((await db.collection('topics').doc('topic2').get()).data()?.status, 'locked');
  assert.equal((await db.collection('assessmentAttempts').get()).size, 1);
});

test('allows an all-unanswered test to submit with zero percent', async () => {
  await seedRoadmap([{ id: 'topic1', status: 'unlocked' }]);
  const { session } = await service.startAssessment('student1', 'topic1', 5);

  const grade = await service.gradeAssessment('student1', session.assessmentId, {});

  assert.equal(grade.correctCount, 0);
  assert.equal(grade.totalQuestions, 5);
  assert.equal(grade.score, 0);
  assert.equal(grade.passed, false);
  assert.ok(grade.resultsSummary.every((result) => result.selectedText === 'Not answered'));
  assert.equal((await db.collection('assessmentAttempts').get()).size, 1);
});

test('ends an assessment without grading or unlocking and permits a fresh session', async () => {
  await seedRoadmap([
    { id: 'topic1', status: 'unlocked' },
    { id: 'topic2', status: 'locked', prerequisites: ['topic1'] },
  ]);
  const { session } = await service.startAssessment('student1', 'topic1', 5);
  await service.saveProgress('student1', session.assessmentId, { q_1: 0 });

  await service.endAssessment('student1', session.assessmentId);

  const ended = await db.collection('assessmentSessions').doc(session.assessmentId).get();
  assert.equal(ended.data()?.status, 'abandoned');
  assert.equal(ended.data()?.answerKey, undefined);
  assert.equal(ended.data()?.draftAnswers, undefined);
  assert.equal((await service.restoreAssessment('student1', 'topic1')), null);
  assert.equal((await db.collection('activeAssessmentSessions').get()).size, 0);
  assert.equal((await db.collection('assessmentAttempts').get()).size, 0);
  assert.equal((await db.collection('topics').doc('topic1').get()).data()?.status, 'unlocked');
  assert.equal((await db.collection('topics').doc('topic2').get()).data()?.status, 'locked');

  const fresh = await service.startAssessment('student1', 'topic1', 5);
  assert.notEqual(fresh.session.assessmentId, session.assessmentId);
  assert.equal(generationCalls, 2);
});

test('persists distinct exam violations and server-gates automatic grading at the third strike', async () => {
  await seedRoadmap([{ id: 'topic1', status: 'unlocked' }]);
  const { session } = await service.startAssessment('student1', 'topic1', 5);
  const privateSession = await db.collection('assessmentSessions').doc(session.assessmentId).get();
  const answerKey = privateSession.data()?.answerKey as GeneratedQuestion[];
  const savedAnswers = { q_1: answerKey[0].correctIndex };
  await service.saveProgress('student1', session.assessmentId, savedAnswers);

  const first = await service.recordViolation('student1', session.assessmentId, 'incident_01');
  const duplicate = await service.recordViolation('student1', session.assessmentId, 'incident_01');
  assert.equal(first.violationCount, 1);
  assert.equal(first.duplicate, false);
  assert.equal(duplicate.violationCount, 1);
  assert.equal(duplicate.duplicate, true);
  assert.equal((await service.restoreAssessment('student1', 'topic1'))?.violationCount, 1);

  await assert.rejects(
    service.gradeAssessment('student1', session.assessmentId, {}, true),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );
  assert.equal((await db.collection('assessmentAttempts').get()).size, 0);
  await service.recordViolation('student1', session.assessmentId, 'incident_02');
  const third = await service.recordViolation('student1', session.assessmentId, 'incident_03');
  assert.equal(third.violationCount, 3);
  assert.equal(third.shouldAutoSubmit, true);
  assert.equal(
    (await service.recordViolation('student1', session.assessmentId, 'incident_04')).violationCount,
    3,
  );
  assert.equal((await service.restoreAssessment('student1', 'topic1'))?.violationCount, 3);
  await assert.rejects(
    service.gradeAssessment('student1', session.assessmentId, savedAnswers),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );

  const grade = await service.gradeAssessment('student1', session.assessmentId, {}, true);
  assert.equal(grade.correctCount, 1);
  assert.equal(grade.totalQuestions, 5);
  assert.equal(grade.resultsSummary[0].selectedText, answerKey[0].options[answerKey[0].correctIndex]);
  assert.ok(grade.resultsSummary.slice(1).every((result) => result.selectedText === 'Not answered'));
  assert.deepEqual(
    await service.gradeAssessment('student1', session.assessmentId, savedAnswers, true),
    grade,
  );
  assert.equal((await db.collection('assessmentAttempts').get()).size, 1);
});

test('assessment generation, progress, restoration, and grading stop once roadmap cleanup begins', async () => {
  await seedRoadmap([{ id: 'topic1', status: 'unlocked' }]);
  const { session } = await service.startAssessment('student1', 'topic1', 5);
  const answers = Object.fromEntries(session.questions.map((_, index) => [`q_${index + 1}`, 0]));
  await db.collection('roadmaps').doc('roadmap1').update({ deletionStatus: 'deleting' });

  await assert.rejects(
    service.startAssessment('student1', 'topic1'),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );
  await assert.rejects(
    service.restoreAssessment('student1', 'topic1'),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );
  await assert.rejects(
    service.saveProgress('student1', session.assessmentId, { q_1: 0 }),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );
  await assert.rejects(
    service.gradeAssessment('student1', session.assessmentId, answers),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );
  assert.equal((await db.collection('assessmentAttempts').get()).size, 0);
});

test('checks every supported prerequisite and rejects cycles and missing references', async () => {
  const prerequisiteIds = Array.from({ length: 10 }, (_, index) => `prerequisite${index}`);
  await seedRoadmap([
    ...prerequisiteIds.map((id, index) => ({
      id,
      status: index === 9 ? ('locked' as const) : ('completed' as const),
      subtopics: [],
    })),
    { id: 'topic1', status: 'unlocked', prerequisites: prerequisiteIds },
  ]);

  await assert.rejects(
    service.startAssessment('student1', 'topic1'),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );
  assert.equal(generationCalls, 0);

  await db.collection('topics').doc('topic1').update({ prerequisites: ['missingTopic'] });
  await assert.rejects(
    service.startAssessment('student1', 'topic1'),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );
  assert.equal(generationCalls, 0);
});

test('rejects cyclic prerequisites even when the requested topic is unlocked', async () => {
  await seedRoadmap([
    { id: 'topic1', status: 'unlocked', prerequisites: ['topic2'] },
    { id: 'topic2', status: 'completed', prerequisites: ['topic1'], subtopics: [] },
  ]);

  await assert.rejects(
    service.startAssessment('student1', 'topic1'),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );
  assert.equal(generationCalls, 0);
});

test('skipping a Skill prerequisite unlocks dependents without adding assessment credit', async () => {
  await seedRoadmap([
    { id: 'topic1', status: 'unlocked' },
    { id: 'topic2', status: 'locked', prerequisites: ['topic1'] },
    { id: 'topic3', status: 'locked', prerequisites: ['topic2'] },
  ]);

  const result = await service.skipPrerequisiteTopics('student1', 'roadmap1', 'topic1');
  assert.deepEqual(result, { skippedTopicIds: ['topic1'], unlockedTopicIds: ['topic2'] });

  const [skipped, unlocked, stillLocked, attempts, roadmap] = await Promise.all([
    db.collection('topics').doc('topic1').get(),
    db.collection('topics').doc('topic2').get(),
    db.collection('topics').doc('topic3').get(),
    db.collection('assessmentAttempts').get(),
    db.collection('roadmaps').doc('roadmap1').get(),
  ]);
  assert.equal(skipped.data()?.status, 'skipped');
  assert.equal(skipped.data()?.bestScore, 0);
  assert.equal(skipped.data()?.attemptsCount, 0);
  assert.equal(unlocked.data()?.status, 'unlocked');
  assert.equal(stillLocked.data()?.status, 'locked');
  assert.equal(attempts.size, 0);
  assert.equal(roadmap.data()?.completedTopics, 0);
  assert.equal(roadmap.data()?.progressPercent, 0);

  await assert.rejects(
    service.startAssessment('student1', 'topic1'),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );
  await service.startAssessment('student1', 'topic2');
  assert.equal(generationCalls, 1);
});

test('bulk skipping targets Academic bridge topics only and preserves ownership', async () => {
  await seedRoadmap([
    { id: 'bridge1', status: 'unlocked', isPrerequisiteBridge: true },
    { id: 'bridge2', status: 'locked', prerequisites: ['bridge1'], isPrerequisiteBridge: true },
    { id: 'core1', status: 'locked', prerequisites: ['bridge2'] },
  ], 'academic');

  await assert.rejects(
    service.skipPrerequisiteTopics('another-student', 'roadmap1'),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 403,
  );
  await assert.rejects(
    service.skipPrerequisiteTopics('student1', 'roadmap1', 'core1'),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );

  const result = await service.skipPrerequisiteTopics('student1', 'roadmap1');
  assert.deepEqual(result, {
    skippedTopicIds: ['bridge1', 'bridge2'],
    unlockedTopicIds: ['core1'],
  });
});

test('does not skip a topic with an active assessment session', async () => {
  await seedRoadmap([
    { id: 'topic1', status: 'unlocked' },
    { id: 'topic2', status: 'locked', prerequisites: ['topic1'] },
  ]);
  await db.collection('assessmentSessions').doc('active_session').set({
    userId: 'student1',
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    status: 'active',
    expiresAt: Timestamp.fromMillis(Date.now() + 60_000),
  });

  await assert.rejects(
    service.skipPrerequisiteTopics('student1', 'roadmap1', 'topic1'),
    (error: unknown) => error instanceof AssessmentServiceError && error.status === 409,
  );
  assert.equal((await db.collection('topics').doc('topic1').get()).data()?.status, 'unlocked');
});

test('concurrent duplicate grading submissions create only one attempt and progression update', async () => {
  await seedRoadmap([{ id: 'topic1', status: 'unlocked' }]);
  const { session } = await service.startAssessment('student1', 'topic1', 5);
  const privateSession = await db.collection('assessmentSessions').doc(session.assessmentId).get();
  const answerKey = privateSession.data()?.answerKey as GeneratedQuestion[];
  const answers = Object.fromEntries(
    answerKey.map((question, index) => [`q_${index + 1}`, question.correctIndex]),
  );

  const [firstGrade, duplicateGrade] = await Promise.all([
    service.gradeAssessment('student1', session.assessmentId, answers),
    service.gradeAssessment('student1', session.assessmentId, answers),
  ]);
  assert.deepEqual(duplicateGrade, firstGrade);

  const [topic, roadmap, attempts] = await Promise.all([
    db.collection('topics').doc('topic1').get(),
    db.collection('roadmaps').doc('roadmap1').get(),
    db.collection('assessmentAttempts').get(),
  ]);
  assert.equal(topic.data()?.attemptsCount, 1);
  assert.equal(topic.data()?.status, 'completed');
  assert.equal(roadmap.data()?.completedTopics, 1);
  assert.equal(attempts.size, 1);
});
