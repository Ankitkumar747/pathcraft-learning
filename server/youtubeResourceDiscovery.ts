import { YOUTUBE_RECOMMENDATION_VERSION } from '../src/constants/youtubeRecommendations';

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
  recommendationVersion?: string;
}

export class YouTubeDiscoveryUnavailableError extends Error {
  constructor() {
    super('YouTube recommendations are temporarily unavailable.');
    this.name = 'YouTubeDiscoveryUnavailableError';
  }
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

function quoteSearchPhrase(value: string, maxLength = 110): string {
  const phrase = value.replace(/["\\\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength).trim();
  return phrase ? `"${phrase}"` : '';
}

function isExcludedVideo(title: string, description: string, duration: string | undefined): boolean {
  const durationSeconds = parseDurationSeconds(duration);
  const normalizedTitle = normalizeText(title);
  const normalizedDescription = normalizeText(description.slice(0, 2000));
  return durationSeconds === undefined ||
    durationSeconds < 180 ||
    /\bshorts\b/.test(`${normalizedTitle} ${normalizedDescription}`) ||
    /\b(?:salary|salaries|career|careers|placement|recruitment|resume|cv|interview)\b/.test(normalizedTitle) ||
    /\b(?:salary|salaries|career|careers|career advice|career guidance|job search|job market|placement|recruitment)\b/.test(normalizedDescription);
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

const stopWords = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'basic', 'basics', 'by', 'for', 'from',
  'fundamentals', 'how', 'in', 'introduction', 'intro', 'into', 'of', 'on',
  'or', 'overview', 'principles', 'the', 'to', 'using', 'with',
]);

function getKeywords(value: string): string[] {
  return normalizeText(value).split(' ').filter((word) => word.length >= 2 && !stopWords.has(word));
}

function keywordCoverage(words: string[], tokens: Set<string>): number {
  if (!words.length) return 0;
  return words.filter((word) => matchesWord(tokens, word)).length / words.length;
}

function matchConcepts(concepts: string[], text: string): string[] {
  const tokens = new Set(getKeywords(text));
  return concepts.filter((concept) => {
    const words = getKeywords(concept);
    return words.length > 0 && words.every((word) => matchesWord(tokens, word));
  });
}

// Cache public metadata only. Rank separately for each learner's objectives.
const searches = new Map<string, { expires: number; videos: YouTubeVideoItem[] | null }>();
const pending = new Map<string, Promise<YouTubeVideoItem[] | null>>();
let cooldownUntil = 0;

async function failed(response: Response, stage: 'search' | 'videos', query: string): Promise<null> {
  const body = await response.json().catch(() => null);
  const reason = body?.error?.errors?.[0]?.reason;
  const quota = response.status === 429 ||
    ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded'].includes(reason);
  if (quota) cooldownUntil = Date.now() + 300_000;
  console.warn(JSON.stringify({
    event: 'youtube_api_failed',
    stage,
    query,
    status: response.status,
    reason: typeof reason === 'string' ? reason : undefined,
    quota,
  }));
  return null;
}

async function fetchVideos(query: string, relevanceLanguage: string | undefined, apiKey: string) {
  let stage: 'search' | 'videos' = 'search';
  try {
    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('videoEmbeddable', 'true');
    searchUrl.searchParams.set('maxResults', '30');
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
    if (!searchResponse.ok) return failed(searchResponse, stage, query);
    const searchJson = readJson<{ items?: YouTubeSearchItem[] }>(await searchResponse.json());
    const searchItems = searchJson?.items || [];
    const videoIds = [...new Set(searchItems
      .map((item) => item?.id?.videoId)
      .filter((id): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id)))];
    console.info(JSON.stringify({
      event: 'youtube_search_response',
      query,
      relevanceLanguage: relevanceLanguage || null,
      searchResultCount: searchItems.length,
      validVideoIdCount: videoIds.length,
    }));
    if (videoIds.length === 0) return [];

    stage = 'videos';
    const videosUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    videosUrl.searchParams.set('part', 'snippet,contentDetails,statistics,status');
    videosUrl.searchParams.set('id', videoIds.join(','));
    const videosResponse = await fetch(videosUrl, {
      headers: { Accept: 'application/json', 'X-Goog-Api-Key': apiKey },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!videosResponse.ok) return failed(videosResponse, stage, query);
    const videosJson = readJson<{ items?: YouTubeVideoItem[] }>(await videosResponse.json());

    const seen = new Set<string>();
    const responseItems = videosJson?.items || [];
    const videos = responseItems.filter((item) => {
      const id = item?.id;
      const snippet = item?.snippet;
      if (!snippet || typeof snippet.title !== 'string' ||
          [snippet.description, snippet.channelTitle, snippet.defaultAudioLanguage, snippet.defaultLanguage,
            item.contentDetails?.duration].some((field) => field != null && typeof field !== 'string')) return false;
      if (!id || !videoIds.includes(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    console.info(JSON.stringify({
      event: 'youtube_videos_response',
      query,
      requestedVideoCount: videoIds.length,
      returnedVideoCount: responseItems.length,
      validMetadataCount: videos.length,
    }));
    return videos;
  } catch {
    console.warn(JSON.stringify({ event: 'youtube_discovery_unavailable', stage, query }));
    return null;
  }
}

async function cachedVideos(
  query: string,
  language: string | undefined,
  key: string,
  forceRefresh = false,
): Promise<YouTubeVideoItem[] | null> {
  const id = JSON.stringify([normalizeText(query), language]);
  const cached = searches.get(id);
  const running = pending.get(id);
  if (running) {
    console.info(JSON.stringify({ event: 'youtube_search_cache', source: 'in_flight', query }));
    return running;
  }
  if (Date.now() < cooldownUntil) {
    const usable = cached && cached.expires > Date.now() ? cached.videos : null;
    console.info(JSON.stringify({
      event: 'youtube_search_cache',
      source: 'quota_cooldown',
      query,
      cachedVideoCount: usable?.length ?? null,
    }));
    return usable;
  }
  if (!forceRefresh && cached && cached.expires > Date.now()) {
    console.info(JSON.stringify({
      event: 'youtube_search_cache',
      source: 'hit',
      query,
      cachedVideoCount: cached.videos?.length ?? null,
    }));
    return cached.videos;
  }
  const request = fetchVideos(query, language, key).then((videos) => {
    if (videos !== null) {
      if (searches.size >= 100) searches.delete(searches.keys().next().value!);
      searches.set(id, { expires: Date.now() + (videos.length ? 3_600_000 : 60_000), videos });
    } else if (videos === null && (!cached || cached.expires <= Date.now())) {
      if (searches.size >= 100) searches.delete(searches.keys().next().value!);
      searches.set(id, { expires: Date.now() + 60_000, videos: null });
    }
    return videos;
  }).finally(() => pending.delete(id));
  pending.set(id, request);
  return request;
}

interface YouTubeDiscoveryInput {
  subjectOrSkill: string;
  topicTitle: string;
  subtopicTitle?: string;
  learningObjectives?: string[];
  coveredConcepts?: string[];
  preferredLanguage?: string;
  skillLevel?: string;
  forceRefresh?: boolean;
}

async function discoverYouTubeResourcesInternal(
  input: YouTubeDiscoveryInput,
  searchStrategy: 'precise' | 'focused',
): Promise<DiscoveredYouTubeResource[]> {
  const apiKey = process.env.YOUTUBE_DATA_API_KEY?.trim();
  if (!apiKey) throw new YouTubeDiscoveryUnavailableError();

  const subject = input.subjectOrSkill.trim();
  const subtopic = input.subtopicTitle?.trim();
  const topic = input.topicTitle.trim();
  const language = input.preferredLanguage?.trim() || 'English';
  const relevanceLanguage = getYouTubeLanguageCode(language);
  const concepts = Array.from(new Set([
    ...((input.coveredConcepts || []).filter((item) => item.trim())),
    ...((input.learningObjectives || []).filter((item) => item.trim())),
  ])).slice(0, 12);
  const queryConcept = searchStrategy === 'precise'
    ? Array.from(new Set((input.coveredConcepts || []).filter((item) => item.trim())))[0]
    : undefined;
  const searchPhrases = searchStrategy === 'precise'
    ? [subject, topic, subtopic]
      .filter((value): value is string => Boolean(value?.trim()))
      .map((value) => quoteSearchPhrase(value, 70))
    : [...new Set(getKeywords(subtopic || topic))].slice(0, 8);
  if (queryConcept) searchPhrases.push(quoteSearchPhrase(queryConcept, 50));
  const queryParts = [...new Set(searchPhrases)];
  queryParts.push('tutorial');
  if (language && language.toLocaleLowerCase() !== 'english') {
    queryParts.push(quoteSearchPhrase(language, 40));
  }
  queryParts.push('-shorts', '-salary', '-career');
  const query = queryParts.filter(Boolean).join(' ');

  const videos = await cachedVideos(query, relevanceLanguage, apiKey, input.forceRefresh);
  if (videos === null) throw new YouTubeDiscoveryUnavailableError();
  const target = subtopic || topic;
  const targetWords = getKeywords(target);
  const topicWords = getKeywords(topic);
  const subjectWords = getKeywords(subject);
  const languageKey = normalizeText(language || '');
  const prefersHindiLanguage = /^(hindi|hinglish)\b/.test(languageKey);
  const acceptedLanguages = languageKey === 'hinglish'
    ? ['hi', 'en']
    : relevanceLanguage ? [relevanceLanguage] : [];
  const programmingLanguage = normalizeText(topic + ' ' + subject).split(' ')
    .find((word) => ['csharp', 'cpp', 'java', 'javascript', 'python', 'kotlin', 'rust', 'typescript'].includes(word));

  const rejectionCounts = {
    unavailableOrUnembeddable: 0,
    excludedContent: 0,
    conflictingProgrammingLanguage: 0,
    belowTopicRelevance: 0,
    languageMismatch: 0,
  };
  const relevanceScores: number[] = [];
  const candidates = videos
    .filter((item): item is YouTubeVideoItem & {
      id: string;
      snippet: NonNullable<YouTubeVideoItem['snippet']> & { title: string };
    } => {
      const snippet = item.snippet;
      const available = typeof item.id === 'string' &&
        item.status?.privacyStatus === 'public' && item.status.embeddable === true &&
        item.status.uploadStatus === 'processed' &&
        snippet !== undefined && typeof snippet.title === 'string';
      if (!available) rejectionCounts.unavailableOrUnembeddable += 1;
      return available;
    })
    .filter((item) => {
      const excluded = isExcludedVideo(
        item.snippet.title,
        item.snippet.description || '',
        item.contentDetails?.duration,
      );
      if (excluded) rejectionCounts.excludedContent += 1;
      return !excluded;
    })
    .map((item) => {
      const title = item.snippet?.title?.trim() || '';
      const description = item.snippet?.description?.trim() || '';
      const metadataText = `${title}\n${description}`;
      const normalizedMetadata = normalizeText(metadataText);
      const normalizedTitle = normalizeText(title);
      const titleTokens = new Set(normalizedTitle.split(' '));
      const covered = matchConcepts(concepts, metadataText);
      const missing = concepts.filter((concept) => !covered.includes(concept));
      const metadataTokens = new Set(normalizedMetadata.split(' '));
      const targetCoverage = keywordCoverage(targetWords, metadataTokens);
      const topicCoverage = keywordCoverage(topicWords, metadataTokens);
      const subjectCoverage = keywordCoverage(subjectWords, metadataTokens);
      const topicRelevance = Math.round(
        (subtopic
          ? targetCoverage * 75 + Math.max(topicCoverage, subjectCoverage) * 25
          : targetCoverage * 75 + subjectCoverage * 25),
      );
      relevanceScores.push(topicRelevance);
      const audio = item.snippet?.defaultAudioLanguage?.toLowerCase().split('-')[0];
      const declared = audio && audio !== 'und' ? audio : undefined;
      const metadataLanguage = item.snippet?.defaultLanguage?.toLowerCase().split('-')[0];
      const titleWords = normalizedTitle.split(' ');
      const titleLanguage = titleWords.filter((word) => word.length > 2)
        .map(getYouTubeLanguageCode).find(Boolean);
      const viewCount = toNumber(item.statistics?.viewCount);
      const likeCount = toNumber(item.statistics?.likeCount);
      const commentCount = toNumber(item.statistics?.commentCount);
      const channel = normalizeText(item.snippet?.channelTitle || '');
      const establishedChannel = establishedEducationalChannels.some((name) => channel.includes(name));
      const institutionalChannel =
        /\b(university|academy|institute|college|education|lectures|courseware)\b/.test(channel);
      const channelSubjectCoverage = keywordCoverage([...topicWords, ...subjectWords], new Set(channel.split(' ')));
      const channelCredibility = establishedChannel
        ? (channelSubjectCoverage > 0 ? 100 : 90)
        : institutionalChannel
          ? (channelSubjectCoverage > 0 ? 85 : 75)
          : channelSubjectCoverage > 0
            ? 60
            : 35;
      const durationSeconds = parseDurationSeconds(item.contentDetails?.duration) || 0;
      const broadTopic = /\b(complete|course|fundamentals|introduction|overview)\b/.test(normalizeText(target));
      const preferredDurationMax = (broadTopic ? 60 : 45) * 60;
      const durationScore = durationSeconds >= 8 * 60 && durationSeconds <= preferredDurationMax
        ? 100
        : durationSeconds >= 3 * 60 && durationSeconds < 8 * 60
          ? Math.round(50 + (durationSeconds - 3 * 60) / (5 * 60) * 50)
          : durationSeconds > preferredDurationMax && durationSeconds <= 60 * 60
            ? 85
            : durationSeconds <= 120 * 60
              ? 60
              : 35;
      const languageMatch = declared ? declared === relevanceLanguage :
        Boolean(languageKey && (normalizedMetadata.includes(languageKey) ||
          (relevanceLanguage && metadataLanguage === relevanceLanguage)));
      const conflictingLanguage = programmingLanguage &&
        !titleTokens.has(programmingLanguage) &&
        /\b(csharp|cpp|java|javascript|python|kotlin|rust|typescript)\b/.test(normalizedTitle);
      const knownLanguage = declared || titleLanguage;
      const languageAllowed = acceptedLanguages.length === 0 || (knownLanguage
        ? acceptedLanguages.includes(knownLanguage)
        : acceptedLanguages.includes(metadataLanguage || '') || normalizedMetadata.includes(languageKey));
      const conceptCoverage = concepts.length ? covered.length / concepts.length * 100 : 0;
      return {
        item,
        title,
        description,
        covered,
        missing,
        topicRelevance,
        channelCredibility,
        conceptCoverage,
        durationScore,
        viewCount,
        likeCount,
        commentCount,
        conflictingLanguage,
        languageAllowed,
      };
    })
    .filter((entry) => {
      if (entry.conflictingLanguage) rejectionCounts.conflictingProgrammingLanguage += 1;
      if (entry.topicRelevance < 80) rejectionCounts.belowTopicRelevance += 1;
      if (!entry.languageAllowed) rejectionCounts.languageMismatch += 1;
      return !entry.conflictingLanguage && entry.topicRelevance >= 80 && entry.languageAllowed;
    });

  const selected: typeof candidates = [];
  const uncoveredConcepts = new Set(concepts);
  while (selected.length < 3) {
    const next = candidates
      .filter((candidate) => !selected.some((item) => item.item.id === candidate.item.id))
      .map((candidate) => {
        const newlyCovered = candidate.covered.filter((concept) => uncoveredConcepts.has(concept));
        const conceptScore = uncoveredConcepts.size
          ? newlyCovered.length / uncoveredConcepts.size * 100
          : 0;
        // Reweight content signals to 100; YouTube policy bars ranking scores derived from API statistics.
        const weightedScore = (
          candidate.topicRelevance * 50 +
          candidate.channelCredibility * 25 +
          conceptScore * 19 +
          candidate.durationScore * 6
        ) / 100;
        return { candidate, weightedScore };
      })
      .sort((left, right) => right.weightedScore - left.weightedScore)[0]?.candidate;
    if (!next) break;
    selected.push(next);
    for (const concept of next.covered) uncoveredConcepts.delete(concept);
  }

  const recommendations = selected.map(({ item, title, description, covered, missing, viewCount, likeCount, commentCount }): DiscoveredYouTubeResource => ({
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
    viewCount,
    likeCount,
    commentCount,
    publishedAt: item.snippet?.publishedAt,
    coveredConcepts: covered,
    missingConcepts: missing,
    recommendationVersion: YOUTUBE_RECOMMENDATION_VERSION,
  }));
  console.info(JSON.stringify({
    event: 'youtube_candidate_evaluation',
    query,
    relevanceLanguage: relevanceLanguage || null,
    apiCandidateCount: videos.length,
    scoredCandidateCount: relevanceScores.length,
    topicRelevanceScores: relevanceScores,
    rejectionCounts,
    qualifiedCandidateCount: candidates.length,
    selectedCount: recommendations.length,
  }));
  if (recommendations.length === 0 && searchStrategy === 'precise') {
    console.info(JSON.stringify({
      event: 'youtube_search_retry',
      strategy: 'focused_subtopic_terms',
      relevanceLanguage: relevanceLanguage || null,
    }));
    return discoverYouTubeResourcesInternal(input, 'focused');
  }
  if (recommendations.length === 0 && prefersHindiLanguage && searchStrategy === 'focused') {
    console.info(JSON.stringify({
      event: 'youtube_search_retry',
      strategy: 'english_language_fallback',
      relevanceLanguage: relevanceLanguage || null,
    }));
    return discoverYouTubeResourcesInternal({ ...input, preferredLanguage: 'English' }, 'focused');
  }
  return recommendations;
}

export function discoverYouTubeResources(
  input: YouTubeDiscoveryInput,
): Promise<DiscoveredYouTubeResource[]> {
  return discoverYouTubeResourcesInternal(input, 'precise');
}
