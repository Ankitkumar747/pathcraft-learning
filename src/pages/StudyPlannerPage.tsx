import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Plus,
  Settings,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Save,
  X,
  Target,
  Sun,
  Moon,
  Star,
  Edit,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import {
  getStudyPlannerData,
  saveStudyPlannerData,
} from '../services/firestoreService';
import { getUserRoadmaps, getAllUserTopics } from '../services/firestoreService';
import type { Roadmap, Topic, StudyPlannerData, StudySession, StudyPlannerPreferences } from '../types/models';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  addMinutes,
  formatDateKey,
  generateWeeklyTimetable,
  getSessionsForDay,
  getStudyPlannerWeek,
  getStudyTimeSlots,
  getWeekStartDate,
  mergeGeneratedSessions,
  normalizeStudyPlannerSessions,
  parseDateKey,
  parseTime,
  rescheduleSession,
  deleteSession,
  updateSessionStatus,
} from '../utils/studyPlanner';

const DAYS = [
  { index: 1, name: 'Monday', short: 'Mon' },
  { index: 2, name: 'Tuesday', short: 'Tue' },
  { index: 3, name: 'Wednesday', short: 'Wed' },
  { index: 4, name: 'Thursday', short: 'Thu' },
  { index: 5, name: 'Friday', short: 'Fri' },
  { index: 6, name: 'Saturday', short: 'Sat' },
  { index: 0, name: 'Sunday', short: 'Sun' },
];

const DEFAULT_PREFERENCES: StudyPlannerPreferences = {
  availableDays: [1, 2, 3, 4, 5],
  studyHoursPerDay: 3,
  preferredTimeSlots: ['09:00-12:00', '14:00-17:00'],
  sessionDuration: 60,
  roadmapPriorities: {},
  breakDuration: 15,
  startDate: formatDateKey(new Date()),
  selectedRoadmaps: [],
  timeSlotStarts: ['09:00', '14:00'],
  timeSlotEnds: ['12:00', '17:00'],
};

function getDefaultPlannerPreferences(roadmaps: Roadmap[]): StudyPlannerPreferences {
  const priorityOrder = [...roadmaps].sort(
    (left, right) => (left.progressPercent ?? 0) - (right.progressPercent ?? 0)
  );
  return {
    ...DEFAULT_PREFERENCES,
    selectedRoadmaps: priorityOrder
      .filter((roadmap) => (roadmap.completedTopics ?? 0) < (roadmap.totalTopics ?? 0))
      .slice(0, 3)
      .map((roadmap) => roadmap.id),
    roadmapPriorities: Object.fromEntries(priorityOrder.map((roadmap, index) => [roadmap.id, index + 1])),
  };
}

