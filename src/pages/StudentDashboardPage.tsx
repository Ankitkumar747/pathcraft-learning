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
  FileSpreadsheet,
  Loader2,
  Lock,
  MoreHorizontal,
  Plus,
  Trash2,
  Unlock,
  Zap,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import {
  cloneTemplateToUserRoadmap,
  deleteRoadmapCascade,
  getAllUserTopics,
  getUserAttempts,
  getUserRoadmaps,
  standardizeExistingUserRoadmaps,
} from '../services/firestoreService';
import { PREBUILT_ROADMAP_TEMPLATES } from '../data/prebuiltRoadmaps';
import type { AssessmentAttempt, Roadmap, RoadmapTemplate, Topic } from '../types/models';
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

export function StudentDashboardPage() {
  const { user, profile, isAdmin } = useAuth();
  const [searchParams] = useSearchParams();
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Roadmap | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [cloningTemplateId, setCloningTemplateId] = useState<string | null>(null);
  const [curriculumUpdateMessage, setCurriculumUpdateMessage] = useState<string | null>(null);
  const [insightTab, setInsightTab] = useState<InsightTab>('revision');
  const [showAllInsights, setShowAllInsights] = useState(false);
  const curriculumUpgradeStarted = useRef<string | null>(null);
  const showRoadmapList = searchParams.get('view') === 'roadmaps';

  const featuredPrebuilt = useMemo(
    () =>
      PREBUILT_ROADMAP_TEMPLATES.filter((template) =>
        ['tpl_skill_frontend', 'tpl_skill_python', 'tpl_acad_dsa', 'tpl_acad_os'].includes(template.id)
      ),
    []
  );

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [loadedRoadmaps, loadedTopics, loadedAttempts] = await Promise.all([
        getUserRoadmaps(user.uid),
        getAllUserTopics(user.uid),
        getUserAttempts(user.uid),
      ]);
      setRoadmaps(loadedRoadmaps);
      setTopics(loadedTopics);
      setAttempts(loadedAttempts);
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  };

  const handleQuickStartTemplate = async (template: RoadmapTemplate) => {
    if (!user || cloningTemplateId) return;
    setCloningTemplateId(template.id);
    setError(null);
    try {
      await cloneTemplateToUserRoadmap(user.uid, template);
      await loadData();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to start pre-stored roadmap.'));
    } finally {
      setCloningTemplateId(null);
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

  const currentRoadmap = roadmaps[0] || null;
  const recommendedTopic = useMemo(() => {
    if (!currentRoadmap) return null;
    return topics
      .filter((topic) => topic.roadmapId === currentRoadmap.id)
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .find((topic) => topic.status === 'unlocked') || null;
  }, [currentRoadmap, topics]);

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
    const Icon = roadmap.mode === 'academic' ? FileSpreadsheet : Compass;
    const progress = Math.max(0, Math.min(100, roadmap.progressPercent || 0));
    return (
      <div
        key={roadmap.id}
        className="flex flex-wrap items-center gap-2.5 border-b border-zinc-100 py-2 last:border-b-0 dark:border-zinc-800 sm:flex-nowrap sm:gap-3"
      >
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <Link
            to={`/roadmaps/${roadmap.id}`}
            state={{ from: showRoadmapList ? '/dashboard?view=roadmaps' : '/dashboard' }}
            aria-current={roadmap.id === currentRoadmap?.id ? 'page' : undefined}
            className="block truncate text-xs font-semibold text-zinc-900 hover:text-blue-700 dark:text-zinc-100 dark:hover:text-blue-300"
            title={roadmap.title}
          >
            {roadmap.title}
          </Link>
          <span className="mt-0.5 block text-[10px] text-zinc-500 dark:text-zinc-400">
            {roadmap.mode === 'academic' ? 'Academic syllabus' : 'Skill roadmap'}
            {roadmap.mode === 'skill' ? ` · ${roadmap.skillLevel}` : ''}
          </span>
        </div>
        <div className="hidden w-24 shrink-0 items-center gap-2 sm:flex lg:w-32">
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
        <span className="hidden w-9 shrink-0 text-right text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400 sm:block">
          {progress}%
        </span>
        <Link
          to={`/roadmaps/${roadmap.id}`}
          state={{ from: showRoadmapList ? '/dashboard?view=roadmaps' : '/dashboard' }}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/40"
        >
          Open
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
        <details className="relative shrink-0">
          <summary
            aria-label={`Actions for ${roadmap.title}`}
            className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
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
        <div className="ml-11 flex basis-full items-center gap-2 sm:hidden">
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
  const displayedRoadmaps = showRoadmapList ? roadmaps : roadmaps.slice(0, 3);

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
      <div className="mx-auto flex min-h-full w-full max-w-[1400px] flex-col gap-3">
        {showRoadmapList ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                  My Roadmaps
                </h1>
              </div>
              <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                {roadmaps.length} {roadmaps.length === 1 ? 'roadmap' : 'roadmaps'}
              </span>
            </div>
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                {error}
              </div>
            )}
            {loading ? (
              <LoadingSkeleton rows={5} />
            ) : roadmaps.length > 0 ? (
              <section className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white px-3 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/80">
                {roadmaps.map(renderRoadmapRow)}
              </section>
            ) : (
              <p className="rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-400">
                You have not created a roadmap yet.
              </p>
            )}
          </>
        ) : (
          <>
            <header className="flex min-h-8 items-center justify-between gap-3">
              <h1 className="text-[26px] font-semibold leading-8 tracking-tight text-zinc-950 dark:text-white">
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
              <div className="grid flex-1 grid-cols-1 gap-3 xl:grid-cols-12 xl:grid-rows-[auto_minmax(150px,0.8fr)_minmax(200px,1fr)]">
                <section
                  aria-label="Overview statistics"
                  className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:col-span-12"
                >
                  {[
                    {
                      label: 'Total Roadmaps',
                      value: String(roadmaps.length),
                      icon: Compass,
                      iconClass: 'text-blue-600 dark:text-blue-400',
                    },
                    {
                      label: 'Topics Completed',
                      value: `${stats.completedTopics}/${stats.totalTopics}`,
                      icon: CheckCircle2,
                      iconClass: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      label: 'Overall Progress',
                      value: `${stats.progressPct}%`,
                      icon: Zap,
                      iconClass: 'text-blue-600 dark:text-blue-400',
                    },
                    {
                      label: 'Quiz Average',
                      value: stats.avgScore !== null ? `${stats.avgScore}%` : '—',
                      icon: Award,
                      iconClass: 'text-amber-600 dark:text-amber-400',
                    },
                  ].map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <div
                        key={stat.label}
                        className="flex min-h-[72px] items-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/80"
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${stat.iconClass}`} aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                            {stat.label}
                          </p>
                          <p className="mt-0.5 text-lg font-semibold leading-5 tabular-nums text-zinc-950 dark:text-white">
                            {stat.value}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </section>

                <div className="grid min-h-[150px] grid-cols-1 gap-3 xl:col-span-12 xl:grid-cols-12">
                  <section className="flex min-h-[150px] flex-col justify-between gap-3 rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-3.5 dark:border-blue-900/70 dark:from-blue-950/40 dark:to-zinc-900 xl:col-span-8">
                    {currentRoadmap ? (
                      <>
                        <div className="min-w-0">
                          <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[10px] font-medium text-blue-700 dark:text-blue-300">
                            <span>Continue Learning</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {currentRoadmap.mode === 'academic' ? 'Academic syllabus' : 'Skill roadmap'}
                            </span>
                          </div>
                          <h2 className="break-words text-base font-semibold leading-snug text-zinc-950 dark:text-white">
                            {currentRoadmap.title}
                          </h2>
                          {recommendedTopic ? (
                            <p className="mt-1 break-words text-xs text-zinc-600 dark:text-zinc-300">
                              Next: <span className="font-medium">{recommendedTopic.title}</span>
                            </p>
                          ) : (
                            <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              Roadmap completed
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <div
                              className="h-1.5 overflow-hidden rounded-full bg-blue-100 dark:bg-zinc-800"
                              role="progressbar"
                              aria-label={`${currentRoadmap.title} completion`}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={currentRoadmap.progressPercent || 0}
                            >
                              <div
                                className="h-full rounded-full bg-blue-600 transition-all dark:bg-blue-500"
                                style={{ width: `${currentRoadmap.progressPercent || 0}%` }}
                              />
                            </div>
                            <p className="mt-1 text-[10px] tabular-nums text-zinc-600 dark:text-zinc-400">
                              {currentRoadmap.completedTopics}/{currentRoadmap.totalTopics} topics completed
                            </p>
                          </div>
                          {recommendedTopic ? (
                            <Link
                              to={`/roadmaps/${currentRoadmap.id}/topics/${recommendedTopic.id}`}
                              state={{ from: '/dashboard' }}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                            >
                              Continue
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          ) : (
                            <Link
                              to={`/roadmaps/${currentRoadmap.id}`}
                              state={{ from: '/dashboard' }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-950/50"
                            >
                              Review
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="flex h-full flex-col items-start justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
                            Continue Learning
                          </p>
                          <h2 className="mt-1 text-base font-semibold text-zinc-950 dark:text-white">
                            Start your first roadmap
                          </h2>
                          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                            Choose a skill or follow your academic syllabus.
                          </p>
                        </div>
                        <Link
                          to="/create-roadmap"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                        >
                          Create Roadmap
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </section>

                  <section
                    aria-labelledby="weekly-activity-title"
                    className="flex min-h-[150px] flex-col rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80 xl:col-span-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2
                        id="weekly-activity-title"
                        className="text-sm font-semibold text-zinc-950 dark:text-white"
                      >
                        Weekly Activity
                      </h2>
                      <span className="whitespace-nowrap text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                        {weeklyAttemptCount} {weeklyAttemptCount === 1 ? 'attempt' : 'attempts'}
                      </span>
                    </div>
                    <div
                      role="img"
                      aria-label={`Quiz attempts in the last seven days: ${weeklyActivity
                        .map((day) => `${day.dateLabel}: ${day.count}`)
                        .join(', ')}`}
                      className="mt-2 grid flex-1 grid-cols-7 items-end gap-1.5"
                    >
                      {weeklyActivity.map((day) => {
                        const barHeight =
                          day.count === 0
                            ? 0
                            : Math.max(12, Math.round((day.count / maxWeeklyActivity) * 100));
                        return (
                          <div
                            key={day.dateLabel}
                            className="flex min-w-0 flex-col items-center justify-end gap-1"
                          >
                            <span className="text-[9px] tabular-nums text-zinc-500 dark:text-zinc-400">
                              {day.count || ''}
                            </span>
                            <div className="flex h-12 w-full max-w-8 items-end overflow-hidden rounded-t bg-zinc-100 dark:bg-zinc-800">
                              <div
                                aria-hidden="true"
                                className="w-full rounded-t bg-blue-600 dark:bg-blue-500"
                                style={{ height: `${barHeight}%` }}
                              />
                            </div>
                            <span className="text-[9px] text-zinc-500 dark:text-zinc-400">
                              {day.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>

                <div className="grid min-h-[200px] grid-cols-1 gap-3 xl:col-span-12 xl:grid-cols-12">
                  <section className="flex min-h-[200px] flex-col rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80 xl:col-span-8">
                    <div className="mb-1 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">My Roadmaps</h2>
                        <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {roadmaps.length}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {roadmaps.length > 3 && (
                          <Link
                            to="/dashboard?view=roadmaps"
                            className="text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-300"
                          >
                            View All
                          </Link>
                        )}
                        <Link
                          to="/create-roadmap"
                          aria-label="Add a roadmap"
                          className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 hover:text-blue-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-blue-300"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>

                    {roadmaps.length > 0 ? (
                      <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {displayedRoadmaps.map(renderRoadmapRow)}
                      </div>
                    ) : (
                      <div className="mt-1 grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                        {featuredPrebuilt.map((template) => (
                          <div
                            key={template.id}
                            className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-zinc-100 px-2.5 py-1.5 dark:border-zinc-800"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                                {template.title}
                              </p>
                              <p className="text-[9px] text-zinc-500 dark:text-zinc-400">
                                {template.mode === 'academic' ? 'Academic syllabus' : 'Skill roadmap'}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={Boolean(cloningTemplateId)}
                              onClick={() => void handleQuickStartTemplate(template)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700 transition-colors hover:bg-blue-100 disabled:opacity-60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950"
                            >
                              {cloningTemplateId === template.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                              ) : (
                                <Zap className="h-3 w-3" aria-hidden="true" />
                              )}
                              Start
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section
                    aria-labelledby="learning-insights-title"
                    className="flex min-h-[200px] flex-col rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80 xl:col-span-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2
                        id="learning-insights-title"
                        className="text-sm font-semibold text-zinc-950 dark:text-white"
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
                          className={`border-b-2 px-2 py-1.5 text-[11px] font-medium transition-colors ${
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
