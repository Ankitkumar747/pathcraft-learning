import type {
  StudyPlannerPreferences,
  StudySession,
  StudyPlannerWeek,
  Topic,
  Roadmap,
} from '../types/models';

export function formatTime(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseTime(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h + m / 60;
}

export function addMinutes(timeStr: string, minutes: number): string {
  const totalMinutes = parseTime(timeStr) * 60 + minutes;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getDayName(dayIndex: number): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[dayIndex];
}

export function getShortDayName(dayIndex: number): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days[dayIndex];
}

export function getWeekStartDate(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as start
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getWeekEndDate(weekStart: Date): Date {
  const d = new Date(weekStart);
  d.setDate(d.getDate() + 6);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return new Date(dateKey);
  return new Date(year, month - 1, day);
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getWeekDates(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  });
}

export function getStudyTimeSlots(preferences: StudyPlannerPreferences): string[] {
  const slots: string[] = [];
  const configuredWindows = preferences.timeSlotStarts?.length === preferences.timeSlotEnds?.length
    ? preferences.timeSlotStarts
        .map((start, index) => [start, preferences.timeSlotEnds[index]] as const)
        .filter(([start, end]) => Boolean(start && end))
    : [];
  const timeWindows = configuredWindows.length > 0
    ? configuredWindows
    : preferences.preferredTimeSlots.map((slot) => slot.split('-', 2) as [string, string]);

  for (const [start, end] of timeWindows) {
    const startMin = parseTime(start) * 60;
    const endMin = parseTime(end) * 60;
    const duration = endMin - startMin;
    const interval = preferences.sessionDuration + preferences.breakDuration;
    if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || duration <= 0 || interval <= 0) continue;

    for (let current = startMin; current + preferences.sessionDuration <= endMin; current += interval) {
      slots.push(`${formatTime(current / 60)}-${formatTime((current + preferences.sessionDuration) / 60)}`);
    }
  }
  return slots;
}

function getUnlockedTopics(roadmap: Roadmap, topics: Topic[]): Topic[] {
  return topics
    .filter((t) => t.roadmapId === roadmap.id && t.status !== 'locked')
    .sort((a, b) => a.orderIndex - b.orderIndex);
}

function getCompletedTopicIds(topics: Topic[]): Set<string> {
  return new Set(topics.filter((t) => t.status === 'completed').map((t) => t.id));
}

function isTopicUnlocked(
  topic: Topic,
  completedTopicIds: Set<string>,
  topics: Topic[]
): boolean {
  if (topic.status === 'completed') return true;
  if (topic.status === 'unlocked') return true;
  return topic.prerequisites.every((p) => completedTopicIds.has(p));
}

