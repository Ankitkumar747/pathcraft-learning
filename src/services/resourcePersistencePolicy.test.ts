import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createResourcePersistencePolicy, mergeResources, selectLessonResources, normalizeResourceUrl } from './resourcePersistencePolicy';
import type { LearningResource } from '../types/models';

function resource(id: string, url = `https://example.com/${id}`): LearningResource {
  return {
    id,
    userId: 'user-1',
    roadmapId: 'roadmap-1',
    topicId: 'topic-1',
    subtopicId: 'subtopic-1',
    title: id,
    resourceType: 'documentation',
    platform: 'Example',
    url,
    relevantTopic: 'Topic',
    description: 'Description',
    verificationStatus: 'ai_suggested',
    isCatalogItem: false,
  };
}

test('existing resources trigger zero AI generation calls', async () => {
  const policy = createResourcePersistencePolicy();
  let aiCalls = 0;
  const existing = [resource('saved')];

  const result = await policy.load({
    key: 'existing',
    lookup: async () => existing,
    generate: async () => {
      aiCalls += 1;
      return [];
    },
    persist: async (resources) => resources,
  });

  assert.equal(aiCalls, 0);
  assert.deepEqual(result, existing);
});

test('first-time generation persists resources', async () => {
  const policy = createResourcePersistencePolicy();
  let persisted: LearningResource[] = [];
  const generated = [resource('first')];

  await policy.load({
    key: 'first',
    lookup: async () => [],
    generate: async () => generated,
    persist: async (resources) => {
      persisted = mergeResources(persisted, resources);
      return persisted;
    },
  });

  assert.equal(persisted.length, 1);
  assert.equal(persisted[0].id, 'first');
});

test('reloading a lesson reuses saved resources', async () => {
  const policy = createResourcePersistencePolicy();
  const saved = [resource('saved')];
  let aiCalls = 0;

  const first = await policy.load({
    key: 'reload',
    lookup: async () => [],
    generate: async () => {
      aiCalls += 1;
      return saved;
    },
    persist: async (resources) => resources,
  });
  const second = await policy.load({
    key: 'reload',
    lookup: async () => saved,
    generate: async () => {
      aiCalls += 1;
      return [];
    },
    persist: async (resources) => resources,
  });

  assert.equal(aiCalls, 1);
  assert.deepEqual(first, saved);
  assert.deepEqual(second, saved);
});

test('concurrent loads perform only one generation', async () => {
  const policy = createResourcePersistencePolicy();
  let aiCalls = 0;
  let resolveLookup!: (resources: LearningResource[]) => void;
  const lookup = new Promise<LearningResource[]>((resolve) => {
    resolveLookup = resolve;
  });

  const options = {
    key: 'concurrent',
    lookup: () => lookup,
    generate: async () => {
      aiCalls += 1;
      return [resource('one')];
    },
    persist: async (resources: LearningResource[]) => resources,
  };
  const first = policy.load(options);
  const second = policy.load(options);
  resolveLookup([]);

  await Promise.all([first, second]);
  assert.equal(aiCalls, 1);
});

test('failed Firestore reads do not regenerate resources', async () => {
  const policy = createResourcePersistencePolicy();
  let aiCalls = 0;

  await assert.rejects(
    policy.load({
      key: 'read-failure',
      lookup: async () => {
        throw new Error('Firestore unavailable');
      },
      generate: async () => {
        aiCalls += 1;
        return [resource('bad')];
      },
      persist: async (resources) => resources,
    }),
    /CACHE_READ_FAILED/,
  );
  assert.equal(aiCalls, 0);
});

test('failed manual regeneration preserves existing resources', async () => {
  const policy = createResourcePersistencePolicy();
  const existing = [resource('saved')];

  await assert.rejects(
    policy.findNew({
      key: 'manual-failure',
      lookup: async () => existing,
      generate: async () => {
        throw new Error('AI unavailable');
      },
      persist: async (resources) => resources,
    }),
  );

  const afterFailure = await policy.findNew({
    key: 'manual-failure',
    lookup: async () => existing,
    generate: async () => [resource('recovered')],
    persist: async (resources) => resources,
  });
  assert.equal(afterFailure.some((item) => item.id === 'saved'), true);
});

