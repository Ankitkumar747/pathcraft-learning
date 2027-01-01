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
import { CountUpValue } from '../components/spatial/CountUpValue';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  addMinutes,
  formatDateKey,
  generateWeeklyTimetable,
  getDayStats,
  getStudyPlannerWeek,
  getWeekDates,
  getSessionsForDate,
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
  availableDays: [1, 2, 3, 4, 5, 6, 0],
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

const ROADMAP_COLORS = [
  {
    border: 'border-blue-200 dark:border-blue-800',
    accent: 'border-l-blue-500',
    background: 'bg-blue-50/60 hover:bg-blue-50 dark:bg-blue-950/30 dark:hover:bg-blue-950/50',
    label: 'text-blue-700 dark:text-blue-300',
  },
  {
    border: 'border-emerald-200 dark:border-emerald-800',
    accent: 'border-l-emerald-500',
    background: 'bg-emerald-50/60 hover:bg-emerald-50 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50',
    label: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    border: 'border-violet-200 dark:border-violet-800',
    accent: 'border-l-violet-500',
    background: 'bg-violet-50/60 hover:bg-violet-50 dark:bg-violet-950/30 dark:hover:bg-violet-950/50',
    label: 'text-violet-700 dark:text-violet-300',
  },
  {
    border: 'border-amber-200 dark:border-amber-800',
    accent: 'border-l-amber-500',
    background: 'bg-amber-50/60 hover:bg-amber-50 dark:bg-amber-950/30 dark:hover:bg-amber-950/50',
    label: 'text-amber-700 dark:text-amber-300',
  },
  {
    border: 'border-rose-200 dark:border-rose-800',
    accent: 'border-l-rose-500',
    background: 'bg-rose-50/60 hover:bg-rose-50 dark:bg-rose-950/30 dark:hover:bg-rose-950/50',
    label: 'text-rose-700 dark:text-rose-300',
  },
  {
    border: 'border-cyan-200 dark:border-cyan-800',
    accent: 'border-l-cyan-500',
    background: 'bg-cyan-50/60 hover:bg-cyan-50 dark:bg-cyan-950/30 dark:hover:bg-cyan-950/50',
    label: 'text-cyan-700 dark:text-cyan-300',
  },
  {
    border: 'border-fuchsia-200 dark:border-fuchsia-800',
    accent: 'border-l-fuchsia-500',
    background: 'bg-fuchsia-50/60 hover:bg-fuchsia-50 dark:bg-fuchsia-950/30 dark:hover:bg-fuchsia-950/50',
    label: 'text-fuchsia-700 dark:text-fuchsia-300',
  },
];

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
  roadmapColor,
  onSelect,
  recentlyCompleted,
}: {
  session: StudySession;
  roadmapColor: (typeof ROADMAP_COLORS)[number];
  onSelect: (session: StudySession) => void;
  recentlyCompleted: boolean;
}) {
  const statusLabel = session.status === 'completed'
    ? 'Completed'
    : session.status === 'in-progress'
      ? 'In progress'
      : session.status === 'skipped'
        ? 'Skipped'
        : 'Scheduled';

  return (
    <button
      type="button"
      onClick={() => onSelect(session)}
      data-spatial-card="panel"
      aria-label={`View ${session.topicTitle} session details`}
      className={`w-full min-w-0 rounded-lg border border-l-4 p-2 text-left transition duration-150 hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${roadmapColor.border} ${roadmapColor.accent} ${roadmapColor.background}`}
    >
      <div className="flex min-w-0 items-center justify-between gap-1 text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
        <span className="truncate">{session.startTime}–{session.endTime}</span>
        <span className="shrink-0 text-zinc-500 dark:text-zinc-400">{session.duration}m</span>
      </div>
      <p className="mt-1 truncate text-xs font-semibold leading-4 text-zinc-900 dark:text-white">{session.topicTitle}</p>
      <p className={`mt-0.5 truncate text-[10px] leading-4 ${roadmapColor.label}`}>{session.roadmapTitle}</p>
      <span className={`mt-1 inline-flex items-center gap-1 rounded-full bg-white/70 px-1.5 py-0.5 text-[9px] font-medium dark:bg-black/20 ${session.status === 'completed' ? 'text-emerald-700 dark:text-emerald-300' : 'text-zinc-600 dark:text-zinc-300'}`}>
        {session.status === 'completed' && (
          <CheckCircle2
            className={`h-3 w-3 ${recentlyCompleted ? 'study-planner-session-check' : ''}`}
            aria-hidden="true"
          />
        )}
        {statusLabel}
      </span>
    </button>
  );
}

