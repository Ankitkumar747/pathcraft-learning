import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import type { AddressInfo, Server } from 'node:net';
import type { GoogleGenAI } from '@google/genai';
import { SCHEMA_LIMITS } from '../src/firebase/schemaConstants';
import { AiAbuseService, AiProtectionError } from './aiAbuseService';
import {
  loadAiSecurityConfig,
  MAX_SYLLABUS_PDF_BYTES,
  type AiEndpointCategory,
  type AiSecurityConfig,
} from './aiSecurityConfig';
import {
  getRequestValidationFailure,
} from './requestValidation';
import {
  ResourceUrlVerifier,
  type ResourceHttpResponse,
  type ResourceResolver,
  type ResourceTransport,
} from './resourceUrlVerifier';
import { createApp, type ServerDependencies } from '../server';

if (!process.env.FIRESTORE_EMULATOR_HOST || !(process.env.GCLOUD_PROJECT || '').startsWith('demo-')) {
  throw new Error('Security tests must run against the isolated Firestore emulator.');
}

const PROJECT_ID = process.env.GCLOUD_PROJECT!;
const adminApp = initializeApp({ projectId: PROJECT_ID }, `security-tests-${process.pid}`);
const db = getFirestore(adminApp);
const baseSecurityConfig = loadAiSecurityConfig({});
const apiSecurityConfig = loadAiSecurityConfig({});
apiSecurityConfig.userConcurrency = 1;
apiSecurityConfig.globalConcurrency = 8;
apiSecurityConfig.endpoints['skill-roadmap'] = {
  requestsPerWindow: 10,
  unitsPerRequest: 1,
};

const validRoadmapResponse = JSON.stringify({
  title: 'TypeScript roadmap',
  stages: [
    {
      title: 'Foundations',
      description: 'Learn core concepts.',
      topics: [
        {
          title: 'Types',
          description: 'Use static types.',
          subtopics: ['Primitive types'],
          learningObjectives: ['Explain primitive types'],
          practicalTasks: ['Annotate variables'],
          suggestedProjects: ['Build a typed calculator'],
          prerequisiteTopicTitles: [],
        },
      ],
    },
  ],
});

const validSyllabusResponse = JSON.stringify({
  subjectName: 'Mathematics',
  units: [{ title: 'Algebra', topics: [] }],
  prerequisiteConcepts: [],
});

let server: Server;
let apiBaseUrl = '';
let apiFirestore: Firestore;
let providerCalls = 0;
let providerText = validRoadmapResponse;
let providerErrors: Array<Error | null> = [];
let providerGate: Promise<void> | null = null;
let providerStarted: (() => void) | null = null;
let useRealAbuseService = false;
let nextProtectionError: AiProtectionError | null = null;
let reservationCalls: Array<{ userId: string; category: AiEndpointCategory }> = [];
let releasedReservations = 0;
let assessmentCalls: string[] = [];
let verifierCalls = 0;
let deletionCalls: Array<{ uid: string; roadmapId: string }> = [];

const realAbuseService = new AiAbuseService(db, apiSecurityConfig);

const mockAiClient = {
  models: {
    generateContent: async () => {
      providerCalls += 1;
      providerStarted?.();
      if (providerGate) await providerGate;
      const error = providerErrors.shift();
      if (error) throw error;
      return { text: providerText };
    },
  },
} as unknown as GoogleGenAI;

const fakeAssessmentService = {
  startAssessment: async () => {
    assessmentCalls.push('generate');
    return { assessmentId: 'test-assessment' };
  },
  restoreAssessment: async () => {
    assessmentCalls.push('restore');
    return null;
  },
  saveProgress: async () => {
    assessmentCalls.push('progress');
  },
  endAssessment: async () => {
    assessmentCalls.push('end');
  },
  recordViolation: async () => {
    assessmentCalls.push('violation');
    return {
      violationCount: 1,
      violationLimit: 3,
      duplicate: false,
      shouldAutoSubmit: false,
    };
  },
  gradeAssessment: async () => {
    assessmentCalls.push('grade');
    return { attemptId: 'test-attempt' };
  },
} as unknown as NonNullable<ServerDependencies['assessmentService']>;

const fakeRoadmapDeletionService = {
  deleteRoadmap: async (requester: { uid: string }, roadmapId: string) => {
    deletionCalls.push({ uid: requester.uid, roadmapId });
  },
} as NonNullable<ServerDependencies['roadmapDeletionService']>;

const apiAbuseService = {
  reserve: async (userId: string, category: AiEndpointCategory) => {
    reservationCalls.push({ userId, category });
    if (nextProtectionError) {
      const error = nextProtectionError;
      nextProtectionError = null;
      throw error;
    }
    if (useRealAbuseService) return realAbuseService.reserve(userId, category);
    return {
      release: async () => {
        releasedReservations += 1;
      },
    };
  },
};

const fakeVerifier = new ResourceUrlVerifier(apiSecurityConfig, {
  resolve: async () => [{ address: '8.8.8.8', family: 4 }],
  transport: async () => {
    verifierCalls += 1;
    return { statusCode: 200 };
  },
});

async function clearCollections() {
  for (const collectionName of [
    'admins', 'accountLocks', 'users', 'learningResources', 'generatedContentCache', 'studyPlanners',
    'aiUsageDaily',
    'aiConcurrencyLeases',
    'roadmaps',
    'topics',
  ]) {
    const snapshot = await db.collection(collectionName).get();
    await Promise.all(snapshot.docs.map((document) => document.ref.delete()));
  }
}

