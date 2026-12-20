import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createResourcePersistencePolicy, mergeResources } from './resourcePersistencePolicy';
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
