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

function parseDurationSeconds(value: string | undefined): number | undefined {
  const match = value?.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match || !match.slice(1).some(Boolean)) return undefined;
  const total = Number(match[1] || 0) * 3600 +
    Number(match[2] || 0) * 60 +
    Number(match[3] || 0);
  return Number.isFinite(total) ? total : undefined;
}

function parseDuration(value: string | undefined): string | undefined {
  const totalSeconds = parseDurationSeconds(value);
  if (totalSeconds === undefined) return undefined;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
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

const establishedEducationalChannels = [
  'apna college',
  'code with harry',
  'corey schafer',
  'crash course',
  'cs50',
  'freecodecamp',
  'gate smashers',
  'geeksforgeeks',
  'google for developers',
  'harvard',
  'jenny lectures',
  'khan academy',
  'mit opencourseware',
  'microsoft developer',
  'mozilla',
  'neso academy',
  'programming with mosh',
  'stanford online',
  'the net ninja',
  'traversy media',
].map(normalizeText);

function matchesWord(tokens: Set<string>, word: string): boolean {
  return tokens.has(word) ||
    tokens.has(word.endsWith('s') ? word.slice(0, -1) : `${word}s`) ||
    (word.endsWith('s') && tokens.has(`${word}es`)) ||
    (word.endsWith('y') && tokens.has(`${word.slice(0, -1)}ies`));
}

function quoteSearchPhrase(value: string): string {
  const phrase = value.replace(/["\\\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 110).trim();
  return phrase ? `"${phrase}"` : '';
}

function isExcludedVideo(title: string, description: string, duration: string | undefined): boolean {
  const durationSeconds = parseDurationSeconds(duration);
  const normalizedTitle = normalizeText(title);
  const normalizedDescription = normalizeText(description.slice(0, 2000));
  return durationSeconds === undefined ||
    durationSeconds < 240 ||
    /(?:#shorts\b|\bshorts\b)/i.test(title) ||
    /\b(?:salary|salaries|career|careers|placement|recruitment|resume|cv|interview)\b/.test(normalizedTitle) ||
    /\b(?:salary|salaries|career advice|career guidance|job search|job market|placement|recruitment)\b/.test(
      normalizedDescription,
    );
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
    searchUrl.searchParams.set('maxResults', '20');
    searchUrl.searchParams.set('order', 'relevance');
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

async function cachedVideos(
  query: string,
  language: string | undefined,
  key: string,
  forceRefresh = false,
) {
  const id = JSON.stringify([normalizeText(query), language]);
  const cached = searches.get(id);
  const running = pending.get(id);
  if (running) return running;
  if (Date.now() < cooldownUntil) {
    return cached && cached.expires > Date.now() ? cached.videos : [];
  }
  if (!forceRefresh && cached && cached.expires > Date.now()) return cached.videos;
  const request = fetchVideos(query, language, key).then((videos) => {
    if (videos.length > 0 || !cached || cached.expires <= Date.now()) {
      if (searches.size >= 100) searches.delete(searches.keys().next().value!);
      searches.set(id, { expires: Date.now() + (videos.length ? 3_600_000 : 60_000), videos });
    }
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
  forceRefresh?: boolean;
}): Promise<DiscoveredYouTubeResource[]> {
  const apiKey = process.env.YOUTUBE_DATA_API_KEY?.trim();
  if (!apiKey) return [];

  const subject = input.subjectOrSkill.trim();
  const subtopic = input.subtopicTitle?.trim();
  const topic = input.topicTitle.trim();
  const language = input.preferredLanguage?.trim() || 'English';
  const relevanceLanguage = getYouTubeLanguageCode(language);
  const queryParts = [...new Set(
    [subject, topic, subtopic]
      .filter((value): value is string => Boolean(value?.trim()))
      .map(quoteSearchPhrase),
  ), 'tutorial'];
  if (language && language.toLocaleLowerCase() !== 'english') queryParts.push(quoteSearchPhrase(language));
  queryParts.push('-shorts', '-salary', '-career', '-jobs', '-interview', '-placement', '-recruitment');
  const query = queryParts.filter(Boolean).join(' ');

  const videos = await cachedVideos(query, relevanceLanguage, apiKey, input.forceRefresh);
  const concepts = Array.from(new Set([
    ...((input.learningObjectives || []).filter((item) => item.trim())),
    ...((input.coveredConcepts || []).filter((item) => item.trim())),
  ])).slice(0, 12);
  const target = subtopic || topic;
  const targetKey = normalizeText(target);
  const keywords = (text: string) => normalizeText(text).split(' ').filter((word) =>
    word.length >= 2 &&
    !/^(a|an|and|are|as|at|basics|by|for|from|how|in|introduction|of|on|or|the|to|using|with)$/.test(word),
  );
  const targetWords = keywords(target);
  const parentWords = keywords(topic);
  const subjectWords = keywords(subject);
  const difficulty = normalizeText(input.skillLevel || '');
  const languageKey = normalizeText(language || '');
  const programmingLanguage = normalizeText(topic + ' ' + subject).split(' ')
    .find((word) => ['csharp', 'cpp', 'java', 'javascript', 'python', 'kotlin', 'rust', 'typescript'].includes(word));

  const ranked = videos
    .filter((item): item is YouTubeVideoItem & { id: string } =>
      typeof item.id === 'string' &&
      item.status?.privacyStatus === 'public' && item.status.embeddable === true &&
      item.status.uploadStatus === 'processed' &&
      typeof item.snippet?.title === 'string' &&
      !isExcludedVideo(item.snippet.title, item.snippet.description || '', item.contentDetails?.duration),
    )
    .map((item) => {
      const title = item.snippet?.title?.trim() || '';
      const description = item.snippet?.description?.trim() || '';
      const metadataText = `${title}\n${description}`;
      const normalizedMetadata = normalizeText(metadataText);
      const normalizedTitle = normalizeText(title);
      const covered = matchConcepts(concepts, metadataText);
      const missing = concepts.filter((concept) => !covered.includes(concept));
      const exactTargetMatch = targetKey.length > 0 &&
        (' ' + normalizedTitle + ' ').includes(' ' + targetKey + ' ');
      const titleTokens = new Set(normalizedTitle.split(' '));
      const metadataTokens = new Set(normalizedMetadata.split(' '));
      const targetTitleMatches = targetWords.filter((word) => matchesWord(titleTokens, word)).length;
      const targetMetadataMatches = targetWords.filter((word) => matchesWord(metadataTokens, word)).length;
      const parentMatches = parentWords.filter((word) => matchesWord(metadataTokens, word)).length;
      const subjectMatches = subjectWords.filter((word) => matchesWord(metadataTokens, word)).length;
      const audio = item.snippet?.defaultAudioLanguage?.toLowerCase().split('-')[0];
      const declared = audio && audio !== 'und' ? audio : undefined;
      const metadataLanguage = item.snippet?.defaultLanguage?.toLowerCase().split('-')[0];
      const titleWords = normalizedTitle.split(' ');
      const titleLanguage = titleWords.filter((word) => word.length > 2)
        .map(getYouTubeLanguageCode).find(Boolean);
      const viewCount = toNumber(item.statistics?.viewCount);
      const likeCount = toNumber(item.statistics?.likeCount);
      const channel = normalizeText(item.snippet?.channelTitle || '');
      const establishedChannel = establishedEducationalChannels.some((name) => channel.includes(name));
      const institutionalChannel =
        /\b(university|academy|institute|college|education|lectures|courseware)\b/.test(channel);
      const durationSeconds = parseDurationSeconds(item.contentDetails?.duration) || 0;
      const teachingScore =
        (/\b(tutorial|lecture|explained|walkthrough|step by step|how to)\b/.test(normalizedTitle) ? 16 : 0) +
        (/\b(example|examples|exercise|exercises|hands on|practice|problem solving|demonstration)\b/.test(normalizedMetadata) ? 8 : 0) +
        (/\b(in depth|deep dive|from scratch|complete guide)\b/.test(normalizedTitle) ? 6 : 0);
      const channelScore = establishedChannel ? 26 : institutionalChannel ? 14 : 0;
      const durationScore = durationSeconds <= 12 * 60 ? 8 :
        durationSeconds <= 45 * 60 ? 20 :
          durationSeconds <= 90 * 60 ? 13 :
            durationSeconds <= 150 * 60 ? 5 : -8;
      const viewScore = Math.min(6, Math.log10((viewCount || 0) + 1) * 1.5);
      const likeScore = viewCount ? Math.min(4, ((likeCount || 0) / viewCount) * 100) : 0;
      const languageMatch = declared ? declared === relevanceLanguage :
        Boolean(languageKey && (normalizedMetadata.includes(languageKey) ||
          (relevanceLanguage && metadataLanguage === relevanceLanguage)));
      const difficultyMatch =
        difficulty && /(beginner|foundation|intro|basics)/.test(difficulty)
          ? /beginner|foundation|intro|basics/.test(normalizedMetadata)
          : difficulty && /(advanced|expert)/.test(difficulty)
            ? /advanced|expert|deep dive/.test(normalizedMetadata)
            : true;
      const hasTargetMatch = targetWords.length === 0
        ? parentMatches > 0 || subjectMatches > 0
        : exactTargetMatch ||
          (targetTitleMatches > 0 && targetMetadataMatches >= Math.min(2, targetWords.length));
      const relevantContext = parentMatches > 0 || subjectMatches > 0;
      const conflictingLanguage = programmingLanguage &&
        !metadataTokens.has(programmingLanguage) &&
        /\b(csharp|cpp|java|javascript|python|kotlin|rust|typescript)\b/.test(normalizedTitle);
      const rank =
        (exactTargetMatch ? 70 : 0) +
        targetTitleMatches * 28 +
        Math.max(0, targetMetadataMatches - targetTitleMatches) * 6 +
        parentMatches * 14 +
        subjectMatches * 8 +
        covered.length * 8 -
        missing.length * 2 +
        teachingScore +
        channelScore +
        durationScore +
        (languageMatch ? 10 : 0) +
        (difficultyMatch ? 6 : 0) +
        viewScore +
        likeScore;
      const knownLanguage = declared || titleLanguage;
      const languageAllowed = !relevanceLanguage || (knownLanguage
        ? knownLanguage === relevanceLanguage
        : metadataLanguage === relevanceLanguage || normalizedMetadata.includes(languageKey));
      const focused = !conflictingLanguage && hasTargetMatch && relevantContext;
      const longLecture = durationSeconds > 60 * 60 ||
        /\b(full course|complete course|crash course|bootcamp|full tutorial)\b/.test(normalizedTitle);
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