async function requestApi(
  pathname: string,
  token?: string,
  body?: unknown,
  method: 'POST' | 'DELETE' = 'POST',
): Promise<Response> {
  return fetch(`${apiBaseUrl}${pathname}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function makeAbuseConfig(overrides: Partial<AiSecurityConfig> = {}): AiSecurityConfig {
  return {
    ...baseSecurityConfig,
    ...overrides,
    endpoints: {
      ...baseSecurityConfig.endpoints,
      ...overrides.endpoints,
    },
  };
}

function makeVerifier(
  options: {
    config?: AiSecurityConfig;
    resolve?: ResourceResolver;
    transport?: ResourceTransport;
  } = {},
) {
  const calls: Array<{
    url: string;
    method: 'HEAD' | 'GET';
    address: string;
    maxResponseBytes: number;
  }> = [];
  const resolver =
    options.resolve ||
    (async () => [{ address: '8.8.8.8', family: 4 as const }]);
  const transport: ResourceTransport =
    options.transport ||
    (async (url, method, address, requestOptions) => {
      calls.push({
        url: url.href,
        method,
        address: address.address,
        maxResponseBytes: requestOptions.maxResponseBytes,
      });
      return { statusCode: 200 };
    });
  return {
    verifier: new ResourceUrlVerifier(options.config || baseSecurityConfig, {
      resolve: resolver,
      transport,
    }),
    calls,
  };
}

const disabledAccounts = new Set<string>();
const deletedAccounts = new Set<string>();
let denyAuthLookup = false;
let failDelete = false;
let failAccountStorageDelete = false;
let accountStorageDeletes: string[] = [];
function account(uid: string) {
  if (denyAuthLookup) throw Object.assign(new Error(), { code: 'auth/insufficient-permission' });
  if (deletedAccounts.has(uid)) throw Object.assign(new Error(), { code: 'auth/user-not-found' });
  return {
    uid, email: uid === 'primary' ? 'emailankitkumar747@gmail.com' : uid + '@example.test',
    emailVerified: uid !== 'pending', disabled: disabledAccounts.has(uid),
  };
}

before(async () => {
  const app = await createApp({
    accountAuth: {
      getUser: async uid => account(uid),
      listUsers: async () => ({ users: ['primary', 'manager', 'target'].filter(id => !deletedAccounts.has(id)).map(account) }),
      updateUser: async (uid, changes) => {
        if (changes.disabled) disabledAccounts.add(uid);
        else disabledAccounts.delete(uid);
      },
      deleteUser: async uid => {
        if (failDelete) throw new Error('simulated Auth failure');
        deletedAccounts.add(uid);
      },
    },
    deleteAccountStorage: async uid => {
      accountStorageDeletes.push(uid);
      if (failAccountStorageDelete) throw new Error('simulated Storage failure');
    },
    firestore: db,
    assessmentService: fakeAssessmentService,
    roadmapDeletionService: fakeRoadmapDeletionService,
    aiAbuseService: apiAbuseService,
    getAiClient: () => mockAiClient,
    // Never use local credentials if a mocked Gemini error exhausts retries.
    getGroqClient: () => ({
      chat: { completions: { create: async () => { throw new Error('Unexpected fallback'); } } },
    } as unknown as import('groq-sdk').default),
    verifyIdToken: async (token) => {
      if (token === 'expired') {
        throw Object.assign(new Error('invalid'), { code: 'auth/id-token-expired' });
      }
      return { uid: token, email: `${token}@example.test`, emailVerified: token !== 'pending' };
    },
    resourceUrlVerifier: fakeVerifier,
    discoverVideos: async (input) => [{
      title: 'TypeScript primitive types', resourceType: 'youtube', platform: 'YouTube',
      url: 'https://www.youtube.com/watch?v=AbCd1234567',
      relevantTopic: input.subtopicTitle || input.topicTitle,
      description: 'A lesson about TypeScript types.',
      verificationStatus: 'ai_suggested', verificationDetail: 'metadata_matched',
    }],
    securityConfig: apiSecurityConfig,
    serveFrontend: false,
  });
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address() as AddressInfo;
  apiBaseUrl = `http://127.0.0.1:${address.port}`;
  apiFirestore = db;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await clearCollections();
  await deleteApp(adminApp);
});

beforeEach(async () => {
  denyAuthLookup = false;
  deletedAccounts.clear();
  disabledAccounts.clear();
  failDelete = false;
  failAccountStorageDelete = false;
  accountStorageDeletes = [];
  await clearCollections();
  providerCalls = 0;
  providerText = validRoadmapResponse;
  providerErrors = [];
  providerGate = null;
  providerStarted = null;
  useRealAbuseService = false;
  nextProtectionError = null;
  reservationCalls = [];
  releasedReservations = 0;
  assessmentCalls = [];
  verifierCalls = 0;
  deletionCalls = [];
  apiSecurityConfig.geminiMaxRetries = baseSecurityConfig.geminiMaxRetries;
  apiSecurityConfig.userDailyUnits = baseSecurityConfig.userDailyUnits;
  apiSecurityConfig.globalDailyUnits = 20000;
  apiSecurityConfig.globalRequestsPerWindow = 300;
});

