import { doc, getDoc, getDocs, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/firestore';
import { generateSafeId } from '../firebase/schemaConstants';
import { handleFirestoreError, OperationType } from '../firebase/errorHandling';
import { sanitizeString, SCHEMA_LIMITS } from '../firebase/schemaConstants';
import type { LearningResource, ResourceType } from '../types/models';

interface ResourceCacheOptions {
  userId: string;
  roadmapId: string;
  topicId: string;
  subtopicId?: string;
}

interface ResourceCacheResult {
  resources: LearningResource[];
  fromCache: boolean;
  error?: string;
}

/**
 * Generate a stable cache key for resources based on the lesson context
 */
function getResourceCacheKey(options: ResourceCacheOptions): string {
  const parts = [
    options.userId,
    options.roadmapId,
    options.topicId,
    options.subtopicId || 'topic',
  ];
  return parts.join('_');
}

/**
 * Check if cached resources are still valid (not stale)
 */
function isCacheValid(resource: LearningResource, maxAgeMs = 7 * 24 * 60 * 60 * 1000): boolean {
  if (!resource.updatedAt) return false;
  const updatedAt = typeof resource.updatedAt === 'object' && 'toMillis' in resource.updatedAt
    ? (resource.updatedAt as { toMillis: () => number }).toMillis()
    : typeof resource.updatedAt === 'string'
      ? Date.parse(resource.updatedAt)
      : 0;
  return Date.now() - updatedAt < maxAgeMs;
}

/**
 * Get cached resources for a lesson from Firestore
 */
export async function getCachedResources(options: ResourceCacheOptions): Promise<LearningResource[]> {
  try {
    const constraints = [
      where('userId', '==', options.userId),
      where('roadmapId', '==', options.roadmapId),
      where('topicId', '==', options.topicId),
    ];
    if (options.subtopicId) {
      constraints.push(where('subtopicId', '==', options.subtopicId));
    }

    const q = query(collection(db, 'learningResources'), ...constraints);
    const snapshot = await getDocs(q);
    
    return snapshot.docs
      .map((doc) => doc.data() as LearningResource)
      .filter(r => !r.isCatalogItem) // Only user-generated resources
      .filter(isCacheValid);
  } catch (error) {
    // Re-throw to let caller handle the error appropriately
    throw error;
  }
}

/**
 * Generate and persist new resources, avoiding duplicates
 */
export async function generateAndPersistResources(options: {
  userId: string;
  roadmapId: string;
  topicId: string;
  subtopicId?: string;
  topicTitle: string;
  subjectOrSkill: string;
  subtopics: string[];
  weakConcepts?: string[];
  lastScore?: number;
  learningGoal?: string;
  skillLevel?: string;
  preferredLanguage?: string;
  learningObjectives?: string[];
  coveredConcepts?: string[];
}): Promise<LearningResource[]> {
  // Import apiClient dynamically to avoid circular dependency
  const { apiClient } = await import('./apiClient');
  const { saveTopicResources } = await import('./firestoreService');

  // Generate resources via API
  const result = await apiClient.recommendTopicResources({
    subjectOrSkill: options.subjectOrSkill,
    topicTitle: options.topicTitle,
    subtopicTitle: options.subtopicTitle,
    subtopics: options.subtopics,
    weakConcepts: options.weakConcepts,
    lastScore: options.lastScore,
    learningGoal: options.learningGoal,
    skillLevel: options.skillLevel,
    preferredLanguage: options.preferredLanguage,
    learningObjectives: options.learningObjectives,
    coveredConcepts: options.coveredConcepts,
  });

  if (!result.resources.length) {
    return [];
  }

  // Persist to Firestore
  const saved = await saveTopicResources({
    userId: options.userId,
    roadmapId: options.roadmapId,
    topicId: options.topicId,
    subtopicId: options.subtopicId,
    resources: result.resources,
  });

  // Enrich with YouTube metadata from the original result
  return saved.map(savedResource => {
    const original = result.resources.find(r => r.url === savedResource.url);
    return original ? { ...savedResource, ...original } : savedResource;
  });
}

/**
 * Check if resources are currently being generated for a lesson
 * Uses a client-side in-memory map for deduplication
 */
const generationInProgress = new Map<string, Promise<LearningResource[]>>();

export async function getOrGenerateResources(options: ResourceCacheOptions & {
  topicTitle: string;
  subjectOrSkill: string;
  subtopics: string[];
  weakConcepts?: string[];
  lastScore?: number;
  learningGoal?: string;
  skillLevel?: string;
  preferredLanguage?: string;
  learningObjectives?: string[];
  coveredConcepts?: string[];
}): Promise<LearningResource[]> {
  const cacheKey = `${options.userId}_${options.roadmapId}_${options.topicId}_${options.subtopicId || 'topic'}`;

  // Check if generation is already in progress
  if (generationInProgress.has(cacheKey)) {
    return generationInProgress.get(cacheKey)!;
  }

  // Try to load from cache first
  let cached: LearningResource[] = [];
  let cacheReadFailed = false;
  
  try {
    cached = await getCachedResources(options);
    if (cached.length > 0) {
      return cached;
    }
  } catch (error) {
    cacheReadFailed = true;
    console.warn('Resource cache read failed:', error);
  }

  // If cache read failed, don't auto-generate - let user decide
  if (cacheReadFailed) {
    throw new Error('CACHE_READ_FAILED');
  }

  // No cached resources - start generation
  const generationPromise = (async () => {
    try {
      const generated = await generateAndPersistResources({
        userId: options.userId,
        roadmapId: options.roadmapId,
        topicId: options.topicId,
        subtopicId: options.subtopicId,
        topicTitle: options.topicTitle,
        subjectOrSkill: options.subjectOrSkill,
        subtopics: options.subtopics,
        weakConcepts: options.weakConcepts,
        lastScore: options.lastScore,
        learningGoal: options.learningGoal,
        skillLevel: options.skillLevel,
        preferredLanguage: options.preferredLanguage,
        learningObjectives: options.learningObjectives,
        coveredConcepts: options.coveredConcepts,
      });
      return generated;
    } finally {
      generationInProgress.delete(cacheKey);
    }
  })();

  generationInProgress.set(cacheKey, generationPromise);
  return generationPromise;
}

/**
 * Force regenerate resources (manual refresh)
 */
export async function refreshResources(options: ResourceCacheOptions & {
  topicTitle: string;
  subjectOrSkill: string;
  subtopics: string[];
  weakConcepts?: string[];
  lastScore?: number;
  learningGoal?: string;
  skillLevel?: string;
  preferredLanguage?: string;
  learningObjectives?: string[];
  coveredConcepts?: string[];
}): Promise<LearningResource[]> {
  const cacheKey = `${options.userId}_${options.roadmapId}_${options.topicId}_${options.subtopicId || 'topic'}`;
  
  // Cancel any in-progress generation
  if (generationInProgress.has(cacheKey)) {
    // Note: We can't actually cancel the promise, but we'll ignore its result
    generationInProgress.delete(cacheKey);
  }

  // Delete existing cached resources
  try {
    const existing = await getCachedResources(options);
    if (existing.length > 0) {
      const batch = writeBatch(db);
      for (const resource of existing) {
        batch.delete(doc(db, 'learningResources', resource.id));
      }
      await batch.commit();
    }
  } catch (error) {
    console.warn('Failed to delete old resources:', error);
  }

  // Generate fresh resources
  return generateAndPersistResources({
    userId: options.userId,
    roadmapId: options.roadmapId,
    topicId: options.topicId,
    subtopicId: options.subtopicId,
    topicTitle: options.topicTitle,
    subjectOrSkill: options.subjectOrSkill,
    subtopics: options.subtopics,
    weakConcepts: options.weakConcepts,
    lastScore: options.lastScore,
    learningGoal: options.learningGoal,
    skillLevel: options.skillLevel,
    preferredLanguage: options.preferredLanguage,
    learningObjectives: options.learningObjectives,
    coveredConcepts: options.coveredConcepts,
  });
}

/**
 * Delete resources for a specific lesson
 */
export async function deleteLessonResources(options: ResourceCacheOptions): Promise<void> {
  try {
    const existing = await getCachedResources(options);
    if (existing.length > 0) {
      const batch = writeBatch(db);
      for (const resource of existing) {
        batch.delete(doc(db, 'learningResources', resource.id));
      }
      await batch.commit();
    }
  } catch (error) {
    console.warn('Failed to delete lesson resources:', error);
  }
}