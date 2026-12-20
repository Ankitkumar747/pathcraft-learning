import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/firestore';
import type { LearningResource } from '../types/models';
import { createResourcePersistencePolicy, mergeResources } from './resourcePersistencePolicy';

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
}

function getResourceCacheKey(options: ResourceCacheOptions): string {
  return [
    options.userId,
    options.roadmapId,
    options.topicId,
    options.subtopicId || 'topic',
  ].join('_');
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

  const result = await apiClient.recommendTopicResources({
    subjectOrSkill: options.subjectOrSkill,
    topicTitle: options.topicTitle,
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

  if (!result.resources.length) return [];

  return saveTopicResources({
    userId: options.userId,
    roadmapId: options.roadmapId,
    topicId: options.topicId,
    subtopicId: options.subtopicId,
    resources: result.resources,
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
    generate: () => generateAndPersistResources(options),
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