function SessionCard({
  session,
  onComplete,
  onReschedule,
  onDelete,
}: {
  session: StudySession;
  onComplete: (id: string) => void;
  onReschedule: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">{session.topicTitle}</p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{session.roadmapTitle}</p>
      </div>
      <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
        <Clock className="h-3.5 w-3.5" />
        <span>{session.startTime}–{session.endTime}</span>
        <span>({session.duration}min)</span>
      </div>
      <div className="flex items-center gap-1">
        {session.status !== 'completed' && (
          <button
            onClick={() => onComplete(session.id)}
            className="rounded-lg p-1.5 text-zinc-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            title="Mark complete"
          >
            <CheckCircle2 className="h-4 w-4" />
          </button>
        )}
        <button
          onClick={() => onReschedule(session.id)}
          className="rounded-lg p-1.5 text-zinc-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
          title="Reschedule"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          onClick={() => onDelete(session.id)}
          className="rounded-lg p-1.5 text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
          title="Delete"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function DayColumn({
  day,
  sessions,
  stats,
  onComplete,
  onReschedule,
  onDelete,
  isToday,
}: {
  day: { index: number; name: string; short: string };
  sessions: StudySession[];
  stats: ReturnType<typeof import('../utils/studyPlanner').getDayStats>;
  onComplete: (id: string) => void;
  onReschedule: (id: string) => void;
  onDelete: (id: string) => void;
  isToday: boolean;
}) {
  return (
    <div className={`flex flex-col min-w-[150px] max-w-[180px] rounded-xl border ${isToday ? 'border-indigo-300 bg-indigo-50/50 dark:border-indigo-800 dark:bg-indigo-950/30' : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'}`}>
      <div className={`flex items-center justify-between p-3 ${isToday ? 'bg-indigo-100/50 dark:bg-indigo-950/30' : ''}`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">{day.short}</p>
          <p className="text-lg font-bold text-zinc-900 dark:text-white">{day.name}</p>
        </div>
        {isToday && <Sun className="h-5 w-5 text-amber-500" />}
      </div>
      <div className="flex items-center justify-between px-3 pb-2 text-xs text-zinc-500 dark:text-zinc-400">
        <span>{stats.totalSessions} sessions</span>
        <span>{stats.totalHours}h</span>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-2">
        {sessions.length === 0 ? (
          <p className="text-center text-sm text-zinc-400 dark:text-zinc-500 py-8">No sessions scheduled</p>
        ) : (
          sessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              onComplete={onComplete}
              onReschedule={onReschedule}
              onDelete={onDelete}
            />
          ))
        )}
      </div>
    </div>
  );
}

function AgendaPanel({
  day,
  sessions,
  onComplete,
  onReschedule,
  onDelete,
}: {
  day: { index: number; name: string; short: string };
  sessions: StudySession[];
  onComplete: (id: string) => void;
  onReschedule: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="flex flex-col h-full rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between p-4 border-b border-zinc-200 dark:border-zinc-800">
        <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">{day.name} Agenda</h3>
        <span className="text-sm text-zinc-500 dark:text-zinc-400">{sessions.length} sessions</span>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-zinc-500 dark:text-zinc-400">
            <Calendar className="h-12 w-12 mb-3 opacity-50" />
            <p className="font-medium">No sessions scheduled</p>
            <p className="text-sm mt-1">Add sessions from the timetable</p>
          </div>
        ) : (
          sessions.map((session) => (
            <div key={session.id} className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{session.startTime}–{session.endTime}</span>
                  <span className="text-zinc-400">|</span>
                  <span>{session.duration}min</span>
                </div>
                <p className="font-medium text-zinc-900 dark:text-white truncate">{session.topicTitle}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{session.roadmapTitle}</p>
              </div>
              <div className="flex items-center gap-1">
                {session.status !== 'completed' && (
                  <button
                    onClick={() => onComplete(session.id)}
                    className="rounded-lg p-2 text-zinc-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    title="Mark complete"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  onClick={() => onReschedule(session.id)}
                  className="rounded-lg p-2 text-zinc-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                  title="Reschedule"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  onClick={() => onDelete(session.id)}
                  className="rounded-lg p-2 text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function StudyPlannerPage() {
  const { user } = useAuth();

  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [plannerData, setPlannerData] = useState<StudyPlannerData | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [editPreferences, setEditPreferences] = useState<StudyPlannerPreferences>(DEFAULT_PREFERENCES);
  const [reschedulingSession, setReschedulingSession] = useState<StudySession | null>(null);
  const [rescheduleDay, setRescheduleDay] = useState<number>(0);
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [timeSlotError, setTimeSlotError] = useState<string | null>(null);

  const weekStart = useMemo(() => {
    const base = getWeekStartDate(new Date());
    base.setDate(base.getDate() + weekOffset * 7);
    return base;
  }, [weekOffset]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const [loadedRoadmaps, loadedTopics, loadedPlanner] = await Promise.all([
          getUserRoadmaps(user.uid),
          getAllUserTopics(user.uid),
          getStudyPlannerData(user.uid),
        ]);
        if (cancelled) return;
        setRoadmaps(loadedRoadmaps);
        setTopics(loadedTopics);
        const defaultPreferences = getDefaultPlannerPreferences(loadedRoadmaps);
        if (loadedPlanner) {
          const savedPreferences = loadedPlanner.preferences ?? DEFAULT_PREFERENCES;
          const savedStarts = savedPreferences.timeSlotStarts ?? [];
          const savedEnds = savedPreferences.timeSlotEnds ?? [];
          const legacyWindows = (savedPreferences.preferredTimeSlots ?? [])
            .map((slot) => slot.split('-', 2) as [string, string])
            .filter(([start, end]) => Boolean(start && end));
          const hasSavedTimeSlots = savedStarts.length > 0 && savedStarts.length === savedEnds.length;
          const timeSlotStarts = hasSavedTimeSlots
            ? savedStarts
            : legacyWindows.length > 0
              ? legacyWindows.map(([start]) => start)
              : defaultPreferences.timeSlotStarts;
          const timeSlotEnds = hasSavedTimeSlots
            ? savedEnds
            : legacyWindows.length > 0
              ? legacyWindows.map(([, end]) => end)
              : defaultPreferences.timeSlotEnds;
          const roadmapIds = new Set(loadedRoadmaps.map((roadmap) => roadmap.id));
          const savedRoadmaps = (savedPreferences.selectedRoadmaps ?? [])
            .filter((roadmapId) => roadmapIds.has(roadmapId));
          const selectedRoadmaps = savedRoadmaps.length > 0
            ? savedRoadmaps
            : defaultPreferences.selectedRoadmaps;
          const normalizedPreferences: StudyPlannerPreferences = {
            ...defaultPreferences,
            ...savedPreferences,
            availableDays: savedPreferences?.availableDays?.length
              ? savedPreferences.availableDays
              : defaultPreferences.availableDays,
            timeSlotStarts,
            timeSlotEnds,
            preferredTimeSlots: timeSlotStarts.map((start, index) => `${start}-${timeSlotEnds[index]}`),
            selectedRoadmaps,
            roadmapPriorities: {
              ...defaultPreferences.roadmapPriorities,
              ...(savedPreferences.roadmapPriorities ?? {}),
            },
          };
          const legacyWeekStartDate = loadedPlanner.weekStartDate
            || savedPreferences.startDate
            || formatDateKey(getWeekStartDate(new Date()));
          const normalizedWeekStartDate = formatDateKey(
            getWeekStartDate(parseDateKey(legacyWeekStartDate))
          );
          const normalizedPlanner: StudyPlannerData = {
            ...loadedPlanner,
            preferences: normalizedPreferences,
            sessions: normalizeStudyPlannerSessions(loadedPlanner.sessions ?? [], normalizedWeekStartDate),
            weekStartDate: normalizedWeekStartDate,
          };
          setPlannerData(normalizedPlanner);
          setEditPreferences(normalizedPreferences);
        } else {
          const now = new Date().toISOString();
          const initialPlanner: StudyPlannerData = {
            userId: user.uid,
            preferences: defaultPreferences,
            sessions: [],
            weekStartDate: formatDateKey(getWeekStartDate(new Date())),
            createdAt: now,
            updatedAt: now,
          };
          setPlannerData(initialPlanner);
          setEditPreferences(defaultPreferences);
        }
      } catch (err) {
        if (!cancelled) setError('Failed to load study planner data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [user?.uid]);

  const preferences = plannerData?.preferences ?? DEFAULT_PREFERENCES;

  const week = useMemo(
    () => plannerData ? getStudyPlannerWeek(plannerData.sessions ?? [], weekStart) : null,
    [plannerData, weekStart]
  );

  const timeSlots = useMemo(() => {
    return getStudyTimeSlots(preferences);
  }, [preferences]);

  const timetableSlots = useMemo(() => {
    const slotsByStart = new Map(timeSlots.map((slot) => [slot.slice(0, 5), slot]));
    Object.values(week?.sessionsByDay ?? {}).flat().forEach((session) => {
      if (!slotsByStart.has(session.startTime)) {
        slotsByStart.set(session.startTime, `${session.startTime}-${session.endTime}`);
      }
    });
    return Array.from(slotsByStart.values())
      .sort((left, right) => left.slice(0, 5).localeCompare(right.slice(0, 5)));
  }, [timeSlots, week]);

  // Helper: Calculate weekly hours
  const calculateWeeklyHours = (prefs: StudyPlannerPreferences): number => {
    let totalMinutes = 0;
    for (let i = 0; i < prefs.timeSlotStarts.length && i < prefs.timeSlotEnds.length; i++) {
      const start = prefs.timeSlotStarts[i];
      const end = prefs.timeSlotEnds[i];
      if (!start || !end) continue;
      const startMin = parseTime(start) * 60;
      const endMin = parseTime(end) * 60;
      const duration = endMin - startMin;
      if (duration > 0) totalMinutes += duration;
    }
    const totalHours = (totalMinutes / 60) * prefs.availableDays.length;
    return Math.round(totalHours * 10) / 10;
  };

  // Helper: Move priority up/down
  const movePriority = (roadmapId: string, direction: 'up' | 'down') => {
    setEditPreferences((prev) => {
      const selected = roadmaps.filter((r) => prev.selectedRoadmaps.includes(r.id));
      const sorted = selected.sort((a, b) => (prev.roadmapPriorities[a.id] ?? 999) - (prev.roadmapPriorities[b.id] ?? 999));
      const idx = sorted.findIndex((r) => r.id === roadmapId);
      if (direction === 'up' && idx > 0) {
        [sorted[idx - 1], sorted[idx]] = [sorted[idx], sorted[idx - 1]];
      } else if (direction === 'down' && idx < sorted.length - 1) {
        [sorted[idx], sorted[idx + 1]] = [sorted[idx + 1], sorted[idx]];
      }
      const newPriorities: Record<string, number> = {};
      sorted.forEach((r, i) => { newPriorities[r.id] = i + 1; });
      return { ...prev, roadmapPriorities: newPriorities };
    });
  };

  // Helper: Validate form (pure function)
  const isValid = (prefs: StudyPlannerPreferences) => {
    const error = validateTimeSlots(prefs);
    return !error &&
      prefs.availableDays.length > 0 &&
      prefs.timeSlotStarts.length > 0 &&
      prefs.timeSlotStarts.every((s, i) => s && prefs.timeSlotEnds[i]) &&
      prefs.selectedRoadmaps.length > 0;
  };

  // Sync validation error to state when preferences change
  useEffect(() => {
    const error = validateTimeSlots(editPreferences);
    setTimeSlotError(error);
  }, [editPreferences]);

  // Validate time slots
  const validateTimeSlots = (prefs: StudyPlannerPreferences): string | null => {
    for (let i = 0; i < prefs.timeSlotStarts.length; i++) {
      const start = prefs.timeSlotStarts[i];
      const end = prefs.timeSlotEnds[i];
      if (!start || !end) return 'All time slots must have both start and end times';
      const startMin = parseTime(start) * 60;
      const endMin = parseTime(end) * 60;
      if (endMin <= startMin) return `Time slot ${i + 1}: end time must be after start time`;
      // Check for overlapping slots
      for (let j = i + 1; j < prefs.timeSlotStarts.length; j++) {
        const start2 = prefs.timeSlotStarts[j];
        const end2 = prefs.timeSlotEnds[j];
        if (!start2 || !end2) continue;
        const start2Min = parseTime(start2) * 60;
        const end2Min = parseTime(end2) * 60;
        if (startMin < end2Min && start2Min < endMin) {
          return `Time slots ${i + 1} and ${j + 1} overlap`;
        }
      }
    }
    return null;
  };

  // Roadmap Selection Row Component
  function RoadmapSelectionRow({
    roadmap,
    isSelected,
    progress,
    onToggle,
    priorityIndex,
    priorityCount,
    onMovePriority,
  }: {
    roadmap: Roadmap;
    isSelected: boolean;
    progress: number;
    onToggle: (checked: boolean) => void;
    priorityIndex?: number;
    priorityCount: number;
    onMovePriority: (direction: 'up' | 'down') => void;
  }) {
    return (
      <div className={`flex items-center gap-3 rounded-lg border p-2 transition-colors ${
        isSelected
          ? 'border-indigo-200 bg-indigo-50/40 dark:border-indigo-900/70 dark:bg-indigo-950/20'
          : 'border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:bg-zinc-900/60'
      }`}>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={(e) => onToggle(e.target.checked)}
          className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
          aria-label={`Include ${roadmap.title}`}
        />
        <button
          type="button"
          className="flex-1 min-w-0 cursor-pointer text-left"
          onClick={() => onToggle(!isSelected)}
        >
          <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">{roadmap.title}</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {roadmap.mode === 'skill' ? 'Skill' : 'Academic'} · {roadmap.progressPercent ?? 0}% complete
          </p>
        </button>
        <div className="hidden h-3 w-14 shrink-0 overflow-hidden rounded-full bg-zinc-200 sm:block dark:bg-zinc-700">
          <div
            className="h-full bg-indigo-600 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
        {isSelected && priorityIndex !== undefined && (
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => onMovePriority('up')}
              disabled={priorityIndex === 0}
              className="rounded-md p-1 text-zinc-500 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-25 disabled:hover:bg-transparent dark:text-zinc-400 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300"
              aria-label={`Move ${roadmap.title} up`}
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onMovePriority('down')}
              disabled={priorityIndex === priorityCount - 1}
              className="rounded-md p-1 text-zinc-500 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-25 disabled:hover:bg-transparent dark:text-zinc-400 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300"
              aria-label={`Move ${roadmap.title} down`}
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const persistPlannerUpdate = async (
    updated: StudyPlannerData,
    failureMessage: string
  ): Promise<boolean> => {
    if (!user) return false;
    setSaving(true);
    setActionError(null);
    try {
      await saveStudyPlannerData(user.uid, updated);
      setPlannerData(updated);
      return true;
    } catch {
      setActionError(failureMessage);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSavePreferences = async () => {
    if (!user || !plannerData || !isValid(editPreferences)) return;
    const updatedPreferences = {
      ...editPreferences,
      preferredTimeSlots: editPreferences.timeSlotStarts.map(
        (start, index) => `${start}-${editPreferences.timeSlotEnds[index]}`
      ),
    };
    const generatedWeek = generateWeeklyTimetable(updatedPreferences, roadmaps, topics, weekStart);
    const generatedSessions = Object.values(generatedWeek.sessionsByDay).flat();
    const sessions = mergeGeneratedSessions(
      plannerData.sessions ?? [],
      generatedSessions,
      weekStart
    );
    const updated: StudyPlannerData = {
      ...plannerData,
      preferences: updatedPreferences,
      sessions,
      weekStartDate: formatDateKey(weekStart),
      updatedAt: new Date().toISOString(),
    };

    if (await persistPlannerUpdate(updated, 'Failed to save preferences and generate the plan.')) {
      setEditPreferences(updatedPreferences);
      setShowPreferences(false);
    }
  };

  const handleGenerateSessions = async () => {
    if (!user || !plannerData) return;
    const generatedWeek = generateWeeklyTimetable(preferences, roadmaps, topics, weekStart);
    const generatedSessions = Object.values(generatedWeek.sessionsByDay).flat();
    const sessions = mergeGeneratedSessions(
      plannerData.sessions ?? [],
      generatedSessions,
      weekStart
    );
    await persistPlannerUpdate(
      {
        ...plannerData,
        sessions,
        weekStartDate: formatDateKey(weekStart),
        updatedAt: new Date().toISOString(),
      },
      'Failed to generate sessions.'
    );
  };

  const handleComplete = async (sessionId: string) => {
    if (!plannerData) return;
    const sessions = updateSessionStatus(plannerData.sessions ?? [], sessionId, 'completed');
    await persistPlannerUpdate(
      { ...plannerData, sessions, updatedAt: new Date().toISOString() },
      'Failed to save session completion.'
    );
  };

  const handleReschedule = (sessionId: string) => {
    if (!week) return;
    const allSessions = Object.values(week.sessionsByDay).flat();
    const session = allSessions.find((s) => s.id === sessionId);
    if (session) {
      setReschedulingSession(session);
      setRescheduleDay(session.dayOfWeek);
      setRescheduleTime(`${session.startTime}-${session.endTime}`);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!plannerData || !user || !reschedulingSession || !rescheduleTime) return;
    const [newStart, newEnd] = rescheduleTime.split('-');
    if (!newStart || !newEnd) return;
    const sessions = rescheduleSession(
      plannerData.sessions ?? [],
      reschedulingSession.id,
      rescheduleDay,
      newStart,
      newEnd,
      weekStart
    );
    if (await persistPlannerUpdate(
      { ...plannerData, sessions, updatedAt: new Date().toISOString() },
      'Failed to save the rescheduled session.'
    )) {
      setReschedulingSession(null);
    }
  };

  const handleDelete = async (sessionId: string) => {
    if (!user || !plannerData) return;
    const sessions = deleteSession(plannerData.sessions ?? [], sessionId);
    if (await persistPlannerUpdate(
      { ...plannerData, sessions, updatedAt: new Date().toISOString() },
      'Failed to delete the session.'
    )) {
      setDeleteTarget(null);
    }
  };

  const todayIndex = new Date().getDay();

  return (
    <DashboardLayout
      breadcrumb="Study Planner"
      primaryAction={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditPreferences(preferences);
              setActionError(null);
              setShowPreferences(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800 sm:text-sm"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>Customize Plan</span>
          </button>
          <button
            type="button"
            onClick={() => void handleGenerateSessions()}
            disabled={saving || !plannerData}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60 sm:text-sm"
          >
            <RotateCcw className={`h-4 w-4 ${saving ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Auto Generate</span>
          </button>
        </div>
      }
    >
      {actionError && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {actionError}
        </div>
      )}
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">{error}</div>
      ) : roadmaps.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <Target className="mx-auto h-12 w-12 text-zinc-400 dark:text-zinc-500" />
          <h2 className="mt-4 text-xl font-semibold text-zinc-900 dark:text-white">No roadmaps yet</h2>
          <p className="mt-2 text-zinc-500 dark:text-zinc-400">Create a roadmap first to start planning your study schedule.</p>
          <Link to="/create-roadmap" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            <Plus className="h-4 w-4" /> Create Roadmap
          </Link>
        </div>
      ) : !week ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <Target className="mx-auto h-12 w-12 text-indigo-500 dark:text-indigo-400" />
          <h2 className="mt-4 text-xl font-semibold text-zinc-900 dark:text-white">Configure your study planner</h2>
          <p className="mt-2 text-zinc-500 dark:text-zinc-400">Open preferences to set available days, time slots, and session duration.</p>
          <button onClick={() => setShowPreferences(true)} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            <Settings className="h-4 w-4" /> Open Preferences
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Week Navigation & Stats */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <button onClick={() => setWeekOffset((o) => o - 1)} className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="text-center">
                <p className="text-lg font-semibold text-zinc-900 dark:text-white">
                  {weekStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} –{' '}
                  {new Date(weekStart.getTime() + 6 * 86400000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {week.totalHours}h across {week.roadmapsCovered.length} roadmap{week.roadmapsCovered.length !== 1 ? 's' : ''}
                </p>
              </div>
              <button onClick={() => setWeekOffset((o) => o + 1)} className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800">
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {weekOffset !== 0 && (
                <button onClick={() => setWeekOffset(0)} className="text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300">
                  This week
                </button>
              )}
              <button onClick={() => void handleGenerateSessions()} disabled={saving || !plannerData} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
                <RotateCcw className="h-3.5 w-3.5" /> Auto Generate
              </button>
            </div>
          </div>

          {/* Weekly Timetable & Agenda */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4 min-h-[600px]">
            {/* Timetable */}
            <div className="lg:col-span-1 min-h-0 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px]">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800">
                      <th className="w-24 sticky left-0 z-10 p-2 text-left text-xs font-semibold uppercase tracking-[0.1em] text-zinc-500 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-sm">Time</th>
                      {DAYS.map((day) => (
                        <th key={day.index} className="w-0 min-w-[100px] p-2 text-center text-xs font-semibold uppercase tracking-[0.1em] text-zinc-500">
                          {day.short}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {timetableSlots.length > 0 ? (
                      timetableSlots.map((slot) => (
                        <tr key={slot} className="border-b border-zinc-100 dark:border-zinc-800">
                          <td className="w-24 sticky left-0 z-10 p-2 text-xs text-zinc-500 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-sm whitespace-nowrap">{slot}</td>
                          {DAYS.map((day) => (
                            <td key={day.index} className="w-0 min-w-[100px] p-1 align-top">
                              {(() => {
                                const sessions = week.sessionsByDay[day.index] ?? [];
                                const slotSessions = sessions.filter((s) => s.startTime === slot.split('-')[0]);
                                return (
                                  <div className="space-y-1">
                                    {slotSessions.map((session) => (
                                      <div
                                        key={session.id}
                                        className={`rounded-lg p-1.5 text-[10px] leading-tight truncate ${session.status === 'completed' ? 'bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800' : 'bg-indigo-50 border border-indigo-200 dark:bg-indigo-950/30 dark:border-indigo-800'}`}
                                        onClick={() => handleReschedule(session.id)}
                                      >
                                        <p className="font-medium text-zinc-900 dark:text-white truncate">{session.topicTitle}</p>
                                        <p className="text-[9px] text-zinc-500 dark:text-zinc-400 truncate">{session.roadmapTitle}</p>
                                      </div>
                                    ))}
                                  </div>
                                );
                              })()}
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-zinc-500 dark:text-zinc-400">
                          No time slots configured
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {timeSlots.length === 0 && (
                <div className="flex flex-col items-center justify-center h-[400px] text-center text-zinc-500 dark:text-zinc-400">
                  <Clock className="h-12 w-12 mb-3 opacity-50" />
                  <p className="font-medium">No time slots configured</p>
                  <p className="text-sm mt-1">Open preferences to add study time slots</p>
                </div>
              )}
            </div>

            {/* Agenda Panel */}
            <div className="lg:col-span-1 min-h-0">
              <AgendaPanel
                day={DAYS.find((d) => d.index === todayIndex) ?? DAYS[0]}
                sessions={getSessionsForDay(week, todayIndex)}
                onComplete={handleComplete}
                onReschedule={handleReschedule}
                onDelete={handleDelete}
              />
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete session?"
        description="This will permanently remove the study session from your planner."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => { if (deleteTarget) void handleDelete(deleteTarget); }}
      />

      {showPreferences && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
            {/* Fixed Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Study Preferences</h2>
              <button onClick={() => setShowPreferences(false)} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Two-column Content */}
            <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:grid lg:grid-cols-2 lg:gap-5">
              {/* Left Column: Study Availability & Session Settings */}
              <div className="w-full space-y-6">
                {/* Available Days */}
                <div>
                  <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-white">Study Days</h3>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {DAYS.map((day) => {
                      const enabled = editPreferences.availableDays.includes(day.index);
                      return (
                        <button
                          key={day.index}
                          type="button"
                          onClick={() => setEditPreferences({
                            ...editPreferences,
                            availableDays: enabled
                              ? editPreferences.availableDays.filter((d) => d !== day.index)
                              : [...editPreferences.availableDays, day.index].sort((a, b) => a - b),
                          })}
                          className={`flex min-h-10 min-w-0 items-center justify-center rounded-[var(--app-control-radius)] border px-1 py-2 text-sm font-medium transition-colors ${
                            enabled
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                              : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {day.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Slots */}
                <div>
                  <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-white">Time Slots</h3>
                  <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">Add study time windows for each selected day</p>
                  <div className="space-y-2">
                    {editPreferences.timeSlotStarts.map((start, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <label className="sr-only">Start time</label>
                        <input
                          type="time"
                          value={editPreferences.timeSlotStarts[idx]}
                          onChange={(e) => {
                            const starts = [...editPreferences.timeSlotStarts];
                            starts[idx] = e.target.value;
                            setEditPreferences({ ...editPreferences, timeSlotStarts: starts });
                          }}
                          className="flex-1 min-h-9 rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        />
                        <span className="text-zinc-400">–</span>
                        <label className="sr-only">End time</label>
                        <input
                          type="time"
                          value={editPreferences.timeSlotEnds[idx]}
                          onChange={(e) => {
                            const ends = [...editPreferences.timeSlotEnds];
                            ends[idx] = e.target.value;
                            setEditPreferences({ ...editPreferences, timeSlotEnds: ends });
                          }}
                          className="flex-1 min-h-9 rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const starts = editPreferences.timeSlotStarts.filter((_, i) => i !== idx);
                            const ends = editPreferences.timeSlotEnds.filter((_, i) => i !== idx);
                            setEditPreferences({ ...editPreferences, timeSlotStarts: starts, timeSlotEnds: ends });
                          }}
                          disabled={editPreferences.timeSlotStarts.length <= 1}
                          className="p-2 text-zinc-500 hover:text-red-600 hover:bg-red-50 rounded-[var(--app-control-radius)] disabled:opacity-50 disabled:hover:bg-transparent"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setEditPreferences({
                        ...editPreferences,
                        timeSlotStarts: [...editPreferences.timeSlotStarts, ''],
                        timeSlotEnds: [...editPreferences.timeSlotEnds, ''],
                      })}
                      className="w-full text-sm font-medium text-indigo-700 hover:text-indigo-800 py-2"
                    >
                      + Add time slot
                    </button>
                    {timeSlotError && (
                      <p className="text-xs text-red-600 dark:text-red-400">{timeSlotError}</p>
                    )}
                  </div>
                </div>

                {/* Session Duration & Break Duration */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block mb-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">Session Duration (minutes)</label>
                    <select
                      value={editPreferences.sessionDuration}
                      onChange={(e) => setEditPreferences({ ...editPreferences, sessionDuration: Number(e.target.value) })}
                      className="w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    >
                      {[30, 45, 60, 90, 120].map((d) => <option key={d} value={d}>{d} min</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">Break Duration (minutes)</label>
                    <select
                      value={editPreferences.breakDuration}
                      onChange={(e) => setEditPreferences({ ...editPreferences, breakDuration: Number(e.target.value) })}
                      className="w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    >
                      {[5, 10, 15, 20, 30].map((d) => <option key={d} value={d}>{d} min</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {/* Right Column: Roadmap Selection & Priority */}
              <div className="mt-6 w-full min-h-0 border-t border-zinc-200 pt-6 dark:border-zinc-800 lg:mt-0 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                <div className="flex min-h-0 flex-col">
                  <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-white">Roadmaps to Include</h3>
                  <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">Select roadmaps and use the arrows on selected rows to change global priority.</p>
                  <div className="min-h-0 space-y-2 overflow-y-auto pr-1 lg:max-h-[calc(100vh-18rem)]">
                    {(() => {
                      const skillRoadmaps = roadmaps.filter((r) => r.mode === 'skill');
                      const academicRoadmaps = roadmaps.filter((r) => r.mode === 'academic');
                      const selected = new Set(editPreferences.selectedRoadmaps);
                      const selectedInPriorityOrder = roadmaps
                        .filter((roadmap) => selected.has(roadmap.id))
                        .sort((a, b) => (editPreferences.roadmapPriorities[a.id] ?? 999) - (editPreferences.roadmapPriorities[b.id] ?? 999));
                      const priorityCount = selectedInPriorityOrder.length;

                      return (
                        <>
                          {skillRoadmaps.length > 0 && (
                            <>
                              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400 mb-2">Skill Roadmaps</p>
                              {skillRoadmaps.map((roadmap) => (
                                <RoadmapSelectionRow
                                  key={roadmap.id}
                                  roadmap={roadmap}
                                  isSelected={selected.has(roadmap.id)}
                                  progress={roadmap.progressPercent ?? 0}
                                  priorityIndex={selectedInPriorityOrder.findIndex((item) => item.id === roadmap.id)}
                                  priorityCount={priorityCount}
                                  onMovePriority={(direction) => movePriority(roadmap.id, direction)}
                                  onToggle={(checked) => setEditPreferences({
                                    ...editPreferences,
                                    selectedRoadmaps: checked
                                      ? [...editPreferences.selectedRoadmaps, roadmap.id]
                                      : editPreferences.selectedRoadmaps.filter((id) => id !== roadmap.id),
                                    roadmapPriorities: checked
                                      ? {
                                          ...editPreferences.roadmapPriorities,
                                          [roadmap.id]: editPreferences.roadmapPriorities[roadmap.id] ?? priorityCount + 1,
                                        }
                                      : Object.fromEntries(
                                          Object.entries(editPreferences.roadmapPriorities).filter(([id]) => id !== roadmap.id)
                                        ),
                                  })}
                                />
                              ))}
                            </>
                          )}
                          {academicRoadmaps.length > 0 && (
                            <>
                              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400 mt-4 mb-2">Academic Roadmaps</p>
                              {academicRoadmaps.map((roadmap) => (
                                <RoadmapSelectionRow
                                  key={roadmap.id}
                                  roadmap={roadmap}
                                  isSelected={selected.has(roadmap.id)}
                                  progress={roadmap.progressPercent ?? 0}
                                  priorityIndex={selectedInPriorityOrder.findIndex((item) => item.id === roadmap.id)}
                                  priorityCount={priorityCount}
                                  onMovePriority={(direction) => movePriority(roadmap.id, direction)}
                                  onToggle={(checked) => setEditPreferences({
                                    ...editPreferences,
                                    selectedRoadmaps: checked
                                      ? [...editPreferences.selectedRoadmaps, roadmap.id]
                                      : editPreferences.selectedRoadmaps.filter((id) => id !== roadmap.id),
                                    roadmapPriorities: checked
                                      ? {
                                          ...editPreferences.roadmapPriorities,
                                          [roadmap.id]: editPreferences.roadmapPriorities[roadmap.id] ?? priorityCount + 1,
                                        }
                                      : Object.fromEntries(
                                          Object.entries(editPreferences.roadmapPriorities).filter(([id]) => id !== roadmap.id)
                                        ),
                                  })}
                                />
                              ))}
                            </>
                          )}
                          {roadmaps.length === 0 && (
                            <p className="text-sm text-zinc-500 dark:text-zinc-400 text-center py-4">No roadmaps available</p>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>

              </div>
            </div>

          {/* Fixed Footer */}
          <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-zinc-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-zinc-600 sm:justify-start dark:text-zinc-400">
              <span className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                <span>{editPreferences.availableDays.length} day{editPreferences.availableDays.length !== 1 ? 's' : ''}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5" />
                <span>{editPreferences.selectedRoadmaps.length} roadmap{editPreferences.selectedRoadmaps.length !== 1 ? 's' : ''}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                <span>{calculateWeeklyHours(editPreferences)}h/week</span>
              </span>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button onClick={() => setShowPreferences(false)} className="flex-1 rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 sm:flex-none dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
                Cancel
              </button>
              <button onClick={handleSavePreferences} disabled={saving || !isValid(editPreferences)} className="inline-flex flex-1 items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 sm:flex-none">
                <Save className="mr-1.5 h-4 w-4" /> Generate Plan
              </button>
            </div>
          </div>
        </div>
        </div>
      )}

      {reschedulingSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-zinc-950 shadow-2xl p-6">
            <h3 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-white">Reschedule Session</h3>
            <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">{reschedulingSession.topicTitle}</p>
            <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">{reschedulingSession.roadmapTitle} · {reschedulingSession.startTime}–{reschedulingSession.endTime}</p>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block mb-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">Day</label>
                <select
                  value={rescheduleDay}
                  onChange={(e) => setRescheduleDay(Number(e.target.value))}
                  className="w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {DAYS.map((d) => <option key={d.index} value={d.index}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block mb-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">Start Time</label>
                <input
                  type="time"
                  value={rescheduleTime.split('-')[0]}
                  onChange={(e) => setRescheduleTime(`${e.target.value}-${addMinutes(e.target.value, reschedulingSession.duration)}`)}
                  className="w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => { setReschedulingSession(null); setRescheduleTime(''); }} className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">Cancel</button>
              <button onClick={() => void handleConfirmReschedule()} disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">Save</button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}