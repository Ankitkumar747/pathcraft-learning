interface YouTubeSearchItem {
  id?: { videoId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    description?: string;
    thumbnails?: Record<string, { url?: string }>;
    publishedAt?: string;
  };
}

interface YouTubeVideoItem {
  id?: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    description?: string;
    thumbnails?: Record<string, { url?: string }>;
    publishedAt?: string;
  };
  contentDetails?: { duration?: string };
  statistics?: {
    viewCount?: string;
    likeCount?: string;
    commentCount?: string;
  };
}

export interface DiscoveredYouTubeResource {
  title: string;
  resourceType: 'youtube';
  platform: string;
  url: string;
  relevantTopic: string;
  description: string;
  verificationStatus: 'ai_suggested';
  verificationDetail: 'metadata_matched';
  thumbnailUrl?: string;
  channelTitle?: string;
  duration?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  publishedAt?: string;
  coveredConcepts: string[];
  missingConcepts: string[];
}

function readJson<T>(value: unknown): T | null {
  if (typeof value !== 'object' || value === null) return null;
  return value as T;
}

function parseDuration(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return undefined;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function toNumber(value: string | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const result = Number(value);
  return Number.isFinite(result) ? result : undefined;
}

function normalizeText(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function matchConcepts(concepts: string[], text: string): string[] {
  const normalized = normalizeText(text);
  return concepts.filter((concept) => {
    const key = normalizeText(concept);
    if (!key) return false;
    const words = key.split(' ').filter((word) => word.length >= 4);
    return words.length > 0 && words.every((word) => normalized.includes(word));
  });
}

export async function discoverYouTubeResources(input: {
  subjectOrSkill: string;
  topicTitle: string;
  subtopicTitle?: string;
  learningObjectives?: string[];
  coveredConcepts?: string[];
  preferredLanguage?: string;
  skillLevel?: string;
}): Promise<DiscoveredYouTubeResource[]> {
  const apiKey = process.env.YOUTUBE_DATA_API_KEY?.trim();
  if (!apiKey) return [];

  const subject = input.subjectOrSkill.trim();
  const subtopic = input.subtopicTitle?.trim();
  const topic = input.topicTitle.trim();
  const language = input.preferredLanguage?.trim();
  const queryParts = [subtopic || topic, subject, 'tutorial explanation'];
  if (language && language.toLocaleLowerCase() !== 'english') queryParts.push(language);
  const query = queryParts.filter(Boolean).join(' ');

  try {
    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('videoEmbeddable', 'true');
    searchUrl.searchParams.set('maxResults', '10');
    searchUrl.searchParams.set('q', query);
    searchUrl.searchParams.set('safeSearch', 'strict');
    searchUrl.searchParams.set('key', apiKey);

    const searchResponse = await fetch(searchUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!searchResponse.ok) return [];
    const searchJson = readJson<{ items?: YouTubeSearchItem[] }>(await searchResponse.json());
    const videoIds = (searchJson?.items || [])
      .map((item) => item.id?.videoId)
      .filter((id): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(id));
    if (videoIds.length === 0) return [];

    const videosUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    videosUrl.searchParams.set('part', 'snippet,contentDetails,statistics');
    videosUrl.searchParams.set('id', videoIds.join(','));
    videosUrl.searchParams.set('key', apiKey);
    const videosResponse = await fetch(videosUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!videosResponse.ok) return [];
    const videosJson = readJson<{ items?: YouTubeVideoItem[] }>(await videosResponse.json());

    const concepts = Array.from(new Set([
      ...((input.learningObjectives || []).filter((item) => item.trim())),
      ...((input.coveredConcepts || []).filter((item) => item.trim())),
    ])).slice(0, 12);
    const focus = normalizeText([subtopic || topic, subject].join(' '));

    const ranked = (videosJson?.items || [])
      .filter((item): item is YouTubeVideoItem & { id: string } =>
        typeof item.id === 'string' &&
        /^[A-Za-z0-9_-]{6,20}$/.test(item.id),
      )
      .map((item) => {
        const title = item.snippet?.title?.trim() || '';
        const description = item.snippet?.description?.trim() || '';
        const metadataText = `${title}\n${description}\n${item.snippet?.channelTitle || ''}`;
        const normalizedMetadata = normalizeText(metadataText);
        const covered = matchConcepts(concepts, metadataText);
        const missing = concepts.filter((concept) => !covered.includes(concept));
        const titleAndTopicMatch = normalizeText(`${subtopic || topic}`).split(' ').filter((word) => word.length >= 4)
          .every((word) => normalizedMetadata.includes(word));
        const subjectMatch = focus ? normalizedMetadata.includes(normalizeText(subject)) : true;
        const viewCount = toNumber(item.statistics?.viewCount);
        const engagement = (viewCount || 0) + (toNumber(item.statistics?.likeCount) || 0) * 20 +
          (toNumber(item.statistics?.commentCount) || 0) * 50;
        const rank =
          (titleAndTopicMatch ? 100 : 0) +
          (subjectMatch ? 20 : 0) +
          covered.length * 12 -
          missing.length * 2 +
          Math.min(10, Math.log10(engagement + 10));
        return { item, title, description, covered, missing, rank };
      })
      .filter((entry) => entry.title)
      .sort((left, right) => right.rank - left.rank)
      .slice(0, 3);

    return ranked.map(({ item, title, description, covered, missing }) => ({
      title,
      resourceType: 'youtube',
      platform: item.snippet?.channelTitle?.trim() || 'YouTube',
      url: `https://www.youtube.com/watch?v=${item.id}`,
      relevantTopic: subtopic || topic,
      description: description
        ? `${description.slice(0, 240).replace(/\s+/g, ' ').trim()}`
        : `YouTube video selected from metadata matching "${subtopic || topic}".`,
      verificationStatus: 'ai_suggested',
      verificationDetail: 'metadata_matched',
      thumbnailUrl:
        item.snippet?.thumbnails?.maxres?.url ||
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        item.snippet?.thumbnails?.default?.url,
      channelTitle: item.snippet?.channelTitle?.trim(),
      duration: parseDuration(item.contentDetails?.duration),
      viewCount: toNumber(item.statistics?.viewCount),
      likeCount: toNumber(item.statistics?.likeCount),
      commentCount: toNumber(item.statistics?.commentCount),
      publishedAt: item.snippet?.publishedAt,
      coveredConcepts: covered,
      missingConcepts: missing,
    }));
  } catch {
    return [];
  }
}
