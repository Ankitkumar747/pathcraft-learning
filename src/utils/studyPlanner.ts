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

export function formatDateKey(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function getWeekDates(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  });
}

function getAvailableTimeSlots(preferences: StudyPlannerPreferences): string[] {
  const slots: string[] = [];
  for (const slot of preferences.preferredTimeSlots) {
    const [start, end] = slot.split('-');
    const startMin = parseTime(start) * 60;
    const endMin = parseTime(end) * 60;
    const duration = endMin - startMin;
    const numSessions = Math.floor(duration / (preferences.sessionDuration + preferences.breakDuration));
    let current = startMin;
    for (let i = 0; i < numSessions; i++) {
      const sessionStart = current;
      const sessionEnd = sessionStart + preferences.sessionDuration;
      slots.push(
        `${formatTime(sessionStart / 60)}-${formatTime(sessionEnd / 60)}`
      );
      current = sessionEnd + preferences.breakDuration;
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

  const timeSlots = getAvailableTimeSlots(preferences);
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
  const sortedRoadmaps = roadmaps
    .filter((r) => roadmapTopics.has(r.id))
    .sort((a, b) => {
      const pa = preferences.roadmapPriorities[a.id] ?? 999;
      const pb = preferences.roadmapPriorities[b.id] ?? 999;
      return pa - pb;
    });

  const sessionsByDay: Record<number, StudySession[]> = {};
  const roadmapsCovered = new Set<string>();
  let totalMinutes = 0;

  for (const dayIndex of preferences.availableDays) {
    const daySessions: StudySession[] = [];
    let slotIndex = 0;

    // Distribute topics across roadmaps in priority order
    let roadmapIndex = 0;
    let topicIndexMap = new Map<string, number>();

    while (slotIndex < timeSlots.length) {
      const roadmap = sortedRoadmaps[roadmapIndex % sortedRoadmaps.length];
      if (!roadmap) break;

      const roadmapTopicList = roadmapTopics.get(roadmap.id)!;
      const topicIdx = topicIndexMap.get(roadmap.id) ?? 0;

      if (topicIdx >= roadmapTopicList.length) {
        // No more topics for this roadmap, remove from rotation
        sortedRoadmaps.splice(roadmapIndex % sortedRoadmaps.length, 1);
        if (sortedRoadmaps.length === 0) break;
        continue;
      }

      const topic = roadmapTopicList[topicIdx];
      const completedTopicIds = getCompletedTopicIds(topics);

      if (!isTopicUnlocked(topic, completedTopicIds, topics)) {
        // Topic locked, try next topic in same roadmap
        topicIndexMap.set(roadmap.id, topicIdx + 1);
        continue;
      }

      const [startTime, endTime] = timeSlots[slotIndex].split('-');
      const session: StudySession = {
        id: `session_${roadmap.id}_${topic.id}_${weekStart.getTime()}_${slotIndex}`,
        roadmapId: roadmap.id,
        topicId: topic.id,
        dayOfWeek: dayIndex,
        startTime,
        endTime,
        duration: preferences.sessionDuration,
        topicTitle: topic.title,
        roadmapTitle: roadmap.title,
        status: 'scheduled',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      daySessions.push(session);
      roadmapsCovered.add(roadmap.id);
      totalMinutes += preferences.sessionDuration;
      slotIndex++;
      topicIndexMap.set(roadmap.id, topicIdx + 1);
      roadmapIndex++;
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
  newEndTime: string
): StudySession[] {
  return sessions.map((s) =>
    s.id === sessionId
      ? {
          ...s,
          dayOfWeek: newDayIndex,
          startTime: newStartTime,
          endTime: newEndTime,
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
): StudySession[] {
  const completed = existingSessions.filter((session) => session.status === 'completed');
  const generatedIds = new Set(generatedSessions.map((session) => session.id));
  const preservedCompleted = completed.filter((session) => generatedIds.has(session.id));
  const generatedWithPreservedStatus = generatedSessions.map((session) =>
    preservedCompleted.find((completedSession) => completedSession.id === session.id)
      ? preservedCompleted.find((completedSession) => completedSession.id === session.id)!
      : session
  );

  const completedOutsideGenerated = completed.filter((session) => !generatedIds.has(session.id));
  return [...generatedWithPreservedStatus, ...completedOutsideGenerated];
}