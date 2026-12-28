import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Roadmap, StudyPlannerPreferences, StudySession, Topic } from '../types/models';
import {
  deleteSession,
  formatDateKey,
  generateWeeklyTimetable,
  getSessionsForDate,
  getStudyPlannerWeek,
  mergeGeneratedSessions,
  normalizeStudyPlannerSessions,
  parseDateKey,
  rescheduleSession,
  updateSessionStatus,
} from './studyPlanner';

const weekStart = parseDateKey('2026-12-28');

function session(
  id: string,
  status: StudySession['status'] = 'scheduled',
  overrides: Partial<StudySession> = {}
): StudySession {
  return {
    id,
    date: '2026-12-28',
    roadmapId: 'roadmap-1',
    topicId: id,
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '10:00',
    duration: 60,
    topicTitle: 'Topic',
    roadmapTitle: 'Roadmap',
    status,
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
    ...overrides,
  };
}

function roadmap(id: string): Roadmap {
  return {
    id,
    userId: 'student-1',
    title: `Roadmap ${id}`,
    mode: 'skill',
    subjectOrSkill: 'Testing',
    skillLevel: 'Beginner',
    totalTopics: 2,
    completedTopics: 0,
    progressPercent: 0,
    stagesOrUnits: [{ id: `${id}-stage`, title: 'Stage', order: 0 }],
  };
}

function topic(id: string, roadmapId: string, orderIndex = 0): Topic {
  return {
    id,
    userId: 'student-1',
    roadmapId,
    stageOrUnitId: `${roadmapId}-stage`,
    stageOrUnitTitle: 'Stage',
    orderIndex,
    title: `Topic ${id}`,
    subtopics: [],
    prerequisites: [],
    isPrerequisiteBridge: false,
    learningObjectives: [],
    status: 'unlocked',
    passingScore: 70,
    bestScore: 0,
    attemptsCount: 0,
    contentCached: false,
  };
}

function preferences(overrides: Partial<StudyPlannerPreferences> = {}): StudyPlannerPreferences {
  return {
    availableDays: [1],
    studyHoursPerDay: 2,
    preferredTimeSlots: [],
    sessionDuration: 60,
    roadmapPriorities: { 'roadmap-1': 1 },
    breakDuration: 15,
    startDate: '2026-12-28',
    selectedRoadmaps: ['roadmap-1'],
    timeSlotStarts: ['09:00'],
    timeSlotEnds: ['11:30'],
    ...overrides,
  };
}

test('auto generation preserves completed and customized sessions and all other weeks', () => {
  const existing = [
    session('old-scheduled'),
    session('completed-topic', 'completed'),
    session('customized-topic', 'scheduled', { isCustomized: true, startTime: '12:00' }),
    session('other-week', 'scheduled', { date: '2027-01-04', dayOfWeek: 1 }),
  ];
  const generated = [
    session('new-topic'),
    session('completed-topic', 'scheduled'),
    session('customized-topic', 'scheduled'),
  ];

  const merged = mergeGeneratedSessions(existing, generated, weekStart);
  assert.deepEqual(
    merged.map(({ id }) => id).sort(),
    ['completed-topic', 'customized-topic', 'new-topic', 'other-week'].sort()
  );
  assert.equal(merged.find((item) => item.id === 'completed-topic')?.status, 'completed');
  assert.equal(merged.find((item) => item.id === 'customized-topic')?.startTime, '12:00');
  assert.equal(merged.find((item) => item.id === 'other-week')?.date, '2027-01-04');
});

test('timetable generation honors selected roadmaps, priorities, and edited time windows', () => {
  const generated = generateWeeklyTimetable(
    preferences({
      selectedRoadmaps: ['roadmap-2', 'roadmap-1'],
      roadmapPriorities: { 'roadmap-1': 2, 'roadmap-2': 1, 'roadmap-3': 0 },
    }),
    [roadmap('roadmap-1'), roadmap('roadmap-2'), roadmap('roadmap-3')],
    [topic('topic-1', 'roadmap-1'), topic('topic-2', 'roadmap-2'), topic('topic-3', 'roadmap-3')],
    weekStart
  );
  const mondaySessions = generated.sessionsByDay[1] ?? [];

  assert.deepEqual(mondaySessions.map((item) => item.roadmapId), ['roadmap-2', 'roadmap-1']);
  assert.deepEqual(mondaySessions.map((item) => `${item.startTime}-${item.endTime}`), ['09:00-10:00', '10:15-11:15']);
  assert.deepEqual(mondaySessions.map((item) => item.date), ['2026-12-28', '2026-12-28']);
  assert.equal(new Set(mondaySessions.map((item) => item.id)).size, mondaySessions.length);
  assert.deepEqual(generated.roadmapsCovered, ['roadmap-2', 'roadmap-1']);
});

test('legacy sessions receive their saved week date and week views filter by date', () => {
  const legacySession = session('legacy', 'scheduled', { date: undefined, dayOfWeek: 3 });
  const normalized = normalizeStudyPlannerSessions([legacySession], '2026-12-28');

  assert.equal(normalized[0].date, '2026-12-30');
  assert.equal(getSessionsForDate(normalized, parseDateKey('2026-12-30')).length, 1);
  assert.equal(getSessionsForDate(normalized, parseDateKey('2027-01-06')).length, 0);

  const week = getStudyPlannerWeek(
    [...normalized, session('next-week', 'scheduled', { date: '2027-01-04' })],
    weekStart
  );
  assert.deepEqual(Object.keys(week.sessionsByDay), ['3']);
  assert.equal(week.totalHours, 1);
  assert.equal(week.weekStartDate, '2026-12-28');
});

test('rescheduling updates the date and marks the session customized; completion and deletion affect saved sessions', () => {
  const original = session('session-1');
  const rescheduled = rescheduleSession(
    [original],
    original.id,
    3,
    '14:00',
    '15:00',
    weekStart
  );
  assert.equal(rescheduled[0].date, '2026-12-30');
  assert.equal(rescheduled[0].dayOfWeek, 3);
  assert.equal(rescheduled[0].isCustomized, true);

  const completed = updateSessionStatus(rescheduled, original.id, 'completed');
  assert.equal(completed[0].status, 'completed');
  assert.ok(completed[0].completedAt);
  assert.deepEqual(deleteSession([...completed, session('keep')], original.id).map(({ id }) => id), ['keep']);
});

test('date keys use local calendar dates rather than UTC day boundaries', () => {
  assert.equal(formatDateKey(new Date(2026, 11, 28, 0, 0, 0)), '2026-12-28');
});