test('public health is lightweight and protected AI routes reject unauthenticated callers', async () => {
  const health = await fetch(`${apiBaseUrl}/api/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).ok, true);

  const response = await requestApi('/api/ai/skill-roadmap', undefined, { skill: 'TypeScript' });
  assert.equal(response.status, 401);
  assert.equal(providerCalls, 0);
  assert.equal(reservationCalls.length, 0);
});

test('unverified learners can use authenticated APIs but cannot administer accounts', async () => {
  const response = await requestApi('/api/ai/skill-roadmap', 'pending', { skill: 'TypeScript' });
  assert.equal(response.status, 200);
  assert.equal(providerCalls, 1);
  assert.equal(reservationCalls.length, 1);

  const deletion = await requestApi('/api/roadmaps/roadmap1', 'pending', undefined, 'DELETE');
  assert.equal(deletion.status, 200);
  assert.deepEqual(deletionCalls, [{ uid: 'pending', roadmapId: 'roadmap1' }]);

  await db.doc('admins/pending').set({ uid: 'pending' });
  assert.equal((await requestApi('/api/admin/users/list', 'pending', {})).status, 403);
});

const manage = (actor: string, uid: string, action: string, confirmUid?: string) =>
  requestApi('/api/admin/users/change', actor, { uid, action, confirmUid });

test('account actions require verified admins and protect primary, self and confirmation', async () => {
  await db.doc('admins/manager').set({ uid: 'manager' });
  assert.equal((await requestApi('/api/admin/users/list', 'target', {})).status, 403);
  assert.equal((await manage('pending', 'target', 'grant')).status, 403);
  assert.equal((await manage('target', 'manager', 'disable')).status, 403);
  assert.equal((await manage('manager', 'target', 'delete')).status, 400);
  assert.equal((await manage('manager', 'target', 'delete', 'other')).status, 400);
  assert.equal((await manage('manager', 'pending', 'grant')).status, 409);
  assert.equal((await manage('manager', 'bad/path', 'disable')).status, 400);
  for (const uid of ['manager', 'primary']) {
    for (const action of ['revoke', 'disable', 'delete']) {
      assert.equal((await manage('manager', uid, action, uid)).status, 403);
    }
  }
  assert.equal(disabledAccounts.size + deletedAccounts.size, 0);
});

test('Auth permission errors allow only verified admins to view Firestore profiles read-only', async () => {
  denyAuthLookup = true;
  await db.doc('admins/manager').set({ uid: 'manager' });
  await db.doc('users/target').set({ uid: 'target', email: 'target@example.test' });
  const list = (token: string) => requestApi('/api/admin/users/list', token, {});
  assert.equal((await list('pending')).status, 403);
  assert.equal((await list('target')).status, 403);
  const result = await (await list('manager')).json();
  assert.equal(result.readOnly, true);
  assert.equal(result.users[0].uid, 'target');
  assert.equal(result.users[0].missing, false);
  assert.equal((await manage('manager', 'target', 'delete', 'target')).status, 503);
  assert.ok((await db.doc('users/target').get()).exists);
});

test('grant, disable, enable and revoke affect existing sessions', async () => {
  const list = () => requestApi('/api/admin/users/list', 'target', {});
  assert.equal((await manage('primary', 'target', 'grant')).status, 200);
  assert.equal((await list()).status, 200);
  assert.equal((await manage('primary', 'target', 'disable')).status, 200);
  assert.ok(disabledAccounts.has('target'));
  assert.equal((await list()).status, 403);
  assert.equal((await requestApi('/api/roadmaps/test', 'target', undefined, 'DELETE')).status, 403);
  assert.equal((await manage('primary', 'target', 'enable')).status, 200);
  assert.equal(disabledAccounts.has('target'), false);
  assert.equal((await list()).status, 200);
  assert.equal((await manage('primary', 'target', 'revoke')).status, 200);
  assert.equal((await list()).status, 403);
});

test('reciprocal admin removals leave an active administrator', async () => {
  for (const uid of ['manager', 'target']) await db.doc('admins/' + uid).set({ uid });
  const responses = await Promise.all([
    manage('manager', 'target', 'disable'), manage('target', 'manager', 'revoke'),
  ]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 403]);
});

test('cleanup can finish after Auth deletion even if the profile commit failed', async () => {
  deletedAccounts.add('target');
  await db.doc('accountLocks/target').set({ state: 'deleting' });
  await db.doc('users/target').set({ uid: 'target' });
  const users = await requestApi('/api/admin/users/list', 'primary', {});
  assert.ok((await users.json()).users.some((row: { deleting: boolean }) => row.deleting));
  assert.equal((await manage('primary', 'target', 'delete', 'target')).status, 200);
  assert.equal((await db.doc('users/target').get()).exists, false);
  assert.equal((await requestApi('/api/roadmaps/test', 'target', undefined, 'DELETE')).status, 403);
});

test('failed Auth deletion stays blocked and retry preserves shared and other user data', async () => {
  const owned = { userId: 'target' };
  const hash = createHash('sha256').update('target').digest('hex');
  const usage = db.doc('aiUsageDaily/user_2026-01-01_' + hash);
  await usage.set({ units: 10 });
  await db.doc('aiUsageDaily/global_2026-01-01').set({ units: 10 });
  await db.doc('users/target').set({ uid: 'target' });
  await db.doc('admins/target').set({ uid: 'target' });
  await db.doc('roadmaps/private').set(owned);
  await db.doc('studyPlanners/target').set(owned);
  await db.doc('roadmaps/other').set({ userId: 'other' });
  await db.doc('learningResources/catalog').set({ ...owned, isCatalogItem: true });
  await db.doc('learningResources/private').set({ ...owned, isCatalogItem: false });
  for (const scope of ['private', 'shared']) await db.doc('generatedContentCache/' + scope).set({ scope, createdBy: 'target' });
  failDelete = true;
  const remove = () => manage('primary', 'target', 'delete', 'target');
  assert.equal((await remove()).status, 503);
  assert.ok((await db.doc('users/target').get()).exists);
  assert.ok(disabledAccounts.has('target'));
  assert.equal((await manage('primary', 'target', 'enable')).status, 409);
  assert.equal((await manage('primary', 'target', 'grant')).status, 409);
  failDelete = false;
  assert.equal((await remove()).status, 200);
  assert.ok(deletedAccounts.has('target'));
  assert.deepEqual(accountStorageDeletes, ['target', 'target']);
  assert.equal((await usage.get()).exists, false);
  assert.ok((await db.doc('aiUsageDaily/global_2026-01-01').get()).exists);
  for (const path of ['users/target', 'admins/target', 'studyPlanners/target', 'roadmaps/private',
    'learningResources/private', 'generatedContentCache/private']) assert.equal((await db.doc(path).get()).exists, false);
  for (const path of ['roadmaps/other', 'learningResources/catalog', 'generatedContentCache/shared']) {
    assert.ok((await db.doc(path).get()).exists);
  }
});

test('storage cleanup failure keeps deletion blocked and can safely resume', async () => {
  await db.doc('users/target').set({ uid: 'target' });
  await db.doc('roadmaps/target-roadmap').set({ userId: 'target' });
  failAccountStorageDelete = true;

  const remove = () => manage('primary', 'target', 'delete', 'target');
  assert.equal((await remove()).status, 503);
  assert.equal(deletedAccounts.has('target'), false);
  assert.equal((await db.doc('accountLocks/target').get()).get('state'), 'deleting');
  assert.equal((await db.doc('roadmaps/target-roadmap').get()).exists, false);
  assert.equal((await requestApi('/api/roadmaps/test', 'target', undefined, 'DELETE')).status, 403);

  failAccountStorageDelete = false;
  assert.equal((await remove()).status, 200);
  assert.ok(deletedAccounts.has('target'));
  assert.deepEqual(accountStorageDeletes, ['target', 'target']);
});

test('invalid Firebase credentials are rejected before reserving quota or invoking Gemini', async () => {
  const response = await requestApi('/api/ai/skill-roadmap', 'expired', {
    skill: 'TypeScript',
  });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, 'INVALID_TOKEN');
  assert.equal(providerCalls, 0);
  assert.equal(reservationCalls.length, 0);
});

test('roadmap deletion requires authentication and uses the verified token UID', async () => {
  const anonymous = await requestApi('/api/roadmaps/roadmap1', undefined, undefined, 'DELETE');
  assert.equal(anonymous.status, 401);
  assert.equal(deletionCalls.length, 0);

  const response = await requestApi(
    '/api/roadmaps/roadmap1',
    'alice',
    { userId: 'victim' },
    'DELETE',
  );
  assert.equal(response.status, 200);
  assert.deepEqual(deletionCalls, [{ uid: 'alice', roadmapId: 'roadmap1' }]);
});

test('invalid request fields are rejected before reserving quota or invoking Gemini', async () => {
  const response = await requestApi('/api/ai/skill-roadmap', 'alice', {
    skill: 'TypeScript',
    userId: 'victim',
  });
  assert.equal(response.status, 400);
  assert.equal(providerCalls, 0);
  assert.equal(reservationCalls.length, 0);
});

test('API returns structured 429 responses and does not invoke Gemini when denied', async () => {
  nextProtectionError = new AiProtectionError(
    'RATE_LIMITED',
    'Too many requests. Please try again shortly.',
    42,
    'skill-roadmap',
  );
  const response = await requestApi('/api/ai/skill-roadmap', 'alice', { skill: 'TypeScript' });
  const data = await response.json();

  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '42');
  assert.equal(data.code, 'RATE_LIMITED');
  assert.equal(data.retryAfterSeconds, 42);
  assert.equal(data.category, 'skill-roadmap');
  assert.equal(providerCalls, 0);
});

test('authenticated requests use the verified UID and release concurrency reservations', async () => {
  const response = await requestApi('/api/ai/skill-roadmap', 'alice', { skill: 'TypeScript' });
  assert.equal(response.status, 200);
  assert.equal(reservationCalls[0].userId, 'alice');
  assert.equal(reservationCalls[0].category, 'skill-roadmap');
  assert.equal(releasedReservations, 1);
});

test('provider failures return safe errors and release reservations', async () => {
  providerErrors = [Object.assign(new Error('private prompt and credential details'), { status: 400 })];
  const response = await requestApi('/api/ai/skill-roadmap', 'alice', { skill: 'TypeScript' });
  const data = await response.json();
  assert.equal(response.status, 502);
  assert.equal(data.error, 'AI generation failed. Please try again.');
  assert.equal(data.error.includes('private prompt'), false);
  assert.equal(releasedReservations, 1);
});

test('malformed Gemini output is rejected with a safe response', async () => {
  providerText = JSON.stringify({ title: 'Invalid roadmap', stages: [] });
  const response = await requestApi('/api/ai/skill-roadmap', 'alice', { skill: 'TypeScript' });
  const data = await response.json();
  assert.equal(response.status, 502);
  assert.equal(data.code, 'AI_PROVIDER_ERROR');
  assert.equal(data.error.includes('Invalid roadmap'), false);
  assert.equal(releasedReservations, 1);
});

test('assessment restoration, draft saving, and grading stay independent of AI quotas', async () => {
  nextProtectionError = new AiProtectionError(
    'QUOTA_EXCEEDED',
    'Your AI generation limit has been reached. Please try again later.',
    3600,
    'skill-roadmap',
  );
  const restore = await requestApi('/api/assessments/restore', 'alice', { topicId: 'topic1' });
  const progress = await requestApi('/api/assessments/progress', 'alice', {
    assessmentId: 'assessment1',
    answers: { q_1: 1 },
  });
  const violation = await requestApi('/api/assessments/violation', 'alice', {
    assessmentId: 'assessment1',
    violationId: 'incident_123',
  });
  const end = await requestApi('/api/assessments/end', 'alice', {
    assessmentId: 'assessment1',
  });
  const grade = await requestApi('/api/assessments/grade', 'alice', {
    assessmentId: 'assessment1',
    answers: { q_1: 1 },
  });

  assert.equal(restore.status, 200);
  assert.equal(progress.status, 200);
  assert.equal(violation.status, 200);
  assert.equal(end.status, 200);
  assert.equal(grade.status, 200);
  assert.deepEqual(assessmentCalls, ['restore', 'progress', 'violation', 'end', 'grade']);
  assert.equal(reservationCalls.length, 0);
});

test('invalid and oversized PDF payloads never reach Gemini', async () => {
  const malformed = await requestApi('/api/ai/extract-syllabus', 'alice', {
    subjectName: 'Mathematics',
    pdfMimeType: 'application/pdf',
    pdfBase64: Buffer.from('not a PDF').toString('base64'),
  });
  assert.equal(malformed.status, 400);
  assert.equal(providerCalls, 0);

  const maxEncodedLength = 4 * Math.ceil(MAX_SYLLABUS_PDF_BYTES / 3);
  const oversized = await requestApi('/api/ai/extract-syllabus', 'alice', {
    subjectName: 'Mathematics',
    pdfMimeType: 'application/pdf',
    pdfBase64: 'A'.repeat(maxEncodedLength + 4),
  });
  assert.equal(oversized.status, 413);
  assert.equal(providerCalls, 0);
});

test('valid PDF and pasted syllabus input remain supported', async () => {
  providerText = validSyllabusResponse;
  const pdfResponse = await requestApi('/api/ai/extract-syllabus', 'alice', {
    subjectName: 'Mathematics',
    pdfMimeType: 'application/pdf',
    pdfBase64: Buffer.from('%PDF-1.7\nsample').toString('base64'),
  });
  assert.equal(pdfResponse.status, 200);
  assert.equal(providerCalls, 1);

  const textResponse = await requestApi('/api/ai/extract-syllabus', 'bob', {
    subjectName: 'Mathematics',
    syllabusText: 'A legitimate text syllabus with at least twenty characters.',
    pdfMimeType: 'application/pdf',
  });
  assert.equal(textResponse.status, 200);
  assert.equal(providerCalls, 2);
});

test('AI Tutor loads learning context only after verifying roadmap and topic ownership', async () => {
  await apiFirestore.collection('roadmaps').doc('roadmap1').set({
    id: 'roadmap1',
    userId: 'alice',
    title: 'Private roadmap',
    mode: 'skill',
  });
  await apiFirestore.collection('topics').doc('topic1').set({
    id: 'topic1',
    userId: 'alice',
    roadmapId: 'roadmap1',
    title: 'Private topic',
    subtopics: Array.from({ length: SCHEMA_LIMITS.MAX_SUBTOPICS }, (_, index) => `Verified subtopic ${index + 1}`),
    description: 'Trusted topic description.',
  });
  providerText = 'Tutor response';

  const denied = await requestApi('/api/ai/assistant', 'bob', {
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    message: 'Explain this topic.',
    history: [],
  });
  assert.equal(denied.status, 404);
  assert.equal(providerCalls, 0);

  const accepted = await requestApi('/api/ai/assistant', 'alice', {
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    subtopicTitle: 'Verified subtopic 12',
    message: 'Explain this topic.',
    history: [],
  });
  assert.equal(accepted.status, 200);
  assert.equal((await accepted.json()).reply, 'Tutor response');
  const last = await requestApi('/api/ai/assistant', 'alice', {
    roadmapId: 'roadmap1', topicId: 'topic1', message: 'Explain this topic.',
    subtopicTitle: 'Verified subtopic ' + SCHEMA_LIMITS.MAX_SUBTOPICS, history: [],
  });
  assert.equal(last.status, 200);
  assert.equal(providerCalls, 2);

  const outside = await requestApi('/api/ai/assistant', 'alice', {
    roadmapId: 'roadmap1', topicId: 'topic1', message: 'Explain this topic.',
    subtopicTitle: 'Verified subtopic ' + (SCHEMA_LIMITS.MAX_SUBTOPICS + 1), history: [],
  });
  assert.equal(outside.status, 400);
  assert.equal((await outside.json()).code, 'INVALID_LEARNING_CONTEXT');
  assert.equal(providerCalls, 2);
});

test('AI Tutor rejects forged subtopic context and bounds history before Gemini', async () => {
  await apiFirestore.collection('roadmaps').doc('roadmap1').set({
    id: 'roadmap1',
    userId: 'alice',
    title: 'Private roadmap',
    mode: 'academic',
  });
  await apiFirestore.collection('topics').doc('topic1').set({
    id: 'topic1',
    userId: 'alice',
    roadmapId: 'roadmap1',
    title: 'Private topic',
    subtopics: ['Verified subtopic'],
  });
  const forged = await requestApi('/api/ai/assistant', 'alice', {
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    subtopicTitle: 'Unrelated private lesson',
    message: 'Explain this topic.',
    history: [],
  });
  assert.equal(forged.status, 400);
  assert.equal(providerCalls, 0);

  const tooMuchHistory = await requestApi('/api/ai/assistant', 'alice', {
    roadmapId: 'roadmap1',
    topicId: 'topic1',
    message: 'Explain this topic.',
    history: Array.from({ length: 9 }, () => ({ role: 'user', text: 'Recent question' })),
  });
  assert.equal(tooMuchHistory.status, 400);
  assert.equal(providerCalls, 0);
});

test('resource recommendation API exposes safe verification detail without direct network access', async () => {
  providerText = JSON.stringify({
    resources: [
      {
        title: 'Reference',
        resourceType: 'documentation',
        platform: 'Example',
        url: 'https://example.com/docs',
        relevantTopic: 'Types',
        description: 'A useful reference.',
      },
    ],
  });
  const response = await requestApi('/api/ai/topic-resources', 'alice', {
    subjectOrSkill: 'TypeScript',
    topicTitle: 'Types',
    subtopicTitle: 'Primitive types',
    subtopics: ['Primitive types'],
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.resources[0].relevantTopic, 'Primitive types');
  assert.equal(data.resources[0].verificationStatus, 'verified');
  assert.equal(data.resources[0].verificationDetail, 'reachable');
  assert.equal(data.resources[1].verificationStatus, 'verified');
  assert.equal(data.resources[1].verificationDetail, 'metadata_matched');
  assert.equal(verifierCalls, 1);
});

test('lecture backfill validates input and uses the protected resource route without AI generation', async () => {
  const path = '/api/ai/topic-resources';
  const body = { subjectOrSkill: 'TypeScript', topicTitle: 'Types', subtopicTitle: 'Primitive types' };
  const invalid = await requestApi(path, 'alice', { ...body, videosOnly: 'true' });
  assert.equal(invalid.status, 400);
  const response = await requestApi(path, 'alice', { ...body, videosOnly: true });
  assert.equal(response.status, 200);
  const { resources } = await response.json();
  assert.equal(resources.length, 1);
  assert.equal(resources[0].url, 'https://www.youtube.com/watch?v=AbCd1234567');
  assert.equal(resources[0].verificationStatus, 'verified');
  assert.equal(resources[0].verificationDetail, 'metadata_matched');
  assert.equal(verifierCalls, 0);
  assert.equal(providerCalls, 0);
  assert.deepEqual(reservationCalls, [{ userId: 'alice', category: 'topic-resources' }]);
});

test('distributed reservations enforce per-user limits across service instances', async () => {
  const config = makeAbuseConfig({
    geminiMaxRetries: 0,
    userConcurrency: 2,
    userDailyUnits: 100,
    endpoints: {
      ...baseSecurityConfig.endpoints,
      'skill-roadmap': { requestsPerWindow: 1, unitsPerRequest: 2 },
    },
  });
  const instanceA = new AiAbuseService(db, config);
  const instanceB = new AiAbuseService(db, config);
  const first = await instanceA.reserve('same-user', 'skill-roadmap');
  await first.release();

  await assert.rejects(
    instanceB.reserve('same-user', 'skill-roadmap'),
    (error: unknown) =>
      error instanceof AiProtectionError &&
      error.code === 'RATE_LIMITED' &&
      error.retryAfterSeconds > 0,
  );
  const otherUser = await instanceB.reserve('other-user', 'skill-roadmap');
  await otherUser.release();
});

test('atomic daily quotas and application-wide budgets hold under concurrent reservations', async () => {
  const config = makeAbuseConfig({
    geminiMaxRetries: 0,
    userConcurrency: 2,
    globalConcurrency: 5,
    userDailyUnits: 3,
    globalDailyUnits: 100,
    endpoints: {
      ...baseSecurityConfig.endpoints,
      'skill-roadmap': { requestsPerWindow: 10, unitsPerRequest: 2 },
    },
  });
  const instanceA = new AiAbuseService(db, config);
  const instanceB = new AiAbuseService(db, config);
  const outcomes = await Promise.allSettled([
    instanceA.reserve('same-user', 'skill-roadmap'),
    instanceB.reserve('same-user', 'skill-roadmap'),
  ]);
  const successes = outcomes.filter(
    (outcome): outcome is PromiseFulfilledResult<Awaited<ReturnType<AiAbuseService['reserve']>>> =>
      outcome.status === 'fulfilled',
  );
  const failures = outcomes.filter((outcome) => outcome.status === 'rejected');
  assert.equal(successes.length, 1);
  assert.equal(failures.length, 1);
  const failure = (failures[0] as PromiseRejectedResult).reason;
  assert.ok(failure instanceof AiProtectionError);
  assert.equal(failure.code, 'QUOTA_EXCEEDED');
  await successes[0].value.release();

  await clearCollections();
  const globalConfig = makeAbuseConfig({
    geminiMaxRetries: 0,
    globalDailyUnits: 2,
    endpoints: {
      ...baseSecurityConfig.endpoints,
      'skill-roadmap': { requestsPerWindow: 10, unitsPerRequest: 2 },
    },
  });
  const globalA = new AiAbuseService(db, globalConfig);
  const globalB = new AiAbuseService(db, globalConfig);
  const firstGlobal = await globalA.reserve('student-a', 'skill-roadmap');
  await firstGlobal.release();
  await assert.rejects(
    globalB.reserve('student-b', 'skill-roadmap'),
    (error: unknown) => error instanceof AiProtectionError && error.code === 'QUOTA_EXCEEDED',
  );
});

test('concurrency leases are shared across instances and released after failures', async () => {
  const config = makeAbuseConfig({
    userConcurrency: 1,
    userDailyUnits: 100,
    endpoints: {
      ...baseSecurityConfig.endpoints,
      'skill-roadmap': { requestsPerWindow: 10, unitsPerRequest: 1 },
    },
  });
  const instanceA = new AiAbuseService(db, config);
  const instanceB = new AiAbuseService(db, config);
  const first = await instanceA.reserve('same-user', 'skill-roadmap');
  await assert.rejects(
    instanceB.reserve('same-user', 'skill-roadmap'),
    (error: unknown) => error instanceof AiProtectionError && error.code === 'CONCURRENT_LIMIT',
  );
  await first.release();
  const afterFailure = await instanceB.reserve('same-user', 'skill-roadmap');
  await afterFailure.release();
});

test('application-wide rate and concurrency controls apply across users and instances', async () => {
  const rateConfig = makeAbuseConfig({
    geminiMaxRetries: 0,
    globalRequestsPerWindow: 1,
    endpoints: {
      ...baseSecurityConfig.endpoints,
      'skill-roadmap': { requestsPerWindow: 10, unitsPerRequest: 1 },
    },
  });
  const rateA = new AiAbuseService(db, rateConfig);
  const rateB = new AiAbuseService(db, rateConfig);
  const firstRate = await rateA.reserve('student-a', 'skill-roadmap');
  await firstRate.release();
  await assert.rejects(
    rateB.reserve('student-b', 'skill-roadmap'),
    (error: unknown) =>
      error instanceof AiProtectionError &&
      error.code === 'RATE_LIMITED' &&
      error.retryAfterSeconds > 0,
  );

  await clearCollections();
  const concurrencyConfig = makeAbuseConfig({
    geminiMaxRetries: 0,
    globalConcurrency: 1,
    userConcurrency: 2,
    endpoints: {
      ...baseSecurityConfig.endpoints,
      'skill-roadmap': { requestsPerWindow: 10, unitsPerRequest: 1 },
    },
  });
  const concurrencyA = new AiAbuseService(db, concurrencyConfig);
  const concurrencyB = new AiAbuseService(db, concurrencyConfig);
  const firstLease = await concurrencyA.reserve('student-a', 'skill-roadmap');
  await assert.rejects(
    concurrencyB.reserve('student-b', 'skill-roadmap'),
    (error: unknown) =>
      error instanceof AiProtectionError && error.code === 'CONCURRENT_LIMIT',
  );
  await firstLease.release();
});

test('weighted workflow rejects the next reservation at 99 of 100 configured units', async () => {
  const config = makeAbuseConfig({ userDailyUnits: 100, geminiMaxRetries: 2 });
  const abuseService = new AiAbuseService(db, config);
  const userId = 'quota-workflow-user';
  const categories: AiEndpointCategory[] = [
    'skill-roadmap',
    'topic-content',
    'topic-resources',
    'assessment-generation',
    'assessment-generation',
    'ai-tutor',
    'ai-tutor',
    'ai-tutor',
  ];

  for (const category of categories) {
    const reservation = await abuseService.reserve(userId, category);
    await reservation.release();
  }

  const day = new Date().toISOString().slice(0, 10);
  const userHash = createHash('sha256').update(userId).digest('hex');
  const usageRef = db.collection('aiUsageDaily').doc(`user_${day}_${userHash}`);
  assert.equal((await usageRef.get()).data()?.units, 84);

  for (let index = 0; index < 5; index += 1) {
    const reservation = await abuseService.reserve(userId, 'ai-tutor');
    await reservation.release();
  }
  assert.equal((await usageRef.get()).data()?.units, 99);
  await assert.rejects(
    abuseService.reserve(userId, 'ai-tutor'),
    (error: unknown) => error instanceof AiProtectionError && error.code === 'QUOTA_EXCEEDED',
  );
  assert.equal((await usageRef.get()).data()?.units, 99);
});

test('default budget reserves retries, refunds only unused attempts and rejects over-budget work', async () => {
  const config = loadAiSecurityConfig({});
  assert.equal(config.geminiMaxRetries, 1);
  assert.equal(config.userDailyUnits, 1000);
  const now = Date.UTC(2026, 0, 1);
  const service = new AiAbuseService(db, config, () => now);
  const hash = createHash('sha256').update('alice').digest('hex');
  const user = db.collection('aiUsageDaily').doc('user_2026-01-01_' + hash);
  const global = db.collection('aiUsageDaily').doc('global_2026-01-01');
  await user.set({ units: 998 });
  const reservation = await service.reserve('alice', 'ai-tutor');
  assert.equal((await user.get()).data()?.units, 1000);
  assert.equal((await global.get()).data()?.units, 2);
  await reservation.release(1);
  await reservation.release(1);
  assert.equal((await user.get()).data()?.units, 999);
  assert.equal((await global.get()).data()?.units, 1);
  await assert.rejects(service.reserve('alice', 'ai-tutor'),
    (error: unknown) => error instanceof AiProtectionError && error.code === 'QUOTA_EXCEEDED');
  assert.equal((await user.get()).data()?.units, 999);
  assert.equal((await global.get()).data()?.units, 1);
});

test('worst-case bounded retries are charged before provider invocation', async () => {
  apiSecurityConfig.geminiMaxRetries = 2;
  useRealAbuseService = true;
  apiSecurityConfig.userDailyUnits = 3;
  apiSecurityConfig.endpoints['skill-roadmap'] = {
    requestsPerWindow: 10,
    unitsPerRequest: 1,
  };
  providerErrors = [
    Object.assign(new Error('temporary provider failure'), { status: 503 }),
    Object.assign(new Error('temporary provider failure'), { status: 503 }),
  ];

  const userHash = createHash('sha256').update('alice').digest('hex');
  const day = new Date().toISOString().slice(0, 10);
  const usageRef = db.collection('aiUsageDaily').doc(`user_${day}_${userHash}`);
  let unblock!: () => void;
  providerGate = new Promise<void>((resolve) => { unblock = resolve; });
  const started = new Promise<void>((resolve) => { providerStarted = resolve; });
  const pending = requestApi('/api/ai/skill-roadmap', 'alice', { skill: 'TypeScript' });
  try {
    await Promise.race([started, pending]);
    assert.equal(providerCalls, 1);
    assert.equal((await usageRef.get()).data()?.units, 3);
  } finally {
    unblock();
  }
  const first = await pending;
  assert.equal(first.status, 200);
  assert.equal(providerCalls, 3);

  const second = await requestApi('/api/ai/skill-roadmap', 'alice', { skill: 'TypeScript' });
  assert.equal(second.status, 429);
  assert.equal(providerCalls, 3);

  assert.equal((await second.json()).code, 'QUOTA_EXCEEDED');
  assert.equal((await usageRef.get()).data()?.units, 3);
});

test('valid public HTTP and HTTPS destinations are checked using pinned addresses', async () => {
  const { verifier, calls } = makeVerifier();
  const http = await verifier.verify('http://example.com/page');
  const https = await verifier.verify('https://example.com/page');
  assert.equal(http.detail, 'reachable');
  assert.equal(https.detail, 'reachable');
  assert.deepEqual(calls.map((call) => call.method), ['HEAD', 'HEAD']);
  assert.deepEqual(calls.map((call) => call.address), ['8.8.8.8', '8.8.8.8']);
});

test('malformed URLs, unsupported protocols, credentials, internal hosts, and ports are rejected', async () => {
  const { verifier, calls } = makeVerifier();
  for (const value of [
    'not a URL',
    'ftp://example.com/file',
    'https://user:password@example.com/',
    'http://localhost/',
    'http://service.internal/',
    'https://example.com:8443/',
  ]) {
    const result = await verifier.verify(value);
    assert.ok(
      result.detail === 'invalid_url' || result.detail === 'unsafe_destination',
      `${value} should be rejected`,
    );
  }
  assert.equal(calls.length, 0);
});

test('loopback, private, link-local, metadata, multicast, unspecified, and reserved IPv4 are rejected', async () => {
  const { verifier, calls } = makeVerifier();
  for (const address of [
    '127.0.0.1',
    '10.0.0.1',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '0.0.0.0',
    '224.0.0.1',
    '192.0.2.1',
    '198.18.0.1',
    '255.255.255.255',
  ]) {
    assert.equal((await verifier.verify(`http://${address}/`)).detail, 'unsafe_destination');
  }
  for (const alternate of ['0177.0.0.1', '2130706433', '0x7f000001']) {
    assert.equal(
      (await verifier.verify(`http://${alternate}/`)).detail,
      'unsafe_destination',
    );
  }
  assert.equal(calls.length, 0);
});

