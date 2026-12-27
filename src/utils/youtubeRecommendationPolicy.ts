import {
  YOUTUBE_API_DATA_RETENTION_MS,
  YOUTUBE_RECOMMENDATION_VERSION,
} from '../constants/youtubeRecommendations';

interface CachedYouTubeRecommendation {
  resourceType: string;
  recommendationVersion?: string;
  youtubeDataExpiresAt?: unknown;
}

function timestampMillis(value: unknown): number | undefined {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'object' || value === null) return undefined;

  if ('toMillis' in value && typeof value.toMillis === 'function') {
    const millis = value.toMillis();
    return Number.isFinite(millis) ? millis : undefined;
  }
  if ('toDate' in value && typeof value.toDate === 'function') {
    const date = value.toDate();
    return date instanceof Date && Number.isFinite(date.getTime()) ? date.getTime() : undefined;
  }
  return undefined;
}

export function isCurrentYouTubeRecommendation(
  resource: CachedYouTubeRecommendation,
  now = Date.now(),
): boolean {
  if (resource.resourceType !== 'youtube') return true;
  const expiresAt = timestampMillis(resource.youtubeDataExpiresAt);
  return resource.recommendationVersion === YOUTUBE_RECOMMENDATION_VERSION &&
    expiresAt !== undefined &&
    expiresAt > now &&
    expiresAt - now <= YOUTUBE_API_DATA_RETENTION_MS;
}
