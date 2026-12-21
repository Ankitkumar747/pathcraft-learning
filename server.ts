import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import type Groq from 'groq-sdk';
import type { Firestore } from 'firebase-admin/firestore';
import {
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
  getFirebaseAdminStorageBucket,
  getFirebaseAdminStorageBucketName,
} from './server/firebaseAdmin';
import {
  AssessmentService,
  AssessmentServiceError,
  type AssessmentGenerationInput,
  type GenerateQuestionsResult,
} from './server/assessmentService';
import {
  RoadmapDeletionError,
  RoadmapDeletionService,
} from './server/roadmapDeletionService';
import { AiAbuseService, AiProtectionError, type AiUsageReservation } from './server/aiAbuseService';
import {
  loadAiSecurityConfig,
  type AiEndpointCategory,
  type AiSecurityConfig,
} from './server/aiSecurityConfig';
import { getRequestValidationFailure } from './server/requestValidation';
import { ResourceUrlVerifier } from './server/resourceUrlVerifier';
import { AiProviderService, AiProviderRetryError, type GroqFallbackOptions } from './server/aiProviderService';
import {
  buildTopicContentPrompt,
  TOPIC_CONTENT_SYSTEM_INSTRUCTION,
} from './server/topicContentPrompt';
import {
  isQualityTopicContent,
  getTopicContentQualityFailure,
  type TopicContentContext,
} from './src/utils/topicContentQuality';
import { discoverYouTubeResources } from './server/youtubeResourceDiscovery';
import { getPrebuiltSubtopicResources } from './src/data/prebuiltRoadmaps';
import {
  describePrerequisiteIssue,
  normalizeRoadmapPrerequisites,
} from './src/utils/roadmapPrerequisites';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPaths = ['.env.local', '.env']
  .map((fileName) => path.resolve(__dirname, fileName))
  .filter((filePath) => fs.existsSync(filePath));
if (envPaths.length > 0) {
  const envResult = dotenv.config({ path: envPaths });
  if (envResult.error) {
    throw envResult.error;
  }
}

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

function createGeminiClient(timeoutMs: number): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('AI provider is not configured.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: timeoutMs,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface AuthenticatedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

type TokenVerifier = (token: string) => Promise<AuthenticatedUser>;

type AssessmentApi = Pick<
  AssessmentService,
  'startAssessment' | 'restoreAssessment' | 'saveProgress' | 'gradeAssessment'
>;

export interface ServerDependencies {
  firestore?: Firestore;
  assessmentService?: AssessmentApi;
  roadmapDeletionService?: Pick<RoadmapDeletionService, 'deleteRoadmap'>;
  aiAbuseService?: Pick<AiAbuseService, 'reserve'>;
  verifyIdToken?: TokenVerifier;
  getAiClient?: () => GoogleGenAI;
  getGroqClient?: () => Groq;
  resourceUrlVerifier?: ResourceUrlVerifier;
  securityConfig?: AiSecurityConfig;
  serveFrontend?: boolean;
}

function createRequireAuth(
  verifyToken: TokenVerifier,
  allowAnonymousRequest: () => number | null,
) {
  const rejectAnonymous = (res: Response) => {
    const retryAfterSeconds = allowAnonymousRequest();
    if (retryAfterSeconds !== null) {
      console.warn(JSON.stringify({ event: 'unauthenticated_api_rate_limited' }));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: 'Too many requests. Please try again shortly.',
        code: 'RATE_LIMITED',
        retryAfterSeconds,
      });
      return true;
    }
    return false;
  };

  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        if (rejectAnonymous(res)) return;
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken || idToken.length > 8192) {
        if (rejectAnonymous(res)) return;
        res.status(401).json({ error: 'Invalid authentication token.', code: 'INVALID_TOKEN' });
        return;
      }
      req.user = await verifyToken(idToken);
      next();
    } catch (err) {
      const errorCode =
        typeof err === 'object' && err !== null && 'code' in err ? String(err.code) : '';
      const isTokenError = errorCode.startsWith('auth/');
      if (isTokenError) {
        if (rejectAnonymous(res)) return;
        console.warn(JSON.stringify({ event: 'auth_rejected', reason: 'invalid_token' }));
      } else {
        console.error(JSON.stringify({ event: 'auth_verification_failed' }));
      }
      res
        .status(isTokenError ? 401 : 503)
        .json({
          error: isTokenError
            ? 'Your session is invalid or expired. Please sign in again.'
            : 'Authentication service is temporarily unavailable.',
          code: isTokenError ? 'INVALID_TOKEN' : 'AUTH_UNAVAILABLE',
        });
    }
  };
}

function safeJsonParse<T>(raw: string | undefined): T {
  if (!raw) {
    throw new Error('AI returned an empty response.');
  }
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

function getProviderStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  if ('status' in error && typeof error.status === 'number') return error.status;
  if ('code' in error && typeof error.code === 'number') return error.code;
  return undefined;
}

function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  if (err instanceof AiProviderRetryError) {
    err = err.lastError;
  }
  const status = getProviderStatus(err);
  const errorMessage = err instanceof Error ? err.message : '';
  if (status === 429 || errorMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI provider is busy. Please try again shortly.',
      code: 'AI_PROVIDER_RATE_LIMITED',
    };
  }

  if (status === 403 || errorMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 503,
      message: 'AI generation is temporarily unavailable.',
      code: 'AI_PROVIDER_UNAVAILABLE',
    };
  }
  if (errorMessage.includes('AI provider is not configured')) {
    return {
      status: 503,
      message: 'AI generation is temporarily unavailable.',
      code: 'AI_PROVIDER_UNAVAILABLE',
    };
  }
  return {
    status: 502,
    message: 'AI generation failed. Please try again.',
    code: 'AI_PROVIDER_ERROR',
  };
}

function getSanitizedProviderFailure(err: unknown): {
  kind: 'quota_exhausted' | 'permission_denied' | 'model_not_found' | 'timeout' | 'invalid_provider_response' | 'unknown';
  providerStatus: number | null;
  providerCode: string | null;
} {
  const status = getProviderStatus(err);
  const message = err instanceof Error ? err.message : '';
  const lower = message.toLocaleLowerCase();
  let kind:
    | 'quota_exhausted'
    | 'permission_denied'
    | 'model_not_found'
    | 'timeout'
    | 'invalid_provider_response'
    | 'unknown' = 'unknown';
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    kind = 'quota_exhausted';
  } else if (status === 403 || lower.includes('permission_denied')) {
    kind = 'permission_denied';
  } else if (status === 404 || lower.includes('not found') || lower.includes('not available')) {
    kind = 'model_not_found';
  } else if (status === 408 || lower.includes('timeout') || lower.includes('timed out')) {
    kind = 'timeout';
  } else if (
    lower.includes('empty response') ||
    lower.includes('json') ||
    lower.includes('schema') ||
    lower.includes('parse')
  ) {
    kind = 'invalid_provider_response';
  }
  let providerCode: string | null = null;
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string' || typeof code === 'number') providerCode = String(code);
  }
  return { kind, providerStatus: status ?? null, providerCode };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function respondAssessmentError(err: unknown, res: Response): void {
  if (err instanceof AssessmentServiceError) {
    res.status(err.status).json({ error: err.message, code: 'ASSESSMENT_REQUEST_FAILED' });
    return;
  }
  if (err instanceof AiProviderRetryError) {
    const formatted = formatGeminiError(err.lastError);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    return;
  }
  console.error(JSON.stringify({ event: 'assessment_service_failed' }));
  res.status(500).json({
    error: 'Unable to process this assessment. Please try again.',
    code: 'ASSESSMENT_SERVICE_ERROR',
  });
}

