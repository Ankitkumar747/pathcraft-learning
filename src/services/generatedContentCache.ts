import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/firestore';
import { deserializeTopicContentFromFirestore, serializeTopicContentForFirestore } from '../utils/topicContentSerialization';
import { createCacheRequestDeduplicator } from './contentCachePolicy';
import {
  YOUTUBE_API_DATA_EXPIRY_MS,
  YOUTUBE_API_DATA_RETENTION_MS,
} from '../constants/youtubeRecommendations';

export type GeneratedContentCacheKind = 'skill-roadmap' | 'topic-content' | 'syllabus-extraction' | 'topic-resources';
export type GeneratedContentCacheScope = 'shared' | 'private';

interface GeneratedContentCacheOptions<T> {
  userId: string;
  kind: GeneratedContentCacheKind;
  scope: GeneratedContentCacheScope;
  version: string;
  key: unknown;
  forceRegenerate?: boolean;
  maxAgeMs?: number;
  isValidPayload: (value: unknown) => value is T;
  generate: () => Promise<T>;
}

export interface GeneratedContentCacheResult<T> {
  value: T;
  cacheHit: boolean;
  cacheWarning?: string;
}

const cacheRequestDeduplicator = createCacheRequestDeduplicator();
const expiredResourceCacheCleanupAt = new Map<string, number>();
const expiredResourceCacheCleanupInProgress = new Map<string, Promise<void>>();
const CACHE_CLEANUP_BATCH_SIZE = 450;
const CACHE_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

interface CacheEntry<T> {
  id: string;
  kind: GeneratedContentCacheKind;
  scope: GeneratedContentCacheScope;
  version: string;
  createdBy?: string;
  youtubeDataExpiresAt?: Timestamp;
  payload: T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeCacheKey(value: unknown): unknown {
  if (typeof value === 'string') return value.trim().replace(/\s+/g, ' ');
  if (Array.isArray(value)) return value.map(normalizeCacheKey);
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, normalizeCacheKey(item)])
    );
  }
  return value;
}

function timestampMillis(value: unknown): number | undefined {
  if (value instanceof Date) return value.getTime();
  if (typeof value !== 'object' || value === null || !('toMillis' in value) ||
      typeof value.toMillis !== 'function') return undefined;
  const millis = value.toMillis();
  return Number.isFinite(millis) ? millis : undefined;
}

async function cleanExpiredResourceCacheEntries(userId: string): Promise<void> {
  const lastCleanup = expiredResourceCacheCleanupAt.get(userId) || 0;
  if (Date.now() - lastCleanup < CACHE_CLEANUP_INTERVAL_MS) return;
  const running = expiredResourceCacheCleanupInProgress.get(userId);
  if (running) return running;

  const cleanup = (async () => {
    const cutoff = Timestamp.fromMillis(Date.now() - YOUTUBE_API_DATA_RETENTION_MS);
    for (const scope of ['shared', 'private'] as const) {
      for (;;) {
        const constraints = [
          where('kind', '==', 'topic-resources'),
          where('scope', '==', scope),
          where('createdAt', '<=', cutoff),
          ...(scope === 'private' ? [where('createdBy', '==', userId)] : []),
          limit(CACHE_CLEANUP_BATCH_SIZE),
        ];
        const stale = await getDocs(query(collection(db, 'generatedContentCache'), ...constraints));
        if (stale.empty) break;

        const batch = writeBatch(db);
        stale.docs.forEach((cacheDoc) => batch.delete(cacheDoc.ref));
        await batch.commit();
        if (stale.size < CACHE_CLEANUP_BATCH_SIZE) break;
      }
    }
    expiredResourceCacheCleanupAt.set(userId, Date.now());
  })().finally(() => expiredResourceCacheCleanupInProgress.delete(userId));

  expiredResourceCacheCleanupInProgress.set(userId, cleanup);
  return cleanup;
}

async function createCacheId(options: GeneratedContentCacheOptions<unknown>): Promise<string> {
  const cacheIdentity = JSON.stringify({
    kind: options.kind,
    scope: options.scope,
    version: options.version,
    userId: options.scope === 'private' ? options.userId : undefined,
    key: normalizeCacheKey(options.key),
  });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cacheIdentity));
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `gcache_${hash}`;
}