function DayColumn({
  day,
  date,
  sessions,
  stats,
  isToday,
  isRestDay,
  roadmapColorById,
  onSelectSession,
  recentlyCompletedSessionId,
}: {
  day: { index: number; name: string; short: string };
  date: Date;
  sessions: StudySession[];
  stats: ReturnType<typeof import('../utils/studyPlanner').getDayStats>;
  isToday: boolean;
  isRestDay: boolean;
  roadmapColorById: Map<string, (typeof ROADMAP_COLORS)[number]>;
  onSelectSession: (session: StudySession) => void;
  recentlyCompletedSessionId: string | null;
}) {
  return (
    <section
      data-spatial-card="panel"
      className={`planner-day-column flex min-w-0 flex-col rounded-xl border ${isToday ? 'border-indigo-300 bg-indigo-50/50 ring-1 ring-indigo-200 dark:border-indigo-800 dark:bg-indigo-950/20 dark:ring-indigo-900' : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'}`}
      style={{ animationDelay: `${day.index * 24}ms` }}
    >
      <header className={`flex min-h-[4.25rem] flex-col justify-center border-b px-2 py-2 ${isToday ? 'border-indigo-200 bg-indigo-100/50 dark:border-indigo-900 dark:bg-indigo-950/30' : 'border-zinc-100 dark:border-zinc-800'}`}>
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-bold uppercase tracking-wide text-zinc-800 dark:text-zinc-100">{day.short}</span>
          {isToday && <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[9px] font-semibold text-white">Today</span>}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-1">
          <span className={`text-xs ${isToday ? 'font-semibold text-indigo-700 dark:text-indigo-300' : 'text-zinc-500 dark:text-zinc-400'}`}>
            {date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </span>
          <span className="text-[9px] text-zinc-400 dark:text-zinc-500">{stats.totalSessions} sess.</span>
        </div>
      </header>
      <div className="flex min-h-[8rem] flex-1 flex-col gap-1.5 p-1.5">
        {sessions.length > 0 ? (
          sessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              roadmapColor={roadmapColorById.get(session.roadmapId) ?? ROADMAP_COLORS[0]}
              onSelect={onSelectSession}
              recentlyCompleted={recentlyCompletedSessionId === session.id}
            />
          ))
        ) : isRestDay ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-lg bg-zinc-50/80 px-1 py-4 text-center dark:bg-zinc-800/40">
            <Moon className="h-4 w-4 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
            <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">Rest day</span>
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center px-1 py-4 text-center text-[10px] text-zinc-400 dark:text-zinc-500">
            No sessions
          </div>
        )}
      </div>
    </section>
  );
}

