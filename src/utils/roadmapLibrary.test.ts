import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AssessmentAttempt, Roadmap, Subtopic } from '../types/models';
import {
  getRoadmapActivityTimes,
  getTimestampMillis,
  sortRoadmapsByRecentActivity,
} from './roadmapLibrary';

function makeRoadmap(
  id: string,
  mode: Roadmap['mode'],
  createdAt?: unknown,
  title = id
): Roadmap {
  return {
    id,
    userId: 'learner',
    title,
    mode,
    subjectOrSkill: 'Sample',
    skillLevel: mode === 'academic' ? 'Academic' : 'Beginner',
    totalTopics: 1,
    completedTopics: 0,
    progressPercent: 0,
    stagesOrUnits: [],
    createdAt,
  };
}

test('recent activity previews include zero-progress new roadmaps in both categories', () => {
  const createdAt = Date.parse('2026-05-01T10:00:00Z');
  const previousStudyAt = createdAt - 60_000;
  const activityByRoadmap = new Map([
    ['studied-skill', previousStudyAt],
    ['studied-academic', previousStudyAt],
  ]);
  const roadmaps = [
    makeRoadmap('older-skill', 'skill', createdAt - 172_800_000),
    makeRoadmap('studied-skill', 'skill', createdAt - 86_400_000),
    makeRoadmap('new-skill', 'skill', createdAt),
    makeRoadmap('studied-academic', 'academic', createdAt - 86_400_000),
    makeRoadmap('new-academic', 'academic', createdAt),
  ];

  for (const mode of ['skill', 'academic'] as const) {
    const preview = sortRoadmapsByRecentActivity(
      roadmaps.filter((roadmap) => roadmap.mode === mode),
      activityByRoadmap
    ).slice(0, 2);

    assert.equal(preview[0].id, `new-${mode}`);
    assert.equal(preview.length, 2);
    assert.ok(preview.every((roadmap) => roadmap.progressPercent === 0));
  }
});

test('new learning activity promotes an older roadmap and filtering refills the preview', () => {
  const createdAt = Date.parse('2026-05-01T10:00:00Z');
  const newRoadmap = makeRoadmap('new-roadmap', 'skill', createdAt);
  const studiedRoadmap = makeRoadmap('studied-roadmap', 'skill', createdAt - 86_400_000);
  const activityByRoadmap = new Map([['studied-roadmap', createdAt - 60_000]]);

  assert.deepEqual(
    sortRoadmapsByRecentActivity([newRoadmap, studiedRoadmap], activityByRoadmap).map(
      (roadmap) => roadmap.id
    ),
    ['new-roadmap', 'studied-roadmap']
  );
  assert.deepEqual(
    sortRoadmapsByRecentActivity(
      [newRoadmap, studiedRoadmap].filter((roadmap) => roadmap.id !== 'new-roadmap'),
      activityByRoadmap
    )
      .slice(0, 2)
      .map((roadmap) => roadmap.id),
    ['studied-roadmap']
  );

  activityByRoadmap.set('studied-roadmap', createdAt + 60_000);
  assert.equal(
    sortRoadmapsByRecentActivity([newRoadmap, studiedRoadmap], activityByRoadmap)[0].id,
    'studied-roadmap'
  );
});

test('timestamps normalize supported Firestore and JavaScript representations', () => {
  const millis = Date.parse('2026-05-01T10:00:00Z');

  assert.equal(getTimestampMillis(new Date(millis)), millis);
  assert.equal(getTimestampMillis(millis), millis);
  assert.equal(getTimestampMillis(new Date(millis).toISOString()), millis);
  assert.equal(getTimestampMillis({ toMillis: () => millis }), millis);
  assert.equal(getTimestampMillis({ toDate: () => new Date(millis) }), millis);
  assert.equal(getTimestampMillis({ seconds: 100, nanoseconds: 500_000_000 }), 100_500);
  assert.equal(getTimestampMillis({ _seconds: 100, _nanoseconds: 500_000_000 }), 100_500);
  assert.equal(getTimestampMillis(null), 0);
  assert.equal(getTimestampMillis({ pendingServerTimestamp: true }), 0);
});

test('roadmap activity uses assessment and active/completed subtopic timestamps', () => {
  const attempts: AssessmentAttempt[] = [
    {
      id: 'attempt',
      userId: 'learner',
      roadmapId: 'roadmap',
      topicId: 'topic',
      assessmentId: 'assessment',
      score: 80,
      passed: true,
      attemptNumber: 1,
      weakConcepts: [],
      resultsSummary: [],
      createdAt: { seconds: 100 },
    },
  ];
  const subtopics: Subtopic[] = [
    {
      id: 'completed',
      userId: 'learner',
      roadmapId: 'roadmap',
      topicId: 'topic',
      orderIndex: 0,
      title: 'Completed',
      status: 'completed',
      contentCached: true,
      createdAt: { seconds: 100 },
      updatedAt: { seconds: 200, nanoseconds: 500_000_000 },
    },
    {
      id: 'pending',
      userId: 'learner',
      roadmapId: 'roadmap',
      topicId: 'topic',
      orderIndex: 1,
      title: 'Pending',
      status: 'pending',
      contentCached: false,
      createdAt: { seconds: 100 },
      updatedAt: { seconds: 300 },
    },
  ];

  assert.equal(getRoadmapActivityTimes(attempts, subtopics).get('roadmap'), 200_500);
});

test('missing timestamps sort deterministically', () => {
  const roadmaps = [
    makeRoadmap('b', 'skill', undefined, 'Beta'),
    makeRoadmap('z', 'skill', undefined, 'Alpha'),
    makeRoadmap('a', 'skill', undefined, 'Alpha'),
  ];

  assert.deepEqual(
    sortRoadmapsByRecentActivity(roadmaps, new Map()).map((roadmap) => roadmap.id),
    ['a', 'z', 'b']
  );
});
