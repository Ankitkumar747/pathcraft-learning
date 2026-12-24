interface YouTubeSearchItem {
  id?: { videoId?: string };
}

interface YouTubeVideoItem {
  id?: string;
  status?: { privacyStatus?: string; embeddable?: boolean; uploadStatus?: string };
  snippet?: {
    defaultAudioLanguage?: string;
    defaultLanguage?: string;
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
  verificationStatus: 'ai_suggested' | 'unable_to_verify';
  verificationDetail: 'metadata_matched' | 'inconclusive';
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
  return value.toLowerCase().replace(/\bc\s*#/g, 'csharp').replace(/\bc\+\+/g, 'cpp')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

export function getYouTubeLanguageCode(language: string | undefined): string | undefined {
  const normalized = normalizeText(language || '');
  const languages: Record<string, string> = {
    english: 'en',
    hindi: 'hi',
    hinglish: 'hi',
    tamil: 'ta',
    telugu: 'te',
    kannada: 'kn',
    malayalam: 'ml',
    marathi: 'mr',
    gujarati: 'gu',
    punjabi: 'pa',
    urdu: 'ur',
    bengali: 'bn',
    spanish: 'es',
    french: 'fr',
    german: 'de',
    portuguese: 'pt',
    arabic: 'ar',
    chinese: 'zh',
    japanese: 'ja',
    korean: 'ko',
  };
  const code = normalized.split(' ')[0];
  return Object.hasOwn(languages, normalized) ? languages[normalized] :
    Object.values(languages).includes(code) ? code : undefined;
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

// Cache public metadata only. Rank separately for each learner's objectives.
const searches = new Map<string, { expires: number; videos: YouTubeVideoItem[] }>();
const pending = new Map<string, Promise<YouTubeVideoItem[]>>();
let cooldownUntil = 0;

async function failed(response: Response): Promise<YouTubeVideoItem[]> {
  const body = await response.json().catch(() => null);
  const quota = response.status === 429 ||
    ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded'].includes(body?.error?.errors?.[0]?.reason);
  if (quota) cooldownUntil = Date.now() + 300_000;
  console.warn(JSON.stringify({ event: 'youtube_api_failed', status: response.status, quota }));
  return [];
}

async function fetchVideos(query: string, relevanceLanguage: string | undefined, apiKey: string) {
  try {
    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('videoEmbeddable', 'true');
    searchUrl.searchParams.set('maxResults', '10');
    searchUrl.searchParams.set('q', query);
    searchUrl.searchParams.set('safeSearch', 'strict');
    if (relevanceLanguage) searchUrl.searchParams.set('relevanceLanguage', relevanceLanguage);
    searchUrl.searchParams.set('fields', 'items(id/videoId)');

    const searchResponse = await fetch(searchUrl, {
      headers: { Accept: 'application/json', 'X-Goog-Api-Key': apiKey },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!searchResponse.ok) return failed(searchResponse);
    const searchJson = readJson<{ items?: YouTubeSearchItem[] }>(await searchResponse.json());
    const videoIds = [...new Set((searchJson?.items || [])
      .map((item) => item?.id?.videoId)
      .filter((id): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id)))];
    if (videoIds.length === 0) return [];

    const videosUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    videosUrl.searchParams.set('part', 'snippet,contentDetails,statistics,status');
    videosUrl.searchParams.set('id', videoIds.join(','));
    const videosResponse = await fetch(videosUrl, {
      headers: { Accept: 'application/json', 'X-Goog-Api-Key': apiKey },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!videosResponse.ok) return failed(videosResponse);
    const videosJson = readJson<{ items?: YouTubeVideoItem[] }>(await videosResponse.json());

    const seen = new Set<string>();
    return (videosJson?.items || []).filter((item) => {
      const id = item?.id;
      const snippet = item?.snippet;
      if (!snippet || typeof snippet.title !== 'string' ||
          [snippet.description, snippet.channelTitle, snippet.defaultAudioLanguage, snippet.defaultLanguage,
            item.contentDetails?.duration].some((field) => field != null && typeof field !== 'string')) return false;
      if (!id || !videoIds.includes(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  } catch {
    console.warn(JSON.stringify({ event: 'youtube_discovery_unavailable' }));
    return [];
  }
}

async function cachedVideos(query: string, language: string | undefined, key: string) {
  const id = JSON.stringify([normalizeText(query), language]);
  const cached = searches.get(id);
  if (cached && cached.expires > Date.now()) return cached.videos;
  const running = pending.get(id);
  if (running) return running;
  if (Date.now() < cooldownUntil) return [];
  const request = fetchVideos(query, language, key).then((videos) => {
    if (searches.size >= 100) searches.delete(searches.keys().next().value!);
    searches.set(id, { expires: Date.now() + (videos.length ? 3_600_000 : 60_000), videos });
    return videos;
  }).finally(() => pending.delete(id));
  pending.set(id, request);
  return request;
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
  const language = input.preferredLanguage?.trim() || 'English';
  const relevanceLanguage = getYouTubeLanguageCode(language);
  const queryParts = [...new Set([subtopic, topic, subject].filter(Boolean)), 'tutorial'];
  if (language && language.toLocaleLowerCase() !== 'english') queryParts.push(language);
  const query = queryParts.filter(Boolean).join(' ');

  const videos = await cachedVideos(query, relevanceLanguage, apiKey);
  const concepts = Array.from(new Set([
    ...((input.learningObjectives || []).filter((item) => item.trim())),
    ...((input.coveredConcepts || []).filter((item) => item.trim())),
  ])).slice(0, 12);
  const target = subtopic || topic;
  const targetKey = normalizeText(target);
  const subjectKey = normalizeText(subject);
  const keywords = (text: string) => normalizeText(text).split(' ')
    .filter((word) => word.length >= 2 && !/^(and|the|for|of|to|in|on|an|with|introduction|basics|overview)$/.test(word));
  const targetWords = keywords(target);
  const parentWords = keywords(topic);
  const subjectTerms = keywords(subject + ' ' + topic);
  const difficulty = normalizeText(input.skillLevel || '');
  const languageKey = normalizeText(language || '');
  const programmingLanguage = normalizeText(topic + ' ' + subject).split(' ')
    .find((word) => ['csharp', 'cpp', 'java', 'javascript', 'python', 'kotlin', 'rust', 'typescript'].includes(word));

  const ranked = videos
    .filter((item): item is YouTubeVideoItem & { id: string } =>
      typeof item.id === 'string' &&
      item.status?.privacyStatus === 'public' && item.status.embeddable === true &&
      item.status.uploadStatus === 'processed',
    )
    .map((item) => {
      const title = item.snippet?.title?.trim() || '';
      const description = item.snippet?.description?.trim() || '';
      const metadataText = `${title}\n${description}\n${item.snippet?.channelTitle || ''}`;
      const normalizedMetadata = normalizeText(metadataText);
      const normalizedTitle = normalizeText(title);
      const covered = matchConcepts(concepts, metadataText);
      const missing = concepts.filter((concept) => !covered.includes(concept));
      const exactTargetMatch = targetKey.length > 0 &&
        (' ' + normalizedTitle + ' ').includes(' ' + targetKey + ' ');
      const tokens = new Set(normalizeText(title + ' ' + description).split(' '));
      const matches = (word: string) => tokens.has(word) || tokens.has(word + 's');
      const targetWordMatches = targetWords.filter(matches).length;
      const parentMatches = parentWords.filter(matches).length;
      const audio = item.snippet?.defaultAudioLanguage?.toLowerCase().split('-')[0];
      const declared = audio && audio !== 'und' ? audio : undefined;
      const metadataLanguage = item.snippet?.defaultLanguage?.toLowerCase().split('-')[0];
      const titleWords = normalizedTitle.split(' ');
      const titleLanguage = titleWords.filter((word) => word.length > 2)
        .map(getYouTubeLanguageCode).find(Boolean);
      const subjectMatch = subjectKey ? normalizedMetadata.includes(subjectKey) : true;
      const viewCount = toNumber(item.statistics?.viewCount);
      const likeCount = toNumber(item.statistics?.likeCount);
      const commentCount = toNumber(item.statistics?.commentCount);
      const engagement = (viewCount || 0) + (likeCount || 0) * 20 +
        (commentCount || 0) * 50;
      const credibilityMatch =
        /official|academy|university|microsoft|google|mozilla|freecodecamp|channel/.test(normalizedMetadata);
      const languageMatch = declared ? declared === relevanceLanguage :
        Boolean(languageKey && (normalizedMetadata.includes(languageKey) ||
          (relevanceLanguage && metadataLanguage === relevanceLanguage)));
      const difficultyMatch =
        difficulty && /(beginner|foundation|intro|basics)/.test(difficulty)
          ? /beginner|foundation|intro|basics/.test(normalizedMetadata)
          : difficulty && /(advanced|expert)/.test(difficulty)
            ? /advanced|expert|deep dive/.test(normalizedMetadata)
            : true;
      const titleMatches = titleWords.filter((word) =>
        targetWords.includes(word) || targetWords.includes(word.replace(/s$/, ''))).length;
      const rank =
        (exactTargetMatch ? 180 : targetWordMatches * 28) +
        (subjectMatch ? 20 : 0) + titleMatches * 35 +
        covered.length * 15 -
        missing.length * 3 +
        (credibilityMatch ? 18 : 0) +
        (languageMatch ? 70 : 0) + parentMatches * 12 +
        (difficultyMatch ? 10 : 0) +
        Math.min(10, Math.log10(engagement + 10));
      const knownLanguage = declared || titleLanguage;
      const languageAllowed = !relevanceLanguage || (knownLanguage
        ? knownLanguage === relevanceLanguage
        : metadataLanguage === relevanceLanguage || normalizedMetadata.includes(languageKey));
      const conflictingLanguage = programmingLanguage && !tokens.has(programmingLanguage) &&
        /\b(csharp|cpp|java|javascript|python|kotlin|rust|typescript)\b/.test(normalizedTitle);
      const relevantContext = !subtopic || !subjectTerms.length || subjectTerms.some(matches);
      const focused = !conflictingLanguage && relevantContext && (exactTargetMatch ||
        (targetWordMatches >= Math.min(2, targetWords.length) && targetWordMatches > 0) ||
        (targetWordMatches > 0 && parentMatches > 0 && normalizedTitle.split(' ').some((w) => targetWords.includes(w))));
      const longLecture = Boolean(subtopic && (
        /^PT(?:[1-9]\d*H|(?:[6-9]\d|\d{3,})M)/.test(item.contentDetails?.duration || '') ||
        /\b(full course|complete course|crash course|bootcamp|full tutorial)\b/.test(normalizedTitle)
      ));
      return { item, title, description, covered, missing, rank, focused, languageAllowed, longLecture };
    })
    .filter((entry) => entry.title && entry.focused && entry.languageAllowed)
    .sort((left, right) => right.rank - left.rank);

  const focusedLectures = ranked.filter((entry) => !entry.longLecture);
  return (focusedLectures.length ? focusedLectures : ranked).slice(0, 3).map(({ item, title, description, covered, missing }) => ({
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
}
