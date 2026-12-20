import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TopicContent } from '../types/models';
import {
  deserializeTopicContentFromFirestore,
  serializeTopicContentForFirestore,
} from './topicContentSerialization';

function makeContent(rows: string[][]): TopicContent {
  return {
    lesson: {
      title: 'Tables',
      description: 'Table lesson',
      learningObjectives: ['Understand tables'],
      prerequisites: [],
      sections: [{
        title: 'Comparison',
        explanation: 'Compare values',
        table: {
          headers: ['Name', 'Value'],
          rows,
        },
      }],
      commonMistakes: [],
    },
    overview: {
      introduction: 'Introduction',
      detailedExplanation: 'Details',
      importantConcepts: ['Tables'],
    },
    whyLearn: {
      importance: 'Useful',
      knowledgeProvided: 'Structure',
      goalContribution: 'Organize',
      dependentFutureTopics: [],
    },
    realLifeApplications: {
      useCases: ['Reports'],
      industryApplications: 'Analytics',
      projectExamples: 'Dashboard',
    },
    practicalExamples: {
      isProgramming: false,
      examples: [],
    },
    studyMaterials: {
      topicNotes: 'Notes',
      revisionPoints: [],
    },
    practiceExercises: [],
  };
}

test('serializes table string arrays as Firestore-safe row objects', () => {
  const content = makeContent([
    ['A', '1'],
    ['B', '2'],
  ]);

  const serialized = serializeTopicContentForFirestore(content);
  const rows = serialized.lesson?.sections[0].table?.rows as unknown as Array<{ cells: string[] }>;

  assert.deepEqual(rows, [
    { cells: ['A', '1'] },
    { cells: ['B', '2'] },
  ]);
  assert.equal(Array.isArray(content.lesson?.sections[0].table?.rows[0]), true);
});

test('deserializes serialized table row objects into string arrays', () => {
  const serialized = makeContent([]);
  const raw = serialized as unknown as Record<string, unknown>;
  const lesson = raw.lesson as Record<string, unknown>;
  const sections = lesson.sections as Array<Record<string, unknown>>;
  sections[0].table = {
    headers: ['Name', 'Value'],
    rows: [
      { cells: ['A', '1'] },
      { cells: ['B', '2'] },
    ],
  };

  const deserialized = deserializeTopicContentFromFirestore(raw);
  assert.deepEqual(deserialized?.lesson?.sections[0].table?.rows, [
    ['A', '1'],
    ['B', '2'],
  ]);
});

test('preserves legacy string-array table rows', () => {
  const legacy = makeContent([
    ['Legacy', 'Row'],
  ]);

  const deserialized = deserializeTopicContentFromFirestore(legacy);
  assert.deepEqual(deserialized?.lesson?.sections[0].table?.rows, [
    ['Legacy', 'Row'],
  ]);
});