function readCacheEntry<T>(
  value: unknown,
  options: GeneratedContentCacheOptions<T>,
  id: string
): T | null {
  if (
    !isRecord(value) ||
    value.id !== id ||
    value.kind !== options.kind ||
    value.scope !== options.scope ||
    value.version !== options.version ||
    (options.scope === 'private' && value.createdBy !== options.userId) ||
    (options.scope === 'shared' && 'createdBy' in value) ||
    !options.isValidPayload(
      options.kind === 'topic-content'
        ? deserializeTopicContentFromFirestore(value.payload)
        : value.payload
    )
  ) {
    return null;
  }
  if (options.maxAgeMs !== undefined) {
    const expiresAt = timestampMillis(value.youtubeDataExpiresAt);
    if (expiresAt === undefined || expiresAt <= Date.now() ||
        expiresAt - Date.now() > options.maxAgeMs) return null;
  }
  return (
    options.kind === 'topic-content'
      ? deserializeTopicContentFromFirestore(value.payload)
      : value.payload
  ) as T | null;
}

export async function generateWithContentCache<T>(
  options: GeneratedContentCacheOptions<T>
): Promise<GeneratedContentCacheResult<T>> {
  if (options.kind === 'topic-resources' && options.maxAgeMs !== undefined) {
    await cleanExpiredResourceCacheEntries(options.userId);
  }
  const id = await createCacheId(options);
  const cacheRef = doc(db, 'generatedContentCache', id);
  return cacheRequestDeduplicator.run(id, async (): Promise<GeneratedContentCacheResult<T>> => {
    let cacheReadError: unknown;
    let immutableLessonExists = false;
    if (!options.forceRegenerate) {
      try {
        const snapshot = await getDoc(cacheRef);
        if (snapshot.exists()) {
          const cached = readCacheEntry(snapshot.data(), options, id);
          if (cached !== null) return { value: cached, cacheHit: true };
          const data = snapshot.data();
          const expiresAt = timestampMillis(data.youtubeDataExpiresAt);
          const createdAt = timestampMillis(data.createdAt);
          const expired = options.maxAgeMs !== undefined &&
            ((expiresAt !== undefined && expiresAt <= Date.now()) ||
              (expiresAt === undefined && createdAt !== undefined &&
                Date.now() - createdAt >= options.maxAgeMs));
          if (options.kind === 'topic-resources' && expired) {
            await deleteDoc(cacheRef);
          }
          immutableLessonExists = options.kind === 'topic-content';
        }
      } catch (error) {
        cacheReadError = error;
        throw new Error('CACHE_READ_FAILED');
      }
    }

    const generated = await options.generate();
    // Never pin an empty discovery result in an immutable cache document.
    if (options.kind === 'topic-resources' && Array.isArray(generated) && generated.length === 0) {
      return { value: generated, cacheHit: false };
    }
    // Learners cannot overwrite an existing cache document. Save the fresh lesson
    // to the learner's subtopic instead of trying to repair an invalid entry.
    if (immutableLessonExists) {
      return { value: generated, cacheHit: false, cacheWarning: 'Existing lesson cache could not be replaced.' };
    }
    const entry: CacheEntry<T> = {
      id,
      kind: options.kind,
      scope: options.scope,
      version: options.version,
      ...(options.maxAgeMs !== undefined
        ? { youtubeDataExpiresAt: Timestamp.fromMillis(Date.now() + YOUTUBE_API_DATA_EXPIRY_MS) }
        : {}),
      ...(options.scope === 'private' ? { createdBy: options.userId } : {}),
      payload: (
        options.kind === 'topic-content'
          ? serializeTopicContentForFirestore(generated as never)
          : generated
      ) as T,
    };

    try {
      await setDoc(cacheRef, { ...entry, createdAt: serverTimestamp() });
      return { value: generated, cacheHit: false };
    } catch (writeError) {
      // A forced refresh must never substitute an older lesson for the new response.
      if (!options.forceRegenerate || !['topic-content', 'topic-resources'].includes(options.kind)) {
        try {
          const snapshot = await getDoc(cacheRef);
          if (snapshot.exists()) {
            const cached = readCacheEntry(snapshot.data(), options, id);
            if (cached !== null) return { value: cached, cacheHit: true };
          }
        } catch (readError) {
          cacheReadError = readError;
        }
      }

      const getSafeErrorCode = (error: unknown): string | null => {
        if (typeof error === 'object' && error !== null && 'code' in error) {
          const code = (error as { code?: unknown }).code;
          return typeof code === 'string' ? code : null;
        }
        return null;
      };
      console.warn(JSON.stringify({
        event: 'generated_content_cache_write_failed',
        kind: options.kind,
        scope: options.scope,
        writeErrorCode: getSafeErrorCode(writeError),
        readErrorCode: cacheReadError ? getSafeErrorCode(cacheReadError) : null,
      }));
      return {
        value: generated,
        cacheHit: false,
        cacheWarning: 'This result was generated but could not be saved for future reuse.',
      };
    }
  });
}
