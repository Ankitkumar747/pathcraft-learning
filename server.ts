import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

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
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

// Load public Firebase Web config to verify Firebase ID tokens via Identity Toolkit REST API
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseApiKey = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    firebaseApiKey = raw.apiKey || '';
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
}

// Server-side HMAC secret for sealing assessment answer keys (never exposed to browser)
const EPHEMERAL_HMAC_KEY = crypto.randomBytes(32).toString('hex');
function getHmacSecret(): string {
  return process.env.ASSESSMENT_HMAC_SECRET || EPHEMERAL_HMAC_KEY;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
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

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken || idToken.length > 8192) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }
    if (!firebaseApiKey) {
      res.status(500).json({ error: 'Firebase configuration is missing on the server.' });
      return;
    }

    const verifyResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!verifyResp.ok) {
      res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
      return;
    }

    const data = (await verifyResp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const fbUser = data.users?.[0];
    if (!fbUser?.localId) {
      res.status(401).json({ error: 'Unable to verify user identity.' });
      return;
    }

    req.user = {
      uid: fbUser.localId,
      email: fbUser.email || '',
      emailVerified: Boolean(fbUser.emailVerified),
    };
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

function safeJsonParse<T>(raw: string | undefined): T {
  if (!raw) {
    throw new Error('AI returned an empty response.');
  }
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable = msg.includes('429') || msg.includes('503') || msg.includes('RESOURCE_EXHAUSTED');
      if (!isRetryable || attempt === maxRetries) {
        break;
      }
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastError;
}

function signToken(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', getHmacSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken<T>(token: string): T {
  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new Error('Malformed assessment token.');
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getHmacSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new Error('Invalid assessment signature.');
  }
  return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as T;
}

function isSafePublicHttpUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host === '169.254.169.254' ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function checkResourceReachability(urlStr: string): Promise<'verified' | 'unable_to_verify'> {
  if (!isSafePublicHttpUrl(urlStr)) {
    return 'unable_to_verify';
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const resp = await fetch(urlStr, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'PathCraft-ResourceChecker/1.0' },
    });
    if (resp.ok || (resp.status >= 200 && resp.status < 400)) {
      return 'verified';
    }
    // Some sites block HEAD but allow GET
    if (resp.status === 405 || resp.status === 403) {
      const getResp = await fetch(urlStr, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': 'PathCraft-ResourceChecker/1.0' },
      });
      if (getResp.ok) {
        return 'verified';
      }
    }
    return 'unable_to_verify';
  } catch {
    return 'unable_to_verify';
  } finally {
    clearTimeout(timeout);
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 500, message: 'Server Gemini API key is missing. Please set GEMINI_API_KEY in Settings > Secrets.' };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'AI rate limit reached. Please wait a moment and try again.' };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'Gemini API key permission issue. Check Settings > Secrets.' };
  }
  return { status: 500, message: msg || 'AI generation failed. Please try again.' };
}

