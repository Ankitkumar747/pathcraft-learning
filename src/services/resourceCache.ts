import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/firestore';
import type { LearningResource } from '../types/models';
import { verifiedLectureUrl, isYouTubeUrl } from '../utils/lectureLinks';
import { createResourcePersistencePolicy, mergeResources, selectLessonResources } from './resourcePersistencePolicy';
import { generateWithContentCache } from './generatedContentCache';
import { getSharedResourceKey } from '../utils/sharedContentCacheKeys';
import {
  YOUTUBE_API_DATA_RETENTION_MS,
  YOUTUBE_RECOMMENDATION_VERSION,
} from '../constants/youtubeRecommendations';
import { isCurrentYouTubeRecommendation } from '../utils/youtubeRecommendationPolicy';

interface ResourceCacheOptions {
  userId: string;
  roadmapId: string;
  topicId: string;
  subtopicId?: string;
}

interface ResourceGenerationOptions extends ResourceCacheOptions {
  subtopicTitle?: string;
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
  forceRefresh?: boolean;
  replaceVideos?: boolean;
  videosOnly?: boolean;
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
  recommendationVersion?: string;
}

function getResourceCacheKey(options: ResourceGenerationOptions): string {
  const shared = getSharedResourceKey(options);
  return JSON.stringify([options.userId, options.roadmapId, options.topicId, options.subtopicId, shared.key]);
}

export async function getCachedResources(options: ResourceCacheOptions): Promise<LearningResource[]> {
  const constraints = [
    where('userId', '==', options.userId),
    where('roadmapId', '==', options.roadmapId),
    where('topicId', '==', options.topicId),
  ];

  const snapshot = await getDocs(query(collection(db, 'learningResources'), ...constraints));
  const resources = snapshot.docs.map((resourceDoc) => ({
    ref: resourceDoc.ref,
    resource: resourceDoc.data() as LearningResource,
  }));
  const expired = resources.filter(({ resource }) =>
    !resource.isCatalogItem &&
    resource.resourceType === 'youtube' &&
    !isCurrentYouTubeRecommendation(resource),
  );
  for (let index = 0; index < expired.length; index += 450) {
    const batch = writeBatch(db);
    expired.slice(index, index + 450).forEach(({ ref: resourceRef }) => batch.delete(resourceRef));
    await batch.commit();
  }

  return resources
    .map(({ resource }) => resource)
    .filter((resource) =>
      !resource.isCatalogItem &&
      (resource.resourceType !== 'youtube' || isCurrentYouTubeRecommendation(resource)) &&
      (!options.subtopicId ||
        !resource.subtopicId ||
        resource.subtopicId === options.subtopicId)
    );
}

export async function generateAndPersistResources(options: ResourceGenerationOptions): Promise<LearningResource[]> {
  const { apiClient } = await import('./apiClient');
  const { saveTopicResources } = await import('./firestoreService');
  const shared = getSharedResourceKey(options);

  const cached = await generateWithContentCache({
    userId: options.userId,
    kind: 'topic-resources',
    scope: shared.scope,
    version: options.videosOnly
      ? `topic-lectures-${YOUTUBE_RECOMMENDATION_VERSION}`
      : `topic-resources-${YOUTUBE_RECOMMENDATION_VERSION}`,
    key: shared.key,
    forceRegenerate: options.forceRegenerate,
    maxAgeMs: YOUTUBE_API_DATA_RETENTION_MS,
    isValidPayload: (value): value is GeneratedResourcePayload[] =>
      Array.isArray(value) && value.length > 0 && value.every((item) =>
        typeof item === 'object' && item !== null &&
        typeof (item as Record<string, unknown>).title === 'string' &&
        typeof item.url === 'string' &&
        (item.resourceType === 'youtube'
          ? Boolean(verifiedLectureUrl(item)) &&
            item.recommendationVersion === YOUTUBE_RECOMMENDATION_VERSION
          : !isYouTubeUrl(item.url))
      ),
    generate: async () => {
      const result = await apiClient.recommendTopicResources({
        videosOnly: options.videosOnly,
        subjectOrSkill: options.subjectOrSkill,
        topicTitle: options.topicTitle,
        subtopicTitle: options.subtopicTitle,
        forceRefresh: options.forceRefresh,
        subtopics: options.subtopics,
        weakConcepts: options.weakConcepts,
        feedbackNote: options.feedbackNote,
        lastScore: options.lastScore,
        learningGoal: options.learningGoal,
        skillLevel: options.skillLevel,
        preferredLanguage: options.preferredLanguage,
        learningObjectives: options.learningObjectives,
        coveredConcepts: options.coveredConcepts?.slice(0, 12).map((item) => item.slice(0, 240)),
      });
      return result.resources.filter((item) => item.resourceType === 'youtube'
        ? Boolean(verifiedLectureUrl(item))
        : !options.videosOnly && !isYouTubeUrl(item.url));
    },
  });

  if (!cached.value.length && !options.replaceVideos) return [];

  return saveTopicResources({
    userId: options.userId,
    roadmapId: options.roadmapId,
    topicId: options.topicId,
    subtopicId: options.subtopicId,
    replaceVideos: options.replaceVideos,
    resources: cached.value,
  });
}

const resourcePersistencePolicy = createResourcePersistencePolicy();

export async function getOrGenerateResources(options: ResourceGenerationOptions): Promise<LearningResource[]> {
  return resourcePersistencePolicy.load({
    key: getResourceCacheKey(options),
    bypassEmptyResultCache: options.forceRefresh === true || options.forceRegenerate === true,
    lookup: () => getCachedResources(options),
    needsLectures: (stored) => !selectLessonResources(stored).some(verifiedLectureUrl),
    generate: (videosOnly) => generateAndPersistResources({ ...options, videosOnly }),
    persist: async (resources) => resources,
  });
}

export async function refreshResources(options: ResourceGenerationOptions): Promise<LearningResource[]> {
  return resourcePersistencePolicy.findNew({
    key: getResourceCacheKey(options),
    lookup: () => getCachedResources(options),
    generate: () => generateAndPersistResources({
      ...options,
      forceRegenerate: true,
      forceRefresh: true,
      replaceVideos: true,
      videosOnly: true,
    }),
    replaceVideoResources: true,
    replaceVideoSubtopicId: options.subtopicId,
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
