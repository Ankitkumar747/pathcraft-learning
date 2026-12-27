import { directLectureUrl, isYouTubeUrl, verifiedLectureUrl } from '../utils/lectureLinks';
import type { LearningResource } from '../types/models';

export function normalizeResourceUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const lecture = directLectureUrl(url);
    if (lecture) return lecture;
    parsed.hash = '';
    parsed.hostname = parsed.hostname.toLowerCase();
    if (parsed.pathname !== '/') parsed.pathname = parsed.pathname.replace(/\/+$/, '');
    return parsed.toString();
  } catch {
    return url.trim().toLowerCase();
  }
}

export function selectLessonResources(resources: LearningResource[]): LearningResource[] {
  return mergeResources([], resources.flatMap((item) => {
    if (item.resourceType !== 'youtube' && !isYouTubeUrl(item.url)) return [item];
    const url = verifiedLectureUrl(item);
    return url ? [{ ...item, url }] : [];
  }));
}

// learningResources has a strict Firestore allowlist. Rich metadata belongs in the
// generated-content cache and the in-memory result, not in this document.
export function resourceDocument(resource: LearningResource) {
  const { id, userId, roadmapId, topicId, subtopicId, title, resourceType, platform, url,
    relevantTopic, description, verificationStatus, isCatalogItem, recommendationVersion,
    youtubeDataExpiresAt, createdAt, updatedAt } = resource;
  return { id, userId, roadmapId, topicId, ...(subtopicId ? { subtopicId } : {}),
    title, resourceType, platform, url, relevantTopic, description, verificationStatus,
    ...(recommendationVersion ? { recommendationVersion } : {}),
    ...(youtubeDataExpiresAt ? { youtubeDataExpiresAt } : {}),
    isCatalogItem, createdAt, updatedAt };
}

export function mergeResources(
  existing: LearningResource[],
  incoming: LearningResource[],
): LearningResource[] {
  const merged = new Map<string, LearningResource>();
  for (const resource of [...existing, ...incoming]) {
    const key = normalizeResourceUrl(resource.url);
    const previous = merged.get(key);
    if (!previous) {
      merged.set(key, resource);
    } else {
      merged.set(key, { ...previous, ...resource, id: previous.id });
    }
  }
  return Array.from(merged.values());
}

export interface ResourcePersistencePolicyOptions {
  lookup: () => Promise<LearningResource[]>;
  needsLectures?: (stored: LearningResource[]) => boolean;
  generate: (videosOnly?: boolean) => Promise<LearningResource[]>;
  persist: (resources: LearningResource[]) => Promise<LearningResource[]>;
  key: string;
  bypassEmptyResultCache?: boolean;
  replaceVideoResources?: boolean;
  replaceVideoSubtopicId?: string;
}

const EMPTY_RESULT_COOLDOWN_MS = 60_000;

export function createResourcePersistencePolicy() {
  const loadInProgress = new Map<string, Promise<LearningResource[]>>();
  const failedAutomaticLoads = new Set<string>();
  const emptyResultUntil = new Map<string, number>();

  return {
    async load(options: ResourcePersistencePolicyOptions): Promise<LearningResource[]> {
      if (failedAutomaticLoads.has(options.key)) {
        throw new Error('RESOURCE_GENERATION_FAILED');
      }

      const existingRequest = loadInProgress.get(options.key);
      if (existingRequest) return existingRequest;

      const request = (async () => {
        let existing: LearningResource[];
        try {
          existing = await options.lookup();
        } catch {
          throw new Error('CACHE_READ_FAILED');
        }
        const needsVideos = existing.length > 0 && options.needsLectures?.(existing) === true;
        // Saved resources are authoritative unless a verified video recommendation is missing.
        if (existing.length > 0 && !needsVideos) return existing;
        if (options.bypassEmptyResultCache) emptyResultUntil.delete(options.key);
        const cooldownUntil = emptyResultUntil.get(options.key) || 0;
        if (cooldownUntil > Date.now()) return existing;
        if (cooldownUntil) emptyResultUntil.delete(options.key);

        try {
          const generated = await options.generate(needsVideos);
          if (generated.length === 0) {
            emptyResultUntil.set(options.key, Date.now() + EMPTY_RESULT_COOLDOWN_MS);
            return existing;
          }
          emptyResultUntil.delete(options.key);
          const persisted = await options.persist(generated);
          return mergeResources(mergeResources(generated, persisted), existing);
        } catch (error) {
          failedAutomaticLoads.add(options.key);
          throw error;
        }
      })();

      loadInProgress.set(options.key, request);
      try {
        return await request;
      } finally {
        loadInProgress.delete(options.key);
      }
    },

    async findNew(options: ResourcePersistencePolicyOptions): Promise<LearningResource[]> {
      const existingRequest = loadInProgress.get(options.key);
      if (existingRequest) return existingRequest;
      emptyResultUntil.delete(options.key);

      const request = (async () => {
        let existing: LearningResource[];
        try {
          existing = await options.lookup();
        } catch {
          throw new Error('CACHE_READ_FAILED');
        }
        const generated = await options.generate();
        if (generated.length === 0) {
          emptyResultUntil.set(options.key, Date.now() + EMPTY_RESULT_COOLDOWN_MS);
          if (!options.replaceVideoResources || !options.replaceVideoSubtopicId) return existing;
          failedAutomaticLoads.delete(options.key);
          return existing.filter((resource) =>
            resource.resourceType !== 'youtube' ||
            resource.subtopicId !== options.replaceVideoSubtopicId);
        }
        emptyResultUntil.delete(options.key);
        const persisted = await options.persist(generated);
        failedAutomaticLoads.delete(options.key);
        const replacedSubtopicIds = new Set(generated
          .filter((resource) => resource.resourceType === 'youtube' && resource.subtopicId)
          .map((resource) => resource.subtopicId));
        const retained = options.replaceVideoResources &&
          replacedSubtopicIds.size > 0
          ? existing.filter((resource) =>
            resource.resourceType !== 'youtube' ||
            !resource.subtopicId ||
            !replacedSubtopicIds.has(resource.subtopicId))
          : existing;
        return mergeResources(retained, mergeResources(generated, persisted));
      })();

      loadInProgress.set(options.key, request);
      try {
        return await request;
      } finally {
        loadInProgress.delete(options.key);
      }
    },
  };
}