async function startServer() {
  const app = express();
  const allowedOrigins = new Set(
    (process.env.CORS_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  );

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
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
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // 1. Skill-Based Roadmap Generation
  app.post('/api/ai/skill-roadmap', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { skill, skillLevel = 'Beginner', learningGoal = '', preferredLanguage = 'English' } = req.body || {};
      if (!skill || typeof skill !== 'string' || skill.trim().length < 2 || skill.length > 160) {
        res.status(400).json({ error: 'Please provide a valid skill name (2–160 characters).' });
        return;
      }

      const ai = getAiClient();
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

      const result = await callGeminiWithRetry(async () => {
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
      });

      if (!result?.stages?.length) {
        res.status(502).json({ error: 'AI returned an incomplete roadmap. Please try again.' });
        return;
      }

      res.json(result);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Academic Syllabus Extraction & Analysis (PDF or pasted text)
  app.post('/api/ai/extract-syllabus', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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

      const ai = getAiClient();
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
                  mimeType: typeof pdfMimeType === 'string' && pdfMimeType === 'application/pdf' ? 'application/pdf' : 'application/pdf',
                  data: String(pdfBase64),
                },
              },
              { text: instructions },
            ],
          }
        : `${instructions}\n\nSYLLABUS TEXT:\n${String(syllabusText).slice(0, 35000)}`;

      const extracted = await callGeminiWithRetry(async () => {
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
      });

      if (!extracted?.units?.length) {
        res.status(422).json({ error: 'Could not detect syllabus units from the input. Please check the syllabus text or PDF.' });
        return;
      }

      res.json(extracted);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Topic / Subtopic Learning Content Generation (Overview, Why Learn, Real-Life, Detailed Explanation, Practical/Code, Notes, Practice)
  app.post('/api/ai/topic-content', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        roadmapMode,
        subjectOrSkill,
        topicTitle,
        subtopicTitle,
        subtopics = [],
        learningObjectives = [],
      } = req.body || {};
      if (!topicTitle || typeof topicTitle !== 'string') {
        res.status(400).json({ error: 'Topic title is required.' });
        return;
      }

      const cleanSubtopic = typeof subtopicTitle === 'string' && subtopicTitle.trim() ? subtopicTitle.trim().slice(0, 180) : '';
      const targetSubject = cleanSubtopic || topicTitle;

      const ai = getAiClient();
      const prompt = cleanSubtopic
        ? `Teach the subtopic "${cleanSubtopic}" (part of "${topicTitle}") in very basic English for a beginner.
Course: ${String(subjectOrSkill || '').slice(0, 160)} (${roadmapMode === 'academic' ? 'Academic' : 'Skill'} track).
Other subtopics in this topic: ${Array.isArray(subtopics) ? subtopics.slice(0, 12).join(', ') : ''}.

English rules — follow these for every explanation, note, example, hint, and answer:
- Use common words a young student already knows. Write short sentences with one idea each (about 8–12 words).
- Use active voice. Avoid formal words, idioms, long sentences, and unexplained acronyms.
- Keep the correct technical term, then explain it in easy words the first time.
- Be clear and accurate; do not remove an important idea just to make it shorter.

Content rules — keep it short and easy to follow:
- overview.curiosityHook: one engaging, topic-specific question that connects "${cleanSubtopic}" to a real problem or familiar experience; no clickbait.
- overview.introduction: 1–2 simple sentences that answer the curiosity hook and explain what "${cleanSubtopic}" is.
- overview.detailedExplanation: 3–5 short sentences; explain each step in basic words.
- overview.importantConcepts: 3–4 short points, one simple idea each.
- whyLearn.importance: one positive, practical reason to learn "${cleanSubtopic}"—what useful task it enables or how it helps in real work. Do not say that skipping it makes later topics harder.
- whyLearn.knowledgeProvided: 1 simple sentence describing a capability the learner gains; goalContribution: 1 sentence; dependentFutureTopics: 1–2 items.
- whyLearn.problemItSolves: state the specific need or problem this concept addresses, using a concrete example when possible.
- whyLearn.whyItWasNeeded: explain the practical need or motivation behind the concept. Include historical origin only when it is well-established; otherwise describe its purpose. Never invent dates, people, or origin stories.
- whyLearn.whatIfMissing: describe a realistic consequence of not having this concept; avoid exaggeration.
- realLifeApplications: 2 simple everyday examples in useCases; use short, clear sentences elsewhere.
- practicalExamples: 1–2 easy examples showing "${cleanSubtopic}" in action. For code topics, use a short codeSnippet (under 15 lines) and explain every new term simply. For other topics, use a familiar real-life example.
- studyMaterials: 1–2 short recap sentences in topicNotes + 3 easy revisionPoints.
- practiceExercises: 1–2 short questions for "${cleanSubtopic}" with an easy hint and a short sampleSolution.`
        : `Teach "${targetSubject}" in very basic English for a beginner.
Course: ${String(subjectOrSkill || '').slice(0, 160)}.
Subtopics: ${Array.isArray(subtopics) ? subtopics.slice(0, 12).join(', ') : ''}.

English rules — follow these for every explanation, note, example, hint, and answer:
- Use common words a young student already knows. Write short sentences with one idea each (about 8–12 words).
- Use active voice. Avoid formal words, idioms, long sentences, and unexplained acronyms.
- Keep the correct technical term, then explain it in easy words the first time.
- Be clear and accurate; do not remove an important idea just to make it shorter.

Content rules — keep it short and easy to follow:
- overview.curiosityHook: one engaging, topic-specific question that connects the concept to a real problem or familiar experience; no clickbait.
- overview.introduction: 1–2 simple sentences that answer the curiosity hook and explain the concept.
- overview.detailedExplanation: 3–4 short sentences; explain each step in basic words.
- overview.importantConcepts: 3–4 short points, one simple idea each.
- whyLearn.importance: one positive, practical reason to learn the concept—what useful task it enables or how it helps in real work. Do not frame it as a warning about skipping the topic.
- whyLearn.knowledgeProvided: 1 simple sentence describing a capability the learner gains; goalContribution: 1 sentence; dependentFutureTopics: 1–2 items.
- whyLearn.problemItSolves: name the concrete need or problem this concept addresses.
- whyLearn.whyItWasNeeded: explain its practical need or motivation; include historical origin only when well-established and never invent dates or people.
- whyLearn.whatIfMissing: explain one realistic consequence if it were unavailable.
- realLifeApplications: 2 simple real-life examples; use short, clear sentences elsewhere.
- practicalExamples: 1–2 easy examples. For code topics, use a short codeSnippet and explain every new term simply; otherwise use a familiar real-life example.
- studyMaterials: 2 short recap sentences + 3 easy revisionPoints.
- practiceExercises: 1–2 short questions with an easy hint and a short sampleSolution.`;

      const content = await callGeminiWithRetry(async () => {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a clear, fact-conscious teacher for a beginner. Use very basic English, common words, and short sentences with one idea each. Explain technical terms in easy words the first time. Begin with a useful curiosity question and connect the idea to real use. Give a positive, practical reason to learn it; never warn about skipping it. Never invent historical origins.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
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
                          codeSnippet: { type: Type.STRING },
                          expectedOutput: { type: Type.STRING },
                          scenarioContext: { type: Type.STRING },
                        },
                        required: ['title', 'explanation'],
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
        return safeJsonParse(response.text);
      });

      res.json(content);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Learning Resource Recommendations tailored to the topic and learner feedback
  app.post('/api/ai/topic-resources', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        subjectOrSkill,
        topicTitle,
        subtopicTitle,
        subtopics = [],
        weakConcepts = [],
        feedbackNote = '',
        lastScore,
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
      const scoreContext = typeof lastScore === 'number' ? `Latest assessment score: ${lastScore}%.` : '';

      const ai = getAiClient();
      const prompt = `Recommend exactly 4 concise, high-value study resources for "${targetFocus}" (${String(subjectOrSkill || '').slice(0, 140)}):
- 2 targeted YouTube video tutorials/walkthroughs (resourceType: "youtube")
- 2 written learning resources (resourceType: "documentation", "article", "tutorial", or "reference")

${cleanSubtopic ? `Target Subtopic: ${cleanSubtopic} | Parent Topic: ${topicTitle}` : `Subtopics: ${Array.isArray(subtopics) ? subtopics.slice(0, 8).join(', ') : ''}.`}
${cleanWeak.length > 0 ? `Assessment Weak Concepts to address directly: ${cleanWeak.join(', ')}.` : ''}
${scoreContext}
${cleanFeedback ? `Learner Feedback / Request: "${cleanFeedback}". Tailor the recommendations directly to this feedback!` : ''}

IMPORTANT SOURCE, URL & QUALITY RULES:
- Make both written resources directly useful for the exact subtopic. When relevant, include at least one established educational site (such as GeeksforGeeks, W3Schools, freeCodeCamp, MDN, Cisco Networking Academy, or Cloudflare Learning Center) and use the other slot for an official documentation, standards, or university reference when available.
- Choose sources by subject, not by quota: for computer science and networking, prefer relevant GeeksforGeeks articles and sources such as Cisco Networking Academy or Cloudflare Learning Center; for HTML/CSS/JavaScript, prefer MDN, W3Schools, web.dev, or freeCodeCamp; for a technology with strong official docs, include those docs. W3Schools is primarily for web fundamentals—do not force it onto networking or unrelated topics.
- Recommend a page that teaches the target subtopic, not a broad landing page or unrelated framework docs. Never invent deep links; prefer a verified section URL over a generic homepage.
- For videos, use targeted YouTube search URLs (https://www.youtube.com/results?search_query=...) with the exact subtopic and a reputable educator/channel such as freeCodeCamp, MIT OpenCourseWare, Traversy Media, Fireship, Abdul Bari, or Kevin Powell when relevant. Do not invent direct video URLs or imply a search link is a single verified video.
- Keep each description to 1–2 short sentences explaining why the material is useful and how it relates to the learner's feedback or missed concepts.
- Never recommend React material for HTML/CSS/JavaScript basics, or documentation for a technology unrelated to the target.
- Allowed resourceType values: youtube, documentation, article, tutorial, reference.`;

      const raw = await callGeminiWithRetry(async () => {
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
      });

      const allowedTypes = new Set(['youtube', 'documentation', 'article', 'tutorial', 'reference']);
      const checkedResources = await Promise.all(
        (raw.resources || []).slice(0, 6).map(async (item) => {
          const cleanType = allowedTypes.has(item.resourceType) ? item.resourceType : 'reference';
          const cleanUrl = isSafePublicHttpUrl(item.url) ? item.url : '';
          let verificationStatus: 'verified' | 'ai_suggested' | 'unable_to_verify' = 'unable_to_verify';
          if (cleanUrl) {
            if (cleanUrl.includes('youtube.com/results')) {
              verificationStatus = 'ai_suggested';
            } else {
              verificationStatus = await checkResourceReachability(cleanUrl);
            }
          }
          return {
            title: String(item.title || 'Learning Reference').slice(0, 190),
            resourceType: cleanType,
            platform: String(item.platform || 'Web').slice(0, 90),
            url: cleanUrl,
            relevantTopic: String(item.relevantTopic || topicTitle).slice(0, 190),
            description: String(item.description || '').slice(0, 580),
            verificationStatus,
          };
        })
      );

      res.json({ resources: checkedResources });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Generate Topic Assessment (returns questions WITHOUT answer key + HMAC-signed answerToken)
  app.post('/api/ai/generate-assessment', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { topicId, topicTitle, subtopics = [], learningObjectives = [], passingScore = 70, questionCount = 5 } = req.body || {};
      if (!topicId || !topicTitle) {
        res.status(400).json({ error: 'Topic ID and title are required.' });
        return;
      }

      const boundedCount = Math.min(Math.max(Number(questionCount) || 5, 4), 10);
      const boundedPassing = Math.min(Math.max(Number(passingScore) || 70, 50), 100);
      const ai = getAiClient();

      const prompt = `Create a rigorous ${boundedCount}-question assessment for the topic "${String(topicTitle).slice(0, 180)}".
Subtopics: ${Array.isArray(subtopics) ? subtopics.slice(0, 10).join(', ') : ''}.
Learning Objectives: ${Array.isArray(learningObjectives) ? learningObjectives.slice(0, 8).join('; ') : ''}.

Include a balanced mix of:
- multiple_choice (conceptual understanding)
- scenario (real-world problem solving)
- practical (code or applied problem analysis, matching the subject domain)

Each question must have exactly 4 distinct options, a valid 0-based correctIndex (0..3), a clear explanation of why the correct answer is right, and a concise conceptTag (2–4 words) identifying the specific concept tested.`;

      const generated = await callGeminiWithRetry(async () => {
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
                    required: ['prompt', 'questionType', 'options', 'correctIndex', 'explanation', 'conceptTag'],
                  },
                },
              },
              required: ['questions'],
            },
          },
        });
        return safeJsonParse<{
          questions: Array<{
            prompt: string;
            questionType: string;
            options: string[];
            correctIndex: number;
            explanation: string;
            conceptTag: string;
          }>;
        }>(response.text);
      });

      const validQuestions = (generated.questions || []).filter(
        (q) => Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < q.options.length
      );

      if (validQuestions.length < 3) {
        res.status(502).json({ error: 'AI generated invalid assessment questions. Please try again.' });
        return;
      }

      const assessmentId = `asmt_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
      const clientQuestions = validQuestions.map((q, idx) => ({
        id: `q_${idx + 1}`,
        prompt: q.prompt,
        questionType: q.questionType || 'multiple_choice',
        options: q.options.slice(0, 4),
        conceptTag: q.conceptTag || 'Core Concept',
      }));

      const answerKey = validQuestions.map((q, idx) => ({
        id: `q_${idx + 1}`,
        prompt: q.prompt,
        options: q.options.slice(0, 4),
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        conceptTag: q.conceptTag || 'Core Concept',
      }));

      const answerToken = signToken({
        assessmentId,
        topicId,
        userId: req.user!.uid,
        passingScore: boundedPassing,
        answerKey,
        exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
      });

      res.json({
        assessmentId,
        passingScore: boundedPassing,
        questions: clientQuestions,
        answerToken,
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. Server-Side Assessment Grading (authoritative validation)
  app.post('/api/assessments/grade', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { assessmentId, topicId, answerToken, answers } = req.body || {};
      if (!assessmentId || !topicId || !answerToken || !answers || typeof answers !== 'object') {
        res.status(400).json({ error: 'Missing required assessment submission fields.' });
        return;
      }

      const payload = verifyToken<{
        assessmentId: string;
        topicId: string;
        userId: string;
        passingScore: number;
        answerKey: Array<{
          id: string;
          prompt: string;
          options: string[];
          correctIndex: number;
          explanation: string;
          conceptTag: string;
        }>;
        exp: number;
      }>(String(answerToken));

      if (payload.userId !== req.user!.uid || payload.topicId !== topicId || payload.assessmentId !== assessmentId) {
        res.status(403).json({ error: 'Assessment token does not match the authenticated learner or topic.' });
        return;
      }
      if (Date.now() > payload.exp) {
        res.status(400).json({ error: 'This assessment session expired. Please generate a fresh assessment.' });
        return;
      }

      let correctCount = 0;
      const weakConceptSet = new Set<string>();
      const resultsSummary = payload.answerKey.map((item) => {
        const selectedRaw = (answers as Record<string, unknown>)[item.id];
        const selectedIndex = typeof selectedRaw === 'number' ? selectedRaw : -1;
        const isCorrect = selectedIndex === item.correctIndex;
        if (isCorrect) {
          correctCount += 1;
        } else {
          weakConceptSet.add(item.conceptTag);
        }
        return {
          questionId: item.id,
          prompt: item.prompt,
          selectedIndex,
          selectedText: selectedIndex >= 0 && selectedIndex < item.options.length ? item.options[selectedIndex] : 'No answer selected',
          correctIndex: item.correctIndex,
          correctText: item.options[item.correctIndex],
          isCorrect,
          explanation: item.explanation,
          conceptTag: item.conceptTag,
        };
      });

      const score = Math.round((correctCount / payload.answerKey.length) * 100);
      const passed = score >= payload.passingScore;
      const weakConcepts = Array.from(weakConceptSet);

      res.json({
        assessmentId,
        topicId,
        score,
        passingScore: payload.passingScore,
        passed,
        correctCount,
        totalQuestions: payload.answerKey.length,
        weakConcepts,
        resultsSummary,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to grade assessment.';
      res.status(400).json({ error: msg });
    }
  });

  // 7. Topic-Aware AI Learning Assistant
  app.post('/api/ai/assistant', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        roadmapTitle = '',
        roadmapMode = 'skill',
        topicTitle = '',
        subtopicTitle = '',
        subtopics = [],
        topicContext = '',
        message = '',
        history = [],
      } = req.body || {};

      if (!message || typeof message !== 'string' || message.trim().length < 1) {
        res.status(400).json({ error: 'Please enter a question.' });
        return;
      }

      const ai = getAiClient();
      const systemInstruction = `You are the PathCraft Topic-Aware Learning Assistant.