test('manual video refresh replaces old videos and preserves documentation', async () => {
  const policy = createResourcePersistencePolicy();
  const existing = [
    {
      ...resource('old-video', 'https://www.youtube.com/watch?v=OldVideo123'),
      resourceType: 'youtube' as const,
    },
    {
      ...resource('topic-video', 'https://www.youtube.com/watch?v=TopicVideo1'),
      subtopicId: undefined,
      resourceType: 'youtube' as const,
    },
    resource('docs', 'https://example.com/docs'),
  ];
  const freshVideo = {
    ...resource('fresh-video', 'https://www.youtube.com/watch?v=FreshVideo1'),
    resourceType: 'youtube' as const,
    verificationStatus: 'verified' as const,
  };

  const result = await policy.findNew({
    key: 'replace-videos',
    lookup: async () => existing,
    generate: async () => [freshVideo],
    persist: async (items) => items,
    replaceVideoResources: true,
  });

  assert.deepEqual(result.map((item) => item.id), ['topic-video', 'docs', 'fresh-video']);
});

test('successful empty video refresh removes only videos for the active subtopic', async () => {
  const policy = createResourcePersistencePolicy();
  const existing = [
    { ...resource('old-video', 'https://www.youtube.com/watch?v=OldVideo123'), resourceType: 'youtube' as const },
    { ...resource('other-video', 'https://www.youtube.com/watch?v=OtherVideo1'), subtopicId: 'subtopic-2', resourceType: 'youtube' as const },
    { ...resource('topic-video', 'https://www.youtube.com/watch?v=TopicVideo1'), subtopicId: undefined, resourceType: 'youtube' as const },
    resource('docs'),
  ];

  const result = await policy.findNew({
    key: 'empty-video-refresh',
    lookup: async () => existing,
    generate: async () => [],
    persist: async (items) => items,
    replaceVideoResources: true,
    replaceVideoSubtopicId: 'subtopic-1',
  });

  assert.deepEqual(result.map((item) => item.id), ['other-video', 'topic-video', 'docs']);
});

test('empty results cool down automatic requests but expire and allow manual refresh', async (t) => {
  const policy = createResourcePersistencePolicy();
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  let generationCalls = 0;
  const options = {
    key: 'empty-result-cooldown',
    lookup: async () => [],
    generate: async () => {
      generationCalls += 1;
      return [];
    },
    persist: async (items: LearningResource[]) => items,
    replaceVideoResources: true,
    replaceVideoSubtopicId: 'subtopic-1',
  };

  await policy.load(options);
  await policy.load(options);
  assert.equal(generationCalls, 1);

  now += 60_001;
  await policy.load(options);
  assert.equal(generationCalls, 2);

  await policy.findNew(options);
  assert.equal(generationCalls, 3);
  await policy.load(options);
  assert.equal(generationCalls, 3);
});

test('lecture cards reject search placeholders and canonicalize duplicate URL variants', () => {
  const fallback = { ...resource('fallback', 'https://www.youtube.com/results?search_query=test'), resourceType: 'youtube' as const };
  const video = { ...resource('video', 'https://www.youtube.com/watch?v=AbCd1234567&t=20'), resourceType: 'youtube' as const, verificationStatus: 'verified' as const };
  const duplicate = { ...video, url: 'https://youtu.be/AbCd1234567?si=abc' };
  assert.equal(selectLessonResources([fallback]).length, 0);
  const selected = selectLessonResources([fallback, video, duplicate]);
  assert.deepEqual(selected.map((item) => item.id), ['video']);
  assert.equal(selected[0].url, 'https://www.youtube.com/watch?v=AbCd1234567');
  assert.deepEqual(selectLessonResources([
    { ...video, verificationStatus: 'unable_to_verify' },
    { ...video, url: 'https://youtube.com/watch?v=bad' },
    { ...video, url: 'https://notyoutube.com/watch?v=AbCd1234567' },
    { ...fallback, resourceType: 'documentation' },
  ]), []);
  assert.notEqual(normalizeResourceUrl(video.url), normalizeResourceUrl(video.url.toLowerCase()));
});

test('simultaneous manual and automatic requests persist one batch', async () => {
  const policy = createResourcePersistencePolicy();
  let writes = 0;
  const options = {
    key: 'same-lesson',
    lookup: async () => [],
    generate: async () => [resource('video')],
    persist: async (value: LearningResource[]) => { writes++; return value; },
  };
  await Promise.all([policy.findNew(options), policy.load(options)]);
  assert.equal(writes, 1);
});

test('saved stale resources are reused without automatic re-generation', async () => {
  const policy = createResourcePersistencePolicy();
  const stale = { ...resource('old', 'https://www.youtube.com/results?search_query=scope'), resourceType: 'youtube' as const };
  const calls: Array<boolean | undefined> = [];
  const options = {
    key: 'scope',
    lookup: async () => [stale],
    generate: async (only?: boolean) => { calls.push(only); return []; },
    persist: async (items: LearningResource[]) => items,
  };
  const [result] = await Promise.all([policy.load(options), policy.load(options)]);
  assert.deepEqual(selectLessonResources(result), []);
  assert.deepEqual(calls, []);
});
