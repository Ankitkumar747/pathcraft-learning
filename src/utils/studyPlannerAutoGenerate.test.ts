import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StudySession } from '../types/models';
import { mergeGeneratedSessions } from './studyPlanner';

function session(id: string, status: StudySession['status'] = 'scheduled'): StudySession {
  return {
    id,
    roadmapId: 'roadmap-1',
    topicId: 'topic-1',
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '10:00',
    duration: 60,
    topicTitle: 'Topic',
    roadmapTitle: 'Roadmap',
    status,
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
  };
}

test('auto generation preserves completed sessions', () => {
  const existing = [
    session('shared', 'completed'),
    session('completed-only', 'completed'),
  ];
  const generated = [
    session('shared', 'scheduled'),
    session('new', 'scheduled'),
  ];

  const merged = mergeGeneratedSessions(existing, generated);
  assert.equal(merged.find((item) => item.id === 'shared')?.status, 'completed');
  assert.equal(merged.some((item) => item.id === 'new'), true);
  assert.equal(merged.find((item) => item.id === 'completed-only')?.status, 'completed');
});

test('auto generation replaces scheduled sessions with the new plan', () => {
  const merged = mergeGeneratedSessions(
    [session('old-scheduled', 'scheduled')],
    [session('new-scheduled', 'scheduled')],
  );

  assert.deepEqual(merged.map((item) => item.id), ['new-scheduled']);
});
