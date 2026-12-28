import { createHash, randomUUID } from 'node:crypto';
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type Query,
  type Transaction,
} from 'firebase-admin/firestore';
import { resolveLegacyRoadmapPrerequisites } from '../src/utils/roadmapPrerequisites';
import {
  getSkippablePrerequisiteTopicIds,
  resolvePrerequisiteSkipUpdates,
} from '../src/utils/prerequisiteSkipping';

export interface AssessmentQuestion {
  id: string;
  prompt: string;
  questionType: string;
  options: string[];
  conceptTag: string;
}

interface AnswerKeyQuestion extends AssessmentQuestion {
  correctIndex: number;
  explanation: string;
}

interface TopicDocument extends DocumentData {
  id: string;
  userId: string;
  roadmapId: string;
  title: string;
  orderIndex: number;
  status: 'locked' | 'unlocked' | 'completed' | 'skipped';
  subtopics: string[];
  prerequisites: string[];
  prerequisiteTitles?: string[];
  isPrerequisiteBridge?: boolean;
  learningObjectives: string[];
  passingScore: number;
  bestScore: number;
  attemptsCount: number;
}

interface RoadmapDocument extends DocumentData {
  id: string;
  userId: string;
  totalTopics: number;
  completedTopics: number;
  progressPercent: number;
  mode?: 'skill' | 'academic';
  deletionStatus?: 'deleting' | 'cleanup_pending';
}

export interface GeneratedQuestion {
  prompt: string;
  questionType: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  conceptTag: string;
}

export interface GenerateQuestionsResult {
  questions: GeneratedQuestion[];
  attempts: number;
}

export interface AssessmentGenerationInput {
  topicTitle: string;
  subtopics: string[];
  learningObjectives: string[];
  questionCount: number;
}

export interface AssessmentSession {
  assessmentId: string;
  passingScore: number;
  questions: AssessmentQuestion[];
  answers: Record<string, number>;
  violationCount: number;
  expiresAt: string;
}

export interface AssessmentViolationResult {
  violationCount: number;
  violationLimit: number;
  duplicate: boolean;
  shouldAutoSubmit: boolean;
}

const MAX_ASSESSMENT_VIOLATIONS = 3;
const VIOLATION_ID_PATTERN = /^[a-zA-Z0-9_-]{8,80}$/;

export interface AssessmentGrade {
  assessmentId: string;
  topicId: string;
  score: number;
  passingScore: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  weakConcepts: string[];
  resultsSummary: Array<{
    questionId: string;
    prompt: string;
    selectedIndex: number;
    selectedText: string;
    correctIndex: number;
    correctText: string;
    isCorrect: boolean;
    explanation: string;
    conceptTag: string;
  }>;
  unlockedTopicTitles: string[];
  attemptId: string;
}

export class AssessmentServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'AssessmentServiceError';
  }
}

const ACTIVE_ASSESSMENT_DAYS = 7;
const GRADED_ASSESSMENT_RETENTION_DAYS = 30;
const MAX_PREREQUISITES = 10;

function activeSessionPointerId(userId: string, topicId: string): string {
  return createHash('sha256').update(`${userId}:${topicId}`).digest('hex');
}

function isValidDocumentId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(value);
}

function assertValidAssessmentId(value: string): void {
  if (!isValidDocumentId(value)) {
    throw new AssessmentServiceError('A valid assessment ID is required.', 400);
  }
}

function hashAnswerMap(answers: Record<string, unknown>): string {
  const normalized = Object.fromEntries(
    Object.entries(answers).sort(([left], [right]) => left.localeCompare(right)),
  );
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return 0;
}

function toClientQuestion(question: AnswerKeyQuestion): AssessmentQuestion {
  const { correctIndex: _correctIndex, explanation: _explanation, ...clientQuestion } = question;
  return clientQuestion;
}

