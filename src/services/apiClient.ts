import { auth } from '../firebase/auth';
import { TOPIC_CONTENT_CACHE_VERSION } from '../constants/studyContent';
import {
  isQualityTopicContent,
  type TopicContentContext,
} from '../utils/topicContentQuality';
import { normalizeRoadmapPrerequisites } from '../utils/roadmapPrerequisites';
import { SCHEMA_LIMITS } from '../firebase/schemaConstants';
import type { AssessmentQuestion, GradedQuestionResult, TopicContent } from '../types/models';
import {
  generateWithContentCache,
  type GeneratedContentCacheResult,
} from './generatedContentCache';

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

function getTopicContentCacheKey(payload: TopicContentPayload) {
  return {
    roadmapTitle: payload.roadmapTitle.trim().toLocaleLowerCase(),
    roadmapMode: payload.roadmapMode.trim().toLocaleLowerCase(),
    subjectOrSkill: payload.subjectOrSkill.trim().toLocaleLowerCase(),
    topicTitle: payload.topicTitle.trim().toLocaleLowerCase(),
    subtopicTitle: (payload.subtopicTitle || '').trim().toLocaleLowerCase(),
    subtopics: payload.subtopics.map((item) => item.trim().toLocaleLowerCase()),
    skillLevel: payload.skillLevel.trim().toLocaleLowerCase(),
    learningGoal: payload.learningGoal.trim().toLocaleLowerCase(),
    preferredLanguage: payload.preferredLanguage.trim().toLocaleLowerCase(),
    learningObjectives: payload.learningObjectives.map((item) => item.trim().toLocaleLowerCase()),
  };
}

function getTopicContentCacheScope(payload: TopicContentPayload): 'private' | 'shared' {
  return payload.learningGoal.trim() ? 'private' : 'shared';
}

export const apiClient = {
  deleteRoadmap(roadmapId: string): Promise<{ ok: boolean }> {
    return deleteJson(`/api/roadmaps/${encodeURIComponent(roadmapId)}`);
  },

  generateSkillRoadmap(payload: {
    skill: string;
    skillLevel: string;
    learningGoal: string;
    preferredLanguage: string;
  }): Promise<GeneratedContentCacheResult<GeneratedSkillRoadmapResponse>> {
    const userId = auth.currentUser?.uid;
    if (!userId) throw new Error('Please sign in to use AI features.');
    const scope = payload.learningGoal.trim() ? 'private' : 'shared';
    return generateWithContentCache({
      userId,
      kind: 'skill-roadmap',
      scope,
      version: 'skill-roadmap-v3',
      key: {
        ...payload,
        skill: payload.skill.trim().toLocaleLowerCase(),
        preferredLanguage: payload.preferredLanguage.trim().toLocaleLowerCase(),
      },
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
    return generateWithContentCache({
      userId,
      kind: 'syllabus-extraction',
      scope: 'private',
      version: 'syllabus-extraction-v1',
      key: payload,
      isValidPayload: isExtractedSyllabus,
      generate: () => postJson<ExtractedSyllabusResponse>('/api/ai/extract-syllabus', payload),
    });
  },

  generateTopicContent(
    payload: TopicContentPayload,
    options: { bypassCache?: boolean } = {}
  ): Promise<GeneratedContentCacheResult<TopicContent>> {
    const userId = auth.currentUser?.uid;
    if (!userId) throw new Error('Please sign in to use AI features.');
    const normalizedPayload = normalizeTopicContentPayload(payload);
    if (options.bypassCache) {
      return postJson<TopicContent>('/api/ai/topic-content', normalizedPayload).then((value) => ({
        value,
        cacheHit: false,
      }));
    }
    return generateWithContentCache({
      userId,
      kind: 'topic-content',
      scope: getTopicContentCacheScope(normalizedPayload),
      version: TOPIC_CONTENT_CACHE_VERSION,
      key: getTopicContentCacheKey(normalizedPayload),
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
    return generateWithContentCache({
      userId,
      kind: 'topic-content',
      scope: getTopicContentCacheScope(normalizedPayload),
      version: TOPIC_CONTENT_CACHE_VERSION,
      key: getTopicContentCacheKey(normalizedPayload),
      isValidPayload: (value) => isQualityTopicContent(value, toTopicContentContext(normalizedPayload)),
      generate: async () => cacheableContent,
    });
  },

  recommendTopicResources(payload: {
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

  gradeAssessment(payload: {
    assessmentId: string;
    answers: Record<string, number>;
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
