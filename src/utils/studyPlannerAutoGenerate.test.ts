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
    session('customized-topic', 'scheduled', { isCustomized: true, startTime: '12:00', endTime: '13:00' }),
    session('other-week', 'scheduled', { date: '2027-01-04', dayOfWeek: 1 }),
  ];
  const generated = [
    session('new-topic', 'scheduled', { startTime: '10:15', endTime: '11:15' }),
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

test('auto generation skips new sessions that overlap preserved sessions', () => {
  const customized = session('customized', 'scheduled', {
    topicId: 'customized-topic',
    isCustomized: true,
    startTime: '09:00',
    endTime: '10:00',
  });
  const generated = session('generated', 'scheduled', {
    topicId: 'generated-topic',
    startTime: '09:30',
    endTime: '10:30',
  });

  const merged = mergeGeneratedSessions([customized], [generated], weekStart);

  assert.deepEqual(merged.map(({ id }) => id), ['customized']);
});

test('completed sessions do not suppress later sessions for the same unfinished topic', () => {
  const generatedWeek = generateWeeklyTimetable(
    preferences({
      availableDays: [1, 3, 5],
      timeSlotStarts: ['09:00'],
      timeSlotEnds: ['10:00'],
    }),
    [roadmap('roadmap-1')],
    [topic('topic-1', 'roadmap-1')],
    weekStart
  );
  const generatedSessions = Object.values(generatedWeek.sessionsByDay).flat();
  const completedSession = {
    ...generatedSessions[0],
    status: 'completed' as const,
    completedAt: '2026-12-28T10:00:00.000Z',
  };

  const merged = mergeGeneratedSessions([completedSession], generatedSessions, weekStart);

  assert.deepEqual(
    merged.map(({ date, status }) => [date, status]),
    [
      ['2026-12-28', 'completed'],
      ['2026-12-30', 'scheduled'],
      ['2027-01-01', 'scheduled'],
    ]
  );
});

test('skipped topics and topics gated by skipped prerequisites are not scheduled', () => {
  const generated = generateWeeklyTimetable(
    preferences({
      availableDays: [1, 3, 5],
      timeSlotStarts: ['09:00'],
      timeSlotEnds: ['10:00'],
    }),
    [roadmap('roadmap-1')],
    [
      { ...topic('skipped-prerequisite', 'roadmap-1'), status: 'skipped' },
      {
        ...topic('dependent-topic', 'roadmap-1', 1),
        status: 'locked',
        prerequisites: ['skipped-prerequisite'],
      },
      topic('eligible-topic', 'roadmap-1', 2),
    ],
    weekStart
  );

  assert.deepEqual(
    Object.values(generated.sessionsByDay).flat().map(({ topicId }) => topicId),
    ['eligible-topic', 'eligible-topic', 'eligible-topic']
  );
});

test('rescheduled topics are not duplicated by regeneration', () => {
  const rescheduled = rescheduleSession(
    [session('rescheduled', 'scheduled', { topicId: 'topic-1' })],
    'rescheduled',
    3,
    '14:00',
    '15:00',
    weekStart
  );
  const generated = [
    session('generated-monday', 'scheduled', { topicId: 'topic-1' }),
    session('generated-wednesday', 'scheduled', {
      topicId: 'topic-1',
      date: '2026-12-30',
      dayOfWeek: 3,
    }),
  ];

  const merged = mergeGeneratedSessions(rescheduled, generated, weekStart);
  const topicSessions = merged.filter(({ topicId }) => topicId === 'topic-1');

  assert.equal(topicSessions.length, 1);
  assert.equal(topicSessions[0].date, '2026-12-30');
  assert.equal(topicSessions[0].startTime, '14:00');
  assert.equal(topicSessions[0].endTime, '15:00');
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

test('weekly generation distributes sessions across selected days and reuses unfinished topics', () => {
  const generated = generateWeeklyTimetable(
    preferences({
      availableDays: [1, 3, 5, 6],
      timeSlotStarts: ['09:00'],
      timeSlotEnds: ['10:00'],
    }),
    [roadmap('roadmap-1')],
    [
      { ...topic('completed-topic', 'roadmap-1'), status: 'completed' },
      topic('topic-1', 'roadmap-1', 1),
      { ...topic('blocked-topic', 'roadmap-1', 2), status: 'skipped', prerequisites: ['missing-prerequisite'] },
    ],
    weekStart
  );
  const sessions = [1, 3, 5, 6].map((dayIndex) => generated.sessionsByDay[dayIndex]?.[0]);

  assert.ok(sessions.every(Boolean), 'each selected day should receive a session');
  assert.deepEqual(
    sessions.map((item) => item?.topicId),
    ['topic-1', 'topic-1', 'topic-1', 'topic-1']
  );
  assert.deepEqual(
    sessions.map((item) => item?.date),
    ['2026-12-28', '2026-12-30', '2027-01-01', '2027-01-02']
  );
  assert.equal(Object.values(generated.sessionsByDay).flat().length, 4);
});

test('generated sessions respect breaks and do not overlap across configured windows', () => {
  const generated = generateWeeklyTimetable(
    preferences({
      availableDays: [1],
      timeSlotStarts: ['09:00', '09:30'],
      timeSlotEnds: ['11:30', '12:00'],
    }),
    [roadmap('roadmap-1')],
    [topic('topic-1', 'roadmap-1'), topic('topic-2', 'roadmap-1')],
    weekStart
  );
  const sessions = generated.sessionsByDay[1] ?? [];

  assert.deepEqual(
    sessions.map((item) => `${item.startTime}-${item.endTime}`),
    ['09:00-10:00', '10:15-11:15']
  );
  assert.ok(
    sessions.slice(1).every((item, index) => {
      const previous = sessions[index];
      return Number(item.startTime.slice(0, 2)) * 60 + Number(item.startTime.slice(3))
        >= Number(previous.endTime.slice(0, 2)) * 60 + Number(previous.endTime.slice(3)) + 15;
    })
  );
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