function validateQuestionSet(questions: GeneratedQuestion[], questionCount: number): AnswerKeyQuestion[] {
  const valid = questions
    .filter(
      (question) =>
        typeof question.prompt === 'string' &&
        question.prompt.trim().length > 0 &&
        Array.isArray(question.options) &&
        question.options.length === 4 &&
        question.options.every((option) => typeof option === 'string' && option.trim().length > 0) &&
        Number.isInteger(question.correctIndex) &&
        question.correctIndex >= 0 &&
        question.correctIndex < question.options.length &&
        typeof question.explanation === 'string' &&
        question.explanation.trim().length > 0,
    )
    .slice(0, questionCount);

  if (valid.length < questionCount) {
    throw new AssessmentServiceError('AI generated invalid assessment questions. Please try again.', 502);
  }

  return valid.map((question, index) => ({
    id: `q_${index + 1}`,
    prompt: question.prompt.trim().slice(0, 2000),
    questionType: question.questionType || 'multiple_choice',
    options: question.options.map((option) => option.trim().slice(0, 500)),
    correctIndex: question.correctIndex,
    explanation: question.explanation.trim().slice(0, 2000),
    conceptTag: question.conceptTag?.trim().slice(0, 120) || 'Core Concept',
  }));
}

function validateAnswerMap(
  questions: AnswerKeyQuestion[],
  answers: Record<string, unknown>,
  requireAll: boolean,
): Record<string, number> {
  const questionIds = new Set(questions.map((question) => question.id));
  const entries = Object.entries(answers);
  if (entries.some(([questionId]) => !questionIds.has(questionId))) {
    throw new AssessmentServiceError('Submission contains an unknown question.', 400);
  }

  const validated: Record<string, number> = {};
  for (const [questionId, selectedIndex] of entries) {
    const question = questions.find((item) => item.id === questionId)!;
    if (
      !Number.isInteger(selectedIndex) ||
      (selectedIndex as number) < 0 ||
      (selectedIndex as number) >= question.options.length
    ) {
      throw new AssessmentServiceError('An answer selection is invalid.', 400);
    }
    validated[questionId] = selectedIndex as number;
  }

  if (requireAll && Object.keys(validated).length !== questions.length) {
    throw new AssessmentServiceError('Answer every question before submitting.', 400);
  }
  return validated;
}

function assertAcyclicTopicGraph(topics: TopicDocument[]): void {
  const resolved = resolveLegacyRoadmapPrerequisites(topics);
  const normalizedTopics = resolved.topics;
  const normalizedById = new Map(normalizedTopics.map((topic) => [topic.id, topic]));
  for (const topic of topics) {
    topic.prerequisites =
      normalizedById.get(topic.id)?.prerequisites || topic.prerequisites;
  }
  const topicsById = new Map(normalizedTopics.map((topic) => [topic.id, topic]));
  const state = new Map<string, 'visiting' | 'visited'>();

  const visit = (topicId: string) => {
    const currentState = state.get(topicId);
    if (currentState === 'visiting') {
      throw new AssessmentServiceError('This roadmap contains cyclic prerequisites and cannot be assessed.', 409);
    }
    if (currentState === 'visited') return;

    state.set(topicId, 'visiting');
    const topic = topicsById.get(topicId)!;
    for (const prerequisiteId of topic.prerequisites) {
      if (!topicsById.has(prerequisiteId)) {
        throw new AssessmentServiceError(
          'This roadmap contains a missing or cross-roadmap prerequisite. Review the roadmap before assessing this topic.',
          409,
        );
      }
      visit(prerequisiteId);
    }
    state.set(topicId, 'visited');
  };

  for (const topic of normalizedTopics) {
    if (!Array.isArray(topic.prerequisites) || topic.prerequisites.length > MAX_PREREQUISITES) {
      throw new AssessmentServiceError(
        `This roadmap topic has more than ${MAX_PREREQUISITES} prerequisites. Review the roadmap before assessing it.`,
        409,
      );
    }
    if (new Set(topic.prerequisites).size !== topic.prerequisites.length) {
      throw new AssessmentServiceError('This roadmap contains duplicate prerequisites.', 409);
    }
    visit(topic.id);
  }
}

export class AssessmentService {
  constructor(
    private readonly db: Firestore,
    private readonly generateQuestions: (input: AssessmentGenerationInput) => Promise<GenerateQuestionsResult>,
  ) {}

