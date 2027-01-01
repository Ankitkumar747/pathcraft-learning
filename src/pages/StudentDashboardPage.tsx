import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownUp,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  LayoutGrid,
  List,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import {
  deleteRoadmapCascade,
  getAllUserSubtopics,
  getAllUserTopics,
  getStudyPlannerData,
  getUserAttempts,
  getUserRoadmaps,
  standardizeExistingUserRoadmaps,
} from '../services/firestoreService';
import type { AssessmentAttempt, Roadmap, StudySession, Subtopic, Topic } from '../types/models';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { RoadmapLibraryCard } from '../components/RoadmapLibraryCard';
import { formatFriendlyError } from '../utils/errorFormat';
import {
  getAvailableLearningTopic,
  getRoadmapActivityTimes,
  getRoadmapLearningStatus,
  getRoadmapMetadata,
  getTimestampMillis,
  selectContinueRoadmap,
  sortRoadmaps,
  sortRoadmapsByRecentActivity,
  type RoadmapSortOption,
} from '../utils/roadmapLibrary';
import {
  formatDateKey,
  getSessionsForDate,
  getWeekStartDate,
  normalizeStudyPlannerSessions,
} from '../utils/studyPlanner';

type InsightTab = 'revision' | 'quiz' | 'topics';

const insightTabs: { id: InsightTab; label: string }[] = [
  { id: 'revision', label: 'Revision' },
  { id: 'quiz', label: 'Quiz History' },
  { id: 'topics', label: 'Topics' },
];

const roadmapSortOptions: { value: RoadmapSortOption; label: string }[] = [
  { value: 'recent', label: 'Recently studied' },
  { value: 'newest', label: 'Newest created' },
  { value: 'oldest', label: 'Oldest created' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'progress-high', label: 'Progress: highest first' },
  { value: 'progress-low', label: 'Progress: lowest first' },
];

function isRoadmapSortOption(value: string | null): value is RoadmapSortOption {
  return roadmapSortOptions.some((option) => option.value === value);
}

function getStoredRoadmapDisplay(): 'grid' | 'list' {
  try {
    return window.localStorage.getItem('pathcraft-roadmap-display') === 'list' ? 'list' : 'grid';
  } catch (error) {
    console.warn('Unable to read the saved roadmap display preference:', error);
    return 'grid';
  }
}

function getAttemptDate(value: unknown): Date | null {
  const timestamp = getTimestampMillis(value);
  return timestamp > 0 ? new Date(timestamp) : null;
}

function formatAttemptDate(value: unknown): string | null {
  const date = getAttemptDate(value);
  return date
    ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : null;
}