test('IPv6 loopback, unique-local, link-local, multicast, reserved, and mapped private addresses are rejected', async () => {
  const { verifier, calls } = makeVerifier();
  for (const address of [
    '[::1]',
    '[fc00::1]',
    '[fe80::1]',
    '[ff02::1]',
    '[2001:db8::1]',
    '[::ffff:127.0.0.1]',
    '[::ffff:10.0.0.1]',
  ]) {
    assert.equal((await verifier.verify(`https://${address}/`)).detail, 'unsafe_destination');
  }
  assert.equal(calls.length, 0);
});

test('DNS errors and empty DNS answers fail closed without outbound requests', async () => {
  const dnsFailure = makeVerifier({
    resolve: async () => {
      throw new Error('DNS unavailable');
    },
  });
  assert.equal((await dnsFailure.verifier.verify('https://example.com/')).detail, 'temporarily_unavailable');
  assert.equal(dnsFailure.calls.length, 0);

  const noAddresses = makeVerifier({ resolve: async () => [] });
  assert.equal((await noAddresses.verifier.verify('https://example.com/')).detail, 'inconclusive');
  assert.equal(noAddresses.calls.length, 0);
});

test('hostnames resolving to private or mixed public/private addresses are blocked before transport', async () => {
  const privateAddress = makeVerifier({
    resolve: async () => [{ address: '10.0.0.5', family: 4 }],
  });
  const mixedAddresses = makeVerifier({
    resolve: async () => [
      { address: '8.8.8.8', family: 4 },
      { address: 'fd00::1', family: 6 },
    ],
  });
  assert.equal(
    (await privateAddress.verifier.verify('https://example.com/')).detail,
    'unsafe_destination',
  );
  assert.equal(
    (await mixedAddresses.verifier.verify('https://example.com/')).detail,
    'unsafe_destination',
  );
  assert.equal(privateAddress.calls.length, 0);
  assert.equal(mixedAddresses.calls.length, 0);
});