  async skipPrerequisiteTopics(
    userId: string,
    roadmapId: string,
    topicId?: string,
  ): Promise<{ skippedTopicIds: string[]; unlockedTopicIds: string[] }> {
    if (!isValidDocumentId(roadmapId) || (topicId !== undefined && !isValidDocumentId(topicId))) {
      throw new AssessmentServiceError('A valid roadmap and topic ID are required.', 400);
    }

    return this.db.runTransaction(async (transaction) => {
      const roadmapRef = this.db.collection('roadmaps').doc(roadmapId);
      const topicsQuery = this.db.collection('topics').where('roadmapId', '==', roadmapId) as Query<TopicDocument>;
      const [roadmapSnapshot, topicsSnapshot] = await Promise.all([
        transaction.get(roadmapRef),
        transaction.get(topicsQuery),
      ]);

      if (!roadmapSnapshot.exists) {
        throw new AssessmentServiceError('Roadmap not found.', 404);
      }
      const roadmap = roadmapSnapshot.data() as RoadmapDocument;
      if (roadmap.userId !== userId) {
        throw new AssessmentServiceError('You do not have access to this roadmap.', 403);
      }
      if (roadmap.id !== roadmapId) {
        throw new AssessmentServiceError('This roadmap has invalid identity data.', 409);
      }
      if (roadmap.deletionStatus) {
        throw new AssessmentServiceError('This roadmap is being deleted. Progress actions are unavailable.', 409);
      }
      if (roadmap.mode !== 'skill' && roadmap.mode !== 'academic') {
        throw new AssessmentServiceError('This roadmap has an unsupported mode.', 409);
      }

      const topics = topicsSnapshot.docs.map((document) => document.data() as TopicDocument);
      const activeSessionsSnapshot = await transaction.get(
        this.db.collection('assessmentSessions').where('roadmapId', '==', roadmapId),
      );
      if (
        topicsSnapshot.docs.some(
          (document) =>
            document.id !== document.data().id ||
            document.data().userId !== userId ||
            document.data().roadmapId !== roadmapId,
        )
      ) {
        throw new AssessmentServiceError('This roadmap contains invalid topic ownership data.', 409);
      }
      assertAcyclicTopicGraph(topics);

      const skippableTopicIds = getSkippablePrerequisiteTopicIds(roadmap.mode, topics);
      const requestedTopicIds = topicId === undefined
        ? topics
          .filter((topic) =>
            skippableTopicIds.has(topic.id) &&
            topic.status !== 'completed' &&
            topic.status !== 'skipped',
          )
          .map((topic) => topic.id)
        : [topicId];
      if (topicId !== undefined && !topics.some((topic) => topic.id === topicId)) {
        throw new AssessmentServiceError('Prerequisite topic not found.', 404);
      }
      if (topicId !== undefined && !skippableTopicIds.has(topicId)) {
        throw new AssessmentServiceError('Only prerequisite topics can be skipped.', 409);
      }
      if (
        topicId !== undefined &&
        topics.find((topic) => topic.id === topicId)?.status === 'completed'
      ) {
        throw new AssessmentServiceError('Completed topics cannot be skipped.', 409);
      }
      const requestedTopicIdSet = new Set(requestedTopicIds);
      if (
        activeSessionsSnapshot.docs.some((document) => {
          const session = document.data();
          return (
            session.userId === userId &&
            session.status === 'active' &&
            requestedTopicIdSet.has(String(session.topicId)) &&
            toMillis(session.expiresAt) > Date.now()
          );
        })
      ) {
        throw new AssessmentServiceError('Finish or let the active assessment expire before skipping this topic.', 409);
      }

      const updates = resolvePrerequisiteSkipUpdates(topics, requestedTopicIds);
      for (const id of updates.skippedTopicIds) {
        transaction.update(this.db.collection('topics').doc(id), {
          status: 'skipped',
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      for (const id of updates.unlockedTopicIds) {
        transaction.update(this.db.collection('topics').doc(id), {
          status: 'unlocked',
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      return updates;
    });
  }

  private async readEligibleTopic(
    transaction: Transaction,
    userId: string,
    topicId: string,
  ): Promise<{ topic: TopicDocument; roadmap: RoadmapDocument; topics: TopicDocument[] }> {
    const topicRef = this.db.collection('topics').doc(topicId);
    const topicSnapshot = await transaction.get(topicRef);
    if (!topicSnapshot.exists) {
      throw new AssessmentServiceError('Topic not found.', 404);
    }
    const topic = topicSnapshot.data() as TopicDocument;
    if (topic.id !== topicId || !isValidDocumentId(topic.roadmapId)) {
      throw new AssessmentServiceError('This topic has invalid identity data and cannot be assessed.', 409);
    }
    if (topic.userId !== userId) {
      throw new AssessmentServiceError('You do not have access to this topic.', 403);
    }

    const roadmapRef = this.db.collection('roadmaps').doc(topic.roadmapId);
    const topicsQuery = this.db.collection('topics').where('roadmapId', '==', topic.roadmapId) as Query<TopicDocument>;
    const subtopicsQuery = this.db.collection('subtopics').where('topicId', '==', topicId);
    const [roadmapSnapshot, topicsSnapshot, subtopicsSnapshot] = await Promise.all([
      transaction.get(roadmapRef),
      transaction.get(topicsQuery),
      transaction.get(subtopicsQuery),
    ]);

    if (!roadmapSnapshot.exists || (roadmapSnapshot.data() as RoadmapDocument).userId !== userId) {
      throw new AssessmentServiceError('The roadmap for this topic is unavailable.', 409);
    }

    const roadmap = roadmapSnapshot.data() as RoadmapDocument;
    if (roadmap.deletionStatus) {
      throw new AssessmentServiceError('This roadmap is being deleted. Assessment actions are unavailable.', 409);
    }
    const topics = topicsSnapshot.docs.map((document) => document.data() as TopicDocument);
    if (
      roadmap.id !== topic.roadmapId ||
      topicsSnapshot.docs.some((document) => document.id !== document.data().id)
    ) {
      throw new AssessmentServiceError('This roadmap contains invalid topic identity data.', 409);
    }
    if (topics.some((item) => item.userId !== userId || item.roadmapId !== topic.roadmapId)) {
      throw new AssessmentServiceError('This roadmap contains topics owned by another learner.', 409);
    }
    assertAcyclicTopicGraph(topics);

    const currentTopic = topics.find((item) => item.id === topicId);
    if (currentTopic?.status === 'skipped') {
      throw new AssessmentServiceError('Skipped topics cannot receive assessment scores.', 409);
    }
    if (!currentTopic || !['unlocked', 'completed'].includes(currentTopic.status)) {
      throw new AssessmentServiceError('Complete the prerequisite topics before taking this assessment.', 409);
    }
    if (!Array.isArray(currentTopic.subtopics)) {
      throw new AssessmentServiceError('This topic has invalid subtopic data and cannot be assessed.', 409);
    }
    const topicById = new Map(topics.map((item) => [item.id, item]));
    if (
      currentTopic.prerequisites.some((id) => {
        const status = topicById.get(id)?.status;
        return status !== 'completed' && status !== 'skipped';
      })
    ) {
      throw new AssessmentServiceError('Complete every prerequisite topic before taking this assessment.', 409);
    }

    const subtopicRecords = subtopicsSnapshot.docs
      .map((document) => document.data())
      .sort((left, right) => Number(left.orderIndex) - Number(right.orderIndex));
    if (
      subtopicRecords.length !== currentTopic.subtopics.length ||
      subtopicsSnapshot.docs.some((document) => document.id !== document.data().id) ||
      subtopicRecords.some(
        (subtopic) =>
          subtopic.userId !== userId ||
          subtopic.roadmapId !== topic.roadmapId ||
          subtopic.topicId !== topicId,
      ) ||
      subtopicRecords.some(
        (subtopic, index) =>
          subtopic.status !== 'completed' ||
          subtopic.orderIndex !== index ||
          subtopic.title !== currentTopic.subtopics[index],
      )
    ) {
      throw new AssessmentServiceError('Complete every subtopic before taking this assessment.', 409);
    }
    if (
      !Number.isInteger(currentTopic.passingScore) ||
      currentTopic.passingScore < 50 ||
      currentTopic.passingScore > 100
    ) {
      throw new AssessmentServiceError('This topic has an invalid passing threshold.', 409);
    }

    return { topic: currentTopic, roadmap, topics };
  }

  private async readActiveSession(userId: string, topicId: string): Promise<AssessmentSession | null> {
    const pointerRef = this.db.collection('activeAssessmentSessions').doc(activeSessionPointerId(userId, topicId));
    return this.db.runTransaction(async (transaction) => {
      const pointer = await transaction.get(pointerRef);
      if (!pointer.exists || pointer.data()?.userId !== userId || pointer.data()?.topicId !== topicId) return null;

      const activeAssessmentId = pointer.data()?.assessmentId;
      if (typeof activeAssessmentId !== 'string' || !activeAssessmentId) return null;
      const sessionRef = this.db.collection('assessmentSessions').doc(activeAssessmentId);
      const snapshot = await transaction.get(sessionRef);
      if (!snapshot.exists) return null;
      const session = snapshot.data()!;
      if (
        session.userId !== userId ||
        session.topicId !== topicId ||
        session.status !== 'active' ||
        toMillis(session.expiresAt) <= Date.now()
      ) {
        return null;
      }

      return this.toClientSession(sessionRef.id, session);
    });
  }

  private toClientSession(assessmentId: string, session: DocumentData): AssessmentSession {
    const answerKey = session.answerKey as AnswerKeyQuestion[];
    return {
      assessmentId,
      passingScore: session.passingScore as number,
      questions: answerKey.map(toClientQuestion),
      answers: (session.draftAnswers || {}) as Record<string, number>,
      violationCount:
        typeof session.violationCount === 'number' && Number.isInteger(session.violationCount)
          ? Math.min(Math.max(session.violationCount, 0), MAX_ASSESSMENT_VIOLATIONS)
          : 0,
      expiresAt: new Date(toMillis(session.expiresAt)).toISOString(),
    };
  }

  async restoreAssessment(userId: string, topicId: string): Promise<AssessmentSession | null> {
    if (!isValidDocumentId(topicId)) {
      throw new AssessmentServiceError('A valid topic ID is required.', 400);
    }
    await this.db.runTransaction((transaction) => this.readEligibleTopic(transaction, userId, topicId));
    return this.readActiveSession(userId, topicId);
  }

  async startAssessment(
    userId: string,
    topicId: string,
    requestedQuestionCount: unknown = 5,
  ): Promise<{ session: AssessmentSession; attempts: number }> {
    if (!isValidDocumentId(topicId)) {
      throw new AssessmentServiceError('A valid topic ID is required.', 400);
    }
    const questionCount =
      typeof requestedQuestionCount === 'number' && Number.isInteger(requestedQuestionCount)
        ? Math.min(Math.max(requestedQuestionCount, 4), 10)
        : 5;

    const eligibility = await this.db.runTransaction((transaction) =>
      this.readEligibleTopic(transaction, userId, topicId),
    );
    const existing = await this.readActiveSession(userId, topicId);
    if (existing) return { session: existing, attempts: 1 };

    const generatedResult = await this.generateQuestions({
      topicTitle: eligibility.topic.title,
      subtopics: eligibility.topic.subtopics,
      learningObjectives: eligibility.topic.learningObjectives,
      questionCount,
    });
    const answerKey = validateQuestionSet(generatedResult.questions, questionCount);
    const assessmentId = `asmt_${randomUUID().replace(/-/g, '').slice(0, 20)}`;
    const sessionRef = this.db.collection('assessmentSessions').doc(assessmentId);
    const pointerRef = this.db
      .collection('activeAssessmentSessions')
      .doc(activeSessionPointerId(userId, topicId));
    const now = Date.now();
    const expiresAt = Timestamp.fromMillis(now + ACTIVE_ASSESSMENT_DAYS * 24 * 60 * 60 * 1000);

    const session = await this.db.runTransaction(async (transaction) => {
      const currentEligibility = await this.readEligibleTopic(transaction, userId, topicId);
      const pointer = await transaction.get(pointerRef);
      let priorActiveRef: DocumentReference | undefined;
      let priorActiveSnapshot: DocumentSnapshot | undefined;
      if (pointer.exists && pointer.data()?.assessmentId) {
        priorActiveRef = this.db.collection('assessmentSessions').doc(String(pointer.data()?.assessmentId));
        priorActiveSnapshot = await transaction.get(priorActiveRef);
      }
      if (
        priorActiveSnapshot?.exists &&
        priorActiveSnapshot.data()?.userId === userId &&
        priorActiveSnapshot.data()?.status === 'active' &&
        toMillis(priorActiveSnapshot.data()?.expiresAt) > now
      ) {
        return this.toClientSession(priorActiveSnapshot.id, priorActiveSnapshot.data()!);
      }

      if (priorActiveSnapshot?.exists && priorActiveSnapshot.data()?.status === 'active') {
        transaction.update(priorActiveRef!, {
          status: 'superseded',
          expiresAt: Timestamp.fromMillis(now + GRADED_ASSESSMENT_RETENTION_DAYS * 24 * 60 * 60 * 1000),
        });
      }

      transaction.create(sessionRef, {
        userId,
        roadmapId: currentEligibility.roadmap.id,
        topicId,
        passingScore: currentEligibility.topic.passingScore,
        answerKey,
        draftAnswers: {},
        violationCount: 0,
        violationIncidentIds: [],
        status: 'active',
        createdAt: FieldValue.serverTimestamp(),
        expiresAt,
      });
      transaction.set(pointerRef, { userId, topicId, assessmentId, updatedAt: FieldValue.serverTimestamp() });
      return this.toClientSession(assessmentId, {
        passingScore: currentEligibility.topic.passingScore,
        answerKey,
        draftAnswers: {},
        violationCount: 0,
        expiresAt,
      });
    });

    return { session, attempts: generatedResult.attempts };
  }

  async saveProgress(userId: string, assessmentId: string, answers: Record<string, unknown>): Promise<void> {
    assertValidAssessmentId(assessmentId);
    const sessionRef = this.db.collection('assessmentSessions').doc(assessmentId);
    await this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(sessionRef);
      if (!snapshot.exists || snapshot.data()?.userId !== userId) {
        throw new AssessmentServiceError('Assessment session not found.', 404);
      }
      const session = snapshot.data()!;
      if (session.status !== 'active' || toMillis(session.expiresAt) <= Date.now()) {
        throw new AssessmentServiceError('This assessment session is no longer active. Start a fresh assessment.', 409);
      }
      const roadmapId = typeof session.roadmapId === 'string' ? session.roadmapId : '';
      if (!isValidDocumentId(roadmapId)) {
        throw new AssessmentServiceError('The roadmap for this assessment is unavailable.', 409);
      }
      const roadmapSnapshot = await transaction.get(this.db.collection('roadmaps').doc(roadmapId));
      if (
        !roadmapSnapshot.exists ||
        roadmapSnapshot.data()?.userId !== userId ||
        roadmapSnapshot.data()?.deletionStatus
      ) {
        throw new AssessmentServiceError('This roadmap is being deleted. Assessment actions are unavailable.', 409);
      }
      const validated = validateAnswerMap(session.answerKey as AnswerKeyQuestion[], answers, false);
      transaction.update(sessionRef, { draftAnswers: validated });
    });
  }

  async endAssessment(userId: string, assessmentId: string): Promise<void> {
    assertValidAssessmentId(assessmentId);
    const sessionRef = this.db.collection('assessmentSessions').doc(assessmentId);
    await this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(sessionRef);
      if (!snapshot.exists || snapshot.data()?.userId !== userId) {
        throw new AssessmentServiceError('Assessment session not found.', 404);
      }

      const session = snapshot.data()!;
      if (session.status !== 'active') {
        throw new AssessmentServiceError('This assessment is no longer active.', 409);
      }
      const topicId = typeof session.topicId === 'string' ? session.topicId : '';
      if (!isValidDocumentId(topicId)) {
        throw new AssessmentServiceError('The topic for this assessment is unavailable.', 409);
      }
      const pointerRef = this.db
        .collection('activeAssessmentSessions')
        .doc(activeSessionPointerId(userId, topicId));
      const pointer = await transaction.get(pointerRef);

      transaction.update(sessionRef, {
        status: 'abandoned',
        answerKey: FieldValue.delete(),
        draftAnswers: FieldValue.delete(),
        endedAt: FieldValue.serverTimestamp(),
        expiresAt: Timestamp.fromMillis(Date.now() + GRADED_ASSESSMENT_RETENTION_DAYS * 24 * 60 * 60 * 1000),
      });
      if (pointer.exists && pointer.data()?.assessmentId === assessmentId) {
        transaction.delete(pointerRef);
      }
    });
  }

  async recordViolation(
    userId: string,
    assessmentId: string,
    violationId: string,
  ): Promise<AssessmentViolationResult> {
    assertValidAssessmentId(assessmentId);
    if (!VIOLATION_ID_PATTERN.test(violationId)) {
      throw new AssessmentServiceError('A valid violation ID is required.', 400);
    }

    const sessionRef = this.db.collection('assessmentSessions').doc(assessmentId);
    return this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(sessionRef);
      if (!snapshot.exists || snapshot.data()?.userId !== userId) {
        throw new AssessmentServiceError('Assessment session not found.', 404);
      }
      const session = snapshot.data()!;
      if (session.status !== 'active' || toMillis(session.expiresAt) <= Date.now()) {
        throw new AssessmentServiceError('This assessment session is no longer active.', 409);
      }

      const roadmapId = typeof session.roadmapId === 'string' ? session.roadmapId : '';
      if (!isValidDocumentId(roadmapId)) {
        throw new AssessmentServiceError('The roadmap for this assessment is unavailable.', 409);
      }
      const roadmapSnapshot = await transaction.get(this.db.collection('roadmaps').doc(roadmapId));
      if (
        !roadmapSnapshot.exists ||
        roadmapSnapshot.data()?.userId !== userId ||
        roadmapSnapshot.data()?.deletionStatus
      ) {
        throw new AssessmentServiceError('This roadmap is being deleted. Assessment actions are unavailable.', 409);
      }

      const violationCount =
        typeof session.violationCount === 'number' && Number.isInteger(session.violationCount)
          ? Math.min(Math.max(session.violationCount, 0), MAX_ASSESSMENT_VIOLATIONS)
          : 0;
      const incidentIds = Array.isArray(session.violationIncidentIds)
        ? (session.violationIncidentIds as unknown[]).filter((value): value is string => typeof value === 'string')
        : [];
      const duplicate = incidentIds.includes(violationId);
      const nextCount = duplicate
        ? violationCount
        : Math.min(violationCount + 1, MAX_ASSESSMENT_VIOLATIONS);

      if (!duplicate && violationCount < MAX_ASSESSMENT_VIOLATIONS) {
        transaction.update(sessionRef, {
          violationCount: nextCount,
          violationIncidentIds: [...incidentIds, violationId].slice(-MAX_ASSESSMENT_VIOLATIONS),
        });
      }

      return {
        violationCount: nextCount,
        violationLimit: MAX_ASSESSMENT_VIOLATIONS,
        duplicate,
        shouldAutoSubmit: nextCount >= MAX_ASSESSMENT_VIOLATIONS,
      };
    });
  }