function CountUpValue({ value }: { value: string }) {
  const [displayValue, setDisplayValue] = useState(() => value.replace(/\d+/g, '0'));
  const displayValueRef = useRef(displayValue);

  useEffect(() => {
    const numbers = value.match(/\d+/g);
    if (!numbers || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      displayValueRef.current = value;
      setDisplayValue(value);
      return;
    }

    const targets = numbers.map(Number);
    const starts = (displayValueRef.current.match(/\d+/g) || []).map(Number);
    const startTime = performance.now();
    let frame = 0;
    const duration = 850;

    const update = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const easedProgress = 1 - (1 - progress) ** 3;
      let numberIndex = 0;
      const nextValue = value.replace(/\d+/g, () => {
        const index = numberIndex++;
        const start = starts[index] ?? 0;
        return String(Math.round(start + (targets[index] - start) * easedProgress));
      });
      displayValueRef.current = nextValue;
      setDisplayValue(nextValue);
      if (progress < 1) frame = requestAnimationFrame(update);
    };

    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{displayValue}</>;
}

function RecentRoadmapItem({
  roadmap,
  topics,
}: {
  roadmap: Roadmap;
  topics: Topic[];
}) {
  const progress = Math.max(0, Math.min(100, roadmap.progressPercent || 0));
  const returnTo = '/dashboard';

  return (
    <article className="min-w-0 border-b border-zinc-100 py-2 last:border-0 dark:border-zinc-800">
      <div className="min-w-0">
        <Link
          to={`/roadmaps/${roadmap.id}`}
          state={{ from: returnTo }}
          className="block whitespace-normal break-words text-xs font-semibold leading-4 text-zinc-900 hover:text-blue-700 dark:text-zinc-100 dark:hover:text-blue-300"
        >
          {roadmap.title}
        </Link>
        <p className="mt-0.5 text-[10px] leading-[14px] text-zinc-500 dark:text-zinc-400">
          {getRoadmapMetadata(roadmap, topics)}
        </p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div
          className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
          role="progressbar"
          aria-label={`${roadmap.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className="progress-fill h-full rounded-full bg-blue-600 dark:bg-blue-500" style={{ width: `${progress}%` }} />
        </div>
        <span className="shrink-0 text-xs tabular-nums text-zinc-500 dark:text-zinc-400">{progress}%</span>
        <Link
          to={`/roadmaps/${roadmap.id}`}
          state={{ from: returnTo }}
          className="inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-950/50"
        >
          Open
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function RoadmapCategorySection({
  mode,
  roadmaps,
  topics,
  totalCount,
  className = '',
}: {
  mode: Roadmap['mode'];
  roadmaps: Roadmap[];
  topics: Topic[];
  totalCount: number;
  className?: string;
}) {
  const isAcademic = mode === 'academic';
  const Icon = isAcademic ? GraduationCap : Compass;
  const title = isAcademic ? 'Academic Roadmaps' : 'Skill Roadmaps';
  const createPath = isAcademic ? '/create-roadmap/syllabus' : '/create-roadmap/skill';

  return (
    <section className={`flex min-h-0 min-w-0 flex-col gap-2 ${className}`}>
      <header className="flex shrink-0 items-center gap-2">
        <span
          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
            isAcademic
              ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300'
              : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
          }`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <h3 className="min-w-0 flex-1 text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">
          {title}
        </h3>
        <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">{totalCount}</span>
      </header>
      <div className="dashboard-scroll-area flex min-h-0 min-w-0 flex-1 flex-col gap-1.5 overflow-y-auto pb-1 pr-1">
        {roadmaps.length === 0 ? (
          <div className="flex flex-1 flex-col items-start justify-center gap-2 rounded-lg border border-dashed border-zinc-200 px-3 py-3 dark:border-zinc-800">
            <p className="text-xs text-zinc-600 dark:text-zinc-300">
              No {isAcademic ? 'academic' : 'skill'} roadmaps yet.
            </p>
            <Link
              to={createPath}
              state={{ from: '/dashboard' }}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create {isAcademic ? 'academic' : 'skill'} roadmap
            </Link>
          </div>
        ) : roadmaps.map((roadmap) => (
          <RecentRoadmapItem
            key={roadmap.id}
            roadmap={roadmap}
            topics={topics}
          />
        ))}
      </div>
    </section>
  );
}

export function StudentDashboardPage() {
  const { user, profile, isAdmin } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [subtopics, setSubtopics] = useState<Subtopic[]>([]);
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [todaySessions, setTodaySessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Roadmap | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [curriculumUpdateMessage, setCurriculumUpdateMessage] = useState<string | null>(null);
  const [insightTab, setInsightTab] = useState<InsightTab>('revision');
  const [showAllInsights, setShowAllInsights] = useState(false);
  const [preferredDisplay, setPreferredDisplay] = useState<'grid' | 'list'>(getStoredRoadmapDisplay);
  const curriculumUpgradeStarted = useRef<string | null>(null);
  const showRoadmapList = searchParams.get('view') === 'roadmaps';
  const requestedMode = searchParams.get('mode');
  const roadmapModeFilter: Roadmap['mode'] | null =
    requestedMode === 'skill' || requestedMode === 'academic' ? requestedMode : null;
  const roadmapSearch = searchParams.get('q') || '';
  const requestedSort = searchParams.get('sort');
  const roadmapSort = isRoadmapSortOption(requestedSort) ? requestedSort : 'recent';
  const requestedDisplay = searchParams.get('display');
  const displayMode =
    requestedDisplay === 'grid' || requestedDisplay === 'list'
      ? requestedDisplay
      : preferredDisplay;

  const updateRoadmapListParams = (
    updates: Record<string, string | null>,
    replace = false
  ) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        Object.entries(updates).forEach(([key, value]) => {
          if (value) next.set(key, value);
          else next.delete(key);
        });
        return next;
      },
      { replace }
    );
  };

  const setRoadmapDisplay = (display: 'grid' | 'list') => {
    setPreferredDisplay(display);
    try {
      window.localStorage.setItem('pathcraft-roadmap-display', display);
    } catch (error) {
      console.warn('Unable to save the roadmap display preference:', error);
    }
    updateRoadmapListParams({ display }, true);
  };

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [loadedRoadmaps, loadedTopics, loadedSubtopics, loadedAttempts, loadedPlanner] = await Promise.all([
        getUserRoadmaps(user.uid),
        getAllUserTopics(user.uid),
        getAllUserSubtopics(user.uid),
        getUserAttempts(user.uid),
        getStudyPlannerData(user.uid),
      ]);
      setRoadmaps(loadedRoadmaps);
      setTopics(loadedTopics);
      setSubtopics(loadedSubtopics);
      setAttempts(loadedAttempts);
      const today = new Date();
      const plannerWeekStart = loadedPlanner?.weekStartDate
        ?? loadedPlanner?.preferences?.startDate
        ?? formatDateKey(getWeekStartDate(today));
      const plannerSessions = normalizeStudyPlannerSessions(
        loadedPlanner?.sessions ?? [],
        plannerWeekStart
      );
      setTodaySessions(
        getSessionsForDate(plannerSessions, today)
          .slice(0, 2),
      );
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const loadDashboard = async () => {
      let migrationError: string | null = null;
      const migrationKey = `pathcraft-roadmap-curriculum-v1:${user.uid}`;
      const alreadyMigrated = window.localStorage.getItem(migrationKey) === 'done';
      if (isAdmin && !alreadyMigrated && curriculumUpgradeStarted.current !== user.uid) {
        curriculumUpgradeStarted.current = user.uid;
        try {
          const result = await standardizeExistingUserRoadmaps(user.uid);
          window.localStorage.setItem(migrationKey, 'done');
          if (!cancelled && (result.roadmapsUpdated || result.topicsUpdated || result.subtopicsAdded)) {
            setCurriculumUpdateMessage(
              `Updated ${result.roadmapsUpdated} saved roadmaps, ${result.topicsUpdated} topics, and added ${result.subtopicsAdded} study subtopics. Topics with new subtopics were reopened for study.`,
            );
          }
        } catch (err) {
          migrationError = formatFriendlyError(err, 'Unable to fully update saved roadmaps.');
          curriculumUpgradeStarted.current = null;
        }
      }
      await loadData();
      if (!cancelled && migrationError) setError(migrationError);
    };
    void loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [user?.uid, isAdmin]);

  const stats = useMemo(() => {
    const totalTopics = topics.length;
    const completedTopics = topics.filter((topic) => topic.status === 'completed').length;
    const unlockedTopics = topics.filter((topic) => topic.status === 'unlocked').length;
    const lockedTopics = topics.filter((topic) => topic.status === 'locked').length;
    const progressPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
    const avgScore =
      attempts.length > 0
        ? Math.round(attempts.reduce((sum, attempt) => sum + attempt.score, 0) / attempts.length)
        : null;

    const weakConceptCounts = new Map<string, number>();
    const passedTopicIds = new Set(attempts.filter((attempt) => attempt.passed).map((attempt) => attempt.topicId));
    for (const attempt of attempts) {
      if (!attempt.passed && !passedTopicIds.has(attempt.topicId)) {
        for (const concept of attempt.weakConcepts || []) {
          weakConceptCounts.set(concept, (weakConceptCounts.get(concept) || 0) + 1);
        }
      }
    }
    const weakConcepts = Array.from(weakConceptCounts.entries()).sort((a, b) => b[1] - a[1]);

    return {
      totalTopics,
      completedTopics,
      unlockedTopics,
      lockedTopics,
      progressPct,
      avgScore,
      weakConcepts,
    };
  }, [topics, attempts]);

  const weeklyActivity = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      const end = new Date(start);
      end.setDate(start.getDate() + 1);
      const count = attempts.filter((attempt) => {
        const attemptedAt = getAttemptDate(attempt.createdAt);
        return attemptedAt !== null && attemptedAt >= start && attemptedAt < end;
      }).length;
      return {
        label: date.toLocaleDateString(undefined, { weekday: 'short' }),
        dateLabel: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        count,
      };
    });
  }, [attempts]);
  const maxWeeklyActivity = Math.max(1, ...weeklyActivity.map((day) => day.count));
  const weeklyAttemptCount = weeklyActivity.reduce((sum, day) => sum + day.count, 0);

  const activityByRoadmap = useMemo(
    () => getRoadmapActivityTimes(attempts, subtopics),
    [attempts, subtopics]
  );
  const continueSelection = useMemo(
    () => selectContinueRoadmap(roadmaps, topics, subtopics, activityByRoadmap),
    [roadmaps, topics, subtopics, activityByRoadmap]
  );
  const currentRoadmap = continueSelection?.roadmap || null;
  const currentRoadmapStatus = currentRoadmap
    ? getRoadmapLearningStatus(currentRoadmap, activityByRoadmap)
    : null;
  const recentSkillRoadmaps = useMemo(
    () =>
      sortRoadmapsByRecentActivity(
        roadmaps.filter((roadmap) => roadmap.mode === 'skill'),
        activityByRoadmap
      ),
    [roadmaps, activityByRoadmap]
  );
  const recentAcademicRoadmaps = useMemo(
    () =>
      sortRoadmapsByRecentActivity(
        roadmaps.filter((roadmap) => roadmap.mode === 'academic'),
        activityByRoadmap
      ),
    [roadmaps, activityByRoadmap]
  );
  const skillRoadmapCount = roadmaps.filter((roadmap) => roadmap.mode === 'skill').length;
  const academicRoadmapCount = roadmaps.filter((roadmap) => roadmap.mode === 'academic').length;
  const roadmapListReturnTo = `/dashboard${location.search}`;
  const filteredRoadmaps = useMemo(() => {
    const queryText = roadmapSearch.trim().toLowerCase();
    return roadmaps.filter((roadmap) => {
      if (roadmapModeFilter && roadmap.mode !== roadmapModeFilter) return false;
      if (!queryText) return true;
      const searchableFields = [
        roadmap.title,
        roadmap.subjectOrSkill,
        roadmap.skillLevel,
        roadmap.mode,
        roadmap.learningGoal || '',
        ...roadmap.stagesOrUnits.map((stage) => stage.title),
      ];
      return searchableFields.join(' ')
        .toLowerCase()
        .includes(queryText);
    });
  }, [roadmaps, roadmapModeFilter, roadmapSearch]);
  const sortedRoadmaps = useMemo(
    () => sortRoadmaps(filteredRoadmaps, roadmapSort, activityByRoadmap),
    [filteredRoadmaps, roadmapSort, activityByRoadmap]
  );
  const roadmapTopics = useMemo(
    () =>
      sortedRoadmaps.map((roadmap) => ({
        roadmap,
        topic: getAvailableLearningTopic(roadmap.id, topics, subtopics),
      })),
    [sortedRoadmaps, topics, subtopics]
  );
  const recommendedTopic = continueSelection?.topic || null;
  const currentRoadmapProgress = Math.max(0, Math.min(100, currentRoadmap?.progressPercent || 0));

  const topicMap = useMemo(() => {
    const map = new Map<string, Topic>();
    topics.forEach((topic) => map.set(topic.id, topic));
    return map;
  }, [topics]);

  const handleConfirmDelete = async () => {
    if (!user || !deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteRoadmapCascade(deleteTarget.id);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      const deleteError = formatFriendlyError(
        err,
        'Roadmap cleanup is incomplete. Retry the deletion to finish removing its data.',
      );
      await loadData();
      setError(deleteError);
    } finally {
      setDeleting(false);
    }
  };

  const handleInsightKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % insightTabs.length;
    if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + insightTabs.length) % insightTabs.length;
    }
    if (nextIndex >= 0) {
      event.preventDefault();
      setInsightTab(insightTabs[nextIndex].id);
      document.querySelector<HTMLButtonElement>(`[data-insight-tab="${insightTabs[nextIndex].id}"]`)?.focus();
    }
  };

  const firstName =
    (profile?.displayName || user?.displayName || 'Learner').trim().split(/\s+/)[0] || 'Learner';
  const roadmapListTitle =
    roadmapModeFilter === 'skill'
      ? 'Skill Roadmaps'
      : roadmapModeFilter === 'academic'
        ? 'Academic Roadmaps'
        : 'My Roadmaps';

  return (
    <DashboardLayout
      breadcrumb={showRoadmapList ? 'Dashboard / My Roadmaps' : 'Dashboard'}
      fullHeightContent={showRoadmapList}
      primaryAction={
        !showRoadmapList && (
          <Link
            to="/create-roadmap"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Roadmap</span>
          </Link>
        )
      }
    >
      <div
        className={`mx-auto flex min-w-0 w-full max-w-[1400px] flex-col gap-3 ${
          showRoadmapList
            ? 'relative isolate h-full min-h-0 p-4 sm:px-6 lg:px-9'
            : 'relative isolate min-h-full xl:h-full xl:min-h-0'
        }`}
      >
        {showRoadmapList && (
          <div aria-hidden="true" className="roadmap-list-ambient-layer">
            <span className="dashboard-ambient-orb dashboard-ambient-orb-primary" />
            <span className="dashboard-ambient-orb dashboard-ambient-orb-secondary" />
          </div>
        )}
        {!showRoadmapList && (
          <div aria-hidden="true" className="dashboard-ambient-layer">
            <span className="dashboard-ambient-orb dashboard-ambient-orb-primary" />
            <span className="dashboard-ambient-orb dashboard-ambient-orb-secondary" />
          </div>
        )}
        {showRoadmapList ? (
          <>
            <div className="dashboard-stagger flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                  {roadmapListTitle}
                </h1>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Manage and continue your learning journeys.
                </p>
              </div>
              <Link
                to="/create-roadmap"
                state={{ from: roadmapListReturnTo }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Roadmap
              </Link>
            </div>

            <section
              aria-label="Roadmap counts"
              aria-busy={loading}
              className="grid grid-cols-1 gap-2 sm:grid-cols-3"
            >
              {[
                { label: 'Total Roadmaps', count: roadmaps.length, icon: Compass },
                { label: 'Skill Roadmaps', count: skillRoadmapCount, icon: BookOpen },
                { label: 'Academic Roadmaps', count: academicRoadmapCount, icon: GraduationCap },
              ].map((item, index) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="dashboard-stagger flex min-h-[68px] items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/80"
                    style={{ animationDelay: `${80 + index * 70}ms` }}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.label}</p>
                      <p className="mt-0.5 text-lg font-semibold leading-5 tabular-nums text-zinc-950 dark:text-white">
                        {loading ? (
                          <span className="inline-block h-5 w-8 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
                        ) : (
                          item.count
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}
            </section>

            <div
              className="dashboard-stagger flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between"
              style={{ animationDelay: '290ms' }}
            >
              <label className="relative block min-w-0 flex-1 xl:max-w-md">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={roadmapSearch}
                  onChange={(event) => updateRoadmapListParams({ q: event.target.value || null }, true)}
                  aria-label="Search roadmaps"
                  placeholder="Search title, subject, level, or category"
                  className="min-h-10 w-full border border-zinc-200 bg-white pl-9 pr-10 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                />
                {roadmapSearch && (
                  <button
                    type="button"
                    aria-label="Clear roadmap search"
                    onClick={() => updateRoadmapListParams({ q: null }, true)}
                    className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filter roadmaps by category"
                  className="inline-flex gap-0.5 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800"
                >
                  {[
                    { label: 'All', mode: null },
                    { label: 'Skill', mode: 'skill' as const },
                    { label: 'Academic', mode: 'academic' as const },
                  ].map((filter) => {
                    const active = roadmapModeFilter === filter.mode;
                    return (
                      <button
                        key={filter.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          updateRoadmapListParams({ mode: filter.mode }, false)
                        }
                        className={`inline-flex min-h-8 items-center rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                          active
                            ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-white'
                            : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                        }`}
                      >
                        {filter.label}
                      </button>
                    );
                  })}
                </div>

                <label className="flex min-h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
                  <ArrowDownUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="sr-only">Sort roadmaps</span>
                  <select
                    aria-label="Sort roadmaps"
                    value={roadmapSort}
                    onChange={(event) =>
                      updateRoadmapListParams({ sort: event.target.value }, false)
                    }
                    className="max-w-[155px] border-0 bg-transparent py-1 pr-1 text-xs text-zinc-800 focus:outline-none focus:ring-0 dark:text-zinc-100"
                  >
                    {roadmapSortOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div
                  role="group"
                  aria-label="Roadmap display mode"
                  className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-900"
                >
                  <button
                    type="button"
                    aria-label="Grid view"
                    aria-pressed={displayMode === 'grid'}
                    onClick={() => setRoadmapDisplay('grid')}
                    className={`flex h-8 w-8 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      displayMode === 'grid'
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="List view"
                    aria-pressed={displayMode === 'list'}
                    onClick={() => setRoadmapDisplay('list')}
                    className={`flex h-8 w-8 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      displayMode === 'list'
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <List className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 font-semibold hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-900/40"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry
                </button>
              </div>
            )}

            <div
              className="dashboard-stagger flex items-center justify-between gap-2"
              style={{ animationDelay: '360ms' }}
            >
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {loading
                  ? 'Loading roadmaps'
                  : `${sortedRoadmaps.length} ${
                      sortedRoadmaps.length === 1 ? 'roadmap' : 'roadmaps'
                    }`}
              </h2>
              {(roadmapSearch || roadmapModeFilter) && !loading && (
                <button
                  type="button"
                  onClick={() => updateRoadmapListParams({ q: null, mode: null }, false)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-300 dark:hover:bg-blue-950/40"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {loading ? (
                <LoadingSkeleton rows={3} />
              ) : error && roadmaps.length === 0 ? (
                <div className="rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-400">
                  Roadmaps are unavailable until loading succeeds.
                </div>
              ) : roadmaps.length === 0 ? (
                <section className="rounded-xl border border-dashed border-zinc-300 bg-white px-5 py-8 text-center dark:border-zinc-700 dark:bg-zinc-900/80">
                  <Compass className="mx-auto h-8 w-8 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <h2 className="mt-3 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    Your learning library is ready
                  </h2>
                  <p className="mx-auto mt-1 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                    Create a skill roadmap or add your academic syllabus to get started.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Link
                      to="/create-roadmap/skill"
                      state={{ from: roadmapListReturnTo }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Create Skill Roadmap
                    </Link>
                    <Link
                      to="/create-roadmap/syllabus"
                      state={{ from: roadmapListReturnTo }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Create Academic Roadmap
                    </Link>
                  </div>
                </section>
              ) : sortedRoadmaps.length === 0 ? (
                <section className="rounded-xl border border-zinc-200 bg-white px-5 py-8 text-center dark:border-zinc-800 dark:bg-zinc-900/80">
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {roadmapSearch.trim()
                      ? 'No matching roadmaps'
                      : `No ${roadmapModeFilter === 'skill' ? 'skill' : 'academic'} roadmaps yet`}
                  </h2>
                  <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                    {roadmapSearch.trim()
                      ? 'Try another search or clear the current filters.'
                      : 'Create a roadmap in this category to add it to your library.'}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {roadmapSearch.trim() ? (
                      <button
                        type="button"
                        onClick={() => updateRoadmapListParams({ q: null, mode: null }, false)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset filters
                      </button>
                    ) : (
                      <Link
                        to={roadmapModeFilter === 'academic' ? '/create-roadmap/syllabus' : '/create-roadmap/skill'}
                        state={{ from: roadmapListReturnTo }}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Create {roadmapModeFilter === 'academic' ? 'Academic' : 'Skill'} Roadmap
                      </Link>
                    )}
                    {roadmapModeFilter && (
                      <button
                        type="button"
                        onClick={() => updateRoadmapListParams({ mode: null }, false)}
                        className="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-300 dark:hover:bg-blue-950/40"
                      >
                        View all categories
                      </button>
                    )}
                  </div>
                </section>
              ) : (
                <section aria-label="Roadmap results" className="@container">
                  <div
                    className={
                      displayMode === 'grid'
                        ? 'grid grid-cols-1 gap-3 @2xl:grid-cols-2 @4xl:grid-cols-3'
                        : 'flex flex-col gap-2'
                    }
                  >
                    {roadmapTopics.map(({ roadmap, topic }) => (
                      <RoadmapLibraryCard
                        key={roadmap.id}
                        roadmap={roadmap}
                        topics={topics}
                        activityByRoadmap={activityByRoadmap}
                        topic={topic}
                        displayMode={displayMode}
                        returnTo={roadmapListReturnTo}
                        onDelete={() => setDeleteTarget(roadmap)}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          </>
        ) : (
          <>
            <header className="flex min-h-9 items-center justify-between gap-3">
              <h1 className="text-[28px] font-semibold leading-9 tracking-tight text-zinc-950 dark:text-white xl:text-[30px]">
                Welcome back, {firstName}!
              </h1>
            </header>

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 font-semibold hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-900/40"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry
                </button>
              </div>
            )}
            {curriculumUpdateMessage && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                {curriculumUpdateMessage}
              </div>
            )}

            {loading ? (
              <div className="flex-1">
                <LoadingSkeleton rows={4} />
              </div>
            ) : (
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-12 xl:grid-rows-[auto_max-content_minmax(16rem,1fr)]">
                <section
                  aria-label="Overview statistics"
                  className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:col-span-12"
                >
                  {[
                    {
                      label: 'Total Roadmaps',
                      value: String(roadmaps.length),
                      icon: Compass,
                      iconClass: 'text-blue-600 dark:text-blue-400',
                      iconBackground: 'bg-blue-50 dark:bg-blue-950/50',
                    },
                    {
                      label: 'Topics Completed',
                      value: `${stats.completedTopics}/${stats.totalTopics}`,
                      icon: CheckCircle2,
                      iconClass: 'text-emerald-600 dark:text-emerald-400',
                      iconBackground: 'bg-emerald-50 dark:bg-emerald-950/40',
                    },
                    {
                      label: 'Overall Progress',
                      value: `${stats.progressPct}%`,
                      icon: Zap,
                      iconClass: 'text-blue-600 dark:text-blue-400',
                      iconBackground: 'bg-indigo-50 dark:bg-indigo-950/40',
                    },
                    {
                      label: 'Quiz Average',
                      value: stats.avgScore !== null ? `${stats.avgScore}%` : '—',
                      icon: Award,
                      iconClass: 'text-amber-600 dark:text-amber-400',
                      iconBackground: 'bg-amber-50 dark:bg-amber-950/40',
                    },
                  ].map((stat, index) => {
                    const Icon = stat.icon;
                    return (
                      <div
                        key={stat.label}
                        className="dashboard-card dashboard-stagger flex min-h-[82px] items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80 sm:px-4"
                        style={{ animationDelay: `${index * 55}ms` }}
                      >
                        <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${stat.iconBackground}`}>
                          <Icon className={`h-5 w-5 shrink-0 ${stat.iconClass}`} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-medium leading-4 text-zinc-500 dark:text-zinc-400 sm:text-[13px]">
                            {stat.label}
                          </p>
                          <p className="mt-0.5 text-[26px] font-semibold leading-7 tabular-nums text-zinc-950 dark:text-white">
                            <CountUpValue value={stat.value} />
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </section>

                <div className="grid min-h-[11rem] grid-cols-1 items-stretch gap-3 xl:col-span-12 xl:grid-cols-12">
                  <section
                    className="dashboard-card dashboard-stagger flex min-h-[11rem] flex-col gap-4 rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4 dark:border-blue-900/70 dark:from-blue-950/40 dark:to-zinc-900 sm:p-5 xl:col-span-8"
                    style={{ animationDelay: '240ms' }}
                  >
                    {todaySessions.length > 0 ? (
                      <>
                        <div className="flex min-w-0 items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                              Today&apos;s Plan
                            </h2>
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                              {todaySessions.length} session{todaySessions.length !== 1 ? 's' : ''} scheduled
                            </p>
                          </div>
                          <Link
                            to="/study-planner"
                            state={{ from: '/dashboard' }}
                            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 self-start rounded-lg px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-950/50"
                          >
                            View Plan
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                        <div className="min-h-0 space-y-2">
                          {todaySessions.map((session) => (
                            <div
                              key={session.id}
                              className="flex min-w-0 items-center gap-3 rounded-lg border border-blue-100 bg-white/80 px-3 py-2 dark:border-blue-900/50 dark:bg-zinc-950/40"
                            >
                              <span
                                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                                  session.status === 'completed'
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                    : 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                                }`}
                              >
                                {session.status === 'completed'
                                  ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                  : <BookOpen className="h-4 w-4" aria-hidden="true" />}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                                  {session.topicTitle}
                                </p>
                                <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {session.roadmapTitle} · {session.startTime}–{session.endTime}
                                  {' · '}
                                  {session.status === 'completed' ? 'Completed' : 'Scheduled'}
                                </p>
                              </div>
                              <Link
                                to={`/roadmaps/${session.roadmapId}/topics/${session.topicId}`}
                                state={{ from: '/dashboard' }}
                                className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800"
                              >
                                {session.status === 'completed' ? 'Review' : 'Start'}
                              </Link>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : currentRoadmap ? (
                      <>
                        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                                Continue Learning
                              </h2>
                              <span className="rounded-full bg-blue-100/80 px-2 py-1 text-xs font-medium text-blue-800 dark:bg-blue-950/70 dark:text-blue-200">
                                {currentRoadmap.mode === 'academic' ? 'Academic' : 'Skill'}
                              </span>
                            </div>
                            <h3 className="break-words text-[21px] font-semibold leading-7 text-zinc-950 dark:text-white sm:text-[23px]">
                              {currentRoadmap.title}
                            </h3>
                            {recommendedTopic ? (
                              <div className="mt-2">
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                  {recommendedTopic.isPrerequisiteBridge
                                    ? 'Prerequisite bridge'
                                    : currentRoadmap.mode === 'academic'
                                      ? 'Current unit'
                                      : 'Current stage'}
                                  {' · '}
                                  {recommendedTopic.stageOrUnitTitle}
                                </p>
                                <p className="mt-0.5 break-words text-sm font-medium text-zinc-700 dark:text-zinc-200">
                                  {currentRoadmapStatus === 'not-started' ? 'Start with: ' : 'Current topic: '}
                                  {recommendedTopic.title}
                                </p>
                              </div>
                            ) : currentRoadmapStatus === 'completed' ? (
                              <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                                Roadmap completed
                              </p>
                            ) : (
                              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
                                Open the roadmap to review its available learning steps.
                              </p>
                            )}
                          </div>
                          <Link
                            to={
                              currentRoadmapStatus === 'completed' || !recommendedTopic
                                ? `/roadmaps/${currentRoadmap.id}`
                                : `/roadmaps/${currentRoadmap.id}/topics/${recommendedTopic.id}`
                            }
                            state={{ from: '/dashboard' }}
                            aria-label={`${
                              currentRoadmapStatus === 'completed'
                                ? 'Review'
                                : currentRoadmapStatus === 'not-started'
                                  ? 'Start learning'
                                  : recommendedTopic
                                    ? 'Continue learning'
                                    : 'Open'
                            } ${currentRoadmap.title}`}
                            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
                          >
                            {currentRoadmapStatus === 'completed'
                              ? 'Review Roadmap'
                              : currentRoadmapStatus === 'not-started'
                                ? 'Start Learning'
                                : recommendedTopic
                                  ? 'Continue Learning'
                                  : 'Open Roadmap'}
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        </div>
                        <div className="mt-auto flex flex-wrap items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs text-zinc-600 dark:text-zinc-300">
                                {currentRoadmap.completedTopics} of {currentRoadmap.totalTopics} topics completed
                              </span>
                              <span className="shrink-0 text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">
                                {currentRoadmapProgress}%
                              </span>
                            </div>
                            <div
                              className="mt-1.5 h-2 overflow-hidden rounded-full bg-blue-100 dark:bg-zinc-800"
                              role="progressbar"
                              aria-label={`${currentRoadmap.title} completion`}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={currentRoadmapProgress}
                            >
                              <div
                                className="progress-fill h-full rounded-full bg-blue-600 dark:bg-blue-500"
                                style={{ width: `${currentRoadmapProgress}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-1 flex-col items-start justify-center gap-3">
                        <div>
                          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                            {roadmaps.length === 0 ? 'Start your learning journey' : 'Choose a learning roadmap'}
                          </h2>
                          <p className="mt-1 max-w-xl text-sm leading-5 text-zinc-600 dark:text-zinc-300">
                            {roadmaps.length === 0
                              ? 'Create a skill roadmap or add your academic syllabus to get started.'
                              : 'Your roadmaps do not currently have an available lesson. Open the library to review them.'}
                          </p>
                        </div>
                        <Link
                          to={roadmaps.length > 0 ? '/dashboard?view=roadmaps' : '/create-roadmap'}
                          state={{ from: '/dashboard' }}
                          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                        >
                          {roadmaps.length > 0 ? 'Choose a Roadmap' : 'Create Roadmap'}
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </section>

                  <section
                    aria-labelledby="weekly-activity-title"
                    className="dashboard-card dashboard-stagger flex min-h-[11rem] flex-col rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/80 sm:p-5 xl:col-span-4"
                    style={{ animationDelay: '295ms' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2
                        id="weekly-activity-title"
                        className="text-base font-semibold text-zinc-950 dark:text-white"
                      >
                        Weekly Activity
                      </h2>
                      <span className="whitespace-nowrap text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                        {weeklyAttemptCount} {weeklyAttemptCount === 1 ? 'attempt' : 'attempts'}
                      </span>
                    </div>
                    <div
                      role="img"
                      aria-label={`Quiz attempts in the last seven days: ${weeklyActivity
                        .map((day) => `${day.dateLabel}: ${day.count}`)
                        .join(', ')}`}
                      className="mt-2 grid min-h-[112px] flex-1 grid-cols-7 items-end gap-2"
                    >
                      {weeklyActivity.map((day, index) => {
                        const barHeight =
                          day.count === 0
                            ? 3
                            : Math.max(12, Math.round((day.count / maxWeeklyActivity) * 100));
                        return (
                          <div
                            key={day.dateLabel}
                            title={`${day.dateLabel}: ${day.count} quiz ${day.count === 1 ? 'attempt' : 'attempts'}`}
                            className="flex h-full min-w-0 flex-col items-center justify-end gap-1"
                          >
                            <span className="text-[10px] tabular-nums text-zinc-500 dark:text-zinc-400">
                              {day.count}
                            </span>
                            <div className="flex min-h-0 w-full flex-1 items-end overflow-hidden rounded-t bg-zinc-50 dark:bg-zinc-950/50">
                              <div
                                aria-hidden="true"
                                className={`activity-bar w-full rounded-t ${day.count > 0 ? 'bg-blue-600 dark:bg-blue-500' : 'bg-zinc-300 dark:bg-zinc-700'}`}
                                style={{ height: `${barHeight}%`, animationDelay: `${index * 45}ms` }}
                              />
                            </div>
                            <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                              {day.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>

                <div className="grid min-h-[16rem] min-w-0 grid-cols-1 gap-3 xl:col-span-12 xl:min-h-0 xl:grid-cols-12">
                  <section
                    className="dashboard-card dashboard-stagger flex min-h-[16rem] min-w-0 flex-col rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80 sm:p-4 xl:col-span-8 xl:min-h-0 xl:p-3"
                    style={{ animationDelay: '350ms' }}
                  >
                    <div className="mb-1 flex shrink-0 items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold text-zinc-950 dark:text-white">My Roadmaps</h2>
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {roadmaps.length}
                        </span>
                      </div>
                      <Link
                        to="/dashboard?view=roadmaps"
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-50 hover:text-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/40 dark:hover:text-blue-200"
                      >
                        View all roadmaps
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 divide-y divide-zinc-100 dark:divide-zinc-800 xl:grid-cols-2 xl:divide-x xl:divide-y-0">
                      <RoadmapCategorySection
                        mode="skill"
                        roadmaps={recentSkillRoadmaps}
                        topics={topics}
                        totalCount={skillRoadmapCount}
                        className="p-3 sm:p-4 xl:pl-0 xl:pr-4"
                      />
                      <RoadmapCategorySection
                        mode="academic"
                        roadmaps={recentAcademicRoadmaps}
                        topics={topics}
                        totalCount={academicRoadmapCount}
                        className="p-3 sm:p-4 xl:pl-4 xl:pr-0"
                      />
                    </div>
                  </section>

                  <section
                    aria-labelledby="learning-insights-title"
                    className="dashboard-card dashboard-stagger flex min-h-[16rem] min-w-0 flex-col rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80 sm:p-4 xl:col-span-4 xl:min-h-0"
                    style={{ animationDelay: '405ms' }}
                  >
                    <div className="flex shrink-0 items-center justify-between gap-2">
                      <h2
                        id="learning-insights-title"
                        className="text-base font-semibold text-zinc-950 dark:text-white"
                      >
                        Learning Insights
                      </h2>
                    </div>
                    <div
                      role="tablist"
                      aria-label="Learning insights"
                      className="mt-2 flex shrink-0 gap-1 border-b border-zinc-200 dark:border-zinc-800"
                    >
                      {insightTabs.map((tab, index) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          id={`insight-tab-${tab.id}`}
                          data-insight-tab={tab.id}
                          aria-selected={insightTab === tab.id}
                          aria-controls="learning-insights-panel"
                          tabIndex={insightTab === tab.id ? 0 : -1}
                          onClick={() => {
                            setInsightTab(tab.id);
                            setShowAllInsights(false);
                          }}
                          onKeyDown={(event) => handleInsightKeyDown(event, index)}
                          className={`border-b-2 px-2 py-2 text-xs font-medium transition-colors ${
                            insightTab === tab.id
                              ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300'
                              : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div
                      id="learning-insights-panel"
                      role="tabpanel"
                      aria-labelledby={`insight-tab-${insightTab}`}
                      className="flex min-h-0 flex-1 flex-col pt-2"
                    >
                      <div className="dashboard-scroll-area min-h-0 min-w-0 flex-1 overflow-visible xl:overflow-y-auto xl:pr-1">
                        {insightTab === 'revision' ? (
                          stats.weakConcepts.length === 0 ? (
                            <p className="py-2 text-xs text-zinc-500 dark:text-zinc-400">
                              {attempts.length === 0
                                ? 'Missed concepts from quiz feedback will appear here.'
                                : 'No concepts are flagged for revision right now.'}
                            </p>
                          ) : (
                            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                              {(showAllInsights
                                ? stats.weakConcepts
                                : stats.weakConcepts.slice(0, 3)
                              ).map(([concept, count]) => {
                                const passedTopicIds = new Set(
                                  attempts.filter((attempt) => attempt.passed).map((attempt) => attempt.topicId)
                                );
                                const reviewAttempt = attempts.find(
                                  (attempt) =>
                                    !attempt.passed &&
                                    !passedTopicIds.has(attempt.topicId) &&
                                    attempt.weakConcepts?.includes(concept) &&
                                    topicMap.has(attempt.topicId)
                                );
                                return (
                                  <li
                                    key={concept}
                                    className="flex items-center justify-between gap-2 py-1.5 text-[11px]"
                                  >
                                    <span className="min-w-0 break-words text-zinc-700 dark:text-zinc-300">
                                      {concept}
                                      <span className="ml-1 whitespace-nowrap text-[10px] text-zinc-500 dark:text-zinc-400">
                                        · {count} missed
                                      </span>
                                    </span>
                                    {reviewAttempt && (
                                      <Link
                                        to={`/roadmaps/${reviewAttempt.roadmapId}/topics/${reviewAttempt.topicId}`}
                                        state={{ from: '/dashboard' }}
                                        className="shrink-0 text-[10px] font-semibold text-blue-700 hover:underline dark:text-blue-300"
                                      >
                                        Review
                                      </Link>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          )
                        ) : insightTab === 'quiz' ? (
                          attempts.length === 0 ? (
                            <p className="py-2 text-xs text-zinc-500 dark:text-zinc-400">
                              Complete a topic quiz to see your scores here.
                            </p>
                          ) : (
                            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                              {(showAllInsights ? attempts : attempts.slice(0, 3)).map((attempt) => {
                                const topic = topicMap.get(attempt.topicId);
                                const dateLabel = formatAttemptDate(attempt.createdAt);
                                return (
                                  <li
                                    key={attempt.id}
                                    className="flex items-center justify-between gap-2 py-1.5 text-[11px]"
                                  >
                                    <div className="min-w-0">
                                      {topic ? (
                                        <Link
                                          to={`/roadmaps/${attempt.roadmapId}/topics/${attempt.topicId}`}
                                          state={{ from: '/dashboard' }}
                                          className="block truncate font-medium text-zinc-800 hover:text-blue-700 dark:text-zinc-200 dark:hover:text-blue-300"
                                        >
                                          {topic.title}
                                        </Link>
                                      ) : (
                                        <span className="block truncate font-medium text-zinc-800 dark:text-zinc-200">
                                          {attempt.topicId}
                                        </span>
                                      )}
                                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                                        Attempt #{attempt.attemptNumber}
                                        {dateLabel ? ` · ${dateLabel}` : ''}
                                      </span>
                                    </div>
                                    <span
                                      className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-medium ${
                                        attempt.passed
                                          ? 'text-emerald-700 dark:text-emerald-400'
                                          : 'text-amber-700 dark:text-amber-400'
                                      }`}
                                    >
                                      {attempt.passed ? (
                                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                      ) : (
                                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                      )}
                                      {attempt.score}% · {attempt.passed ? 'Passed' : 'Review'}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          )
                        ) : (
                          <div className="flex flex-col">
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                {
                                  label: 'Completed',
                                  count: stats.completedTopics,
                                  icon: CheckCircle2,
                                  className: 'text-emerald-700 dark:text-emerald-400',
                                },
                                {
                                  label: 'Unlocked',
                                  count: stats.unlockedTopics,
                                  icon: Unlock,
                                  className: 'text-blue-700 dark:text-blue-400',
                                },
                                {
                                  label: 'Locked',
                                  count: stats.lockedTopics,
                                  icon: Lock,
                                  className: 'text-zinc-500 dark:text-zinc-400',
                                },
                                {
                                  label: 'Overall',
                                  count: `${stats.progressPct}%`,
                                  icon: Zap,
                                  className: 'text-blue-700 dark:text-blue-400',
                                },
                              ].map((item) => {
                                const Icon = item.icon;
                                return (
                                  <div
                                    key={item.label}
                                    className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 dark:bg-zinc-800/60"
                                  >
                                    <span className={`inline-flex min-w-0 items-center gap-1.5 text-[10px] ${item.className}`}>
                                      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      {item.label}
                                    </span>
                                    <span className="text-xs font-semibold tabular-nums text-zinc-900 dark:text-white">
                                      {item.count}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                            <div className="mt-2">
                              <div className="mb-1 flex items-center justify-between gap-2 text-[10px] text-zinc-500 dark:text-zinc-400">
                                <span>Overall topic completion</span>
                                <span className="font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">
                                  {stats.progressPct}%
                                </span>
                              </div>
                              <div
                                className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
                                role="progressbar"
                                aria-label="Overall topic completion"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={stats.progressPct}
                              >
                                <div
                                  className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                                  style={{ width: `${stats.progressPct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                      {insightTab === 'revision' && stats.weakConcepts.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setShowAllInsights((value) => !value)}
                          className="mt-1 shrink-0 self-start pt-1.5 text-[10px] font-medium text-blue-700 hover:underline dark:text-blue-300"
                        >
                          {showAllInsights ? 'Show less' : 'View all revision concepts'}
                        </button>
                      )}
                      {insightTab === 'quiz' && attempts.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setShowAllInsights((value) => !value)}
                          className="mt-1 shrink-0 self-start pt-1.5 text-[10px] font-medium text-blue-700 hover:underline dark:text-blue-300"
                        >
                          {showAllInsights ? 'Show recent only' : 'View all quiz attempts'}
                        </button>
                      )}
                      {insightTab === 'topics' && currentRoadmap && (
                        <Link
                          to={`/roadmaps/${currentRoadmap.id}`}
                          state={{ from: '/dashboard' }}
                          className="mt-1 inline-flex shrink-0 items-center gap-1 self-start text-[10px] font-medium text-blue-700 hover:underline dark:text-blue-300"
                        >
                          View roadmap details
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </section>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete roadmap?"
        description={`This permanently removes "${deleteTarget?.title || ''}" and its private learning data, including its uploaded syllabus PDF. Shared catalog items and admin reports are retained. If cleanup is interrupted, retry here to finish.`}
        confirmLabel="Delete Roadmap"
        destructive
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}