test('public IPv6 destinations are supported', async () => {
  const { verifier, calls } = makeVerifier({
    resolve: async () => [{ address: '2606:4700:4700::1111', family: 6 }],
  });
  const result = await verifier.verify('https://example.com/');
  assert.equal(result.detail, 'reachable');
  assert.equal(calls[0].address, '2606:4700:4700::1111');
});

test('relative redirects are revalidated and followed with a freshly pinned destination', async () => {
  const calls: string[] = [];
  const verifier = new ResourceUrlVerifier(baseSecurityConfig, {
    resolve: async () => [{ address: '8.8.8.8', family: 4 }],
    transport: async (url) => {
      calls.push(url.href);
      return calls.length === 1
        ? { statusCode: 302, location: '/docs' }
        : { statusCode: 200 };
    },
  });
  const result = await verifier.verify('https://example.com/start');
  assert.equal(result.detail, 'reachable');
  assert.equal(result.redirects, 1);
  assert.deepEqual(calls, ['https://example.com/start', 'https://example.com/docs']);
});

test('redirects to unsafe hosts are rejected before making a second request', async () => {
  let requests = 0;
  const verifier = new ResourceUrlVerifier(baseSecurityConfig, {
    resolve: async () => [{ address: '8.8.8.8', family: 4 }],
    transport: async () => {
      requests += 1;
      return { statusCode: 302, location: 'http://127.0.0.1/admin' };
    },
  });
  const result = await verifier.verify('https://example.com/');
  assert.equal(result.detail, 'unsafe_destination');
  assert.equal(requests, 1);
});

