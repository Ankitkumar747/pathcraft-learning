import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  discoverYouTubeResources,
  getYouTubeLanguageCode,
} from './youtubeResourceDiscovery';

test('YouTube language names map to API language codes', () => {
  assert.equal(getYouTubeLanguageCode('Hindi'), 'hi');
  assert.equal(getYouTubeLanguageCode('English'), 'en');
  assert.equal(getYouTubeLanguageCode('Unknown'), undefined);
});

test('search uses the parent, subtopic and language, batches unique IDs and caches metadata', async (t) => {
  const original = process.env.YOUTUBE_DATA_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.YOUTUBE_DATA_API_KEY;
    else process.env.YOUTUBE_DATA_API_KEY = original;
  });
  process.env.YOUTUBE_DATA_API_KEY = 'mock-key';
  const input = { subjectOrSkill: '.NET', topicTitle: 'C# Variables', subtopicTitle: 'Scope', preferredLanguage: 'Hindi' };
  const calls: URL[] = [];
  const video = (id: string, title: string, defaultAudioLanguage = 'hi-IN') => ({
    id, snippet: { title, defaultAudioLanguage, defaultLanguage: 'en' },
    status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
  });
  const good = video('AbCd1234567', 'C# variable scope');
  const items = [good, good,
    { ...video('longcourse1', 'C# Scope full course'), contentDetails: { duration: 'PT3H20M' } },
    { ...video('longcourse2', 'C# variable scope'), contentDetails: { duration: 'PT2H' } }, video('other111111', 'C# variable scope', 'en'),
    video('other222222', 'Python variable scope'), video('other333333', 'C# loops'),
    { ...video('other444444', 'C# scope'), status: { privacyStatus: 'private' } }];
  t.mock.method(globalThis, 'fetch', async (url: URL) => {
    calls.push(url);
    return Response.json({ items: url.pathname.endsWith('/search')
      ? items.map(({ id }) => ({ id: { videoId: id } })) : items });
  });
  const [first, second] = await Promise.all([discoverYouTubeResources(input), discoverYouTubeResources(input)]);
  assert.deepEqual(first, second);
  assert.deepEqual(first.map((v) => v.title), ['C# variable scope']);
  assert.equal(calls[0].searchParams.get('relevanceLanguage'), 'hi');
  assert.match(calls[0].searchParams.get('q')!, /Scope C# Variables .*Hindi/);
  assert.equal(calls[0].searchParams.has('key'), false);
  assert.equal(calls[1].searchParams.get('id')!.split(',').length, 7);
  const again = await discoverYouTubeResources({ ...input, coveredConcepts: ['Scope'] });
  assert.deepEqual(again[0].coveredConcepts, ['Scope']);
  assert.equal(calls.length, 2);
  const english = await discoverYouTubeResources({ ...input, preferredLanguage: 'English' });
  assert.deepEqual(english.map((v) => v.url), ['https://www.youtube.com/watch?v=other111111']);
  assert.equal(calls.length, 4);
});

test('missing credentials, network failures and quota exhaustion do not cause retries', async (t) => {
  const original = process.env.YOUTUBE_DATA_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.YOUTUBE_DATA_API_KEY;
    else process.env.YOUTUBE_DATA_API_KEY = original;
  });
  const input = { subjectOrSkill: 'DBMS', topicTitle: 'SQL' };
  const logs: string[] = [];
  t.mock.method(console, 'warn', (line: string) => logs.push(line));
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    if (++calls === 1) throw new Error('secret');
    return Response.json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 });
  });
  delete process.env.YOUTUBE_DATA_API_KEY;
  assert.deepEqual(await discoverYouTubeResources(input), []);
  assert.equal(calls, 0);
  process.env.YOUTUBE_DATA_API_KEY = 'secret';
  assert.deepEqual(await discoverYouTubeResources(input), []);
  assert.deepEqual(await discoverYouTubeResources(input), []);
  assert.equal(calls, 1);
  await discoverYouTubeResources({ ...input, topicTitle: 'Joins' });
  await discoverYouTubeResources({ ...input, topicTitle: 'Transactions' });
  assert.equal(calls, 2);
  assert.doesNotMatch(logs.join(''), /secret/);
});