  async gradeAssessment(
    userId: string,
    assessmentId: string,
    submittedAnswers: Record<string, unknown>,
    autoSubmit = false,
  ): Promise<AssessmentGrade> {
    assertValidAssessmentId(assessmentId);
    const sessionRef = this.db.collection('assessmentSessions').doc(assessmentId);
    return this.db.runTransaction(async (transaction) => {
      const sessionSnapshot = await transaction.get(sessionRef);
      if (!sessionSnapshot.exists || sessionSnapshot.data()?.userId !== userId) {
        throw new AssessmentServiceError('Assessment session not found.', 404);
      }
      const session = sessionSnapshot.data()!;
      const roadmapId = typeof session.roadmapId === 'string' ? session.roadmapId : '';
      if (!isValidDocumentId(roadmapId)) {
        throw new AssessmentServiceError('The roadmap for this assessment is unavailable.', 409);
      }
      const roadmapSnapshot = await transaction.get(this.db.collection('roadmaps').doc(roadmapId));
      if (
        !roadmapSnapshot.exists ||
        roadmapSnapshot.data()?.userId !== userId ||
        roadmapSnapshot.data()?.deletionStatus
      ) {
        throw new AssessmentServiceError('This roadmap is being deleted. Assessment actions are unavailable.', 409);
      }
      const answerKey = session.answerKey as AnswerKeyQuestion[] | undefined;

      if (session.status === 'graded') {
        const submissionHash = hashAnswerMap(submittedAnswers);
        if (submissionHash !== session.submissionHash) {
          throw new AssessmentServiceError('This assessment has already been submitted with different answers.', 409);
        }
        return session.grade as AssessmentGrade;
      }
      if (session.status !== 'active' || !answerKey || toMillis(session.expiresAt) <= Date.now()) {
        throw new AssessmentServiceError('This assessment session has expired. Start a fresh assessment.', 410);
      }
      const violationCount =
        typeof session.violationCount === 'number' && Number.isInteger(session.violationCount)
          ? Math.min(Math.max(session.violationCount, 0), MAX_ASSESSMENT_VIOLATIONS)
          : 0;
      if (!autoSubmit && violationCount >= MAX_ASSESSMENT_VIOLATIONS) {
        throw new AssessmentServiceError('This assessment must be submitted automatically after the violation limit.', 409);
      }
      if (autoSubmit && violationCount < MAX_ASSESSMENT_VIOLATIONS) {
        throw new AssessmentServiceError('The automatic submission threshold has not been reached.', 409);
      }
      const answerSource = autoSubmit
        ? (session.draftAnswers as Record<string, unknown> | undefined) || {}
        : submittedAnswers;
      const answers = validateAnswerMap(answerKey, answerSource, false);
      const submissionHash = hashAnswerMap(answers);
      const { topic, roadmap, topics } = await this.readEligibleTopic(
        transaction,
        userId,
        String(session.topicId),
      );
      if (topic.roadmapId !== session.roadmapId) {
        throw new AssessmentServiceError('Assessment does not match the topic roadmap.', 409);
      }

      const existingAttemptsQuery = this.db
        .collection('assessmentAttempts')
        .where('topicId', '==', topic.id);
      const existingAttempts = await transaction.get(existingAttemptsQuery);

      let correctCount = 0;
      const weakConcepts = new Set<string>();
      const resultsSummary = answerKey.map((question) => {
        const selectedIndex = answers[question.id] ?? -1;
        const isCorrect = selectedIndex === question.correctIndex;
        if (isCorrect) correctCount += 1;
        else weakConcepts.add(question.conceptTag);
        return {
          questionId: question.id,
          prompt: question.prompt,
          selectedIndex,
          selectedText: selectedIndex >= 0 ? question.options[selectedIndex] : 'Not answered',
          correctIndex: question.correctIndex,
          correctText: question.options[question.correctIndex],
          isCorrect,
          explanation: question.explanation,
          conceptTag: question.conceptTag,
        };
      });
      const score = Math.round((correctCount / answerKey.length) * 100);
      const passed = score >= session.passingScore;
      const attemptNumber =
        Math.max(topic.attemptsCount || 0, ...existingAttempts.docs.map((document) => Number(document.data().attemptNumber) || 0)) +
        1;
      if (attemptNumber > 500) {
        throw new AssessmentServiceError('The maximum number of topic attempts has been reached.', 409);
      }

      const satisfiedPrerequisiteIds = new Set(
        topics
          .filter((candidate) => candidate.status === 'completed' || candidate.status === 'skipped')
          .map((candidate) => candidate.id),
      );
      const completedTopicIds = new Set(
        topics.filter((candidate) => candidate.status === 'completed').map((candidate) => candidate.id),
      );
      const newlyCompleted = passed && topic.status !== 'completed';
      if (newlyCompleted) {
        satisfiedPrerequisiteIds.add(topic.id);
        completedTopicIds.add(topic.id);
      }
      const unlockedTopicTitles: string[] = [];
      if (newlyCompleted) {
        for (const candidate of topics) {
          if (
            candidate.status === 'locked' &&
            candidate.prerequisites.every((prerequisiteId) => satisfiedPrerequisiteIds.has(prerequisiteId))
          ) {
            transaction.update(this.db.collection('topics').doc(candidate.id), {
              status: 'unlocked',
              updatedAt: FieldValue.serverTimestamp(),
            });
            unlockedTopicTitles.push(candidate.title);
          }
        }
      }

      const grade: AssessmentGrade = {
        assessmentId,
        topicId: topic.id,
        score,
        passingScore: session.passingScore as number,
        passed,
        correctCount,
        totalQuestions: answerKey.length,
        weakConcepts: Array.from(weakConcepts),
        resultsSummary,
        unlockedTopicTitles,
        attemptId: assessmentId,
      };

      transaction.create(this.db.collection('assessmentAttempts').doc(assessmentId), {
        id: assessmentId,
        userId,
        roadmapId: roadmap.id,
        topicId: topic.id,
        assessmentId,
        score,
        passed,
        attemptNumber,
        weakConcepts: grade.weakConcepts,
        resultsSummary,
        createdAt: FieldValue.serverTimestamp(),
      });
      transaction.update(this.db.collection('topics').doc(topic.id), {
        ...(newlyCompleted ? { status: 'completed', passedAttemptId: assessmentId } : {}),
        attemptsCount: attemptNumber,
        bestScore: Math.max(topic.bestScore || 0, score),
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (newlyCompleted) {
        const completedTopics = completedTopicIds.size;
        const totalTopics = Math.max(roadmap.totalTopics || topics.length, 1);
        transaction.update(this.db.collection('roadmaps').doc(roadmap.id), {
          completedTopics,
          progressPercent: Math.min(100, Math.round((completedTopics / totalTopics) * 100)),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      transaction.update(sessionRef, {
        status: 'graded',
        grade,
        submissionHash,
        answerKey: FieldValue.delete(),
        draftAnswers: FieldValue.delete(),
        expiresAt: Timestamp.fromMillis(Date.now() + GRADED_ASSESSMENT_RETENTION_DAYS * 24 * 60 * 60 * 1000),
      });
      return grade;
    });
  }
}