test('redirect hostnames are resolved again before the redirected request', async () => {
  let resolutionCount = 0;
  let requestCount = 0;
  const verifier = new ResourceUrlVerifier(baseSecurityConfig, {
    resolve: async () => {
      resolutionCount += 1;
      return resolutionCount === 1
        ? [{ address: '8.8.8.8', family: 4 }]
        : [{ address: '10.0.0.7', family: 4 }];
    },
    transport: async () => {
      requestCount += 1;
      return { statusCode: 302, location: 'https://next.pathcraft-demo.net/docs' };
    },
  });
  assert.equal(
    (await verifier.verify('https://first.pathcraft-demo.net/')).detail,
    'unsafe_destination',
  );
  assert.equal(resolutionCount, 2);
  assert.equal(requestCount, 1);
});

test('redirect loops and redirect-limit exhaustion are inconclusive', async () => {
  let loopRequests = 0;
  const loopVerifier = new ResourceUrlVerifier(baseSecurityConfig, {
    resolve: async () => [{ address: '8.8.8.8', family: 4 }],
    transport: async () => {
      loopRequests += 1;
      return { statusCode: 302, location: '/' };
    },
  });
  const loop = await loopVerifier.verify('https://example.com/');
  assert.equal(loop.detail, 'inconclusive');
  assert.equal(loopRequests, 1);

  let redirectRequests = 0;
  const limitedConfig = makeAbuseConfig({ resourceMaxRedirects: 1 });
  const limitVerifier = new ResourceUrlVerifier(limitedConfig, {
    resolve: async () => [{ address: '8.8.8.8', family: 4 }],
    transport: async () => {
      redirectRequests += 1;
      return { statusCode: 302, location: `/hop-${redirectRequests + 1}` };
    },
  });
  const limited = await limitVerifier.verify('https://example.com/start');
  assert.equal(limited.detail, 'inconclusive');
  assert.equal(redirectRequests, 2);
});

