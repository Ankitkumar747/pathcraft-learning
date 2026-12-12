import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  Lock,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  Unlock,
  Zap,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import {
  deleteRoadmapCascade,
  getAllUserSubtopics,
  getAllUserTopics,
  getUserAttempts,
  getUserRoadmaps,
  standardizeExistingUserRoadmaps,
} from '../services/firestoreService';
import type { AssessmentAttempt, Roadmap, Subtopic, Topic } from '../types/models';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatFriendlyError } from '../utils/errorFormat';

type InsightTab = 'revision' | 'quiz' | 'topics';

const insightTabs: { id: InsightTab; label: string }[] = [
  { id: 'revision', label: 'Revision' },
  { id: 'quiz', label: 'Quiz History' },
  { id: 'topics', label: 'Topics' },
];

function getAttemptDate(value: unknown): Date | null {
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string' || typeof value === 'number') {
    date = new Date(value);
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof value.seconds === 'number'
  ) {
    date = new Date(value.seconds * 1000);
  }
  return date && Number.isFinite(date.getTime()) ? date : null;
}

function formatAttemptDate(value: unknown): string | null {
  const date = getAttemptDate(value);
  return date
    ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : null;
}

function getTimestampMillis(value: unknown): number {
  return getAttemptDate(value)?.getTime() || 0;
}

function getRoadmapActivityTimes(
  attempts: AssessmentAttempt[],
  subtopics: Subtopic[]
): Map<string, number> {
  const activityByRoadmap = new Map<string, number>();
  const recordActivity = (roadmapId: string, timestamp: number) => {
    if (timestamp > (activityByRoadmap.get(roadmapId) || 0)) {
      activityByRoadmap.set(roadmapId, timestamp);
    }
  };

  attempts.forEach((attempt) => {
    recordActivity(attempt.roadmapId, getTimestampMillis(attempt.createdAt));
  });
  subtopics.forEach((subtopic) => {
    if (subtopic.status !== 'current' && subtopic.status !== 'completed') return;
    const updatedAt = getTimestampMillis(subtopic.updatedAt);
    const createdAt = getTimestampMillis(subtopic.createdAt);
    if (updatedAt > createdAt) recordActivity(subtopic.roadmapId, updatedAt);
  });

  return activityByRoadmap;
}

function getRecentRoadmaps(
  roadmaps: Roadmap[],
  mode: Roadmap['mode'],
  activityByRoadmap: Map<string, number>,
  limit: number
): Roadmap[] {
  const categoryRoadmaps = roadmaps.filter((roadmap) => roadmap.mode === mode);
  const byRecentCreation = (a: Roadmap, b: Roadmap) =>
    getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
  const recentlyStudied = categoryRoadmaps
    .filter((roadmap) => activityByRoadmap.has(roadmap.id))
    .sort((a, b) => activityByRoadmap.get(b.id)! - activityByRoadmap.get(a.id)!);
  const notYetStudied = categoryRoadmaps
    .filter((roadmap) => !activityByRoadmap.has(roadmap.id))
    .sort(byRecentCreation);

  return [...recentlyStudied, ...notYetStudied].slice(0, limit);
}

