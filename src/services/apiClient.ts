import { auth } from '../firebase/auth';
import { TOPIC_CONTENT_CACHE_VERSION } from '../constants/studyContent';
import {
  isQualityTopicContent,
  type TopicContentContext,
} from '../utils/topicContentQuality';
import { normalizeRoadmapPrerequisites } from '../utils/roadmapPrerequisites';
import { SCHEMA_LIMITS } from '../firebase/schemaConstants';
import type { AssessmentQuestion, GradedQuestionResult, TopicContent, UserProfile } from '../types/models';
import {
  generateWithContentCache,
  type GeneratedContentCacheResult,
} from './generatedContentCache';
import {
  getSharedSkillRoadmapKey,
  getSharedSyllabusKey,
  getSharedTopicKey,
} from '../utils/sharedContentCacheKeys';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly retryAfterSeconds?: number,
    readonly category?: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to continue.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonResponse<TResponse>(resp: Response): Promise<TResponse> {
  let data: unknown;
  try {
    data = await resp.json();
  } catch {
    if (resp.ok) throw new Error('The server returned an invalid response.');
    data = {};
  }
  if (!resp.ok) {
    const errorData = isRecord(data) ? data : {};
    const headerRetryAfter = Number(resp.headers.get('Retry-After'));
    const retryAfterSeconds =
      typeof errorData.retryAfterSeconds === 'number'
        ? errorData.retryAfterSeconds
        : Number.isFinite(headerRetryAfter) && headerRetryAfter > 0
          ? headerRetryAfter
          : undefined;
    throw new ApiRequestError(
      typeof errorData.error === 'string'
        ? errorData.error
        : `Request failed (${resp.status})`,
      resp.status,
      typeof errorData.code === 'string' ? errorData.code : undefined,
      retryAfterSeconds,
      typeof errorData.category === 'string' ? errorData.category : undefined,
    );
  }
  return data as TResponse;
}