test('DNS rebinding cannot change the pinned outbound address after validation', async () => {
  let resolutions = 0;
  const addressesUsed: string[] = [];
  const verifier = new ResourceUrlVerifier(baseSecurityConfig, {
    resolve: async () => {
      resolutions += 1;
      return resolutions === 1
        ? [{ address: '8.8.8.8', family: 4 }]
        : [{ address: '127.0.0.1', family: 4 }];
    },
    transport: async (_url, _method, address) => {
      addressesUsed.push(address.address);
      return { statusCode: 200 };
    },
  });
  assert.equal((await verifier.verify('https://example.com/')).detail, 'reachable');
  assert.equal(resolutions, 1);
  assert.deepEqual(addressesUsed, ['8.8.8.8']);
});

test('timeouts, response bounds, and verifier concurrency are enforced', async () => {
  const timeoutVerifier = new ResourceUrlVerifier(
    makeAbuseConfig({ resourceTimeoutMs: 250, resourceConnectTimeoutMs: 100 }),
    {
      resolve: async () => [{ address: '8.8.8.8', family: 4 }],
      transport: async () => new Promise<ResourceHttpResponse>(() => {}),
    },
  );
  assert.equal(
    (await timeoutVerifier.verify('https://example.com/')).detail,
    'timeout',
  );

  const boundedConfig = makeAbuseConfig({
    resourceMaxResponseBytes: 2048,
    resourceConcurrency: 1,
  });
  const boundedCalls: Array<{ method: string; maxResponseBytes: number }> = [];
  let allowFirstRequest!: () => void;
  let signalFirstRequest!: () => void;
  const firstRequestStarted = new Promise<void>((resolve) => {
    signalFirstRequest = resolve;
  });
  const waitForFirstRequest = new Promise<void>((resolve) => {
    allowFirstRequest = resolve;
  });
  const verifier = new ResourceUrlVerifier(boundedConfig, {
    resolve: async () => [{ address: '8.8.8.8', family: 4 }],
    transport: async (_url, method, _address, options) => {
      boundedCalls.push({ method, maxResponseBytes: options.maxResponseBytes });
      if (method === 'HEAD') {
        signalFirstRequest();
        await waitForFirstRequest;
        return { statusCode: 405 };
      }
      return { statusCode: 206 };
    },
  });

  const first = verifier.verify('https://example.com/bounded');
  await firstRequestStarted;
  assert.equal(
    (await verifier.verify('https://example.com/second')).detail,
    'inconclusive',
  );
  allowFirstRequest();
  assert.equal((await first).detail, 'reachable');
  assert.deepEqual(boundedCalls, [
    { method: 'HEAD', maxResponseBytes: 2048 },
    { method: 'GET', maxResponseBytes: 2048 },
  ]);
});

