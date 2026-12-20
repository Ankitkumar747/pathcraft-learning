export type AiEndpointCategory =
  | 'skill-roadmap'
  | 'syllabus-extraction'
  | 'topic-content'
  | 'topic-resources'
  | 'assessment-generation'
  | 'ai-tutor';

export interface AiEndpointLimit {
  requestsPerWindow: number;
  unitsPerRequest: number;
}

export interface AiSecurityConfig {
  windowMs: number;
  endpoints: Record<AiEndpointCategory, AiEndpointLimit>;
  unauthenticatedRequestsPerMinute: number;
  globalRequestsPerWindow: number;
  userDailyUnits: number;
  globalDailyUnits: number;
  userConcurrency: number;
  globalConcurrency: number;
  dailyUsageRetentionDays: number;
  geminiTimeoutMs: number;
  geminiMaxRetries: number;
  resourceTimeoutMs: number;
  resourceConnectTimeoutMs: number;
  resourceMaxRedirects: number;
  resourceMaxResponseBytes: number;
  resourceConcurrency: number;
}

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const DEFAULT_RETRIES = 1;

function readInteger(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  if (!/^\d+$/.test(raw.trim())) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

export function loadAiSecurityConfig(env: NodeJS.ProcessEnv = process.env): AiSecurityConfig {
  const endpointSettings: Array<[AiEndpointCategory, string, number, number]> = [
    ['skill-roadmap', 'AI_RATE_SKILL_ROADMAP_PER_10M', 5, 6],
    ['syllabus-extraction', 'AI_RATE_SYLLABUS_PER_10M', 3, 12],
    ['topic-content', 'AI_RATE_TOPIC_CONTENT_PER_10M', 15, 4],
    ['topic-resources', 'AI_RATE_TOPIC_RESOURCES_PER_10M', 10, 3],
    ['assessment-generation', 'AI_RATE_ASSESSMENT_PER_10M', 5, 6],
    ['ai-tutor', 'AI_RATE_TUTOR_PER_10M', 30, 1],
  ];

  const endpoints = Object.fromEntries(
    endpointSettings.map(([category, envName, defaultLimit, unitsPerRequest]) => [
      category,
      {
        requestsPerWindow: readInteger(env, envName, defaultLimit, 1, 1000),
        unitsPerRequest,
      },
    ]),
  ) as Record<AiEndpointCategory, AiEndpointLimit>;

  const geminiMaxRetries = readInteger(env, 'GEMINI_MAX_RETRIES', DEFAULT_RETRIES, 0, 3);
  const resourceTimeoutMs = readInteger(env, 'RESOURCE_VERIFY_TIMEOUT_MS', 5000, 250, 30000);
  const resourceConnectTimeoutMs = readInteger(
    env,
    'RESOURCE_VERIFY_CONNECT_TIMEOUT_MS',
    2000,
    100,
    resourceTimeoutMs,
  );

  return {
    windowMs: WINDOW_MS,
    endpoints,
    unauthenticatedRequestsPerMinute: readInteger(
      env,
      'UNAUTH_API_RATE_PER_MIN',
      120,
      1,
      100000,
    ),
    globalRequestsPerWindow: readInteger(env, 'AI_GLOBAL_RATE_PER_10M', 300, 1, 100000),
    userDailyUnits: readInteger(env, 'AI_USER_DAILY_UNITS', 1000, 1, 1000000),
    globalDailyUnits: readInteger(env, 'AI_GLOBAL_DAILY_UNITS', 20000, 1, 1000000000),
    userConcurrency: readInteger(env, 'AI_USER_CONCURRENCY', 2, 1, 20),
    globalConcurrency: readInteger(env, 'AI_GLOBAL_CONCURRENCY', 20, 1, 1000),
    dailyUsageRetentionDays: readInteger(env, 'AI_USAGE_RETENTION_DAYS', 30, 7, 365),
    geminiTimeoutMs: readInteger(env, 'GEMINI_TIMEOUT_MS', 45000, 1000, 120000),
    geminiMaxRetries,
    resourceTimeoutMs,
    resourceConnectTimeoutMs,
    resourceMaxRedirects: readInteger(env, 'RESOURCE_VERIFY_MAX_REDIRECTS', 3, 0, 5),
    resourceMaxResponseBytes: readInteger(
      env,
      'RESOURCE_VERIFY_MAX_RESPONSE_BYTES',
      65536,
      1024,
      1048576,
    ),
    resourceConcurrency: readInteger(env, 'RESOURCE_VERIFY_CONCURRENCY', 8, 1, 64),
  };
}

export const MAX_SYLLABUS_PDF_BYTES = MAX_PDF_BYTES;
export const DEFAULT_GEMINI_MAX_RETRIES = DEFAULT_RETRIES;