function RecentRoadmapItem({
  roadmap,
  onDelete,
}: {
  roadmap: Roadmap;
  onDelete: (roadmap: Roadmap) => void;
}) {
  const isAcademic = roadmap.mode === 'academic';
  const Icon = isAcademic ? GraduationCap : Compass;
  const progress = Math.max(0, Math.min(100, roadmap.progressPercent || 0));
  const returnTo = '/dashboard';

  return (
    <article className="min-w-0 border-b border-zinc-100 py-1 last:border-0 dark:border-zinc-800">
      <div className="flex min-w-0 items-start gap-2">
        <span
          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
            isAcademic
              ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300'
              : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
          }`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <Link
            to={`/roadmaps/${roadmap.id}`}
            state={{ from: returnTo }}
            className="block whitespace-normal break-words text-xs font-semibold leading-4 text-zinc-900 hover:text-blue-700 dark:text-zinc-100 dark:hover:text-blue-300"
          >
            {roadmap.title}
          </Link>
          <p className="mt-0.5 text-[10px] leading-[14px] text-zinc-500 dark:text-zinc-400">
            {isAcademic
              ? `${roadmap.stagesOrUnits.length} units · ${roadmap.totalTopics} topics`
              : `${roadmap.skillLevel} · ${roadmap.stagesOrUnits.length} stages`}
          </p>
        </div>
        <details className="relative shrink-0">
          <summary
            aria-label={`Actions for ${roadmap.title}`}
            className="flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </summary>
          <div className="absolute right-0 top-full z-20 mt-1 min-w-36 rounded-lg border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => onDelete(roadmap)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete roadmap
            </button>
          </div>
        </details>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <div
          className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
          role="progressbar"
          aria-label={`${roadmap.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className="h-full rounded-full bg-blue-600 dark:bg-blue-500" style={{ width: `${progress}%` }} />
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
  totalCount,
  onDelete,
  className = '',
}: {
  mode: Roadmap['mode'];
  roadmaps: Roadmap[];
  totalCount: number;
  onDelete: (roadmap: Roadmap) => void;
  className?: string;
}) {
  const isAcademic = mode === 'academic';
  const Icon = isAcademic ? GraduationCap : Compass;
  const title = isAcademic ? 'Academic Roadmaps' : 'Skill Roadmaps';
  const createPath = isAcademic ? '/create-roadmap/syllabus' : '/create-roadmap/skill';
  const listPath = `/dashboard?view=roadmaps&mode=${mode}`;

  return (
    <section className={`flex min-w-0 flex-col gap-1.5 xl:min-h-0 xl:py-2 ${className}`}>
      <div className="flex items-center gap-2">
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
      </div>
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
      ) : (
        <div className="grid flex-1 content-start xl:min-h-0">
          {roadmaps.map((roadmap) => (
            <RecentRoadmapItem key={roadmap.id} roadmap={roadmap} onDelete={onDelete} />
          ))}
        </div>
      )}

      <Link
        to={listPath}
        className="mt-auto inline-flex min-h-7 items-center gap-1 self-start text-xs font-semibold text-blue-700 hover:underline dark:text-blue-300"
      >
        View all {isAcademic ? 'academic' : 'skill'} roadmaps
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}