export function StudyPlannerPage() {
  const { user } = useAuth();
  const todayIndex = new Date().getDay();

  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [plannerData, setPlannerData] = useState<StudyPlannerData | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [editPreferences, setEditPreferences] = useState<StudyPlannerPreferences>(DEFAULT_PREFERENCES);
  const [selectedSession, setSelectedSession] = useState<StudySession | null>(null);
  const [recentlyCompletedSessionId, setRecentlyCompletedSessionId] = useState<string | null>(null);
  const [selectedMobileDay, setSelectedMobileDay] = useState(todayIndex);
  const [reschedulingSession, setReschedulingSession] = useState<StudySession | null>(null);
  const [rescheduleDay, setRescheduleDay] = useState<number>(0);
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [timeSlotError, setTimeSlotError] = useState<string | null>(null);

  useEffect(() => {
    if (!recentlyCompletedSessionId) return;
    const timeoutId = window.setTimeout(() => setRecentlyCompletedSessionId(null), 1200);
    return () => window.clearTimeout(timeoutId);
  }, [recentlyCompletedSessionId]);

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

  const weekSessions = useMemo(
    () => Object.values(week?.sessionsByDay ?? {}).flat(),
    [week]
  );
  const completedSessions = weekSessions.filter((session) => session.status === 'completed').length;
  const weekDays = useMemo(() => {
    const dates = getWeekDates(weekStart);
    const todayKey = formatDateKey(new Date());
    return DAYS.map((day, index) => {
      const date = dates[index];
      return {
        ...day,
        date,
        isToday: formatDateKey(date) === todayKey,
        sessions: getSessionsForDate(plannerData?.sessions ?? [], date),
      };
    });
  }, [plannerData?.sessions, weekStart]);
  const roadmapColorById = useMemo(
    () => new Map(roadmaps.map((roadmap, index) => [roadmap.id, ROADMAP_COLORS[index % ROADMAP_COLORS.length]])),
    [roadmaps]
  );
  const nextSession = useMemo(() => {
    const now = Date.now();
    return (plannerData?.sessions ?? [])
      .filter((session) => session.date && session.status !== 'completed' && session.status !== 'skipped')
      .map((session) => ({
        session,
        startsAt: new Date(`${session.date}T${session.startTime}:00`).getTime(),
      }))
      .filter(({ startsAt }) => Number.isFinite(startsAt) && startsAt >= now)
      .sort((left, right) => left.startsAt - right.startsAt)[0]?.session ?? null;
  }, [plannerData?.sessions]);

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
            className="progress-fill h-full bg-indigo-600"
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
    if (await persistPlannerUpdate(
      { ...plannerData, sessions, updatedAt: new Date().toISOString() },
      'Failed to save session completion.'
    )) {
      setRecentlyCompletedSessionId(sessionId);
    }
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

  return (
    <DashboardLayout
      breadcrumb="Study Planner"
      fullHeightContent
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
            className="spatial-magnetic inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60 sm:text-sm"
          >
            <RotateCcw className={`h-4 w-4 ${saving ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Auto Generate</span>
          </button>
        </div>
      }
    >
      <div className="study-planner-page flex h-full min-h-0 min-w-0 flex-col gap-3 overflow-y-auto p-3 sm:p-4 md:overflow-hidden">
      {actionError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {actionError}
        </div>
      )}
      {loading ? (
        <div className="flex-none overflow-y-visible overscroll-contain md:min-h-0 md:flex-1 md:overflow-y-auto">
          <LoadingSkeleton rows={5} />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">{error}</div>
      ) : roadmaps.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <Target className="mx-auto h-12 w-12 text-zinc-400 dark:text-zinc-500" />
          <h2 className="mt-4 text-xl font-semibold text-zinc-900 dark:text-white">No roadmaps yet</h2>
          <p className="mt-2 text-zinc-500 dark:text-zinc-400">Create a roadmap first to start planning your study schedule.</p>
          <Link to="/create-roadmap" className="spatial-magnetic mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            <Plus className="h-4 w-4" /> Create Roadmap
          </Link>
        </div>
      ) : !week ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <Target className="mx-auto h-12 w-12 text-indigo-500 dark:text-indigo-400" />
          <h2 className="mt-4 text-xl font-semibold text-zinc-900 dark:text-white">Configure your study planner</h2>
          <p className="mt-2 text-zinc-500 dark:text-zinc-400">Open preferences to set available days, time slots, and session duration.</p>
          <button onClick={() => setShowPreferences(true)} className="spatial-magnetic mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            <Settings className="h-4 w-4" /> Open Preferences
          </button>
        </div>
      ) : (
        <div className="flex min-w-0 flex-none flex-col gap-3 md:min-h-0 md:flex-1">
          <section data-motion-group="" className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="Weekly study summary">
            {[
              { label: 'Study Time', value: `${week.totalHours}h`, detail: 'planned this week', Icon: Clock, iconStyle: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300' },
              { label: 'Roadmaps', value: week.roadmapsCovered.length, detail: 'in this plan', Icon: Target, iconStyle: 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300' },
              { label: 'Total Sessions', value: weekSessions.length, detail: 'scheduled this week', Icon: Calendar, iconStyle: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300' },
              { label: 'Completed Sessions', value: completedSessions, detail: 'finished this week', Icon: CheckCircle2, iconStyle: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300' },
            ].map(({ label, value, detail, Icon, iconStyle }) => (
              <article key={label} data-spatial-card="tilt" className="flex min-w-0 items-center gap-2.5 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900 sm:gap-3 sm:p-4">
                <span data-motion-icon="" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconStyle}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-medium text-zinc-500 dark:text-zinc-400 sm:text-xs">{label}</p>
                  <p className="text-lg font-bold leading-6 text-zinc-950 dark:text-white sm:text-xl"><CountUpValue value={String(value)} /></p>
                  <p className="hidden truncate text-[10px] text-zinc-400 sm:block dark:text-zinc-500">{detail}</p>
                </div>
              </article>
            ))}
          </section>

          <section data-spatial-card="panel" className="flex min-w-0 flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900 sm:flex-row sm:items-center sm:justify-between" aria-label="Week navigation">
            <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-start">
              <button
                type="button"
                onClick={() => setWeekOffset((offset) => offset - 1)}
                aria-label="Previous week"
                className="shrink-0 rounded-lg p-2 text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="min-w-0 text-center">
                <p className="truncate text-sm font-semibold text-zinc-900 dark:text-white sm:text-base">
                  {weekDays[0].date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} –{' '}
                  {weekDays[6].date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {weekOffset === 0 ? 'This week' : `${week.roadmapsCovered.length} roadmap${week.roadmapsCovered.length === 1 ? '' : 's'}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWeekOffset((offset) => offset + 1)}
                aria-label="Next week"
                className="shrink-0 rounded-lg p-2 text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setWeekOffset(0);
                setSelectedMobileDay(todayIndex);
              }}
              aria-current={weekOffset === 0 ? 'date' : undefined}
              className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors sm:self-auto ${
                weekOffset === 0
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300'
                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Today
            </button>
          </section>

          <div className="planner-calendar-scroll flex-none overflow-y-visible overscroll-contain md:min-h-0 md:flex-1 md:overflow-y-auto">
          <div className="grid grid-cols-7 gap-1.5 md:hidden" role="tablist" aria-label="Select day">
            {weekDays.map((day) => (
              <button
                key={day.index}
                type="button"
                role="tab"
                aria-selected={selectedMobileDay === day.index}
                onClick={() => setSelectedMobileDay(day.index)}
                className={`flex min-w-0 flex-col items-center rounded-lg border px-0.5 py-2 transition-colors ${
                  selectedMobileDay === day.index
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : day.isToday
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300'
                      : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                }`}
              >
                <span className="text-[9px] font-semibold uppercase">{day.short}</span>
                <span className="mt-0.5 text-xs font-bold">{day.date.getDate()}</span>
              </button>
            ))}
          </div>

          <div className="md:hidden">
            {weekDays.filter((day) => day.index === selectedMobileDay).map((day) => (
              <DayColumn
                key={day.index}
                day={day}
                date={day.date}
                sessions={day.sessions}
                stats={getDayStats(day.sessions, preferences)}
                isToday={day.isToday}
                isRestDay={!preferences.availableDays.includes(day.index)}
                roadmapColorById={roadmapColorById}
                onSelectSession={setSelectedSession}
                recentlyCompletedSessionId={recentlyCompletedSessionId}
              />
            ))}
          </div>

          <div className="hidden gap-2 md:grid md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {weekDays.map((day) => (
              <DayColumn
                key={day.index}
                day={day}
                date={day.date}
                sessions={day.sessions}
                stats={getDayStats(day.sessions, preferences)}
                isToday={day.isToday}
                isRestDay={!preferences.availableDays.includes(day.index)}
                roadmapColorById={roadmapColorById}
                onSelectSession={setSelectedSession}
                recentlyCompletedSessionId={recentlyCompletedSessionId}
              />
            ))}
          </div>
          </div>

          <section data-spatial-card="panel" className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900" aria-labelledby="next-session-heading">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 id="next-session-heading" className="text-sm font-semibold text-zinc-900 dark:text-white">Next Study Session</h2>
            </div>
            {nextSession ? (
              <div className={`mt-3 flex min-w-0 flex-col gap-2 border-l-4 pl-3 sm:flex-row sm:items-center sm:justify-between ${roadmapColorById.get(nextSession.roadmapId)?.accent ?? 'border-l-indigo-500'}`}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-900 dark:text-white">{nextSession.topicTitle}</p>
                  <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {nextSession.roadmapTitle} · {nextSession.date ? parseDateKey(nextSession.date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) : ''} · {nextSession.startTime}–{nextSession.endTime} · {nextSession.duration} min
                  </p>
                </div>
                <span className={`shrink-0 text-xs font-medium ${roadmapColorById.get(nextSession.roadmapId)?.label ?? 'text-indigo-700 dark:text-indigo-300'}`}>
                  {nextSession.status === 'in-progress' ? 'In progress' : 'Upcoming'}
                </span>
              </div>
            ) : (
              <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">No upcoming sessions are scheduled.</p>
            )}
          </section>
        </div>
      )}

      </div>

      {selectedSession && (
        <div
          className="study-planner-session-backdrop fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4"
          onClick={() => setSelectedSession(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-details-heading"
            className="study-planner-session-dialog w-full max-w-md rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="session-details-heading" className="text-lg font-semibold text-zinc-950 dark:text-white">{selectedSession.topicTitle}</h2>
                <p className={`mt-1 truncate text-sm ${roadmapColorById.get(selectedSession.roadmapId)?.label ?? 'text-zinc-500 dark:text-zinc-400'}`}>
                  {selectedSession.roadmapTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                aria-label="Close session details"
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-900">
              <div>
                <dt className="text-xs text-zinc-500 dark:text-zinc-400">Date</dt>
                <dd className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-200">
                  {selectedSession.date ? parseDateKey(selectedSession.date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) : 'Not set'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500 dark:text-zinc-400">Time</dt>
                <dd className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-200">{selectedSession.startTime}–{selectedSession.endTime}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500 dark:text-zinc-400">Duration</dt>
                <dd className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-200">{selectedSession.duration} minutes</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500 dark:text-zinc-400">Status</dt>
                <dd className="mt-0.5 font-medium capitalize text-zinc-800 dark:text-zinc-200">{selectedSession.status.replace('-', ' ')}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {selectedSession.status !== 'completed' && (
                <button
                  type="button"
                  onClick={() => {
                    const sessionId = selectedSession.id;
                    setSelectedSession(null);
                    void handleComplete(sessionId);
                  }}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark complete
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const sessionId = selectedSession.id;
                  setSelectedSession(null);
                  handleReschedule(sessionId);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reschedule
              </button>
              <button
                type="button"
                onClick={() => {
                  const sessionId = selectedSession.id;
                  setSelectedSession(null);
                  setDeleteTarget(sessionId);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          </section>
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
        <div className="motion-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="motion-dialog flex max-h-[calc(100dvh-2rem)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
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
                  <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">
                    All days are included by default. Turn off any day to make it a weekly leave day.
                  </p>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {DAYS.map((day) => {
                      const enabled = editPreferences.availableDays.includes(day.index);
                      return (
                        <button
                          key={day.index}
                          type="button"
                          aria-pressed={enabled}
                          aria-label={`${day.name}: ${enabled ? 'study day' : 'weekly leave day'}`}
                          onClick={() => setEditPreferences({
                            ...editPreferences,
                            availableDays: enabled
                              ? editPreferences.availableDays.filter((d) => d !== day.index)
                              : [...editPreferences.availableDays, day.index].sort((a, b) => a - b),
                          })}
                          className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-[var(--app-control-radius)] border px-1 py-1 text-xs font-medium transition-colors ${
                            enabled
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                              : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800'
                          }`}
                        >
                          <span>{day.short}</span>
                          <span className="text-[9px] opacity-75">{enabled ? 'Study' : 'Leave'}</span>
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
                  <div className="min-h-0 space-y-2 overflow-y-auto pr-1 lg:max-h-[calc(100dvh-18rem)]">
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
              <button onClick={handleSavePreferences} disabled={saving || !isValid(editPreferences)} className="spatial-magnetic inline-flex flex-1 items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 sm:flex-none">
                <Save className="mr-1.5 h-4 w-4" /> Generate Plan
              </button>
            </div>
          </div>
        </div>
        </div>
      )}

      {reschedulingSession && (
        <div className="motion-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="motion-dialog w-full max-w-md rounded-xl bg-white dark:bg-zinc-950 shadow-2xl p-6">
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
              <button onClick={() => void handleConfirmReschedule()} disabled={saving} className="spatial-magnetic rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">Save</button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}