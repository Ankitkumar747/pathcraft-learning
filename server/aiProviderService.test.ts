import assert from 'node:assert/strict';
import test from 'node:test';
import type Groq from 'groq-sdk';
import {
  AiProviderRetryError,
  AiProviderService,
  isEligibleForGroqFallback,
} from './aiProviderService';

function providerError(status: number, message = 'provider failure'): Error & { status: number } {
  return Object.assign(new Error(message), { status });
}

function groqMock(text: string | Error) {
  return {
    chat: {
      completions: {
        create: async () => {
          if (text instanceof Error) throw text;
          return { choices: [{ message: { content: text } }] };
        },
      },
    },
  } as unknown as Groq;
}

const fallback = {
  systemInstruction: 'Test system instruction',
  prompt: 'Test prompt',
  jsonResponse: true,
  parse: (raw: string) => JSON.parse(raw) as { answer: string },
};

test('Gemini succeeds without calling Groq', async () => {
  let groqCalls = 0;
  const groq = groqMock('{"answer":"groq"}');
  (groq.chat.completions as unknown as { create: () => Promise<unknown> }).create = async () => {
    groqCalls += 1;
    throw new Error('Groq should not be called');
  };
  const service = new AiProviderService({
    groqApiKey: 'test-key',
    groqClient: groq,
    timeoutMs: 1000,
  });

  const result = await service.execute(async () => ({ answer: 'gemini' }), fallback, 0);
  assert.equal(result.value.answer, 'gemini');
  assert.equal(result.provider, 'gemini');
  assert.equal(groqCalls, 0);
});

test('Gemini 429 falls back once to Groq', async () => {
  const service = new AiProviderService({
    groqApiKey: 'test-key',
    groqClient: groqMock('{"answer":"groq"}'),
    timeoutMs: 1000,
  });

  const result = await service.execute(
    async () => { throw providerError(429); },
    fallback,
    0,
  );
  assert.deepEqual(result.value, { answer: 'groq' });
  assert.equal(result.provider, 'groq');
});

test('Gemini 503 falls back to Groq', async () => {
  const service = new AiProviderService({
    groqApiKey: 'test-key',
    groqClient: groqMock('{"answer":"groq"}'),
    timeoutMs: 1000,
  });
  const result = await service.execute(
    async () => { throw providerError(503); },
    fallback,
    0,
  );
  assert.equal(result.provider, 'groq');
});

test('retries transient Gemini failures only up to the configured bound', async () => {
  let geminiCalls = 0;
  const service = new AiProviderService({
    groqApiKey: 'test-key',
    groqClient: groqMock('{"answer":"groq"}'),
    timeoutMs: 1000,
  });
  const result = await service.execute(
    async () => {
      geminiCalls += 1;
      if (geminiCalls === 1) throw providerError(502);
      return { answer: 'gemini' };
    },
    fallback,
    1,
  );

  assert.equal(geminiCalls, 2);
  assert.equal(result.provider, 'gemini');
  assert.equal(result.value.answer, 'gemini');
});

test('Gemini timeout falls back to Groq', async () => {
  const timeoutError = Object.assign(new Error('request timed out'), { name: 'TimeoutError' });
  const service = new AiProviderService({
    groqApiKey: 'test-key',
    groqClient: groqMock('{"answer":"groq"}'),
    timeoutMs: 1000,
  });
  const result = await service.execute(
    async () => { throw timeoutError; },
    fallback,
    0,
  );
  assert.equal(result.provider, 'groq');
});

test('Both providers fail with an AI provider retry error', async () => {
  const service = new AiProviderService({
    groqApiKey: 'test-key',
    groqClient: groqMock(providerError(503, 'groq unavailable')),
    timeoutMs: 1000,
  });
  await assert.rejects(
    service.execute(
      async () => { throw providerError(503); },
      fallback,
      0,
    ),
    (error) => error instanceof AiProviderRetryError && error.provider === 'groq',
  );
});

test('Missing Groq key keeps Gemini behavior', async () => {
  const service = new AiProviderService({
    groqApiKey: undefined,
    timeoutMs: 1000,
  });
  await assert.rejects(
    service.execute(
      async () => { throw providerError(429); },
      fallback,
      0,
    ),
    (error) => error instanceof AiProviderRetryError && error.provider === 'gemini',
  );
});

test('Malformed Groq JSON does not retry Gemini', async () => {
  const service = new AiProviderService({
    groqApiKey: 'test-key',
    groqClient: groqMock('not-json'),
    timeoutMs: 1000,
  });
  await assert.rejects(
    service.execute(
      async () => { throw providerError(503); },
      fallback,
      0,
    ),
    AiProviderRetryError,
  );
});

test('Retryable Gemini quality failures retry and can fall back to Groq', async () => {
  class ContentQualityError extends Error {
    constructor() {
      super('quality failed');
      this.name = 'TopicContentQualityError';
    }
  }
  let geminiCalls = 0;
  const service = new AiProviderService({
    groqApiKey: 'test-key',
    groqClient: groqMock('{"answer":"groq"}'),
    timeoutMs: 1000,
  });
  const result = await service.execute(
    async () => {
      geminiCalls += 1;
      throw new ContentQualityError();
    },
    {
      ...fallback,
      isRetryableParseError: (error) =>
        error instanceof Error && error.name === 'TopicContentQualityError',
    },
    1,
  );
  assert.equal(geminiCalls, 2);
  assert.equal(result.provider, 'groq');
});

test('Invalid input, auth, safety, and unsupported PDF stay on Gemini or no-fallback behavior', () => {
  assert.equal(isEligibleForGroqFallback(providerError(400, 'invalid request')), false);
  assert.equal(isEligibleForGroqFallback(providerError(401, 'authentication failed')), false);
  assert.equal(isEligibleForGroqFallback(providerError(403, 'safety refusal')), false);
  assert.equal(isEligibleForGroqFallback(providerError(404, 'model not found')), false);
  assert.equal(isEligibleForGroqFallback(providerError(429, 'quota exceeded')), true);
});

test('Unsupported PDF requests do not call Groq', async () => {
  let geminiCalls = 0;
  const service = new AiProviderService({
    groqApiKey: 'test-key',
    groqClient: groqMock('{"answer":"groq"}'),
    timeoutMs: 1000,
  });
  await assert.rejects(
    service.execute(
      async () => {
        geminiCalls += 1;
        throw providerError(503);
      },
      null,
      0,
    ),
    AiProviderRetryError,
  );
  assert.equal(geminiCalls, 1);
});