async function postJson<TResponse>(url: string, body: unknown): Promise<TResponse> {
  const headers = await getAuthHeaders();
  const resp = await fetch(`${API_BASE_URL}${url}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  return parseJsonResponse<TResponse>(resp);
}

async function deleteJson<TResponse>(url: string): Promise<TResponse> {
  const headers = await getAuthHeaders();
  const resp = await fetch(`${API_BASE_URL}${url}`, {
    method: 'DELETE',
    headers,
  });
  return parseJsonResponse<TResponse>(resp);
}

export interface GeneratedSkillRoadmapResponse {
  title: string;
  stages: Array<{
    title: string;
    description: string;
    topics: Array<{
      title: string;
      description: string;
      subtopics: string[];
      learningObjectives: string[];
      practicalTasks: string[];
      suggestedProjects: string[];
      prerequisiteTopicTitles: string[];
    }>;
  }>;
}

export interface ExtractedSyllabusResponse {
  subjectName: string;
  units: Array<{
    title: string;
    topics: Array<{
      title: string;
      description: string;
      subtopics: string[];
      learningObjectives: string[];
    }>;
  }>;
  prerequisiteConcepts: Array<{
    title: string;
    description: string;
    subtopics: string[];
    learningObjectives: string[];
  }>;
}

type TopicContentPayload = {
  roadmapTitle: string;
  roadmapMode: string;
  subjectOrSkill: string;
  topicTitle: string;
  subtopicTitle?: string;
  subtopics: string[];
  skillLevel: string;
  learningGoal: string;
  preferredLanguage: string;
  learningObjectives: string[];
};

function normalizeTopicContentPayload(payload: TopicContentPayload): TopicContentPayload {
  return {
    roadmapTitle: payload.roadmapTitle.trim().slice(0, SCHEMA_LIMITS.MAX_TITLE),
    roadmapMode: payload.roadmapMode,
    subjectOrSkill: payload.subjectOrSkill.trim().slice(0, SCHEMA_LIMITS.MAX_TITLE),
    topicTitle: payload.topicTitle.trim().slice(0, SCHEMA_LIMITS.MAX_TOPIC_TITLE),
    subtopicTitle: payload.subtopicTitle?.trim().slice(0, 180),
    subtopics: payload.subtopics
      .map((subtopic) => subtopic.trim().slice(0, 180))
      .filter(Boolean)
      .slice(0, SCHEMA_LIMITS.MAX_SUBTOPICS),
    skillLevel: payload.skillLevel.trim().slice(0, 40),
    learningGoal: payload.learningGoal.trim().slice(0, SCHEMA_LIMITS.MAX_GOAL),
    preferredLanguage: payload.preferredLanguage.trim().slice(0, 60),
    learningObjectives: payload.learningObjectives
      .map((objective) => objective.trim().slice(0, 240))
      .filter(Boolean)
      .slice(0, SCHEMA_LIMITS.MAX_OBJECTIVES),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isGeneratedSkillRoadmap(value: unknown): value is GeneratedSkillRoadmapResponse {
  return (
    isRecord(value) &&
    typeof value.title === 'string' &&
    Array.isArray(value.stages) &&
    value.stages.every(
      (stage) =>
        isRecord(stage) &&
        typeof stage.title === 'string' &&
        typeof stage.description === 'string' &&
        Array.isArray(stage.topics) &&
        stage.topics.every(
          (topic) =>
            isRecord(topic) &&
            typeof topic.title === 'string' &&
            typeof topic.description === 'string' &&
            isStringArray(topic.subtopics) &&
            isStringArray(topic.learningObjectives) &&
            isStringArray(topic.practicalTasks) &&
            isStringArray(topic.suggestedProjects) &&
            isStringArray(topic.prerequisiteTopicTitles)
        )
    )
  );
}

function toTopicContentContext(payload: TopicContentPayload): TopicContentContext {
  return {
    roadmapTitle: payload.roadmapTitle,
    roadmapMode: payload.roadmapMode,
    subjectOrSkill: payload.subjectOrSkill,
    topicTitle: payload.topicTitle,
    subtopicTitle: payload.subtopicTitle,
    subtopics: payload.subtopics,
    skillLevel: payload.skillLevel,
    learningGoal: payload.learningGoal,
    preferredLanguage: payload.preferredLanguage,
    parentLearningObjectives: payload.learningObjectives,
  };
}

function isExtractedSyllabus(value: unknown): value is ExtractedSyllabusResponse {
  if (!isRecord(value) || typeof value.subjectName !== 'string') return false;
  const isSyllabusTopic = (topic: unknown) =>
    isRecord(topic) &&
    typeof topic.title === 'string' &&
    typeof topic.description === 'string' &&
    isStringArray(topic.subtopics) &&
    isStringArray(topic.learningObjectives);
  return (
    Array.isArray(value.units) &&
    value.units.every(
      (unit) =>
        isRecord(unit) &&
        typeof unit.title === 'string' &&
        Array.isArray(unit.topics) &&
        unit.topics.every(isSyllabusTopic)
    ) &&
    Array.isArray(value.prerequisiteConcepts) &&
    value.prerequisiteConcepts.every(isSyllabusTopic)
  );
}

export type AccountAction = 'grant' | 'revoke' | 'enable' | 'disable' | 'delete';
export interface ManagedAccount extends UserProfile {
  admin: boolean;
  primary: boolean;
  disabled: boolean;
  verified: boolean;
  deleting: boolean;
  missing: boolean;
  createdAt: number | null;
}

export const apiClient = {
  listAccounts() {
    return postJson<{ users: ManagedAccount[]; readOnly: boolean }>('/api/admin/users/list', {});
  },

  changeAccount(uid: string, action: AccountAction, confirmUid?: string) {
    return postJson<{ ok: true }>('/api/admin/users/change', { uid, action, confirmUid });
  },

  deleteRoadmap(roadmapId: string): Promise<{ ok: boolean }> {
    return deleteJson(`/api/roadmaps/${encodeURIComponent(roadmapId)}`);
  },

  skipPrerequisiteTopics(
    roadmapId: string,
    options: { topicId: string } | { skipAll: true },
  ) {
    return postJson<{ skippedTopicIds: string[]; unlockedTopicIds: string[] }>(
      `/api/roadmaps/${encodeURIComponent(roadmapId)}/prerequisites/skip`,
      options,
    );
  },

  generateSkillRoadmap(payload: {
    skill: string;
    skillLevel: string;
    learningGoal: string;
    preferredLanguage: string;
  }): Promise<GeneratedContentCacheResult<GeneratedSkillRoadmapResponse>> {
    const userId = auth.currentUser?.uid;
    if (!userId) throw new Error('Please sign in to use AI features.');
    const sharedKey = getSharedSkillRoadmapKey(payload);
    return generateWithContentCache({
      userId,
      kind: 'skill-roadmap',
      scope: sharedKey.scope,
      version: 'skill-roadmap-v3',
      key: sharedKey.key,
      isValidPayload: isGeneratedSkillRoadmap,
      generate: () => postJson<GeneratedSkillRoadmapResponse>('/api/ai/skill-roadmap', payload),
    }).then((result) => {
      const normalized = normalizeRoadmapPrerequisites(result.value.stages);
      return {
        ...result,
        value: {
          ...result.value,
          stages: normalized.stages,
        },
      };
    });
  },

  extractSyllabus(payload: {
    subjectName: string;
    syllabusText?: string;
    pdfBase64?: string;
    pdfMimeType?: string;
  }): Promise<GeneratedContentCacheResult<ExtractedSyllabusResponse>> {
    const userId = auth.currentUser?.uid;
    if (!userId) throw new Error('Please sign in to use AI features.');
    const sharedKey = getSharedSyllabusKey(payload);
    return generateWithContentCache({
      userId,
      kind: 'syllabus-extraction',
      scope: sharedKey.scope,
      version: 'syllabus-extraction-v1',
      key: sharedKey.key,
      isValidPayload: isExtractedSyllabus,
      generate: () => postJson<ExtractedSyllabusResponse>('/api/ai/extract-syllabus', payload),
    });
  },

  generateTopicContent(
    payload: TopicContentPayload,
    options: { bypassCache?: boolean; forceRegenerate?: boolean } = {}
  ): Promise<GeneratedContentCacheResult<TopicContent>> {
    const userId = auth.currentUser?.uid;
    if (!userId) throw new Error('Please sign in to use AI features.');
    const normalizedPayload = normalizeTopicContentPayload(payload);
    const sharedKey = getSharedTopicKey(normalizedPayload);
    return generateWithContentCache({
      userId,
      kind: 'topic-content',
      scope: sharedKey.scope,
      version: TOPIC_CONTENT_CACHE_VERSION,
      key: sharedKey.key,
      forceRegenerate: options.bypassCache || options.forceRegenerate,
      isValidPayload: (value) => isQualityTopicContent(value, toTopicContentContext(normalizedPayload)),
      generate: () => postJson<TopicContent>('/api/ai/topic-content', normalizedPayload),
    });
  },

  cacheExistingTopicContent(
    payload: TopicContentPayload,
    content: TopicContent
  ): Promise<GeneratedContentCacheResult<TopicContent>> {
    const userId = auth.currentUser?.uid;
    if (!userId) throw new Error('Please sign in to use AI features.');
    const normalizedPayload = normalizeTopicContentPayload(payload);
    const cacheableContent = { ...content };
    delete cacheableContent.contentVersion;
    const sharedKey = getSharedTopicKey(normalizedPayload);
    return generateWithContentCache({
      userId,
      kind: 'topic-content',
      scope: sharedKey.scope,
      version: TOPIC_CONTENT_CACHE_VERSION,
      key: sharedKey.key,
      isValidPayload: (value) => isQualityTopicContent(value, toTopicContentContext(normalizedPayload)),
      generate: async () => cacheableContent,
    });
  },

  recommendTopicResources(payload: {
    videosOnly?: boolean;
    forceRefresh?: boolean;
    subjectOrSkill: string;
    topicTitle: string;
    subtopicTitle?: string;
    subtopics: string[];
    weakConcepts?: string[];
    feedbackNote?: string;
    lastScore?: number;
    learningGoal?: string;
    skillLevel?: string;
    preferredLanguage?: string;
    learningObjectives?: string[];
    coveredConcepts?: string[];
  }) {
    return postJson<{
      resources: Array<{
        title: string;
        resourceType: 'youtube' | 'documentation' | 'article' | 'tutorial' | 'reference';
        platform: string;
        url: string;
        relevantTopic: string;
        description: string;
        verificationStatus: 'verified' | 'ai_suggested' | 'unable_to_verify';
        verificationDetail:
          | 'reachable'
          | 'unreachable'
          | 'invalid_url'
          | 'unsafe_destination'
          | 'timeout'
          | 'temporarily_unavailable'
          | 'inconclusive'
          | 'safe'
          | 'metadata_matched';
        thumbnailUrl?: string;
        channelTitle?: string;
        duration?: string;
        viewCount?: number;
        likeCount?: number;
        commentCount?: number;
        publishedAt?: string;
        coveredConcepts?: string[];
        missingConcepts?: string[];
        recommendationVersion?: string;
      }>;
    }>('/api/ai/topic-resources', payload);
  },

  generateAssessment(payload: {
    topicId: string;
    questionCount?: number;
  }) {
    return postJson<{
      assessmentId: string;
      passingScore: number;
      questions: AssessmentQuestion[];
      answers: Record<string, number>;
      violationCount: number;
      expiresAt: string;
    }>('/api/ai/generate-assessment', payload);
  },

  restoreAssessment(payload: { topicId: string }) {
    return postJson<{
      session: {
        assessmentId: string;
        passingScore: number;
        questions: AssessmentQuestion[];
        answers: Record<string, number>;
        violationCount: number;
        expiresAt: string;
      } | null;
    }>('/api/assessments/restore', payload);
  },

  saveAssessmentProgress(payload: {
    assessmentId: string;
    answers: Record<string, number>;
  }) {
    return postJson<{ ok: boolean }>('/api/assessments/progress', payload);
  },

  endAssessment(payload: { assessmentId: string }) {
    return postJson<{ ok: boolean }>('/api/assessments/end', payload);
  },

  recordAssessmentViolation(payload: {
    assessmentId: string;
    violationId: string;
  }) {
    return postJson<{
      violationCount: number;
      violationLimit: number;
      duplicate: boolean;
      shouldAutoSubmit: boolean;
    }>('/api/assessments/violation', payload);
  },

  gradeAssessment(payload: {
    assessmentId: string;
    answers: Record<string, number>;
    autoSubmit?: boolean;
  }) {
    return postJson<{
      assessmentId: string;
      topicId: string;
      score: number;
      passingScore: number;
      passed: boolean;
      correctCount: number;
      totalQuestions: number;
      weakConcepts: string[];
      resultsSummary: GradedQuestionResult[];
      unlockedTopicTitles: string[];
      attemptId: string;
    }>('/api/assessments/grade', payload);
  },

  askAssistant(payload: {
    roadmapId: string;
    topicId: string;
    subtopicTitle?: string;
    message: string;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  }) {
    return postJson<{ reply: string }>('/api/ai/assistant', {
      ...payload,
      history: payload.history.slice(-8).map((item) => ({
        role: item.role,
        text: item.text.slice(0, 1000),
      })),
    });
  },
};
