import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getSkippablePrerequisiteTopicIds,
  resolvePrerequisiteSkipUpdates,
  type PrerequisiteSkipTopic,
} from './prerequisiteSkipping';

const topics: PrerequisiteSkipTopic[] = [
  { id: 'foundation', status: 'unlocked', prerequisites: [], isPrerequisiteBridge: true },
  { id: 'core', status: 'locked', prerequisites: ['foundation'] },
  { id: 'advanced', status: 'locked', prerequisites: ['core'] },
];

test('only Academic prerequisite bridge topics can be skipped', () => {
  assert.deepEqual(
    [...getSkippablePrerequisiteTopicIds('academic', topics)],
    ['foundation'],
  );
});

test('Skill prerequisite dependencies can be skipped without selecting dependent topics', () => {
  assert.deepEqual(
    [...getSkippablePrerequisiteTopicIds('skill', topics)],
    ['foundation', 'core'],
  );
});

test('skipping prerequisites unlocks dependents without counting skips as completion', () => {
  const updates = resolvePrerequisiteSkipUpdates(topics, ['foundation']);

  assert.deepEqual(updates, {
    skippedTopicIds: ['foundation'],
    unlockedTopicIds: ['core'],
  });
});

test('bulk skip preserves completed topics and unlocks topics whose prerequisites are satisfied', () => {
  const bulkTopics: PrerequisiteSkipTopic[] = [
    { id: 'done', status: 'completed', prerequisites: [] },
    { id: 'skip-one', status: 'locked', prerequisites: ['done'] },
    { id: 'skip-two', status: 'locked', prerequisites: ['skip-one'] },
    { id: 'next', status: 'locked', prerequisites: ['done', 'skip-two'] },
  ];

  const updates = resolvePrerequisiteSkipUpdates(bulkTopics, ['skip-one', 'skip-two']);

  assert.deepEqual(updates, {
    skippedTopicIds: ['skip-one', 'skip-two'],
    unlockedTopicIds: ['next'],
  });
});