export function StudentDashboardPage() {
  const { user, profile, isAdmin } = useAuth();
  const [searchParams] = useSearchParams();
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [subtopics, setSubtopics] = useState<Subtopic[]>([]);
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Roadmap | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [curriculumUpdateMessage, setCurriculumUpdateMessage] = useState<string | null>(null);
  const [insightTab, setInsightTab] = useState<InsightTab>('revision');
  const [showAllInsights, setShowAllInsights] = useState(false);
  const [roadmapSearch, setRoadmapSearch] = useState('');
  const curriculumUpgradeStarted = useRef<string | null>(null);
  const showRoadmapList = searchParams.get('view') === 'roadmaps';
  const requestedMode = searchParams.get('mode');
  const roadmapModeFilter: Roadmap['mode'] | null =
    requestedMode === 'skill' || requestedMode === 'academic' ? requestedMode : null;

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [loadedRoadmaps, loadedTopics, loadedSubtopics, loadedAttempts] = await Promise.all([
        getUserRoadmaps(user.uid),
        getAllUserTopics(user.uid),
        getAllUserSubtopics(user.uid),
        getUserAttempts(user.uid),
      ]);
      setRoadmaps(loadedRoadmaps);
      setTopics(loadedTopics);
      setSubtopics(loadedSubtopics);
      setAttempts(loadedAttempts);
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
  const currentRoadmap = useMemo(
    () =>
      roadmaps
        .filter((roadmap) => activityByRoadmap.has(roadmap.id))
        .sort(
          (a, b) =>
            (activityByRoadmap.get(b.id) || 0) - (activityByRoadmap.get(a.id) || 0)
        )[0] || null,
    [roadmaps, activityByRoadmap]
  );
  const recentSkillRoadmaps = useMemo(
    () => getRecentRoadmaps(roadmaps, 'skill', activityByRoadmap, 2),
    [roadmaps, activityByRoadmap]
  );
  const recentAcademicRoadmaps = useMemo(
    () => getRecentRoadmaps(roadmaps, 'academic', activityByRoadmap, 2),
    [roadmaps, activityByRoadmap]
  );
  const skillRoadmapCount = roadmaps.filter((roadmap) => roadmap.mode === 'skill').length;
  const academicRoadmapCount = roadmaps.filter((roadmap) => roadmap.mode === 'academic').length;
  const roadmapListReturnTo = roadmapModeFilter
    ? `/dashboard?view=roadmaps&mode=${roadmapModeFilter}`
    : '/dashboard?view=roadmaps';
  const filteredRoadmaps = useMemo(() => {
    const queryText = roadmapSearch.trim().toLowerCase();
    return roadmaps.filter((roadmap) => {
      if (roadmapModeFilter && roadmap.mode !== roadmapModeFilter) return false;
      if (!queryText) return true;
      return `${roadmap.title} ${roadmap.subjectOrSkill} ${roadmap.skillLevel}`
        .toLowerCase()
        .includes(queryText);
    });
  }, [roadmaps, roadmapModeFilter, roadmapSearch]);
  const recommendedTopic = useMemo(() => {
    if (!currentRoadmap) return null;
    return topics
      .filter((topic) => topic.roadmapId === currentRoadmap.id)
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .find((topic) => topic.status === 'unlocked') || null;
  }, [currentRoadmap, topics]);
  const currentRoadmapProgress = Math.max(0, Math.min(100, currentRoadmap?.progressPercent || 0));

  const topicMap = useMemo(() => {
    const map = new Map<string, Topic>();
    topics.forEach((topic) => map.set(topic.id, topic));
    return map;
  }, [topics]);

  const handleConfirmDelete = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      await deleteRoadmapCascade(deleteTarget.id, user.uid);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to delete roadmap.'));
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

  const renderRoadmapRow = (roadmap: Roadmap) => {
    const Icon = roadmap.mode === 'academic' ? GraduationCap : Compass;
    const progress = Math.max(0, Math.min(100, roadmap.progressPercent || 0));
    return (
      <div
        key={roadmap.id}
        className="flex flex-wrap items-center gap-3 border-b border-zinc-100 py-3 last:border-b-0 dark:border-zinc-800 sm:flex-nowrap"
      >
        <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          roadmap.mode === 'academic'
            ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300'
            : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
        }`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 basis-[45%]">
          <Link
            to={`/roadmaps/${roadmap.id}`}
            state={{ from: roadmapListReturnTo }}
            aria-current={roadmap.id === currentRoadmap?.id ? 'page' : undefined}
            className="block whitespace-normal break-words text-sm font-semibold text-zinc-900 hover:text-blue-700 dark:text-zinc-100 dark:hover:text-blue-300"
          >
            {roadmap.title}
          </Link>
          <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">
            {roadmap.mode === 'academic'
              ? `${roadmap.stagesOrUnits.length} units · ${roadmap.totalTopics} topics`
              : `${roadmap.skillLevel} · ${roadmap.stagesOrUnits.length} stages`}
          </span>
        </div>
        <div className="hidden w-28 shrink-0 items-center gap-2 sm:flex lg:w-36">
          <div
            className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
            role="progressbar"
            aria-label={`${roadmap.title} progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="h-full rounded-full bg-blue-600 dark:bg-blue-500" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <span className="hidden w-10 shrink-0 text-right text-xs tabular-nums text-zinc-500 dark:text-zinc-400 sm:block">
          {progress}%
        </span>
        <Link
          to={`/roadmaps/${roadmap.id}`}
          state={{ from: roadmapListReturnTo }}
          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/40"
        >
          Open
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
        <details className="relative shrink-0">
          <summary
            aria-label={`Actions for ${roadmap.title}`}
            className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </summary>
          <div className="absolute right-0 top-full z-20 mt-1 min-w-36 rounded-lg border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setDeleteTarget(roadmap)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete roadmap
            </button>
          </div>
        </details>
        <div className="flex basis-full items-center gap-2 sm:hidden">
          <div
            className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
            role="progressbar"
            aria-label={`${roadmap.title} progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="h-full rounded-full bg-blue-600 dark:bg-blue-500" style={{ width: `${progress}%` }} />
          </div>
          <span className="shrink-0 text-[10px] tabular-nums text-zinc-500 dark:text-zinc-400">
            {progress}%
          </span>
        </div>
      </div>
    );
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
      <div className="mx-auto flex min-h-full w-full max-w-[1400px] flex-col gap-3 xl:h-full xl:min-h-0">
        {showRoadmapList ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                  {roadmapListTitle}
                </h1>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Browse and manage your learning roadmaps.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                  {filteredRoadmaps.length} {filteredRoadmaps.length === 1 ? 'roadmap' : 'roadmaps'}
                </span>
                <Link
                  to="/create-roadmap"
                  state={{ from: roadmapListReturnTo }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Roadmap
                </Link>
              </div>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="relative block w-full sm:max-w-sm">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={roadmapSearch}
                  onChange={(event) => setRoadmapSearch(event.target.value)}
                  aria-label="Search roadmaps"
                  placeholder="Search by title, subject, or level"
                  className="min-h-10 w-full pl-9 pr-3 text-sm"
                />
              </label>
              <div className="flex flex-wrap gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800">
                {[
                  { label: 'All', mode: null },
                  { label: 'Skill', mode: 'skill' as const },
                  { label: 'Academic', mode: 'academic' as const },
                ].map((filter) => {
                  const active = roadmapModeFilter === filter.mode;
                  const to = filter.mode
                    ? `/dashboard?view=roadmaps&mode=${filter.mode}`
                    : '/dashboard?view=roadmaps';
                  return (
                    <Link
                      key={filter.label}
                      to={to}
                      aria-current={active ? 'page' : undefined}
                      className={`inline-flex min-h-8 items-center rounded-md px-3 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-white'
                          : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                      }`}
                    >
                      {filter.label}
                    </Link>
                  );
                })}
              </div>
            </div>
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                {error}
              </div>
            )}
            {loading ? (
              <LoadingSkeleton rows={5} />
            ) : filteredRoadmaps.length > 0 ? (
              <section className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white px-3 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/80">
                {filteredRoadmaps.map(renderRoadmapRow)}
              </section>
            ) : (
              <p className="rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-400">
                {roadmapSearch.trim()
                  ? 'No roadmaps match your search.'
                  : `You have not created any ${roadmapModeFilter === 'skill' ? 'skill' : roadmapModeFilter === 'academic' ? 'academic' : ''} roadmaps yet.`}
              </p>
            )}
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
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
              >
                {error}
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
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-12 xl:grid-rows-[auto_minmax(11rem,0.82fr)_minmax(16rem,1.18fr)]">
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
                  ].map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <div
                        key={stat.label}
                        className="flex min-h-[82px] items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80 sm:px-4"
                      >
                        <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${stat.iconBackground}`}>
                          <Icon className={`h-5 w-5 shrink-0 ${stat.iconClass}`} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-medium leading-4 text-zinc-500 dark:text-zinc-400 sm:text-[13px]">
                            {stat.label}
                          </p>
                          <p className="mt-0.5 text-[26px] font-semibold leading-7 tabular-nums text-zinc-950 dark:text-white">
                            {stat.value}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </section>

                <div className="grid min-h-[11rem] grid-cols-1 gap-3 xl:col-span-12 xl:min-h-0 xl:grid-cols-12">
                  <section className="flex min-h-[11rem] flex-col gap-4 rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4 dark:border-blue-900/70 dark:from-blue-950/40 dark:to-zinc-900 sm:p-5 xl:col-span-8 xl:min-h-0">
                    {currentRoadmap ? (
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
                                  Next: {recommendedTopic.title}
                                </p>
                              </div>
                            ) : (
                              <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                                Roadmap completed
                              </p>
                            )}
                          </div>
                          {recommendedTopic ? (
                            <Link
                              to={`/roadmaps/${currentRoadmap.id}/topics/${recommendedTopic.id}`}
                              state={{ from: '/dashboard' }}
                              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                            >
                              Continue Learning
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          ) : (
                            <Link
                              to={`/roadmaps/${currentRoadmap.id}`}
                              state={{ from: '/dashboard' }}
                              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                            >
                              Review Roadmap
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          )}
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
                                className="h-full rounded-full bg-blue-600 transition-all dark:bg-blue-500"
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
                            Start your learning journey
                          </h2>
                          <p className="mt-1 max-w-xl text-sm leading-5 text-zinc-600 dark:text-zinc-300">
                            No recent learning activity yet. Choose a roadmap to start a lesson and your progress will appear here.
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
                    className="flex min-h-[11rem] flex-col rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/80 sm:p-5 xl:col-span-4 xl:min-h-0"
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
                      {weeklyActivity.map((day) => {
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
                                className={`w-full rounded-t ${day.count > 0 ? 'bg-blue-600 dark:bg-blue-500' : 'bg-zinc-300 dark:bg-zinc-700'}`}
                                style={{ height: `${barHeight}%` }}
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

                <div className="grid min-h-[16rem] grid-cols-1 gap-3 xl:col-span-12 xl:min-h-0 xl:grid-cols-12">
                  <section className="flex min-h-[16rem] flex-col rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80 sm:p-4 xl:col-span-8 xl:min-h-0 xl:p-3">
                    <div className="mb-1 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold text-zinc-950 dark:text-white">My Roadmaps</h2>
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {roadmaps.length}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {roadmaps.length > recentSkillRoadmaps.length + recentAcademicRoadmaps.length && (
                          <Link
                            to="/dashboard?view=roadmaps"
                            className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-300"
                          >
                            View All
                          </Link>
                        )}
                        <Link
                          to="/create-roadmap"
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/40"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Add roadmap
                        </Link>
                      </div>
                    </div>

                    <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 divide-y divide-zinc-100 dark:divide-zinc-800 xl:grid-cols-2 xl:divide-x xl:divide-y-0">
                      <RoadmapCategorySection
                        mode="skill"
                        roadmaps={recentSkillRoadmaps}
                        totalCount={skillRoadmapCount}
                        onDelete={setDeleteTarget}
                        className="p-3 sm:p-4 xl:pl-0 xl:pr-4"
                      />
                      <RoadmapCategorySection
                        mode="academic"
                        roadmaps={recentAcademicRoadmaps}
                        totalCount={academicRoadmapCount}
                        onDelete={setDeleteTarget}
                        className="p-3 sm:p-4 xl:pl-4 xl:pr-0"
                      />
                    </div>
                  </section>

                  <section
                    aria-labelledby="learning-insights-title"
                    className="flex min-h-[16rem] flex-col rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80 sm:p-4 xl:col-span-4 xl:min-h-0"
                  >
                    <div className="flex items-center justify-between gap-2">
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
                      className="mt-2 flex gap-1 border-b border-zinc-200 dark:border-zinc-800"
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
                      className="flex flex-1 flex-col pt-2"
                    >
                      {insightTab === 'revision' ? (
                        <>
                          {stats.weakConcepts.length === 0 ? (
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
                          )}
                          {stats.weakConcepts.length > 3 && (
                            <button
                              type="button"
                              onClick={() => setShowAllInsights((value) => !value)}
                              className="mt-auto self-start pt-1.5 text-[10px] font-medium text-blue-700 hover:underline dark:text-blue-300"
                            >
                              {showAllInsights ? 'Show less' : 'View all revision concepts'}
                            </button>
                          )}
                        </>
                      ) : insightTab === 'quiz' ? (
                        <>
                          {attempts.length === 0 ? (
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
                          )}
                          {attempts.length > 3 && (
                            <button
                              type="button"
                              onClick={() => setShowAllInsights((value) => !value)}
                              className="mt-auto self-start pt-1.5 text-[10px] font-medium text-blue-700 hover:underline dark:text-blue-300"
                            >
                              {showAllInsights ? 'Show recent only' : 'View all quiz attempts'}
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <div className="grid flex-1 grid-cols-2 gap-2">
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
                          {currentRoadmap && (
                            <Link
                              to={`/roadmaps/${currentRoadmap.id}`}
                              state={{ from: '/dashboard' }}
                              className="mt-2 inline-flex items-center gap-1 self-start text-[10px] font-medium text-blue-700 hover:underline dark:text-blue-300"
                            >
                              View roadmap details
                              <ArrowRight className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          )}
                        </>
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
        description={`This will permanently delete "${deleteTarget?.title || ''}" and its topic progression. This action cannot be undone.`}
        confirmLabel="Delete Roadmap"
        destructive
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}
