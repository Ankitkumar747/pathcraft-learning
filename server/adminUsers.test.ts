import assert from 'node:assert/strict';
import test from 'node:test';
import { createAccountStorageCleanup } from './adminUsers';

test('account storage cleanup explicitly skips an unconfigured bucket', async t => {
  const warnings: string[] = [];
  t.mock.method(console, 'warn', (message: string) => warnings.push(message));
  let bucketLookups = 0;
  const cleanup = createAccountStorageCleanup(
    () => '  ',
    () => {
      bucketLookups += 1;
      throw new Error('A bucket must not be requested when none is configured.');
    },
  );

  await cleanup('target-user');

  assert.equal(bucketLookups, 0);
  assert.deepEqual(warnings.map(value => JSON.parse(value)), [{
    event: 'account_storage_cleanup_skipped',
    reason: 'bucket_not_configured',
  }]);
});

test('account storage cleanup only deletes files in the target user prefix', async () => {
  const files = Array.from({ length: 3 }, () => ({
    delete: async (options: { ignoreNotFound: boolean }) => {
      assert.equal(options.ignoreNotFound, true);
    },
  }));
  let prefix = '';
  let deleted = 0;
  for (const file of files) {
    file.delete = async options => {
      assert.equal(options.ignoreNotFound, true);
      deleted += 1;
    };
  }
  const cleanup = createAccountStorageCleanup(
    () => 'configured-bucket',
    () => ({
      getFiles: async options => {
        prefix = options.prefix;
        return [files];
      },
    }),
  );

  await cleanup('target-user');

  assert.equal(prefix, 'syllabi/target-user/');
  assert.equal(deleted, files.length);
});

test('account storage cleanup skips a missing bucket', async t => {
  const warnings: string[] = [];
  t.mock.method(console, 'warn', (message: string) => warnings.push(message));
  const missingBucket = Object.assign(new Error('Bucket not found'), { code: 404 });
  const cleanup = createAccountStorageCleanup(
    () => 'configured-bucket',
    () => ({
      getFiles: async () => { throw missingBucket; },
    }),
  );

  await cleanup('target-user');

  assert.deepEqual(warnings.map(value => JSON.parse(value)), [{
    event: 'account_storage_cleanup_skipped',
    reason: 'bucket_not_found',
  }]);
});

test('account storage cleanup propagates configured bucket failures', async () => {
  const failure = Object.assign(new Error('Storage permission denied'), { code: 403 });
  const cleanup = createAccountStorageCleanup(
    () => 'configured-bucket',
    () => ({
      getFiles: async () => { throw failure; },
    }),
  );

  await assert.rejects(cleanup('target-user'), error => error === failure);
});