Current Roadmap: ${String(roadmapTitle).slice(0, 160)} (Mode: ${roadmapMode}).
Current Parent Topic: ${String(topicTitle || 'General Roadmap Study').slice(0, 180)}.
${subtopicTitle ? `Active Subtopic: ${String(subtopicTitle).slice(0, 180)}.` : ''}
Subtopics: ${Array.isArray(subtopics) ? subtopics.slice(0, 10).join(', ') : ''}.
Study Context: ${String(topicContext).slice(0, 2000)}.

Rules:
- Focus strictly on helping the learner understand this subject, roadmap, and current topic, clarify doubts, simplify explanations, walk through examples/code, or review assessment concepts.
- If the learner asks unrelated off-topic questions (like celebrity gossip, unrelated entertainment, etc.), gently redirect them back to their current roadmap and topic.
- Be concise, structured, and encouraging. Never claim unverified external facts as guaranteed.`;

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-8)
            .map((m: { role?: string; text?: string }) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${String(m.text || '').slice(0, 1000)}`)
            .join('\n')
        : '';

      const prompt = recentHistory
        ? `Previous conversation:\n${recentHistory}\n\nStudent's new question: ${message.trim().slice(0, 1500)}`
        : message.trim().slice(0, 1500);

      const reply = await callGeminiWithRetry(async () => {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: { systemInstruction },
        });
        return response.text || 'I could not generate a response. Please try rephrasing your question.';
      });

      res.json({ reply });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PathCraft Learning server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
