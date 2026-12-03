import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleDot,
  ClipboardCheck,
  FolderTree,
  GitBranch,
  Lock,
  MessageSquare,
  Unlock,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { getRoadmapSubtopics, getRoadmapWithTopics } from '../services/firestoreService';
import type { Roadmap, Subtopic, Topic } from '../types/models';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { formatFriendlyError } from '../utils/errorFormat';

type TopicFilter = 'all' | 'unlocked' | 'completed';

function splitIntoSubgroups<T>(items: T[], size = 4): T[][] {
  if (items.length <= size) return [items];
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    groups.push(items.slice(i, i + size));
  }
  return groups;
}

export function RoadmapViewPage() {
  const { roadmapId } = useParams<{ roadmapId: string }>();
  const { user } = useAuth();
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [subtopics, setSubtopics] = useState<Subtopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>({});
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<TopicFilter>('all');
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!roadmapId || !user) return;
    setLoading(true);
    Promise.all([getRoadmapWithTopics(roadmapId), getRoadmapSubtopics(user.uid, roadmapId)])
      .then(([{ roadmap: rm, topics: tps }, subs]) => {
        setRoadmap(rm);
        setTopics(tps);
        setSubtopics(subs);

        if (rm) {
          const activeStageIds = new Set(
            tps.filter((topic) => topic.status === 'unlocked').map((topic) => topic.stageOrUnitId)
          );
          if (activeStageIds.size === 0 && rm.stagesOrUnits[0]) {
            activeStageIds.add(rm.stagesOrUnits[0].id);
          }
          const initialCollapsed: Record<string, boolean> = {};
          rm.stagesOrUnits.forEach((stage) => {
            initialCollapsed[stage.id] = !activeStageIds.has(stage.id);
          });
          setCollapsedStages(initialCollapsed);
        } else {
          setCollapsedStages({});
        }

        // Expand active/unlocked topics (or first topic) by default so the tree shows subtopics right away
        const initialExpanded: Record<string, boolean> = {};
        const hasUnlocked = tps.some((t) => t.status === 'unlocked');
        tps.forEach((t, idx) => {
          if (t.status === 'unlocked' || (!hasUnlocked && idx === 0)) {
            initialExpanded[t.id] = true;
          }
        });
        setExpandedTopics(initialExpanded);
      })
      .catch((err) => {
        setError(formatFriendlyError(err, 'Unable to load roadmap.'));
      })
      .finally(() => setLoading(false));
  }, [roadmapId, user?.uid]);

  const topicById = useMemo(() => {
    const map = new Map<string, Topic>();
    topics.forEach((t) => map.set(t.id, t));
    return map;
  }, [topics]);

  const subtopicsByTopicId = useMemo(() => {
    const map = new Map<string, Subtopic[]>();
    for (const s of subtopics) {
      const list = map.get(s.topicId) || [];
      list.push(s);
      map.set(s.topicId, list);
    }
    map.forEach((list, k) => {
      map.set(
        k,
        [...list].sort((a, b) => a.orderIndex - b.orderIndex)
      );
    });
    return map;
  }, [subtopics]);

  const groupedStages = useMemo(() => {
    if (!roadmap) return [];
    const byStage = new Map<string, Topic[]>();
    for (const t of topics) {
      if (filter === 'unlocked' && t.status !== 'unlocked') continue;
      if (filter === 'completed' && t.status !== 'completed') continue;
      const list = byStage.get(t.stageOrUnitId) || [];
      list.push(t);
      byStage.set(t.stageOrUnitId, list);
    }
    return (roadmap.stagesOrUnits || [])
      .map((st, originalIdx) => ({
        ...st,
        originalIdx,
        topics: (byStage.get(st.id) || []).sort((a, b) => a.orderIndex - b.orderIndex),
      }))
      .filter((st) => filter === 'all' || st.topics.length > 0);
  }, [roadmap, topics, filter]);

  const totalSubtopicsCount = useMemo(() => {
    if (subtopics.length > 0) return subtopics.length;
    return topics.reduce((sum, t) => sum + (t.subtopics?.length || 0), 0);
  }, [subtopics.length, topics]);

  const nextTopic = topics.find((topic) => topic.status === 'unlocked');
  const progressPercent = Math.max(0, Math.min(100, roadmap?.progressPercent || 0));

  const toggleStage = (stageId: string) => {
    setCollapsedStages((prev) => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  const toggleTopicBranch = (topicId: string) => {
    setExpandedTopics((prev) => ({ ...prev, [topicId]: !prev[topicId] }));
  };

  const handleExpandAll = () => {
    setCollapsedStages({});
    const allOpen: Record<string, boolean> = {};
    topics.forEach((t) => {
      allOpen[t.id] = true;
    });
    setExpandedTopics(allOpen);
  };

  const handleCollapseAll = () => {
    const allClosed: Record<string, boolean> = {};
    (roadmap?.stagesOrUnits || []).forEach((s) => {
      allClosed[s.id] = true;
    });
    setCollapsedStages(allClosed);
    setExpandedTopics({});
  };

  return (
    <DashboardLayout
      breadcrumb={roadmap ? `Roadmaps / ${roadmap.title}` : 'Roadmap'}
      primaryAction={
        roadmap && (
          <Link
            to={`/assistant?roadmapId=${roadmap.id}`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Ask AI Tutor</span>
          </Link>
        )
      }
    >
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <div className="p-6 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      ) : !roadmap ? (
        <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center">
          <h1 className="text-xl font-bold mb-2">Roadmap not found</h1>
          <Link to="/dashboard" className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline">
            Return to Dashboard
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header & Overall Progress */}
          <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-sm">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white mb-4"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </Link>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
              <div>
                <div className="text-xs flex flex-wrap items-center gap-2 mb-2">
                  <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 font-medium text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
                    {roadmap.mode === 'academic' ? 'Academic Syllabus' : 'Skill Roadmap'}
                  </span>
                  <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white/80 px-2.5 py-1 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-300">
                    {roadmap.skillLevel}
                  </span>
                  <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white/80 px-2.5 py-1 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-300">
                    {roadmap.subjectOrSkill}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
                  {roadmap.title}
                </h1>
              </div>

              <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                <div className="text-left md:text-right">
                  <p className="text-2xl font-bold tabular-nums text-zinc-950 dark:text-white">
                    {progressPercent}%
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {roadmap.completedTopics} of {roadmap.totalTopics} topics completed
                  </p>
                </div>
                {nextTopic && (
                  <Link
                    to={`/roadmaps/${roadmap.id}/topics/${nextTopic.id}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:bg-blue-500 dark:hover:bg-blue-400 dark:focus-visible:ring-offset-zinc-900"
                  >
                    <span>Continue learning</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
              </div>
            </div>

            <div
              role="progressbar"
              aria-label="Roadmap completion"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercent}
              aria-valuetext={`${progressPercent}% complete`}
              className="w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden mb-5"
            >
              <div
                className="h-full rounded-full bg-[#0071e3] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Tree Controls Bar */}
            <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
                {(
                  [
                    { key: 'all', label: 'All Topics' },
                    { key: 'unlocked', label: 'Current' },
                    { key: 'completed', label: 'Completed' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    aria-pressed={filter === tab.key}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      filter === tab.key
                        ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExpandAll}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={handleCollapseAll}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Collapse All
                </button>
              </div>
            </div>
          </section>

          {lockedNotice && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-4 text-sm text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 shrink-0" />
                <span>{lockedNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setLockedNotice(null)}
                className="text-xs font-medium underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Hierarchical Tree View: Root -> Subgroups (Stages/Units) -> Topics -> Subtopic Subgroups -> Subtopics */}
          <section className="pb-6">
            {/* Level 1: Root Node */}
            <div className="rounded-2xl bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 inline-flex items-center justify-center shrink-0">
                  <FolderTree className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                    Roadmap Tree Root
                  </p>
                  <h2 className="text-base sm:text-lg font-bold truncate">
                    {roadmap.title}
                  </h2>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 dark:text-zinc-300 tabular-nums shrink-0">
                <span>
                  {roadmap.stagesOrUnits.length}{' '}
                  {roadmap.mode === 'academic' ? 'unit subgroups' : 'stage subgroups'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{roadmap.totalTopics} topics</span>
                <span aria-hidden="true">·</span>
                <span>{totalSubtopicsCount} subtopics</span>
              </div>
            </div>

            {groupedStages.length === 0 ? (
              <div className="mt-6 p-6 rounded-2xl bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 text-center text-sm text-zinc-500 dark:text-zinc-400">
                No topics match the selected filter.
              </div>
            ) : (
              /* Main Tree Trunk */
              <div className="relative ml-4 sm:ml-6 pl-6 sm:pl-8 pt-6 space-y-6">
                {/* Vertical Trunk Line */}
                <div
                  aria-hidden="true"
                  className="absolute left-0 top-0 bottom-8 w-0.5 bg-blue-300 dark:bg-blue-800"
                />

                {groupedStages.map((stage, stageIdx) => {
                  const isStageCollapsed = Boolean(collapsedStages[stage.id]);
                  const allStageTopics = topics.filter((topic) => topic.stageOrUnitId === stage.id);
                  const stageCompleted = allStageTopics.filter((topic) => topic.status === 'completed').length;
                  const stageHasUnlocked = allStageTopics.some((topic) => topic.status === 'unlocked');
                  const stageIsComplete =
                    allStageTopics.length > 0 && stageCompleted === allStageTopics.length;
                  const stagePct =
                    allStageTopics.length > 0
                      ? Math.round((stageCompleted / allStageTopics.length) * 100)
                      : 0;
                  const stageStatus = stageIsComplete
                    ? 'Completed'
                    : stageHasUnlocked
                    ? 'In progress'
                    : 'Upcoming';
                  const stageStatusClass = stageIsComplete
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : stageHasUnlocked
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400';
                  const isLastStage = stageIdx === groupedStages.length - 1;
                  const subgroupPrefix =
                    roadmap.mode === 'academic'
                      ? `Unit ${stage.originalIdx + 1}`
                      : `Subgroup ${stage.originalIdx + 1}`;

                  return (
                    <div key={stage.id} className="relative">
                      {/* Mask trunk below last subgroup */}
                      {isLastStage && (
                        <div
                          aria-hidden="true"
                          className="absolute -left-6 sm:-left-8 top-7 bottom-0 w-1 bg-[#FAFAFB] dark:bg-zinc-950"
                        />
                      )}

                      {/* Horizontal Branch from Main Trunk to Subgroup Node */}
                      <div
                        aria-hidden="true"
                        className="absolute -left-6 sm:-left-8 top-7 w-6 sm:w-8 h-0.5 bg-blue-300 dark:bg-blue-800"
                      />
                      {/* Trunk Junction Dot */}
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[29px] sm:-left-[37px] top-[22px] w-2.5 h-2.5 rounded-full border-2 border-[#FAFAFB] dark:border-zinc-950 ${
                          stageCompleted === stage.topics.length && stage.topics.length > 0
                            ? 'bg-emerald-600'
                            : stageCompleted > 0 || stage.topics.some((t) => t.status === 'unlocked')
                            ? 'bg-blue-600'
                            : 'bg-zinc-400 dark:bg-zinc-600'
                        }`}
                      />

                      {/* Level 2: Subgroup Card */}
                      <div
                        className={`rounded-2xl bg-white dark:bg-zinc-900/70 border overflow-hidden ${
                          stageHasUnlocked
                            ? 'border-blue-200 dark:border-blue-900/80 shadow-sm'
                            : 'border-zinc-200/80 dark:border-zinc-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleStage(stage.id)}
                          aria-expanded={!isStageCollapsed}
                          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                              <span className="font-mono font-medium text-blue-600 dark:text-blue-400">
                                {subgroupPrefix}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {stageCompleted}/{allStageTopics.length} topics done ({stagePct}%)
                              </span>
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${stageStatusClass}`}
                              >
                                {stageStatus}
                              </span>
                            </div>
                            <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white truncate">
                              {stage.title}
                            </h3>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="hidden sm:block w-24 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                              <div
                                className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-300"
                                style={{ width: `${stagePct}%` }}
                              />
                            </div>
                            {isStageCollapsed ? (
                              <ChevronRight className="w-5 h-5 text-zinc-400" />
                            ) : (
                              <ChevronDown className="w-5 h-5 text-zinc-400" />
                            )}
                          </div>
                        </button>

                        {/* Subgroup -> Level 3 Topic Branches */}
                        {!isStageCollapsed && (
                          <div className="px-4 sm:px-6 pb-6 pt-3 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/30">
                            <div
                              role="region"
                              aria-label={`${stage.title} topic path`}
                              tabIndex={0}
                              className="overflow-x-auto overscroll-x-contain pb-2"
                            >
                              <div className="relative min-w-max pt-7 sm:min-w-full">
                                <div
                                  aria-hidden="true"
                                  className="absolute left-5 right-5 top-3 h-0.5 rounded-full bg-blue-200 dark:bg-blue-900"
                                />
                                <div className="relative flex items-start gap-4">
                              {stage.topics.map((topic) => {
                                const prereqNames = (topic.prerequisites || [])
                                  .map((pid) => topicById.get(pid)?.title)
                                  .filter(Boolean);

                                const isLocked = topic.status === 'locked';
                                const isCompleted = topic.status === 'completed';
                                const isTopicExpanded = Boolean(expandedTopics[topic.id]);
                                const storedSubs = subtopicsByTopicId.get(topic.id) || [];
                                const displaySubs =
                                  storedSubs.length > 0
                                    ? storedSubs
                                    : (topic.subtopics || []).map((title, idx) => ({
                                        id: `${topic.id}_sub_${idx}`,
                                        title,
                                        status: (isCompleted
                                          ? 'completed'
                                          : idx === 0
                                          ? 'current'
                                          : 'pending') as Subtopic['status'],
                                        orderIndex: idx,
                                      }));

                                const completedSubCount = displaySubs.filter(
                                  (s) => s.status === 'completed'
                                ).length;
                                const allSubsDone =
                                  displaySubs.length > 0 && completedSubCount === displaySubs.length;
                                const subtopicSubgroups = splitIntoSubgroups(displaySubs, 4);

                                return (
                                  <div key={topic.id} className="relative min-w-[280px] flex-1 basis-[280px] max-w-[420px]">
                                    <span
                                      aria-hidden="true"
                                      className={`absolute -top-[20px] left-[15px] z-10 h-2.5 w-2.5 rounded-full border-2 border-[#FAFAFB] dark:border-zinc-950 ${
                                        isCompleted
                                          ? 'bg-emerald-600'
                                          : isLocked
                                          ? 'bg-zinc-400 dark:bg-zinc-600'
                                          : 'bg-blue-600'
                                      }`}
                                    />
                                    <div
                                      aria-hidden="true"
                                      className="absolute -top-3 left-5 h-3 w-0.5 bg-blue-300 dark:bg-blue-800"
                                    />

                                    {/* Level 3: Parent Topic Node */}
                                    <div
                                      className={`rounded-xl border p-4 sm:p-5 transition-colors ${
                                        isCompleted
                                          ? 'border-emerald-200 dark:border-emerald-900 bg-white dark:bg-zinc-900'
                                          : isLocked
                                          ? 'border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-900/40 opacity-85'
                                          : 'border-blue-300 dark:border-blue-800 bg-white dark:bg-zinc-900 shadow-[0_1px_3px_rgba(37,99,235,0.08)]'
                                      }`}
                                    >
                                      <div className="flex flex-col gap-3">
                                        <div className="space-y-1.5 min-w-0">
                                          <div className="flex flex-wrap items-center gap-2 text-xs">
                                            {isCompleted ? (
                                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                Completed ({topic.bestScore}%)
                                              </span>
                                            ) : isLocked ? (
                                              <span className="inline-flex items-center gap-1 font-medium text-zinc-500 dark:text-zinc-400">
                                                <Lock className="w-3.5 h-3.5" />
                                                Locked
                                              </span>
                                            ) : (
                                              <span className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400">
                                                <Unlock className="w-3.5 h-3.5" />
                                                Current Topic
                                              </span>
                                            )}

                                            {displaySubs.length > 0 && (
                                              <>
                                                <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                                                  ·
                                                </span>
                                                <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                                                  {completedSubCount}/{displaySubs.length} subtopics
                                                </span>
                                              </>
                                            )}

                                            {topic.isPrerequisiteBridge && (
                                              <>
                                                <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                                                  ·
                                                </span>
                                                <span className="text-amber-700 dark:text-amber-400 font-medium">
                                                  Prerequisite Refresher
                                                </span>
                                              </>
                                            )}
                                          </div>

                                          <h4 className="text-base font-bold text-zinc-950 dark:text-white">
                                            {topic.title}
                                          </h4>

                                          {topic.description && (
                                            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                                              {topic.description}
                                            </p>
                                          )}

                                          {prereqNames.length > 0 && (
                                            <p className="text-xs text-zinc-500 dark:text-zinc-400 pt-0.5">
                                              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                                                Requires:
                                              </span>{' '}
                                              {prereqNames.join(', ')}
                                            </p>
                                          )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                                          {displaySubs.length > 0 && (
                                            <button
                                              type="button"
                                              onClick={() => toggleTopicBranch(topic.id)}
                                              aria-expanded={isTopicExpanded}
                                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                                            >
                                              <GitBranch className="w-3.5 h-3.5 text-zinc-400" />
                                              <span>{isTopicExpanded ? 'Hide Tree' : `Branch (${displaySubs.length})`}</span>
                                            </button>
                                          )}

                                          {isLocked ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setLockedNotice(
                                                  `Locked: Pass the quiz for ${
                                                    prereqNames.length > 0
                                                      ? `"${prereqNames.join(', ')}"`
                                                      : 'the previous topic'
                                                  } first to unlock "${topic.title}".`
                                                )
                                              }
                                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 rounded-xl cursor-not-allowed whitespace-nowrap"
                                            >
                                              <Lock className="w-3.5 h-3.5" />
                                              <span>Locked</span>
                                            </button>
                                          ) : (
                                            <Link
                                              to={`/roadmaps/${roadmap.id}/topics/${topic.id}`}
                                              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                                                isCompleted
                                                  ? 'border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/30'
                                                  : 'bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 text-white'
                                              }`}
                                            >
                                              <span>{isCompleted ? 'Review Topic' : 'Study Topic'}</span>
                                              <ArrowRight className="w-3.5 h-3.5" />
                                            </Link>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Level 4: Subtopics Sub-Tree (Divided into Subgroups when >4 subtopics) */}
                                    {isTopicExpanded && displaySubs.length > 0 && (
                                      <div className="relative ml-3 pl-4 pt-3 space-y-3">
                                        {/* Topic-to-Subtopics Vertical Branch Line */}
                                        <div
                                          aria-hidden="true"
                                          className="absolute left-0 top-0 bottom-5 w-0.5 bg-blue-200 dark:bg-blue-900"
                                        />

                                        {subtopicSubgroups.map((chunk, groupIdx) => {
                                          const hasMultipleSubgroups = subtopicSubgroups.length > 1;
                                          const chunkDone = chunk.filter(
                                            (s) => s.status === 'completed'
                                          ).length;
                                          const groupLetter = String.fromCharCode(65 + groupIdx);
                                          const startNum = groupIdx * 4 + 1;
                                          const endNum = startNum + chunk.length - 1;

                                          return (
                                            <div key={`${topic.id}_grp_${groupIdx}`} className="relative space-y-2">
                                              {hasMultipleSubgroups && (
                                                <div className="relative flex items-center gap-2 pt-1">
                                                  <div
                                                    aria-hidden="true"
                                                    className="absolute -left-5 sm:-left-6 top-1/2 w-5 sm:w-6 h-px bg-zinc-300 dark:bg-zinc-700"
                                                  />
                                                  <span className="text-[11px] font-mono font-medium text-zinc-500 dark:text-zinc-400">
                                                    Subgroup {groupLetter} ({startNum}–{endNum}) · {chunkDone}/{chunk.length} done
                                                  </span>
                                                </div>
                                              )}

                                              <div
                                                className={
                                                  hasMultipleSubgroups
                                                    ? 'relative ml-2 pl-4 space-y-2 border-l-2 border-blue-100 dark:border-blue-950'
                                                    : 'space-y-2'
                                                }
                                              >
                                                {chunk.map((sub, itemIdx) => {
                                                  const globalIdx = groupIdx * 4 + itemIdx;
                                                  const subCompleted = sub.status === 'completed';
                                                  const subCurrent = !isLocked && sub.status === 'current';

                                                  const leafContent = (
                                                    <>
                                                      <span className="flex items-center gap-2.5 min-w-0">
                                                        {isLocked ? (
                                                          <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                                        ) : subCompleted ? (
                                                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                        ) : subCurrent ? (
                                                          <CircleDot className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                                        ) : (
                                                          <Circle className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                                        )}
                                                        <span className="truncate">
                                                          {globalIdx + 1}. {sub.title}
                                                        </span>
                                                      </span>
                                                      <span
                                                        className={`text-[11px] font-medium shrink-0 ${
                                                          isLocked
                                                            ? 'text-zinc-400'
                                                            : subCompleted
                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                            : subCurrent
                                                            ? 'text-blue-600 dark:text-blue-400'
                                                            : 'text-zinc-500 dark:text-zinc-400'
                                                        }`}
                                                      >
                                                        {isLocked
                                                          ? 'Locked'
                                                          : subCompleted
                                                          ? 'Done'
                                                          : subCurrent
                                                          ? 'Current'
                                                          : 'Pending'}
                                                      </span>
                                                    </>
                                                  );

                                                  return (
                                                    <div key={sub.id} className="relative">
                                                      {!hasMultipleSubgroups && (
                                                        <div
                                                          aria-hidden="true"
                                                          className="absolute -left-5 sm:-left-6 top-1/2 w-5 sm:w-6 h-0.5 bg-blue-200 dark:bg-blue-900"
                                                        />
                                                      )}
                                                      {hasMultipleSubgroups && (
                                                        <div
                                                          aria-hidden="true"
                                                          className="absolute -left-4 top-1/2 w-4 h-0.5 bg-blue-100 dark:bg-blue-950"
                                                        />
                                                      )}

                                                      {isLocked ? (
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            setLockedNotice(
                                                              `Locked: Pass the quiz for ${
                                                                prereqNames.length > 0
                                                                  ? `"${prereqNames.join(', ')}"`
                                                                  : 'the previous topic'
                                                              } first to unlock "${topic.title}".`
                                                            )
                                                          }
                                                          className="w-full flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 text-xs text-zinc-500 dark:text-zinc-400 text-left cursor-pointer"
                                                        >
                                                          {leafContent}
                                                        </button>
                                                      ) : (
                                                        <Link
                                                          to={`/roadmaps/${roadmap.id}/topics/${topic.id}/subtopics/${sub.id}`}
                                                          className={`flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg border text-xs transition-colors ${
                                                            subCompleted
                                                              ? 'border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 text-zinc-800 dark:text-zinc-200 hover:border-emerald-400'
                                                              : subCurrent
                                                              ? 'border-blue-300 dark:border-blue-800 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white font-medium hover:border-blue-500'
                                                              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600'
                                                          }`}
                                                        >
                                                          {leafContent}
                                                        </Link>
                                                      )}
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            </div>
                                          );
                                        })}

                                        {/* Final Quiz Leaf Node at end of Topic Branch */}
                                        <div className="relative pt-1">
                                          <div
                                            aria-hidden="true"
                                            className="absolute -left-5 sm:-left-6 top-1/2 w-5 sm:w-6 h-0.5 bg-blue-200 dark:bg-blue-900"
                                          />
                                          {/* Mask branch line below final quiz leaf */}
                                          <div
                                            aria-hidden="true"
                                            className="absolute -left-5 sm:-left-6 top-1/2 bottom-0 w-1 bg-[#FAFAFB] dark:bg-zinc-950"
                                          />
                                          {isLocked ? (
                                            <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 text-xs text-zinc-400">
                                              <span className="flex items-center gap-2">
                                                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                                                <span>Final Topic Quiz</span>
                                              </span>
                                              <span>Locked</span>
                                            </div>
                                          ) : isCompleted || allSubsDone ? (
                                            <Link
                                              to={`/roadmaps/${roadmap.id}/topics/${topic.id}/assessment`}
                                              className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/20 text-xs font-medium text-blue-700 dark:text-blue-300 hover:border-blue-400 transition-colors"
                                            >
                                              <span className="flex items-center gap-2">
                                                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                                                <span>
                                                  {isCompleted
                                                    ? `Final Topic Quiz (Passed · ${topic.bestScore}%)`
                                                    : 'Final Topic Quiz · Ready to Take'}
                                                </span>
                                              </span>
                                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                                            </Link>
                                          ) : (
                                            <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-900/40 text-xs text-zinc-500 dark:text-zinc-400">
                                              <span className="flex items-center gap-2">
                                                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                                                <span>Final Topic Quiz</span>
                                              </span>
                                              <span>
                                                Finish {displaySubs.length - completedSubCount} more subtopic
                                                {displaySubs.length - completedSubCount === 1 ? '' : 's'}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