export function generateWeeklyTimetable(
  preferences: StudyPlannerPreferences,
  roadmaps: Roadmap[],
  topics: Topic[],
  weekStartDate: Date
): StudyPlannerWeek {
  const weekStart = getWeekStartDate(weekStartDate);
  const weekEnd = getWeekEndDate(weekStart);
  const weekDates = getWeekDates(weekStart);

  const timeSlots = getStudyTimeSlots(preferences);
  if (timeSlots.length === 0) {
    return {
      weekStartDate: formatDateKey(weekStart),
      weekEndDate: formatDateKey(weekEnd),
      sessionsByDay: {},
      totalHours: 0,
      roadmapsCovered: [],
    };
  }

  // Get unlocked topics for each roadmap
  const roadmapTopics = new Map<string, Topic[]>();
  for (const roadmap of roadmaps) {
    const unlocked = getUnlockedTopics(roadmap, topics);
    if (unlocked.length > 0) {
      roadmapTopics.set(roadmap.id, unlocked);
    }
  }

  // Sort roadmaps by priority
  const selectedRoadmapIds = new Set(preferences.selectedRoadmaps ?? []);
  const sortedRoadmaps = roadmaps
    .filter((roadmap) => selectedRoadmapIds.has(roadmap.id) && roadmapTopics.has(roadmap.id))
    .sort((a, b) => {
      const pa = preferences.roadmapPriorities[a.id] ?? 999;
      const pb = preferences.roadmapPriorities[b.id] ?? 999;
      return pa - pb;
    });

  const sessionsByDay: Record<number, StudySession[]> = {};
  const roadmapsCovered = new Set<string>();
  let totalMinutes = 0;
  const completedTopicIds = getCompletedTopicIds(topics);
  const topicIndexByRoadmap = new Map<string, number>();
  const datesByDay = new Map(weekDates.map((date) => [date.getDay(), date]));
  let roadmapIndex = 0;

  for (const dayIndex of preferences.availableDays) {
    const sessionDate = datesByDay.get(dayIndex);
    if (!sessionDate) continue;
    const daySessions: StudySession[] = [];
    const dateKey = formatDateKey(sessionDate);

    for (const slot of timeSlots) {
      let selectedRoadmap: Roadmap | undefined;
      let selectedTopic: Topic | undefined;
      let selectedRoadmapIndex = roadmapIndex;

      for (let offset = 0; offset < sortedRoadmaps.length; offset++) {
        const candidateIndex = (roadmapIndex + offset) % sortedRoadmaps.length;
        const roadmap = sortedRoadmaps[candidateIndex];
        const roadmapTopicList = roadmapTopics.get(roadmap.id) ?? [];
        let topicIndex = topicIndexByRoadmap.get(roadmap.id) ?? 0;

        while (
          topicIndex < roadmapTopicList.length &&
          !isTopicUnlocked(roadmapTopicList[topicIndex], completedTopicIds, topics)
        ) {
          topicIndex++;
        }

        topicIndexByRoadmap.set(roadmap.id, topicIndex);
        if (topicIndex < roadmapTopicList.length) {
          selectedRoadmap = roadmap;
          selectedTopic = roadmapTopicList[topicIndex];
          selectedRoadmapIndex = candidateIndex;
          break;
        }
      }

      if (!selectedRoadmap || !selectedTopic) break;

      const [startTime, endTime] = slot.split('-');
      const session: StudySession = {
        id: `session_${dateKey}_${selectedRoadmap.id}_${selectedTopic.id}_${startTime}`,
        date: dateKey,
        roadmapId: selectedRoadmap.id,
        topicId: selectedTopic.id,
        dayOfWeek: dayIndex,
        startTime,
        endTime,
        duration: preferences.sessionDuration,
        topicTitle: selectedTopic.title,
        roadmapTitle: selectedRoadmap.title,
        status: 'scheduled',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      daySessions.push(session);
      roadmapsCovered.add(selectedRoadmap.id);
      totalMinutes += preferences.sessionDuration;
      topicIndexByRoadmap.set(selectedRoadmap.id, (topicIndexByRoadmap.get(selectedRoadmap.id) ?? 0) + 1);
      roadmapIndex = (selectedRoadmapIndex + 1) % sortedRoadmaps.length;
    }

    if (daySessions.length > 0) {
      sessionsByDay[dayIndex] = daySessions;
    }
  }

  return {
    weekStartDate: formatDateKey(weekStart),
    weekEndDate: formatDateKey(weekEnd),
    sessionsByDay,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    roadmapsCovered: Array.from(roadmapsCovered),
  };
}

export function getSessionsForDay(
  week: StudyPlannerWeek,
  dayIndex: number
): StudySession[] {
  return week.sessionsByDay[dayIndex] ?? [];
}

export function normalizeStudyPlannerSessions(
  sessions: StudySession[],
  legacyWeekStartDate: string
): StudySession[] {
  const legacyWeekStart = getWeekStartDate(parseDateKey(legacyWeekStartDate));
  return sessions.map((session) => {
    if (session.date) return session;
    const sessionDate = new Date(legacyWeekStart);
    sessionDate.setDate(sessionDate.getDate() + ((session.dayOfWeek + 6) % 7));
    return { ...session, date: formatDateKey(sessionDate) };
  });
}

export function getSessionsForDate(sessions: StudySession[], date: Date): StudySession[] {
  const dateKey = formatDateKey(date);
  return sessions
    .filter((session) => session.date === dateKey)
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
}

export function getStudyPlannerWeek(sessions: StudySession[], weekStartDate: Date): StudyPlannerWeek {
  const weekStart = getWeekStartDate(weekStartDate);
  const weekEnd = getWeekEndDate(weekStart);
  const startKey = formatDateKey(weekStart);
  const endKey = formatDateKey(weekEnd);
  const sessionsByDay: Record<number, StudySession[]> = {};
  const roadmapsCovered = new Set<string>();
  let totalMinutes = 0;

  for (const session of sessions) {
    if (!session.date || session.date < startKey || session.date > endKey) continue;
    const sessionDate = parseDateKey(session.date);
    const dayIndex = sessionDate.getDay();
    if (!sessionsByDay[dayIndex]) sessionsByDay[dayIndex] = [];
    sessionsByDay[dayIndex].push(session);
    roadmapsCovered.add(session.roadmapId);
    totalMinutes += session.duration;
  }

  Object.values(sessionsByDay).forEach((daySessions) =>
    daySessions.sort((left, right) => left.startTime.localeCompare(right.startTime))
  );

  return {
    weekStartDate: startKey,
    weekEndDate: endKey,
    sessionsByDay,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    roadmapsCovered: Array.from(roadmapsCovered),
  };
}

export function getDayStats(
  sessions: StudySession[],
  preferences: StudyPlannerPreferences
): {
  totalSessions: number;
  totalHours: number;
  completedSessions: number;
  remainingSessions: number;
} {
  const totalSessions = sessions.length;
  const completedSessions = sessions.filter((s) => s.status === 'completed').length;
  const remainingSessions = totalSessions - completedSessions;
  const totalHours = Math.round((sessions.reduce((sum, s) => sum + s.duration, 0) / 60) * 10) / 10;
  return { totalSessions, totalHours, completedSessions, remainingSessions };
}

export function updateSessionStatus(
  sessions: StudySession[],
  sessionId: string,
  status: StudySession['status']
): StudySession[] {
  return sessions.map((s) =>
    s.id === sessionId
      ? { ...s, status, updatedAt: new Date().toISOString(), ...(status === 'completed' ? { completedAt: new Date().toISOString() } : {}) }
      : s
  );
}

export function rescheduleSession(
  sessions: StudySession[],
  sessionId: string,
  newDayIndex: number,
  newStartTime: string,
  newEndTime: string,
  weekStartDate: Date
): StudySession[] {
  const sessionDate = getWeekDates(getWeekStartDate(weekStartDate))
    .find((date) => date.getDay() === newDayIndex);
  return sessions.map((s) =>
    s.id === sessionId
      ? {
          ...s,
          ...(sessionDate ? { date: formatDateKey(sessionDate) } : {}),
          dayOfWeek: newDayIndex,
          startTime: newStartTime,
          endTime: newEndTime,
          isCustomized: true,
          updatedAt: new Date().toISOString(),
        }
      : s
  );
}

export function deleteSession(sessions: StudySession[], sessionId: string): StudySession[] {
  return sessions.filter((s) => s.id !== sessionId);
}

export function mergeGeneratedSessions(
  existingSessions: StudySession[],
  generatedSessions: StudySession[],
  weekStartDate: Date
): StudySession[] {
  const targetWeekStart = formatDateKey(getWeekStartDate(weekStartDate));
  const isInTargetWeek = (session: StudySession) =>
    session.date ? formatDateKey(getWeekStartDate(parseDateKey(session.date))) === targetWeekStart : false;
  const otherWeeks = existingSessions.filter((session) => !isInTargetWeek(session));
  const currentWeek = existingSessions.filter(isInTargetWeek);
  const preserved = currentWeek.filter((session) => session.status === 'completed' || session.isCustomized);
  const preservedByTopic = new Map(
    preserved.map((session) => [`${session.roadmapId}:${session.topicId}`, session])
  );
  const generated = generatedSessions.filter(
    (session) => !preservedByTopic.has(`${session.roadmapId}:${session.topicId}`)
  );
  const merged = [...otherWeeks, ...preserved, ...generated];

  return merged.sort((left, right) =>
    (left.date ?? '').localeCompare(right.date ?? '') ||
    left.startTime.localeCompare(right.startTime) ||
    left.id.localeCompare(right.id)
  );
}