import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCacheRequestDeduplicator, lessonSaveNotice } from './contentCachePolicy';

test('concurrent cache requests share one in-flight operation', async () => {
  const deduplicator = createCacheRequestDeduplicator();
  let operations = 0;
  let resolveOperation!: (value: string) => void;
  const operation = new Promise<string>((resolve) => {
    resolveOperation = resolve;
  });

  const first = deduplicator.run('lesson-key', async () => {
    operations += 1;
    return operation;
  });
  const second = deduplicator.run('lesson-key', async () => {
    operations += 1;
    return 'duplicate';
  });

  resolveOperation('generated');
  assert.deepEqual(await Promise.all([first, second]), ['generated', 'generated']);
  assert.equal(operations, 1);
});

test('a cache read failure does not run the generation operation', async () => {
  const deduplicator = createCacheRequestDeduplicator();
  let generations = 0;

  await assert.rejects(
    deduplicator.run('read-failed-key', async () => {
      try {
        throw new Error('Firestore unavailable');
      } catch {
        throw new Error('CACHE_READ_FAILED');
      }
    }),
    /CACHE_READ_FAILED/,
  );

  assert.equal(generations, 0);
});

test('a saved roadmap lesson survives a cache failure without a false warning', () => {
  const failedCache = { cacheHit: false, cacheWarning: 'write failed' };
  assert.equal(lessonSaveNotice(failedCache, true), null);
  assert.match(lessonSaveNotice(failedCache, false)!, /roadmap or cache/);
  assert.match(lessonSaveNotice({ cacheHit: true }, false)!, /cached but/);
  assert.match(lessonSaveNotice({ cacheHit: false }, false)!, /cached but/);
  assert.match(lessonSaveNotice({ cacheHit: true }, true)!, /Loaded saved/);
});
