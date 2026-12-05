import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  FileSpreadsheet,
  Lock,
  Loader2,
  Plus,
  Trash2,
  Unlock,
  AlertTriangle,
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

export function StudentDashboardPage() {
  const { user, profile, isAdmin } = useAuth();
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Roadmap | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [cloningTemplateId, setCloningTemplateId] = useState<string | null>(null);
  const [curriculumUpdateMessage, setCurriculumUpdateMessage] = useState<string | null>(null);
  const curriculumUpgradeStarted = useRef<string | null>(null);

  const featuredPrebuilt = useMemo(
    () =>
      PREBUILT_ROADMAP_TEMPLATES.filter((t) =>
        ['tpl_skill_frontend', 'tpl_skill_python', 'tpl_acad_dsa', 'tpl_acad_os'].includes(t.id)
      ),
    []
  );

  const handleQuickStartTemplate = async (tpl: RoadmapTemplate) => {
    if (!user || cloningTemplateId) return;
    setCloningTemplateId(tpl.id);
    setError(null);
    try {
      await cloneTemplateToUserRoadmap(user.uid, tpl);
      await loadData();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to start pre-stored roadmap.'));
    } finally {
      setCloningTemplateId(null);
    }
  };

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [rms, tps, atts] = await Promise.all([
        getUserRoadmaps(user.uid),
        getAllUserTopics(user.uid),
        getUserAttempts(user.uid),
      ]);
      setRoadmaps(rms);
      setTopics(tps);
      setAttempts(atts);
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
    const completedTopics = topics.filter((t) => t.status === 'completed').length;
    const unlockedTopics = topics.filter((t) => t.status === 'unlocked').length;
    const lockedTopics = topics.filter((t) => t.status === 'locked').length;
    const progressPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    const avgScore =
      attempts.length > 0
        ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)
        : null;
    const passCount = attempts.filter((a) => a.passed).length;

    const weakConceptCounts = new Map<string, number>();
    const passedTopicIds = new Set(attempts.filter((a) => a.passed).map((a) => a.topicId));
    for (const att of attempts) {
      if (!att.passed && !passedTopicIds.has(att.topicId)) {
        for (const concept of att.weakConcepts || []) {
          weakConceptCounts.set(concept, (weakConceptCounts.get(concept) || 0) + 1);
        }
      }
    }
    const weakConcepts = Array.from(weakConceptCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      totalTopics,
      completedTopics,
      unlockedTopics,
      lockedTopics,
      progressPct,
      avgScore,
      passCount,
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

  const currentRoadmap = roadmaps[0] || null;
  const recommendedTopic = useMemo(() => {
    if (!currentRoadmap) return null;
    const rmTopics = topics
      .filter((t) => t.roadmapId === currentRoadmap.id)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    return rmTopics.find((t) => t.status === 'unlocked') || null;
  }, [currentRoadmap, topics]);

  const topicMap = useMemo(() => {
    const map = new Map<string, Topic>();
    topics.forEach((t) => map.set(t.id, t));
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

  return (
    <DashboardLayout
      breadcrumb="Dashboard"
      primaryAction={
        <Link
          to="/create-roadmap"
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm shadow-blue-950/15 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New Roadmap</span>
        </Link>
      }
    >
      <div className="mx-auto w-full max-w-7xl space-y-6">
        {/* Welcome Header */}
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-blue-700 dark:text-blue-400">
              Your learning space
            </p>
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-zinc-950 dark:text-white sm:text-4xl">
              Welcome back, {profile?.displayName || user?.displayName || 'Learner'}
            </h1>
            <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
              Keep building momentum, one topic at a time.
            </p>
            {profile?.learningGoal && (
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                Focus: <span className="font-medium text-zinc-800 dark:text-zinc-200">{profile.learningGoal}</span>
              </p>
            )}
          </div>
          <Link
            to="/create-roadmap"
            className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-blue-700 transition-colors hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-300 sm:self-auto"
          >
            Explore roadmaps
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}
        {curriculumUpdateMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            {curriculumUpdateMessage}
          </div>
        )}

        {loading ? (
          <div>
            <LoadingSkeleton rows={4} />
          </div>
        ) : (
          <>
            {/* KPI Metrics Strip */}
            <section className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-zinc-200 py-5 xl:grid-cols-4 dark:border-slate-800">
              <div className="border-l-2 border-blue-200 py-1 pl-4 dark:border-blue-800">
                <p className="mb-2 text-xs font-medium text-zinc-500 dark:text-slate-400">Total Roadmaps</p>
                <p className="text-3xl font-semibold tabular-nums text-zinc-950 dark:text-white">
                  {roadmaps.length}
                </p>
              </div>
              <div className="border-l-2 border-blue-200 py-1 pl-4 dark:border-blue-800">
                <p className="mb-2 text-xs font-medium text-zinc-500 dark:text-slate-400">Topics Completed</p>
                <p className="text-3xl font-semibold tabular-nums text-zinc-950 dark:text-white">
                  {stats.completedTopics}{' '}
                  <span className="text-sm font-normal text-zinc-400 dark:text-slate-500">/ {stats.totalTopics}</span>
                </p>
              </div>
              <div className="border-l-2 border-blue-200 py-1 pl-4 dark:border-blue-800">
                <p className="mb-2 text-xs font-medium text-zinc-500 dark:text-slate-400">Overall Progress</p>
                <p className="text-3xl font-semibold tabular-nums text-zinc-950 dark:text-white">
                  {stats.progressPct}%
                </p>
              </div>
              <div className="border-l-2 border-blue-200 py-1 pl-4 dark:border-blue-800">
                <p className="mb-2 text-xs font-medium text-zinc-500 dark:text-slate-400">Quiz Average</p>
                <p className="text-3xl font-semibold tabular-nums text-zinc-950 dark:text-white">
                  {stats.avgScore !== null ? `${stats.avgScore}%` : '—'}
                </p>
                <p className="mt-1 text-[11px] text-zinc-500 dark:text-slate-400 tabular-nums">
                  {attempts.length > 0 ? `${stats.passCount} passed of ${attempts.length}` : 'No attempts yet'}
                </p>
              </div>
            </section>

            {/* Empty State when no roadmaps */}
            {roadmaps.length === 0 ? (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80 xl:col-span-8">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-blue-700 dark:text-blue-400">
                        Pick up where you want
                      </p>
                      <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
                        Popular roadmaps
                      </h2>
                    </div>
                    <Link
                      to="/create-roadmap"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-600 dark:text-blue-400"
                    >
                      <span>View all {PREBUILT_ROADMAP_TEMPLATES.length}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  <div
                    role="region"
                    aria-label="Popular roadmaps"
                    tabIndex={0}
                    className="max-h-72 overflow-y-auto overscroll-contain pr-1"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {featuredPrebuilt.map((tpl) => (
                        <div
                          key={tpl.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 transition-colors hover:border-blue-300 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-blue-700"
                        >
                          <div>
                            <p className="mb-1.5 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                              {tpl.mode === 'academic' ? 'Academic Syllabus' : 'Skill Track'} · {tpl.stagesOrUnits.length} phases ·{' '}
                              {tpl.topicsCount} topics
                            </p>
                            <h3 className="mb-1 text-sm font-bold text-zinc-950 dark:text-white">
                              {tpl.title}
                            </h3>
                            <p className="line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                              {tpl.description}
                            </p>
                          </div>
                          <div>
                            <button
                              type="button"
                              disabled={Boolean(cloningTemplateId)}
                              onClick={() => void handleQuickStartTemplate(tpl)}
                              className="inline-flex items-center gap-1.5 self-start rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                            >
                              {cloningTemplateId === tpl.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Zap className="w-3.5 h-3.5" />
                              )}
                              <span>{cloningTemplateId === tpl.id ? 'Starting...' : 'Start Now'}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                <section className="flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-4 text-zinc-900 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-white xl:col-span-4 xl:self-start">
                  <div>
                    <span className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100 dark:bg-blue-400/10 dark:text-blue-300 dark:ring-blue-400/20">
                      <Compass className="h-5 w-5" />
                    </span>
                    <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">
                      Start learning
                    </p>
                    <h2 className="text-xl font-bold">What do you want to learn?</h2>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                      Choose a skill path or turn your course syllabus into a step-by-step plan.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Link
                      to="/create-roadmap/skill"
                      className="flex items-center justify-between rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Compass className="h-4 w-4" />
                        Skill roadmap
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/create-roadmap/syllabus"
                      className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="inline-flex items-center gap-2">
                        <FileSpreadsheet className="h-4 w-4 text-blue-700 dark:text-blue-300" />
                        Academic syllabus
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </section>
              </div>
            ) : (
              <>
                {/* Current Roadmap & Recommended Next Topic */}
                {currentRoadmap && (
                  <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                    <div className="grid overflow-hidden rounded-2xl border border-blue-200 border-l-4 bg-white text-zinc-900 shadow-sm dark:border-blue-900/60 dark:bg-slate-900/80 dark:text-white md:grid-cols-[220px_minmax(0,1fr)] xl:col-span-8">
                      <div className="border-b border-zinc-200 p-4 dark:border-slate-800 md:border-b-0 md:border-r">
                        <div className="mb-4 flex items-center justify-between">
                          <h2 className="text-sm font-semibold text-zinc-900 dark:text-slate-100">My roadmaps</h2>
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] tabular-nums text-zinc-600 dark:bg-slate-800 dark:text-slate-300">
                            {roadmaps.length}
                          </span>
                        </div>
                        <div
                          role="region"
                          aria-label="Your roadmaps"
                          tabIndex={0}
                          className="max-h-40 space-y-1 overflow-y-auto overscroll-contain pr-1"
                        >
                          {roadmaps.map((rm) => (
                            <div key={rm.id} className="flex items-center gap-1">
                              <Link
                                to={`/roadmaps/${rm.id}`}
                                aria-current={rm.id === currentRoadmap.id ? 'page' : undefined}
                                className={`min-w-0 flex-1 rounded-xl p-2 transition-colors ${
                                  rm.id === currentRoadmap.id
                                    ? 'bg-zinc-100 text-zinc-950 dark:bg-slate-800 dark:text-white'
                                    : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                                }`}
                              >
                                <div className="mb-1.5 flex items-center justify-between gap-2">
                                  <span className="truncate text-xs font-medium">{rm.title}</span>
                                  <span className="shrink-0 text-[10px] tabular-nums text-zinc-500 dark:text-slate-400">
                                    {rm.progressPercent}%
                                  </span>
                                </div>
                                <div className="h-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-slate-700">
                                  <div
                                    className="h-full rounded-full bg-blue-500"
                                    style={{ width: `${rm.progressPercent || 0}%` }}
                                  />
                                </div>
                              </Link>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(rm)}
                                aria-label={`Delete ${rm.title}`}
                                className="shrink-0 rounded-lg p-2 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-red-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                        <Link
                          to="/create-roadmap"
                          className="mt-4 inline-flex items-center gap-2 px-2 text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-950 dark:text-slate-400 dark:hover:text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add a roadmap
                        </Link>
                      </div>

                      <div className="flex min-h-[260px] flex-col justify-between gap-4 border-t border-zinc-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80 md:border-l">
                        <div>
                          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-slate-400">
                            <span className="rounded-full bg-blue-50 px-2.5 py-1 font-medium text-blue-700 dark:bg-blue-400/10 dark:text-blue-300">
                              Continue learning
                            </span>
                            <span>{currentRoadmap.mode === 'academic' ? 'Academic syllabus' : 'Skill track'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{currentRoadmap.skillLevel}</span>
                          </div>
                          <h2 className="max-w-2xl text-xl font-bold leading-snug text-zinc-950 dark:text-white sm:text-2xl">
                            {currentRoadmap.title}
                          </h2>
                          <p className="mt-2 text-sm text-zinc-600 dark:text-slate-400">
                            {currentRoadmap.completedTopics} of {currentRoadmap.totalTopics} topics completed
                          </p>
                          <div className="mt-4 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-blue-500 transition-all duration-300"
                              style={{ width: `${currentRoadmap.progressPercent || 0}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex flex-col justify-between gap-4 border-t border-zinc-200 pt-4 dark:border-slate-800 sm:flex-row sm:items-end">
                          {recommendedTopic ? (
                            <div className="min-w-0">
                              <p className="mb-1 text-xs text-zinc-500 dark:text-slate-400">
                                Next in {recommendedTopic.stageOrUnitTitle}
                              </p>
                              <p className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                                {recommendedTopic.title}
                              </p>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <Award className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                              <span className="text-sm font-semibold text-zinc-900 dark:text-white">Roadmap completed</span>
                            </div>
                          )}
                          {recommendedTopic ? (
                            <Link
                              to={`/roadmaps/${currentRoadmap.id}/topics/${recommendedTopic.id}`}
                              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                            >
                              <BookOpen className="h-4 w-4" />
                              Continue
                            </Link>
                          ) : (
                            <Link
                              to={`/roadmaps/${currentRoadmap.id}`}
                              className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                            >
                              Review roadmap
                              <ArrowRight className="h-4 w-4" />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>

                    <aside className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80 xl:col-span-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                          Your progress
                        </p>
                        <h2 className="mt-1 text-lg font-bold text-zinc-950 dark:text-white">
                          Learning snapshot
                        </h2>
                        <div className="mt-5 flex items-end justify-between">
                          <span className="text-sm text-zinc-600 dark:text-slate-400">Overall completion</span>
                          <span className="text-2xl font-bold tabular-nums text-zinc-950 dark:text-white">
                            {stats.progressPct}%
                          </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-all duration-300"
                            style={{ width: `${stats.progressPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-zinc-50 p-3 dark:bg-slate-950">
                          <p className="text-xs text-zinc-500 dark:text-slate-400">Ready to study</p>
                          <p className="mt-1 text-xl font-semibold tabular-nums text-zinc-950 dark:text-white">
                            {stats.unlockedTopics}
                          </p>
                        </div>
                        <div className="rounded-xl bg-zinc-50 p-3 dark:bg-slate-950">
                          <p className="text-xs text-zinc-500 dark:text-slate-400">Quizzes passed</p>
                          <p className="mt-1 text-xl font-semibold tabular-nums text-zinc-950 dark:text-white">
                            {stats.passCount}
                          </p>
                        </div>
                      </div>

                      <Link
                        to="/assistant"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                      >
                        <Zap className="h-4 w-4" />
                        Learn with AI
                        <ArrowRight className="ml-auto h-4 w-4" />
                      </Link>
                    </aside>
                  </section>
                )}

                <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/80">
                  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-zinc-950 dark:text-white">Weekly learning activity</h2>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        Quiz attempts over the last seven days
                      </p>
                    </div>
                    <span className="text-xs font-medium tabular-nums text-zinc-600 dark:text-zinc-300">
                      {weeklyActivity.reduce((sum, day) => sum + day.count, 0)} attempts
                    </span>
                  </div>
                  {weeklyActivity.every((day) => day.count === 0) ? (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      Your recent quiz activity will appear here.
                    </p>
                  ) : (
                    <div
                      role="img"
                      aria-label={`Quiz attempts over the last seven days: ${weeklyActivity
                        .map((day) => `${day.dateLabel}: ${day.count}`)
                        .join(', ')}`}
                      className="grid grid-cols-7 gap-2 sm:gap-4"
                    >
                      {weeklyActivity.map((day) => {
                        const height = day.count === 0
                          ? 0
                          : Math.max(12, Math.round((day.count / maxWeeklyActivity) * 100));
                        return (
                          <div key={day.dateLabel} className="flex min-w-0 flex-col items-center gap-2">
                            <span className="text-[11px] font-medium tabular-nums text-zinc-600 dark:text-zinc-300">
                              {day.count}
                            </span>
                            <div className="flex h-20 w-full items-end justify-center rounded-lg bg-zinc-50 px-1 dark:bg-slate-950">
                              <div
                                aria-hidden="true"
                                className="w-full max-w-8 rounded-t-md bg-blue-600 transition-all duration-300"
                                style={{ height: `${height}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-zinc-500 dark:text-zinc-400">{day.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <div>
                  {/* Progress Analytics & Recent Activity */}
                  <section className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="rounded-2xl border border-zinc-200/80 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/80">
                    <h2 className="mb-2 text-sm font-bold text-zinc-950 dark:text-white">
                      Recent Quiz Activity
                    </h2>
                    {attempts.length === 0 ? (
                      <p className="py-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        No quiz attempts yet. Complete a topic quiz to see your scores here.
                      </p>
                    ) : (
                      <div
                        role="region"
                        aria-label="Recent quiz attempts"
                        tabIndex={0}
                        className="max-h-32 overflow-auto overscroll-contain"
                      >
                        <table className="min-w-full text-xs text-left">
                          <thead>
                            <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                              <th className="py-2.5 pr-4 font-medium">Topic</th>
                              <th className="py-2.5 px-3 font-medium">Attempt</th>
                              <th className="py-2.5 px-3 font-medium">Score</th>
                              <th className="py-2.5 pl-3 font-medium">Result</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                            {attempts.map((att) => {
                              const t = topicMap.get(att.topicId);
                              return (
                                <tr key={att.id}>
                                  <td className="py-2 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                                    {t ? (
                                      <Link
                                        to={`/roadmaps/${att.roadmapId}/topics/${att.topicId}`}
                                        className="hover:underline text-blue-600 dark:text-blue-400"
                                      >
                                        {t.title}
                                      </Link>
                                    ) : (
                                      att.topicId
                                    )}
                                  </td>
                                  <td className="px-2 py-2 tabular-nums text-zinc-600 dark:text-zinc-400">
                                    #{att.attemptNumber}
                                  </td>
                                  <td className="px-2 py-2 font-semibold tabular-nums text-zinc-950 dark:text-white">
                                    {att.score}%
                                  </td>
                                  <td className="py-2 pl-2">
                                    {att.passed ? (
                                      <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Passed
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                                        <AlertTriangle className="w-3.5 h-3.5" />
                                        Needs Review
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 rounded-2xl border border-zinc-200/80 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/80">
                    <div>
                    <h2 className="mb-2 text-sm font-bold text-zinc-950 dark:text-white">
                        Topic Breakdown
                      </h2>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-lg bg-zinc-50 px-2 py-1.5 text-center dark:bg-zinc-800/60">
                        <span className="inline-flex items-center justify-center gap-1 text-[10px] text-zinc-600 dark:text-zinc-400">
                          <CheckCircle2 className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                          Completed
                        </span>
                        <p className="text-sm font-semibold tabular-nums">{stats.completedTopics}</p>
                      </div>
                      <div className="rounded-lg bg-zinc-50 px-2 py-1.5 text-center dark:bg-zinc-800/60">
                        <span className="inline-flex items-center justify-center gap-1 text-[10px] text-zinc-600 dark:text-zinc-400">
                          <Unlock className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                          Unlocked
                        </span>
                        <p className="text-sm font-semibold tabular-nums">{stats.unlockedTopics}</p>
                      </div>
                      <div className="rounded-lg bg-zinc-50 px-2 py-1.5 text-center dark:bg-zinc-800/60">
                        <span className="inline-flex items-center justify-center gap-1 text-[10px] text-zinc-600 dark:text-zinc-400">
                          <Lock className="h-3 w-3 text-zinc-400" />
                          Locked
                        </span>
                        <p className="text-sm font-semibold tabular-nums">{stats.lockedTopics}</p>
                      </div>
                      </div>
                    </div>

                  <div className="border-t border-zinc-200/80 pt-2 dark:border-zinc-800">
                    <h3 className="mb-1 text-xs font-bold text-zinc-950 dark:text-white">
                        Concepts to Revise
                      </h3>
                      {attempts.length === 0 ? (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                          Concepts you miss on topic quizzes will show up here for easy review.
                        </p>
                      ) : stats.weakConcepts.length === 0 ? (
                        <p className="text-xs text-blue-600 dark:text-blue-400 leading-relaxed">
                          Nothing flagged for revision right now.
                        </p>
                      ) : (
                        <ul
                          aria-label="Concepts to revise"
                          className="max-h-20 space-y-1 overflow-y-auto overscroll-contain pr-1 text-xs"
                        >
                          {stats.weakConcepts.map(([concept, count]) => (
                            <li key={concept} className="flex items-center justify-between text-zinc-700 dark:text-zinc-300">
                              <span>{concept}</span>
                              <span className="text-xs text-blue-600 dark:text-blue-400 tabular-nums">
                                {count} missed
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </section>
                </div>
              </>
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
