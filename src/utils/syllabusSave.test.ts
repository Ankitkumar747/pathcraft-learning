import assert from 'node:assert/strict';
import { test } from 'node:test';
import { saveReviewedSyllabus } from './syllabusSave';

const file = new File(['%PDF-1.7'], 'course.pdf', { type: 'application/pdf' });

test('a PDF upload failure does not create a roadmap', async () => {
  let saveCalls = 0;
  const result = await saveReviewedSyllabus({
    includePdf: true,
    file,
    storagePath: 'syllabi/student1/roadmap1.pdf',
    upload: async () => {
      throw new Error('storage unavailable');
    },
    remove: async () => {},
    save: async () => {
      saveCalls += 1;
      return 'roadmap1';
    },
  });

  assert.equal(result.status, 'upload-failed');
  assert.equal(saveCalls, 0);
});

test('a failed roadmap save can be retried with the same storage path and roadmap ID', async () => {
  const uploadedPaths: string[] = [];
  const savedPaths: Array<string | undefined> = [];
  let saveCalls = 0;
  const options = {
    includePdf: true,
    file,
    storagePath: 'syllabi/student1/roadmap1.pdf',
    upload: async () => {
      uploadedPaths.push('syllabi/student1/roadmap1.pdf');
      return 'syllabi/student1/roadmap1.pdf';
    },
    remove: async () => {},
    save: async (storagePath?: string) => {
      savedPaths.push(storagePath);
      saveCalls += 1;
      if (saveCalls === 1) throw new Error('Firestore unavailable');
      return 'roadmap1';
    },
  };

  const firstAttempt = await saveReviewedSyllabus(options);
  const retry = await saveReviewedSyllabus(options);

  assert.equal(firstAttempt.status, 'save-failed');
  assert.deepEqual(uploadedPaths, [
    'syllabi/student1/roadmap1.pdf',
    'syllabi/student1/roadmap1.pdf',
  ]);
  assert.deepEqual(savedPaths, [
    'syllabi/student1/roadmap1.pdf',
    'syllabi/student1/roadmap1.pdf',
  ]);
  assert.deepEqual(retry, { status: 'saved', roadmapId: 'roadmap1' });
});

test('continuing without a PDF removes the staged object before creating the roadmap', async () => {
  const calls: string[] = [];
  let allowCleanup = false;
  const options = {
    includePdf: false,
    file: null,
    storagePath: 'syllabi/student1/roadmap1.pdf',
    upload: async () => 'syllabi/student1/roadmap1.pdf',
    remove: async (path: string) => {
      calls.push(`remove:${path}`);
      if (!allowCleanup) throw new Error('storage unavailable');
    },
    save: async (path?: string) => {
      calls.push(`save:${path || 'without-pdf'}`);
      return 'roadmap1';
    },
  };

  const failedCleanup = await saveReviewedSyllabus(options);
  assert.equal(failedCleanup.status, 'cleanup-failed');
  assert.deepEqual(calls, ['remove:syllabi/student1/roadmap1.pdf']);

  allowCleanup = true;
  const retry = await saveReviewedSyllabus(options);
  assert.deepEqual(retry, { status: 'saved', roadmapId: 'roadmap1' });
  assert.deepEqual(calls, [
    'remove:syllabi/student1/roadmap1.pdf',
    'remove:syllabi/student1/roadmap1.pdf',
    'save:without-pdf',
  ]);
});