test('verification cancellation stops in-flight work and releases a concurrency slot', async () => {
  const config = makeAbuseConfig({ resourceConcurrency: 1 });
  const controller = new AbortController();
  let calls = 0;
  const verifier = new ResourceUrlVerifier(config, {
    resolve: async () => [{ address: '8.8.8.8', family: 4 }],
    transport: async (_url, _method, _address, options) =>
      new Promise<ResourceHttpResponse>((_resolve, reject) => {
        calls += 1;
        if (calls === 1) {
          options.signal.addEventListener('abort', () => reject(new Error('aborted')), {
            once: true,
          });
        } else {
          _resolve({ statusCode: 200 });
        }
      }),
  });
  const pending = verifier.verify('https://example.com/', { signal: controller.signal });
  await new Promise((resolve) => setTimeout(resolve, 10));
  controller.abort();
  assert.equal((await pending).detail, 'inconclusive');
  assert.equal((await verifier.verify('https://example.com/')).detail, 'reachable');
  assert.equal(calls, 2);

  const alreadyAborted = new AbortController();
  alreadyAborted.abort();
  assert.equal(
    (await verifier.verify('https://example.com/', { signal: alreadyAborted.signal })).detail,
    'inconclusive',
  );
  assert.equal(calls, 2);
});

test('PDF validation checks MIME, canonical base64, size, and signature', () => {
  const validPdf = {
    subjectName: 'Mathematics',
    pdfMimeType: 'application/pdf',
    pdfBase64: Buffer.from('%PDF-1.7\ncontent').toString('base64'),
  };
  assert.equal(getRequestValidationFailure('/api/ai/extract-syllabus', validPdf), null);
  assert.equal(
    getRequestValidationFailure('/api/ai/extract-syllabus', {
      ...validPdf,
      pdfMimeType: 'application/octet-stream',
    })?.code,
    'INVALID_PDF',
  );
  assert.equal(
    getRequestValidationFailure('/api/ai/extract-syllabus', {
      ...validPdf,
      pdfBase64: Buffer.from('text file').toString('base64'),
    })?.code,
    'INVALID_PDF',
  );
});

test('request validation bounds skill, topic, and assessment inputs and rejects extra fields', () => {
  assert.equal(
    getRequestValidationFailure('/api/ai/skill-roadmap', {
      skill: 'TypeScript',
      skillLevel: 'Beginner',
    }),
    null,
  );
  assert.equal(
    getRequestValidationFailure('/api/ai/skill-roadmap', {
      skill: 'TypeScript',
      isAdmin: true,
    })?.code,
    'INVALID_INPUT',
  );
  assert.equal(
    getRequestValidationFailure('/api/ai/generate-assessment', {
      topicId: '../private',
      questionCount: 5,
    })?.code,
    'INVALID_INPUT',
  );
  assert.equal(
    getRequestValidationFailure('/api/assessments/grade', {
      assessmentId: 'assessment1',
      answers: { q_1: 9 },
    })?.code,
    'INVALID_INPUT',
  );
  assert.equal(
    getRequestValidationFailure('/api/assessments/grade', {
      assessmentId: 'assessment1',
      answers: {},
    }),
    null,
  );
  assert.equal(
    getRequestValidationFailure('/api/assessments/violation', {
      assessmentId: 'assessment1',
      violationId: 'bad',
    })?.code,
    'INVALID_INPUT',
  );
});
