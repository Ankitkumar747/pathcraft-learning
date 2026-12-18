import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeRoadmapPrerequisites,
  resolveLegacyRoadmapPrerequisites,
} from './roadmapPrerequisites';

test('normalizes exact earlier prerequisites for skill and academic roadmaps', () => {
  const result = normalizeRoadmapPrerequisites([
    {
      topics: [
        { title: 'Java Fundamentals', prerequisiteTitles: [] },
        { title: 'Unit Testing with JUnit', prerequisiteTitles: ['Java Fundamentals'] },
      ],
    },
  ]);

  assert.equal(result.issues.length, 0);
  assert.equal(
    result.stages[0].topics[1].prerequisiteTitles?.[0],
    'Java Fundamentals',
  );
});

test('resolves one unambiguous Maven title mismatch without guessing', () => {
  const result = normalizeRoadmapPrerequisites([
    {
      topics: [
        { title: 'Maven and Gradle Build Automation', prerequisiteTitles: [] },
        { title: 'Unit Testing with JUnit', prerequisiteTitles: ['Maven Build Tools'] },
      ],
    },
  ]);

  assert.equal(result.issues.length, 0);
  assert.equal(
    result.stages[0].topics[1].prerequisiteTitles?.[0],
    'Maven and Gradle Build Automation',
  );
});

test('keeps genuinely missing prerequisites as an explicit recovery issue', () => {
  const result = normalizeRoadmapPrerequisites([
    {
      topics: [
        { title: 'Core Java', prerequisiteTitles: [] },
        { title: 'Unit Testing with JUnit', prerequisiteTitles: ['Maven Build Tools'] },
      ],
    },
  ]);

  assert.equal(result.issues.length, 1);
  assert.equal(result.issues[0].reason, 'missing');
  assert.equal(result.issues[0].prerequisiteTitle, 'Maven Build Tools');
});

test('rejects prerequisites that refer to later or ambiguous topics', () => {
  const result = normalizeRoadmapPrerequisites([
    {
      topics: [
        { title: 'Unit Testing with JUnit', prerequisiteTitles: ['JUnit Tools'] },
        { title: 'JUnit Tools', prerequisiteTitles: [] },
        { title: 'JUnit Tools', prerequisiteTitles: [] },
      ],
    },
  ]);

  assert.ok(result.issues.length > 0);
  assert.ok(result.issues.some((issue) => issue.reason === 'missing' || issue.reason === 'ambiguous'));
});

test('repairs one valid legacy prerequisite title while preserving unresolved IDs', () => {
  const result = resolveLegacyRoadmapPrerequisites([
    {
      id: 'topic-1',
      title: 'Maven and Gradle Build Automation',
      orderIndex: 0,
      prerequisites: [],
    },
    {
      id: 'topic-2',
      title: 'Unit Testing with JUnit',
      orderIndex: 1,
      prerequisites: ['legacy-missing-id'],
      prerequisiteTitles: ['Maven Build Tools'],
    },
  ]);

  assert.equal(result.repairedCount, 1);
  assert.equal(result.issues.length, 0);
  assert.deepEqual(result.topics[1].prerequisites, ['topic-1']);
});
