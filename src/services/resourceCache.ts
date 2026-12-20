import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/firestore';
import type { LearningResource } from '../types/models';
import { createResourcePersistencePolicy, mergeResources } from './resourcePersistencePolicy';
import { generateWithContentCache } from './generatedContentCache';
import { getSharedResourceKey } from '../utils/sharedContentCacheKeys';

interface ResourceCacheOptions {
  userId: string;
  roadmapId: string;
  topicId: string;
  subtopicId?: string;
}

interface ResourceGenerationOptions extends ResourceCacheOptions {
  topicTitle: string;
  subjectOrSkill: string;
  subtopics: string[];
  weakConcepts?: string[];
  feedbackNote?: string;
  lastScore?: number;
  learningGoal?: string;
  skillLevel?: string;
  preferredLanguage?: string;
  learningObjectives?: string[];
  coveredConcepts?: string[];
  forceRegenerate?: boolean;
}

interface GeneratedResourcePayload {
  title: string;
  resourceType: 'youtube' | 'documentation' | 'article' | 'tutorial' | 'reference';
  platform: string;
  url: string;
  relevantTopic: string;
  description: string;
  verificationStatus: 'verified' | 'ai_suggested' | 'unable_to_verify';
  verificationDetail?: string;
  thumbnailUrl?: string;
  channelTitle?: string;
  duration?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  publishedAt?: string;
  coveredConcepts?: string[];
  missingConcepts?: string[];
}

function getResourceCacheKey(options: ResourceGenerationOptions): string {
  const shared = getSharedResourceKey({
    subjectOrSkill: options.subjectOrSkill,
    topicTitle: options.topicTitle,
    subtopicTitle: options.subtopicId,
    subtopics: options.subtopics,
    weakConcepts: options.weakConcepts,
    feedbackNote: options.feedbackNote,
    lastScore: options.lastScore,
    learningGoal: options.learningGoal,
    skillLevel: options.skillLevel,
    preferredLanguage: options.preferredLanguage,
    learningObjectives: options.learningObjectives,
    coveredConcepts: options.coveredConcepts,
  });
  return JSON.stringify(shared.key);
}

export async function getCachedResources(options: ResourceCacheOptions): Promise<LearningResource[]> {
  const constraints = [
    where('userId', '==', options.userId),
    where('roadmapId', '==', options.roadmapId),
    where('topicId', '==', options.topicId),
  ];
  if (options.subtopicId) {
    constraints.push(where('subtopicId', '==', options.subtopicId));
  }

  const snapshot = await getDocs(query(collection(db, 'learningResources'), ...constraints));
  return snapshot.docs
    .map((resourceDoc) => resourceDoc.data() as LearningResource)
    .filter((resource) => !resource.isCatalogItem);
}

export async function generateAndPersistResources(options: ResourceGenerationOptions): Promise<LearningResource[]> {
  const { apiClient } = await import('./apiClient');
  const { saveTopicResources } = await import('./firestoreService');
  const shared = getSharedResourceKey({
    subjectOrSkill: options.subjectOrSkill,
    topicTitle: options.topicTitle,
    subtopicTitle: options.subtopicId,
    subtopics: options.subtopics,
    weakConcepts: options.weakConcepts,
    feedbackNote: options.feedbackNote,
    lastScore: options.lastScore,
    learningGoal: options.learningGoal,
    skillLevel: options.skillLevel,
    preferredLanguage: options.preferredLanguage,
    learningObjectives: options.learningObjectives,
    coveredConcepts: options.coveredConcepts,
  });

  const cached = await generateWithContentCache({
    userId: options.userId,
    kind: 'topic-resources',
    scope: shared.scope,
    version: 'topic-resources-v1',
    key: shared.key,
    forceRegenerate: options.forceRegenerate,
    isValidPayload: (value): value is GeneratedResourcePayload[] =>
      Array.isArray(value) && value.length > 0 && value.every((item) =>
        typeof item === 'object' && item !== null &&
        typeof (item as Record<string, unknown>).title === 'string' &&
        typeof (item as Record<string, unknown>).url === 'string'
      ),
    generate: async () => {
      const result = await apiClient.recommendTopicResources({
        subjectOrSkill: options.subjectOrSkill,
        topicTitle: options.topicTitle,
        subtopicTitle: options.subtopicId,
        subtopics: options.subtopics,
        weakConcepts: options.weakConcepts,
        feedbackNote: options.feedbackNote,
        lastScore: options.lastScore,
        learningGoal: options.learningGoal,
        skillLevel: options.skillLevel,
        preferredLanguage: options.preferredLanguage,
        learningObjectives: options.learningObjectives,
        coveredConcepts: options.coveredConcepts,
      });
      return result.resources;
    },
  });

  if (!cached.value.length) return [];

  return saveTopicResources({
    userId: options.userId,
    roadmapId: options.roadmapId,
    topicId: options.topicId,
    subtopicId: options.subtopicId,
    resources: cached.value,
  });
}

const resourcePersistencePolicy = createResourcePersistencePolicy();

export async function getOrGenerateResources(options: ResourceGenerationOptions): Promise<LearningResource[]> {
  return resourcePersistencePolicy.load({
    key: getResourceCacheKey(options),
    lookup: () => getCachedResources(options),
    generate: () => generateAndPersistResources(options),
    persist: async (resources) => resources,
  });
}

export async function refreshResources(options: ResourceGenerationOptions): Promise<LearningResource[]> {
  return resourcePersistencePolicy.findNew({
    key: getResourceCacheKey(options),
    lookup: () => getCachedResources(options),
    generate: () => generateAndPersistResources({ ...options, forceRegenerate: true }),
    persist: async (resources) => resources,
  });
}

export async function deleteLessonResources(options: ResourceCacheOptions): Promise<void> {
  const existing = await getCachedResources(options);
  if (existing.length === 0) return;

  const batch = writeBatch(db);
  for (const resource of existing) {
    batch.delete(doc(db, 'learningResources', resource.id));
  }
  await batch.commit();
}

export { mergeResources };