function readAllowedOrigins(): Set<string> {
  const origins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (process.env.NODE_ENV === 'production' && origins.length === 0) {
    throw new Error('CORS_ORIGINS must contain the frontend origin in production.');
  }
  return new Set(
    origins.map((origin) => {
      let parsed: URL;
      try {
        parsed = new URL(origin);
      } catch {
        throw new Error('CORS_ORIGINS must contain exact http(s) origins.');
      }
      if (
        (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
        parsed.origin !== origin ||
        parsed.username ||
        parsed.password ||
        (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:')
      ) {
        throw new Error('CORS_ORIGINS must contain exact secure origins in production.');
      }
      return parsed.origin;
    }),
  );
}

function createBodyValidationMiddleware(pathname: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const failure = getRequestValidationFailure(pathname, req.body);
    if (failure) {
      console.warn(
        JSON.stringify({ event: 'api_input_rejected', route: pathname, code: failure.code }),
      );
      res.status(failure.status).json({ error: failure.message, code: failure.code });
      return;
    }
    next();
  };
}

function createAnonymousRequestLimiter(limit: number, windowMs: number): () => number | null {
  let windowStartedAt = Date.now();
  let requestCount = 0;
  return () => {
    const now = Date.now();
    if (now - windowStartedAt >= windowMs) {
      windowStartedAt = now;
      requestCount = 0;
    }
    if (requestCount >= limit) {
      return Math.max(1, Math.ceil((windowStartedAt + windowMs - now) / 1000));
    }
    requestCount += 1;
    return null;
  };
}

function createAiReservationMiddleware(
  category: AiEndpointCategory,
  service: Pick<AiAbuseService, 'reserve'>,
) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    let reservation: AiUsageReservation;
    try {
      reservation = await service.reserve(req.user!.uid, category);
    } catch (error) {
      if (error instanceof AiProtectionError) {
        console.warn(
          JSON.stringify({ event: 'ai_request_rejected', code: error.code, category }),
        );
        res.setHeader('Retry-After', String(error.retryAfterSeconds));
        res.status(error.status).json({
          error: error.message,
          code: error.code,
          retryAfterSeconds: error.retryAfterSeconds,
          category,
        });
        return;
      }
      console.error(JSON.stringify({ event: 'ai_protection_unavailable', category }));
      res.setHeader('Retry-After', '30');
      res.status(503).json({
        error: 'AI request controls are temporarily unavailable. Please try again later.',
        code: 'AI_PROTECTION_UNAVAILABLE',
        retryAfterSeconds: 30,
        category,
      });
      return;
    }

    let released = false;
    let actualAttempts: number | undefined;
    (res as Response & { __aiAttempts?: number }).__aiAttempts = undefined;

    const release = async () => {
      if (released) return;
      released = true;
      try {
        await reservation.release(actualAttempts);
      } catch {
        console.error(JSON.stringify({ event: 'ai_concurrency_lease_release_failed', category }));
      }
    };
    const sendJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      actualAttempts = (res as Response & { __aiAttempts?: number }).__aiAttempts;
      void release().then(() => sendJson(body));
      return res;
    }) as Response['json'];
    res.once('finish', () => {
      actualAttempts = (res as Response & { __aiAttempts?: number }).__aiAttempts;
      void release();
    });
    next();
  };
}

function sendGeminiError(err: unknown, res: Response): void {
  const formatted = formatGeminiError(err);
  const providerFailure = getSanitizedProviderFailure(err);
  if (formatted.status === 429) res.setHeader('Retry-After', '30');
  console.error(
    JSON.stringify({
      event: 'gemini_request_failed',
      status: formatted.status,
      code: formatted.code,
      providerKind: providerFailure.kind,
      providerStatus: providerFailure.providerStatus,
      providerCode: providerFailure.providerCode,
    }),
  );
  res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
}

function assertGeneratedShape(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

class TopicContentQualityError extends Error {
  constructor() {
    super('Generated lesson did not meet the required quality checks.');
    this.name = 'TopicContentQualityError';
  }
}

function isStringList(value: unknown, maxItems: number, maxLength: number): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maxItems &&
    value.every((item) => typeof item === 'string' && item.trim().length > 0 && item.length <= maxLength)
  );
}

function isSkillRoadmapShape(value: unknown): boolean {
  if (!isRecord(value) || typeof value.title !== 'string' || !Array.isArray(value.stages)) return false;
  return value.stages.length > 0 && value.stages.length <= 10 && value.stages.every((stage) => {
    if (
      !isRecord(stage) ||
      typeof stage.title !== 'string' ||
      typeof stage.description !== 'string' ||
      !Array.isArray(stage.topics) ||
      stage.topics.length > 10
    ) {
      return false;
    }
    return stage.topics.every(
      (topic) =>
        isRecord(topic) &&
        typeof topic.title === 'string' &&
        typeof topic.description === 'string' &&
        isStringList(topic.subtopics, 12, 180) &&
        isStringList(topic.learningObjectives, 12, 240) &&
        isStringList(topic.practicalTasks, 12, 300) &&
        isStringList(topic.suggestedProjects, 12, 300) &&
        isStringList(topic.prerequisiteTopicTitles, 10, 200),
    );
  });
}

function isExtractedSyllabusShape(value: unknown): boolean {
  if (!isRecord(value) || typeof value.subjectName !== 'string' || !Array.isArray(value.units)) {
    return false;
  }
  const isSyllabusTopic = (topic: unknown) =>
    isRecord(topic) &&
    typeof topic.title === 'string' &&
    typeof topic.description === 'string' &&
    isStringList(topic.subtopics, 30, 200) &&
    isStringList(topic.learningObjectives, 20, 240);
  return (
    value.units.length <= 25 &&
    value.units.every(
      (unit) =>
        isRecord(unit) &&
        typeof unit.title === 'string' &&
        Array.isArray(unit.topics) &&
        unit.topics.length <= 30 &&
        unit.topics.every(isSyllabusTopic),
    ) &&
    Array.isArray(value.prerequisiteConcepts) &&
    value.prerequisiteConcepts.length <= 10 &&
    value.prerequisiteConcepts.every(isSyllabusTopic)
  );
}

function isYoutubeSearchUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      (url.hostname.toLowerCase() === 'youtube.com' ||
        url.hostname.toLowerCase() === 'www.youtube.com') &&
      url.pathname === '/results'
    );
  } catch {
    return false;
  }
}

export async function createApp(dependencies: ServerDependencies = {}) {
  const app = express();
  const securityConfig = dependencies.securityConfig || loadAiSecurityConfig();
  const allowedOrigins = readAllowedOrigins();
  const firestore =
    dependencies.firestore ||
    (dependencies.assessmentService && dependencies.aiAbuseService
      ? undefined
      : getFirebaseAdminFirestore());
  const aiClientFactory =
    dependencies.getAiClient || (() => createGeminiClient(securityConfig.geminiTimeoutMs));
  const aiProviders = new AiProviderService({
    groqApiKey: process.env.GROQ_API_KEY,
    groqModel: process.env.GROQ_MODEL,
    timeoutMs: securityConfig.geminiTimeoutMs,
    groqClient: dependencies.getGroqClient?.(),
  });
  const callAiWithFallback = <T>(
    geminiRequest: () => Promise<T>,
    groqOptions: GroqFallbackOptions<T> | null,
  ) => aiProviders.execute(geminiRequest, groqOptions, securityConfig.geminiMaxRetries);
  const aiAbuseService =
    dependencies.aiAbuseService ||
    new AiAbuseService(firestore!, securityConfig);
  const resourceUrlVerifier =
    dependencies.resourceUrlVerifier ||
    new ResourceUrlVerifier(securityConfig);
  const verifyToken: TokenVerifier =
    dependencies.verifyIdToken ||
    (async (token) => {
      const decodedToken = await getFirebaseAdminAuth().verifyIdToken(token);
      return {
        uid: decodedToken.uid,
        email: decodedToken.email || '',
        emailVerified: Boolean(decodedToken.email_verified),
      };
    });
  const anonymousLimiter = createAnonymousRequestLimiter(
    securityConfig.unauthenticatedRequestsPerMinute,
    60 * 1000,
  );
  const requireAuth = createRequireAuth(verifyToken, anonymousLimiter);
  const reserveAi = (category: AiEndpointCategory) =>
    createAiReservationMiddleware(category, aiAbuseService);
  const assessmentService =
    dependencies.assessmentService ||
    new AssessmentService(
      firestore!,
      async (input: AssessmentGenerationInput): Promise<GenerateQuestionsResult> => {
        const ai = aiClientFactory();
        const prompt = `Create a rigorous ${input.questionCount}-question assessment for the topic "${input.topicTitle.slice(0, 180)}".
Subtopics: ${input.subtopics.slice(0, 10).join(', ')}.
Learning Objectives: ${input.learningObjectives.slice(0, 8).join('; ')}.

Include a balanced mix of multiple-choice conceptual, scenario-based, and practical application questions. Each question must have exactly four distinct options, a valid 0-based correctIndex, a clear explanation, and a concise conceptTag.`;

        const generatedResult = await callAiWithFallback(async () => {
          const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: prompt,
            config: {
              systemInstruction:
                'You are an academic assessment designer. Return unambiguous 4-option multiple-choice questions with exact 0-based correctIndex and clear pedagogical explanations.',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  questions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        prompt: { type: Type.STRING },
                        questionType: { type: Type.STRING },
                        options: { type: Type.ARRAY, items: { type: Type.STRING } },
                        correctIndex: { type: Type.INTEGER },
                        explanation: { type: Type.STRING },
                        conceptTag: { type: Type.STRING },
                      },
                      required: [
                        'prompt',
                        'questionType',
                        'options',
                        'correctIndex',
                        'explanation',
                        'conceptTag',
                      ],
                    },
                  },
                },
              },
            },
          });
          const parsed = safeJsonParse<{
            questions: import('./server/assessmentService').GeneratedQuestion[];
          }>(response.text);
          assertGeneratedShape(
            isRecord(parsed) && Array.isArray(parsed.questions),
            'Assessment response did not match its schema.',
          );
          return parsed.questions;
        }, {
          systemInstruction:
            'You are an academic assessment designer. Return unambiguous 4-option multiple-choice questions with exact 0-based correctIndex and clear pedagogical explanations.',
          prompt,
          jsonResponse: true,
          parse: (raw) => {
            const parsed = safeJsonParse<{ questions: import('./server/assessmentService').GeneratedQuestion[] }>(raw);
            assertGeneratedShape(
              isRecord(parsed) && Array.isArray(parsed.questions),
              'Assessment response did not match its schema.',
            );
            return parsed.questions;
          },
        });

        return { questions: generatedResult.value, attempts: generatedResult.attempts };
      },
    );

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    }

    if (req.method === 'OPTIONS') {
      if (origin && !allowedOrigins.has(origin)) {
        res.sendStatus(403);
        return;
      }
      res.sendStatus(204);
      return;
    }

    next();
  });
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });
  app.use('/api', requireAuth);
  app.use('/api/ai/extract-syllabus', express.json({ limit: '15mb' }));
  app.use('/api', express.json({ limit: '1mb' }));

  const roadmapDeletionService =
    dependencies.roadmapDeletionService ||
    (firestore
      ? new RoadmapDeletionService(
          firestore,
          async (storagePath) => {
            await getFirebaseAdminStorageBucket()
              .file(storagePath)
              .delete({ ignoreNotFound: true });
          },
          getFirebaseAdminStorageBucketName(),
        )
      : undefined);

  app.delete(
    '/api/roadmaps/:roadmapId',
    async (req: AuthenticatedRequest, res: Response) => {
      if (!roadmapDeletionService) {
        res.status(503).json({
          error: 'Roadmap deletion is temporarily unavailable.',
          code: 'ROADMAP_DELETE_UNAVAILABLE',
        });
        return;
      }
      try {
        await roadmapDeletionService.deleteRoadmap(
          req.user!,
          req.params.roadmapId,
        );
        res.json({ ok: true });
      } catch (error) {
        if (error instanceof RoadmapDeletionError) {
          res.status(error.status).json({ error: error.message, code: error.code });
          return;
        }
        console.error(
          JSON.stringify({
            event: 'roadmap_deletion_request_failed',
            errorName: error instanceof Error ? error.name : 'UnknownError',
          }),
        );
        res.status(503).json({
          error: 'Roadmap deletion could not be completed. Retry the request.',
          code: 'ROADMAP_DELETE_UNAVAILABLE',
        });
      }
    },
  );

  // 1. Skill-Based Roadmap Generation
  app.post(
    '/api/ai/skill-roadmap',
    createBodyValidationMiddleware('/api/ai/skill-roadmap'),
    reserveAi('skill-roadmap'),
    async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { skill, skillLevel = 'Beginner', learningGoal = '', preferredLanguage = 'English' } = req.body || {};
      if (!skill || typeof skill !== 'string' || skill.trim().length < 2 || skill.length > 160) {
        res.status(400).json({ error: 'Please provide a valid skill name (2–160 characters).' });
        return;
      }

      const ai = aiClientFactory();
      const prompt = `Design a practical, dependency-aware skill learning roadmap for "${skill.trim()}". Treat the learner's goal as the intended outcome, not as extra topics to append.
Learner current level: ${String(skillLevel).slice(0, 40)}.
Specific learning goal: ${String(learningGoal || 'Master core concepts and build practical projects').slice(0, 300)}.
Preferred language/context: ${String(preferredLanguage).slice(0, 60)}.

Curriculum design:
- Follow the clear progression used by strong skill roadmaps such as roadmap.sh: essential foundations -> core skills -> relevant tools and workflow -> applied practice -> quality/production skills -> specialization. Include only phases that genuinely fit this skill and goal; this is a guide, not a mandatory checklist.
- Calibrate the starting point to the learner: for Beginner, teach only the prerequisites needed before core skills; for Intermediate, bridge specific gaps briefly and avoid repeating basics; for Advanced, focus on advanced application and specialization rather than a beginner course.
- Create 4 to 7 stages, using fewer for a narrow skill or tightly scoped goal and more only for a broad skill. Give each stage 2 to 4 distinct topics. Keep the overall path achievable and avoid padding.
- Order topics so learners can apply each concept before later topics depend on it. Use established, currently relevant practices and tools; keep the path coherent instead of listing competing technologies without a reason.

For each topic:
- Give 3 to 6 concrete, non-overlapping subtopics and 2 to 4 learning objectives that use observable action verbs (for example, build, compare, debug, or explain with evidence).
- Include at least 1 hands-on practical task with a checkable deliverable or success criterion, plus 1 focused project or implementation appropriate to the learner's level.
- Make projects build on earlier work. The final topic in each stage should define a milestone that combines that stage's learning; the final stage milestone should demonstrate the stated learning goal.
- Set prerequisiteTopicTitles only to exact titles of earlier topics in this roadmap when mastery is genuinely required. Leave it empty for optional or independent topics.

Keep stage and topic titles specific and easy to scan. Avoid duplicate concepts, vague filler, unrelated basics, and assuming that every skill is software development. Respond in the preferred language/context where practical.`;

      const result = await callAiWithFallback(async () => {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a senior curriculum architect. Build level-appropriate, outcome-focused learning paths with a clear progression from prerequisites to practical mastery. Return clean, structured JSON that follows the requested schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                stages: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      topics: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            title: { type: Type.STRING },
                            description: { type: Type.STRING },
                            subtopics: { type: Type.ARRAY, items: { type: Type.STRING } },
                            learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                            practicalTasks: { type: Type.ARRAY, items: { type: Type.STRING } },
                            suggestedProjects: { type: Type.ARRAY, items: { type: Type.STRING } },
                            prerequisiteTopicTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
                          },
                          required: ['title', 'description', 'subtopics', 'learningObjectives', 'practicalTasks', 'suggestedProjects', 'prerequisiteTopicTitles'],
                        },
                      },
                    },
                    required: ['title', 'description', 'topics'],
                  },
                },
              },
              required: ['title', 'stages'],
            },
          },
        });
        return safeJsonParse<{
          title: string;
          stages: Array<{
            title: string;
            description: string;
            topics: Array<{
              title: string;
              description: string;
              subtopics: string[];
              learningObjectives: string[];
              practicalTasks: string[];
              suggestedProjects: string[];
              prerequisiteTopicTitles: string[];
            }>;
          }>;
        }>(response.text);
      }, {
        systemInstruction:
          'You are a senior curriculum architect. Build level-appropriate, outcome-focused learning paths with a clear progression from prerequisites to practical mastery. Return clean, structured JSON that follows the requested schema.',
        prompt,
        jsonResponse: true,
        parse: (raw) => safeJsonParse<{
          title: string;
          stages: Array<{
            title: string;
            description: string;
            topics: Array<{
              title: string;
              description: string;
              subtopics: string[];
              learningObjectives: string[];
              practicalTasks: string[];
              suggestedProjects: string[];
              prerequisiteTopicTitles: string[];
            }>;
          }>;
        }>(raw),
      });
      (res as Response & { __aiAttempts?: number }).__aiAttempts = result.attempts;
      assertGeneratedShape(
        isSkillRoadmapShape(result.value),
        'Roadmap response did not match its schema.',
      );
      const prerequisiteNormalization = normalizeRoadmapPrerequisites(result.value.stages);
      if (prerequisiteNormalization.issues.length > 0) {
        res.status(422).json({
          error: describePrerequisiteIssue(prerequisiteNormalization.issues[0]),
          code: 'INVALID_PREREQUISITE_GRAPH',
          retryAfterSeconds: 0,
        });
        return;
      }
      res.json({
        ...result.value,
        stages: prerequisiteNormalization.stages,
      });
    } catch (err) {
      if (err instanceof AiProviderRetryError) {
        (res as Response & { __aiAttempts?: number }).__aiAttempts = err.attempts;
      }
      sendGeminiError(err, res);
    }
  });

  // 2. Academic Syllabus Extraction & Analysis (PDF or pasted text)
  app.post(
    '/api/ai/extract-syllabus',
    createBodyValidationMiddleware('/api/ai/extract-syllabus'),
    reserveAi('syllabus-extraction'),
    async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { subjectName, syllabusText, pdfBase64, pdfMimeType } = req.body || {};
      if (!subjectName || typeof subjectName !== 'string' || subjectName.trim().length < 2) {
        res.status(400).json({ error: 'Please provide the academic subject name.' });
        return;
      }
      if (!syllabusText && !pdfBase64) {
        res.status(400).json({ error: 'Please upload a syllabus PDF or paste syllabus text.' });
        return;
      }

      const ai = aiClientFactory();
      const instructions = `Analyze the provided academic syllabus for the subject "${subjectName.trim()}".
STRICT EXTRACTION RULES:
1. Preserve the original Unit names and Topic names from the syllabus wherever possible.
2. Maintain the exact hierarchy: Unit -> Topic -> Subtopic.
3. Do NOT silently invent or insert extra syllabus topics inside the units that are not in the supplied syllabus.
4. Identify learning objectives only where reasonably identifiable from the syllabus.
5. Separately, in "prerequisiteConcepts", list 1 to 3 foundational bridge concepts that a student might need BEFORE studying the syllabus units (explicitly separate from the syllabus units!).`;

      const contents = pdfBase64
        ? {
            parts: [
              {
                inlineData: {
                  mimeType: pdfMimeType,
                  data: String(pdfBase64),
                },
              },
              { text: instructions },
            ],
          }
        : `${instructions}\n\nSYLLABUS TEXT:\n${String(syllabusText).slice(0, 35000)}`;

      const extracted = await callAiWithFallback(async () => {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents,
          config: {
            systemInstruction:
              'You are an academic syllabus parser. Extract exact units, topics, and subtopics without inventing syllabus items. Separate AI-suggested prerequisite concepts cleanly.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                subjectName: { type: Type.STRING },
                units: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      topics: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            title: { type: Type.STRING },
                            description: { type: Type.STRING },
                            subtopics: { type: Type.ARRAY, items: { type: Type.STRING } },
                            learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                          },
                          required: ['title', 'description', 'subtopics', 'learningObjectives'],
                        },
                      },
                    },
                    required: ['title', 'topics'],
                  },
                },
                prerequisiteConcepts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      subtopics: { type: Type.ARRAY, items: { type: Type.STRING } },
                      learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['title', 'description', 'subtopics', 'learningObjectives'],
                  },
                },
              },
              required: ['subjectName', 'units', 'prerequisiteConcepts'],
            },
          },
        });
        return safeJsonParse<{
          subjectName: string;
          units: Array<{
            title: string;
            topics: Array<{
              title: string;
              description: string;
              subtopics: string[];
              learningObjectives: string[];
            }>;
          }>;
          prerequisiteConcepts: Array<{
            title: string;
            description: string;
            subtopics: string[];
            learningObjectives: string[];
          }>;
        }>(response.text);
      }, pdfBase64 ? null : {
        systemInstruction:
          'You are an academic syllabus parser. Extract exact units, topics, and subtopics without inventing syllabus items. Separate AI-suggested prerequisite concepts cleanly.',
        prompt: `${instructions}\n\nSYLLABUS TEXT:\n${String(syllabusText).slice(0, 35000)}`,
        jsonResponse: true,
        parse: (raw) => safeJsonParse<{
          subjectName: string;
          units: Array<{
            title: string;
            topics: Array<{
              title: string;
              description: string;
              subtopics: string[];
              learningObjectives: string[];
            }>;
          }>;
          prerequisiteConcepts: Array<{
            title: string;
            description: string;
            subtopics: string[];
            learningObjectives: string[];
          }>;
        }>(raw),
      });
      (res as Response & { __aiAttempts?: number }).__aiAttempts = extracted.attempts;

      assertGeneratedShape(
        isExtractedSyllabusShape(extracted.value),
        'Syllabus response did not match its schema.',
      );

      if (!extracted.value?.units?.length) {
        res.status(422).json({ error: 'Could not detect syllabus units from the input. Please check the syllabus text or PDF.' });
        return;
      }

      res.json(extracted.value);
    } catch (err) {
      if (err instanceof AiProviderRetryError) {
        (res as Response & { __aiAttempts?: number }).__aiAttempts = err.attempts;
      }
      sendGeminiError(err, res);
    }
  });

  // 3. Topic / Subtopic Learning Content Generation
  app.post(
    '/api/ai/topic-content',
    createBodyValidationMiddleware('/api/ai/topic-content'),
    reserveAi('topic-content'),
    async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        roadmapTitle,
        roadmapMode,
        subjectOrSkill,
        topicTitle,
        subtopicTitle,
        subtopics = [],
        learningObjectives = [],
        skillLevel,
        learningGoal,
        preferredLanguage,
      } = req.body || {};
      if (!topicTitle || typeof topicTitle !== 'string') {
        res.status(400).json({ error: 'Topic title is required.' });
        return;
      }

      const context: TopicContentContext = {
        roadmapTitle,
        roadmapMode,
        subjectOrSkill,
        topicTitle,
        subtopicTitle,
        subtopics,
        skillLevel,
        learningGoal,
        preferredLanguage,
        parentLearningObjectives: learningObjectives,
      };

      const ai = aiClientFactory();
      const prompt = buildTopicContentPrompt(context);

      const content = await callAiWithFallback(async () => {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction: TOPIC_CONTENT_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                lesson: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                    prerequisites: { type: Type.ARRAY, items: { type: Type.STRING } },
                    sections: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          explanation: { type: Type.STRING },
                          steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                          formula: { type: Type.STRING },
                          table: {
                            type: Type.OBJECT,
                            properties: {
                              headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                              rows: {
                                type: Type.ARRAY,
                                items: { type: Type.ARRAY, items: { type: Type.STRING } },
                              },
                            },
                            required: ['headers', 'rows'],
                          },
                        },
                        required: ['title', 'explanation'],
                      },
                    },
                    commonMistakes: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          mistake: { type: Type.STRING },
                          correction: { type: Type.STRING },
                          explanation: { type: Type.STRING },
                        },
                        required: ['mistake', 'correction', 'explanation'],
                      },
                    },
                  },
                  required: [
                    'title',
                    'description',
                    'learningObjectives',
                    'prerequisites',
                    'sections',
                    'commonMistakes',
                  ],
                },
                overview: {
                  type: Type.OBJECT,
                  properties: {
                    curiosityHook: { type: Type.STRING },
                    introduction: { type: Type.STRING },
                    detailedExplanation: { type: Type.STRING },
                    importantConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['curiosityHook', 'introduction', 'detailedExplanation', 'importantConcepts'],
                },
                whyLearn: {
                  type: Type.OBJECT,
                  properties: {
                    importance: { type: Type.STRING },
                    knowledgeProvided: { type: Type.STRING },
                    goalContribution: { type: Type.STRING },
                    dependentFutureTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
                    problemItSolves: { type: Type.STRING },
                    whyItWasNeeded: { type: Type.STRING },
                    whatIfMissing: { type: Type.STRING },
                  },
                  required: [
                    'importance',
                    'knowledgeProvided',
                    'goalContribution',
                    'dependentFutureTopics',
                    'problemItSolves',
                    'whyItWasNeeded',
                    'whatIfMissing',
                  ],
                },
                realLifeApplications: {
                  type: Type.OBJECT,
                  properties: {
                    useCases: { type: Type.ARRAY, items: { type: Type.STRING } },
                    industryApplications: { type: Type.STRING },
                    projectExamples: { type: Type.STRING },
                  },
                  required: ['useCases', 'industryApplications', 'projectExamples'],
                },
                practicalExamples: {
                  type: Type.OBJECT,
                  properties: {
                    isProgramming: { type: Type.BOOLEAN },
                    examples: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          explanation: { type: Type.STRING },
                          codeLanguage: { type: Type.STRING },
                          codeSnippet: { type: Type.STRING },
                          codeExplanation: { type: Type.STRING },
                          expectedOutput: { type: Type.STRING },
                          scenarioContext: { type: Type.STRING },
                          workedSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
                        },
                        required: ['title', 'explanation', 'codeExplanation'],
                      },
                    },
                  },
                  required: ['isProgramming', 'examples'],
                },
                studyMaterials: {
                  type: Type.OBJECT,
                  properties: {
                    topicNotes: { type: Type.STRING },
                    revisionPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['topicNotes', 'revisionPoints'],
                },
                practiceExercises: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      prompt: { type: Type.STRING },
                      hint: { type: Type.STRING },
                      sampleSolution: { type: Type.STRING },
                    },
                    required: ['title', 'prompt', 'hint', 'sampleSolution'],
                  },
                },
              },
              required: [
                'lesson',
                'overview',
                'whyLearn',
                'realLifeApplications',
                'practicalExamples',
                'studyMaterials',
                'practiceExercises',
              ],
            },
          },
        });
        try {
          return safeJsonParse(response.text);
        } catch {
          throw new TopicContentQualityError();
        }
      }, {
        systemInstruction: TOPIC_CONTENT_SYSTEM_INSTRUCTION,
        prompt,
        jsonResponse: true,
        parse: (raw) => {
          try {
            return safeJsonParse(raw);
          } catch {
            throw new TopicContentQualityError();
          }
        },
      });
      (res as Response & { __aiAttempts?: number }).__aiAttempts = content.attempts;
      if (!isQualityTopicContent(content.value, context, { strictGenerated: true })) {
        const failedRule = getTopicContentQualityFailure(content.value, context, { strictGenerated: true });
        console.warn(JSON.stringify({
          event: 'topic_content_quality_rejected',
          failedRule,
        }));
        throw new TopicContentQualityError();
      }

      res.json(content.value);
    } catch (err) {
      if (err instanceof AiProviderRetryError) {
        (res as Response & { __aiAttempts?: number }).__aiAttempts = err.attempts;
      }
      if (err instanceof TopicContentQualityError) {
        res.status(502).json({
          error: 'A complete, relevant lesson could not be generated. Please retry.',
          code: 'TOPIC_CONTENT_INVALID',
        });
        return;
      }
      sendGeminiError(err, res);
    }
  });

  // 4. Learning Resource Recommendations tailored to the topic and learner feedback
  app.post(
    '/api/ai/topic-resources',
    createBodyValidationMiddleware('/api/ai/topic-resources'),
    reserveAi('topic-resources'),
    async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        subjectOrSkill,
        topicTitle,
        subtopicTitle,
        weakConcepts = [],
        feedbackNote = '',
        lastScore,
        learningGoal = '',
        skillLevel = '',
        preferredLanguage = '',
        learningObjectives = [],
        coveredConcepts = [],
      } = req.body || {};
      if (!topicTitle || typeof topicTitle !== 'string') {
        res.status(400).json({ error: 'Topic title is required.' });
        return;
      }

      const cleanSubtopic = typeof subtopicTitle === 'string' && subtopicTitle.trim() ? subtopicTitle.trim().slice(0, 180) : '';
      const targetFocus = cleanSubtopic ? `${cleanSubtopic} (within ${topicTitle})` : topicTitle;

      const cleanWeak = Array.isArray(weakConcepts)
        ? weakConcepts.map((c) => String(c).trim()).filter(Boolean).slice(0, 6)
        : [];
      const cleanFeedback = typeof feedbackNote === 'string' ? feedbackNote.trim().slice(0, 300) : '';
      const cleanLearningGoal = typeof learningGoal === 'string' ? learningGoal.trim().slice(0, 400) : '';
      const cleanSkillLevel = typeof skillLevel === 'string' ? skillLevel.trim().slice(0, 40) : '';
      const cleanPreferredLanguage = typeof preferredLanguage === 'string' ? preferredLanguage.trim().slice(0, 60) : '';
      const cleanObjectives = Array.isArray(learningObjectives)
        ? learningObjectives.map((item) => String(item).trim()).filter(Boolean).slice(0, 15)
        : [];
      const cleanCoveredConcepts = Array.isArray(coveredConcepts)
        ? coveredConcepts.map((item) => String(item).trim()).filter(Boolean).slice(0, 12)
        : [];
      const scoreContext = typeof lastScore === 'number' ? `Latest assessment score: ${lastScore}%.` : '';

      const ai = aiClientFactory();
      const prompt = `Recommend exactly 3 concise resources for "${targetFocus}" (${String(subjectOrSkill || '').slice(0, 140)}).
Target context:
${cleanSkillLevel ? `Difficulty: ${cleanSkillLevel}. ` : ''}${cleanPreferredLanguage ? `Language: ${cleanPreferredLanguage}.` : ''}
${cleanLearningGoal ? `Goal: ${cleanLearningGoal}.` : ''}
${cleanCoveredConcepts.length > 0 ? `Covered: ${cleanCoveredConcepts.join(', ')}. ` : ''}
${cleanWeak.length > 0 ? `Weak concepts: ${cleanWeak.join(', ')}. ` : ''}
${scoreContext}
${cleanFeedback ? `Learner request: "${cleanFeedback}".` : ''}

Use only authoritative, directly relevant pages. Allowed types: documentation, article, tutorial, reference.
Never invent URLs or recommend broad homepages. Keep descriptions to 1 short sentence.`;

      let raw: {
        resources: Array<{
          title: string;
          resourceType: string;
          platform: string;
          url: string;
          relevantTopic: string;
          description: string;
        }>;
      };
      try {
        const rawResult = await callAiWithFallback(async () => {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You curate topic-specific study resources: reputable educational sites, official or authoritative references, and trusted educator video searches. Match every resource to the exact topic, never invent a URL, and never force an irrelevant provider.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                resources: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      resourceType: { type: Type.STRING },
                      platform: { type: Type.STRING },
                      url: { type: Type.STRING },
                      relevantTopic: { type: Type.STRING },
                      description: { type: Type.STRING },
                    },
                    required: ['title', 'resourceType', 'platform', 'url', 'relevantTopic', 'description'],
                  },
                },
              },
              required: ['resources'],
            },
          },
        });
        return safeJsonParse<{
          resources: Array<{
            title: string;
            resourceType: string;
            platform: string;
            url: string;
            relevantTopic: string;
            description: string;
          }>;
          }>(response.text);
        }, {
          systemInstruction:
            'You curate topic-specific study resources: reputable educational sites, official or authoritative references, and trusted educator video searches. Match every resource to the exact topic, never invent a URL, and never force an irrelevant provider.',
          prompt,
          jsonResponse: true,
          parse: (raw) => safeJsonParse<{
            resources: Array<{
              title: string;
              resourceType: string;
              platform: string;
              url: string;
              relevantTopic: string;
              description: string;
            }>;
          }>(raw),
        });
        (res as Response & { __aiAttempts?: number }).__aiAttempts = rawResult.attempts;
        raw = rawResult.value;
      } catch (err) {
        if (err instanceof AiProviderRetryError) {
          (res as Response & { __aiAttempts?: number }).__aiAttempts = err.attempts;
          throw err;
        }
        raw = { resources: [] };
      }
      const allowedTypes = new Set(['youtube', 'documentation', 'article', 'tutorial', 'reference']);
      assertGeneratedShape(
        isRecord(raw) &&
          Array.isArray(raw.resources) &&
          raw.resources.length <= 6 &&
          raw.resources.every(
            (item) =>
              isRecord(item) &&
              typeof item.title === 'string' &&
              item.title.length <= 190 &&
              typeof item.resourceType === 'string' &&
              ['youtube', 'documentation', 'article', 'tutorial', 'reference'].includes(
                item.resourceType,
              ) &&
              typeof item.platform === 'string' &&
              item.platform.length <= 90 &&
              typeof item.url === 'string' &&
              item.url.length <= 2048 &&
              typeof item.relevantTopic === 'string' &&
              item.relevantTopic.length <= 190 &&
              typeof item.description === 'string' &&
              item.description.length <= 580,
          ),
        'Resource recommendation response did not match its schema.',
      );

      let writtenResources = raw.resources
        .filter((item) => item.resourceType !== 'youtube')
        .slice(0, 3);
      if (writtenResources.length === 0) {
        const prebuilt = getPrebuiltSubtopicResources(
          String(subjectOrSkill || ''),
          topicTitle,
          cleanSubtopic,
        );
        raw.resources = prebuilt
          .filter((item) => item.resourceType !== 'youtube')
          .slice(0, 3)
          .map((item) => ({
            title: item.title,
            resourceType: item.resourceType,
            platform: item.platform,
            url: item.url,
            relevantTopic: item.relevantTopic,
            description: item.description,
          }));
        writtenResources = raw.resources.slice(0, 3);
      }

      const discoveredVideos = await discoverYouTubeResources({
        subjectOrSkill: String(subjectOrSkill || ''),
        topicTitle,
        subtopicTitle: cleanSubtopic,
        learningObjectives: cleanObjectives,
        coveredConcepts: cleanCoveredConcepts,
        preferredLanguage: cleanPreferredLanguage,
        skillLevel: cleanSkillLevel,
      });

      const checkedResources = await Promise.all(
        writtenResources.map(async (item) => {
          const cleanType = allowedTypes.has(item.resourceType) ? item.resourceType : 'reference';
          const cleanUrl = item.url.trim();
          const youtubeSearch = isYoutubeSearchUrl(cleanUrl);
          const controller = new AbortController();
          res.once('close', () => controller.abort());
          const verification = await resourceUrlVerifier.verify(item.url, {
            checkReachability: !youtubeSearch,
            signal: controller.signal,
          });
          const verificationStatus: 'verified' | 'ai_suggested' | 'unable_to_verify' =
            verification.detail === 'reachable'
              ? 'verified'
              : verification.detail === 'safe'
                ? 'ai_suggested'
                : 'unable_to_verify';
          return {
            title: String(item.title || 'Learning Reference').slice(0, 190),
            resourceType: cleanType,
            platform: String(item.platform || 'Web').slice(0, 90),
            url:
              verification.detail === 'unsafe_destination' ||
              verification.detail === 'invalid_url'
                ? ''
                : cleanUrl,
            relevantTopic: String(item.relevantTopic || topicTitle).slice(0, 190),
            description: String(item.description || '').slice(0, 580),
            verificationStatus,
            verificationDetail: verification.detail,
          };
        })
      );
      const checkedVideos = await Promise.all(
        discoveredVideos.slice(0, 3).map(async (video) => {
          const verification = await resourceUrlVerifier.verify(video.url, {
            checkReachability: true,
          });
          if (verification.detail !== 'reachable') {
            return null;
          }
          return {
            ...video,
            verificationStatus: 'verified' as const,
            verificationDetail: 'reachable' as const,
          };
        }),
      );
      const verifiedVideos = checkedVideos.filter(
        (video): video is NonNullable<typeof video> => video !== null,
      );
      const videoResources: Array<
        (typeof verifiedVideos)[number] | {
          title: string;
          resourceType: 'youtube';
          platform: 'YouTube';
          url: string;
          relevantTopic: string;
          description: string;
          verificationStatus: 'unable_to_verify';
          verificationDetail: 'inconclusive';
        }
      > = verifiedVideos.length > 0
        ? verifiedVideos
        : [{
            title: `Search YouTube: ${cleanSubtopic || topicTitle}`,
            resourceType: 'youtube',
            platform: 'YouTube',
            url: `https://www.youtube.com/results?search_query=${encodeURIComponent(
              [cleanSubtopic || topicTitle, String(subjectOrSkill || ''), cleanPreferredLanguage]
                .filter(Boolean)
                .join(' '),
            )}`,
            relevantTopic: cleanSubtopic || topicTitle,
            description: 'Direct video verification is unavailable. Search YouTube for lessons matching this topic.',
            verificationStatus: 'unable_to_verify',
            verificationDetail: 'inconclusive',
          }];

      res.json({
        resources: [
          ...videoResources,
          ...checkedResources,
        ].slice(0, 6),
      });
    } catch (err) {
      sendGeminiError(err, res);
    }
  });

  // 5. Server-owned assessment sessions and authoritative grading
  app.post(
    '/api/ai/generate-assessment',
    createBodyValidationMiddleware('/api/ai/generate-assessment'),
    reserveAi('assessment-generation'),
    async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = isRecord(req.body) ? req.body : {};
      const result = await assessmentService.startAssessment(
        req.user!.uid,
        typeof body.topicId === 'string' ? body.topicId : '',
        body.questionCount,
      );
      (res as Response & { __aiAttempts?: number }).__aiAttempts = result.attempts;
      res.json(result.session);
    } catch (err) {
      respondAssessmentError(err, res);
    }
  });

  app.post(
    '/api/assessments/restore',
    createBodyValidationMiddleware('/api/assessments/restore'),
    async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = isRecord(req.body) ? req.body : {};
      res.json({
        session: await assessmentService.restoreAssessment(
          req.user!.uid,
          typeof body.topicId === 'string' ? body.topicId : '',
        ),
      });
    } catch (err) {
      respondAssessmentError(err, res);
    }
  });

  app.post(
    '/api/assessments/progress',
    createBodyValidationMiddleware('/api/assessments/progress'),
    async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = isRecord(req.body) ? req.body : {};
      if (typeof body.assessmentId !== 'string' || !isRecord(body.answers)) {
        res.status(400).json({ error: 'Assessment ID and answer selections are required.' });
        return;
      }
      await assessmentService.saveProgress(req.user!.uid, body.assessmentId, body.answers);
      res.json({ ok: true });
    } catch (err) {
      respondAssessmentError(err, res);
    }
  });

  app.post(
    '/api/assessments/grade',
    createBodyValidationMiddleware('/api/assessments/grade'),
    async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = isRecord(req.body) ? req.body : {};
      if (typeof body.assessmentId !== 'string' || !isRecord(body.answers)) {
        res.status(400).json({ error: 'Assessment ID and answer selections are required.' });
        return;
      }
      res.json(await assessmentService.gradeAssessment(req.user!.uid, body.assessmentId, body.answers));
    } catch (err) {
      respondAssessmentError(err, res);
    }
  });

  // 7. Topic-Aware AI Learning Assistant
  app.post(
    '/api/ai/assistant',
    createBodyValidationMiddleware('/api/ai/assistant'),
    reserveAi('ai-tutor'),
    async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        roadmapId,
        topicId,
        subtopicTitle = '',
        message = '',
        history = [],
      } = req.body || {};

      if (!firestore) {
        res.status(503).json({
          error: 'Learning context is temporarily unavailable.',
          code: 'LEARNING_CONTEXT_UNAVAILABLE',
        });
        return;
      }

      const [roadmapSnapshot, topicSnapshot] = await Promise.all([
        firestore.collection('roadmaps').doc(roadmapId).get(),
        firestore.collection('topics').doc(topicId).get(),
      ]);
      const roadmap = roadmapSnapshot.data();
      const topic = topicSnapshot.data();
      if (
        roadmapSnapshot.exists &&
        topicSnapshot.exists &&
        roadmap?.userId === req.user!.uid &&
        topic?.userId === req.user!.uid &&
        topic?.roadmapId === roadmapId &&
        roadmap.deletionStatus
      ) {
        res.status(409).json({
          error: 'This roadmap is being deleted. Tutor requests are unavailable.',
          code: 'ROADMAP_DELETING',
        });
        return;
      }
      if (
        !roadmapSnapshot.exists ||
        !topicSnapshot.exists ||
        roadmap?.userId !== req.user!.uid ||
        topic?.userId !== req.user!.uid ||
        topic?.roadmapId !== roadmapId
      ) {
        res.status(404).json({
          error: 'The selected learning topic could not be found.',
          code: 'LEARNING_CONTEXT_NOT_FOUND',
        });
        return;
      }

      const verifiedSubtopics = Array.isArray(topic.subtopics)
        ? topic.subtopics
            .filter((item): item is string => typeof item === 'string')
            .slice(0, 6)
        : [];
      const cleanSubtopic = typeof subtopicTitle === 'string' ? subtopicTitle.trim() : '';
      if (cleanSubtopic && !verifiedSubtopics.includes(cleanSubtopic)) {
        res.status(400).json({
          error: 'The selected subtopic does not belong to this topic.',
          code: 'INVALID_LEARNING_CONTEXT',
        });
        return;
      }
      const content = isRecord(topic.content) ? topic.content : {};
      const overview = isRecord(content.overview) ? content.overview : {};
      const studyMaterials = isRecord(content.studyMaterials) ? content.studyMaterials : {};
      const topicContext = [
        typeof topic.description === 'string' ? topic.description : '',
        typeof overview.introduction === 'string' ? overview.introduction : '',
        typeof studyMaterials.topicNotes === 'string' ? studyMaterials.topicNotes : '',
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 800);
      const topicTitle = typeof topic.title === 'string' ? topic.title.slice(0, 180) : '';

      const ai = aiClientFactory();
      const systemInstruction = `You are the PathCraft Topic-Aware Learning Assistant.
Topic: ${topicTitle}.
${cleanSubtopic ? `Subtopic: ${cleanSubtopic}.` : ''}
Context: ${topicContext}.

Rules:
- Answer only this lesson/topic and concise learner questions.
- Use examples when useful; do not add unrelated explanations.
- Be concise, structured, and encouraging.`;

      const recentHistory = history
        .slice(-6)
        .map((item: { role: 'user' | 'assistant'; text: string }) =>
          `${item.role === 'user' ? 'Student' : 'Tutor'}: ${item.text.slice(0, 500)}`,
        )
        .join('\n');

      const prompt = recentHistory
        ? `Previous conversation:\n${recentHistory}\n\nStudent's new question: ${message.trim()}`
        : message.trim();

      const reply = await callAiWithFallback(async () => {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: { systemInstruction },
        });
        const text = response.text?.trim();
        if (!text || text.length > 8000) {
          throw new Error('AI tutor response did not match its output limits.');
        }
        return text;
      }, {
        systemInstruction,
        prompt,
        jsonResponse: false,
        parse: (raw) => {
          const text = raw.trim();
          if (!text || text.length > 8000) {
            throw new Error('AI tutor response did not match its output limits.');
          }
          return text;
        },
      });
      (res as Response & { __aiAttempts?: number }).__aiAttempts = reply.attempts;

      res.json({ reply: reply.value });
    } catch (err) {
      if (err instanceof AiProviderRetryError) {
        (res as Response & { __aiAttempts?: number }).__aiAttempts = err.attempts;
      }
      sendGeminiError(err, res);
    }
  });

  app.use('/api', (error: unknown, _req: Request, res: Response, next: NextFunction) => {
    const type = isRecord(error) && typeof error.type === 'string' ? error.type : '';
    if (type === 'entity.too.large') {
      res.status(413).json({
        error: 'Request body is too large.',
        code: 'REQUEST_TOO_LARGE',
      });
      return;
    }
    if (type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Request body must be valid JSON.', code: 'INVALID_JSON' });
      return;
    }
    console.error(JSON.stringify({ event: 'api_request_failed', type: type || 'unknown' }));
    next(error);
  });

  if (dependencies.serveFrontend ?? process.env.NODE_ENV !== 'test') {
    // Vite dev middleware or static dist serving
    if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    } else {
      const distPath = path.resolve(__dirname, 'dist');
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  void createApp()
    .then((app) =>
      app.listen(PORT, '0.0.0.0', () => {
    console.log(`PathCraft Learning server running on http://localhost:${PORT}`);
      }),
    )
    .catch((err) => {
      console.error(JSON.stringify({ event: 'server_start_failed', error: String(err) }));
      process.exit(1);
    });
}
