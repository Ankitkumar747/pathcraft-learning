import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleDot,
  ClipboardCheck,
  GitBranch,
  Lock,
  MessageSquare,
  SkipForward,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { getRoadmapSubtopics, getRoadmapWithTopics } from '../services/firestoreService';
import type { Roadmap, Subtopic, Topic } from '../types/models';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { formatFriendlyError } from '../utils/errorFormat';
import { getSkippablePrerequisiteTopicIds } from '../utils/prerequisiteSkipping';

type TopicFilter = 'all' | 'unlocked' | 'completed' | 'skipped';
type SkipConfirmation = { kind: 'single'; topic: Topic } | { kind: 'all' };

const PREREQUISITE_BRIDGE_ID = '__prerequisite_bridge__';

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
  const [skipConfirmation, setSkipConfirmation] = useState<SkipConfirmation | null>(null);
  const [skipping, setSkipping] = useState(false);
  const [skipError, setSkipError] = useState<string | null>(null);
  const [recentlyUnlockedTopicIds, setRecentlyUnlockedTopicIds] = useState<string[]>([]);
  const [recentlySkippedTopicIds, setRecentlySkippedTopicIds] = useState<string[]>([]);

  useEffect(() => {
    if (!roadmapId || !user) return;
    setLoading(true);
    Promise.all([getRoadmapWithTopics(roadmapId), getRoadmapSubtopics(user.uid, roadmapId)])
      .then(([{ roadmap: loadedRoadmap, topics: loadedTopics }, loadedSubtopics]) => {
        setRoadmap(loadedRoadmap);
        setTopics(loadedTopics);
        setSubtopics(loadedSubtopics);

        if (loadedRoadmap) {
          const activeStageIds = new Set(
            loadedTopics
              .filter((topic) => topic.status === 'unlocked' && !topic.isPrerequisiteBridge)
              .map((topic) => topic.stageOrUnitId)
          );
          const firstLearningTopic = loadedTopics.find((topic) => !topic.isPrerequisiteBridge);
          if (activeStageIds.size === 0 && firstLearningTopic) {
            activeStageIds.add(firstLearningTopic.stageOrUnitId);
          }
          if (activeStageIds.size === 0 && loadedRoadmap.stagesOrUnits[0]) {
            activeStageIds.add(loadedRoadmap.stagesOrUnits[0].id);
          }
          const initialCollapsed: Record<string, boolean> = {};
          loadedRoadmap.stagesOrUnits.forEach((stage) => {
            initialCollapsed[stage.id] = !activeStageIds.has(stage.id);
          });
          const bridgeIsActive = loadedTopics.some(
            (topic) => topic.isPrerequisiteBridge && topic.status === 'unlocked'
          );
          const firstTopicIsBridge = loadedTopics[0]?.isPrerequisiteBridge ?? false;
          initialCollapsed[PREREQUISITE_BRIDGE_ID] = !(bridgeIsActive || firstTopicIsBridge);
          setCollapsedStages(initialCollapsed);
        } else {
          setCollapsedStages({});
        }

        const initialExpanded: Record<string, boolean> = {};
        const hasUnlocked = loadedTopics.some((topic) => topic.status === 'unlocked');
        loadedTopics.forEach((topic, index) => {
          if (topic.status === 'unlocked' || (!hasUnlocked && index === 0)) {
            initialExpanded[topic.id] = true;
          }
        });
        setExpandedTopics(initialExpanded);
      })
      .catch((err) => {
        setError(formatFriendlyError(err, 'Unable to load roadmap.'));
      })
      .finally(() => setLoading(false));
  }, [roadmapId, user?.uid]);

  useEffect(() => {
    if (recentlyUnlockedTopicIds.length === 0 && recentlySkippedTopicIds.length === 0) return;
    const timeoutId = window.setTimeout(() => {
      setRecentlyUnlockedTopicIds([]);
      setRecentlySkippedTopicIds([]);
    }, 850);
    return () => window.clearTimeout(timeoutId);
  }, [recentlySkippedTopicIds, recentlyUnlockedTopicIds]);

  const topicById = useMemo(() => {
    const map = new Map<string, Topic>();
    topics.forEach((topic) => map.set(topic.id, topic));
    return map;
  }, [topics]);

  const skippableTopicIds = useMemo(
    () => roadmap ? getSkippablePrerequisiteTopicIds(roadmap.mode, topics) : new Set<string>(),
    [roadmap, topics]
  );
  const availableSkipCount = topics.filter(
    (topic) =>
      skippableTopicIds.has(topic.id) &&
      topic.status !== 'completed' &&
      topic.status !== 'skipped'
  ).length;

  const subtopicsByTopicId = useMemo(() => {
    const map = new Map<string, Subtopic[]>();
    for (const subtopic of subtopics) {
      const list = map.get(subtopic.topicId) || [];
      list.push(subtopic);
      map.set(subtopic.topicId, list);
    }
    map.forEach((list, topicId) => {
      map.set(topicId, [...list].sort((a, b) => a.orderIndex - b.orderIndex));
    });
    return map;
  }, [subtopics]);

  const groupedStages = useMemo(() => {
    if (!roadmap) return [];
    const byStage = new Map<string, Topic[]>();
    for (const topic of topics) {
      if (topic.isPrerequisiteBridge) continue;
      if (filter === 'unlocked' && topic.status !== 'unlocked') continue;
      if (filter === 'completed' && topic.status !== 'completed') continue;
      if (filter === 'skipped' && topic.status !== 'skipped') continue;
      const list = byStage.get(topic.stageOrUnitId) || [];
      list.push(topic);
      byStage.set(topic.stageOrUnitId, list);
    }
    return (roadmap.stagesOrUnits || [])
      .map((stage, originalIdx) => ({
        ...stage,
        originalIdx,
        topics: (byStage.get(stage.id) || []).sort((a, b) => a.orderIndex - b.orderIndex),
      }))
      .filter((stage) => stage.topics.length > 0);
  }, [roadmap, topics, filter]);

  const prerequisiteTopics = useMemo(
    () =>
      topics
        .filter(
          (topic) =>
            topic.isPrerequisiteBridge &&
            (filter === 'all' ||
              (filter === 'unlocked' && topic.status === 'unlocked') ||
              (filter === 'completed' && topic.status === 'completed') ||
              (filter === 'skipped' && topic.status === 'skipped'))
        )
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [topics, filter]
  );

  const totalSubtopicsCount = useMemo(() => {
    if (subtopics.length > 0) return subtopics.length;
    return topics.reduce((sum, topic) => sum + (topic.subtopics?.length || 0), 0);
  }, [subtopics.length, topics]);

  const nextTopic = topics.find((topic) => topic.status === 'unlocked');
  const progressPercent = Math.max(0, Math.min(100, roadmap?.progressPercent || 0));
  const learningStageCount =
    roadmap?.stagesOrUnits.filter((stage) =>
      topics.some((topic) => topic.stageOrUnitId === stage.id && !topic.isPrerequisiteBridge)
    ).length || 0;

  const toggleStage = (stageId: string) => {
    setCollapsedStages((previous) => ({ ...previous, [stageId]: !previous[stageId] }));
  };

  const toggleTopicBranch = (topicId: string) => {
    setExpandedTopics((previous) => ({ ...previous, [topicId]: !previous[topicId] }));
  };

  const handleExpandAll = () => {
    setCollapsedStages({});
    const allOpen: Record<string, boolean> = {};
    topics.forEach((topic) => {
      allOpen[topic.id] = true;
    });
    setExpandedTopics(allOpen);
  };

  const handleCollapseAll = () => {
    const allClosed: Record<string, boolean> = {};
    (roadmap?.stagesOrUnits || []).forEach((stage) => {
      allClosed[stage.id] = true;
    });
    allClosed[PREREQUISITE_BRIDGE_ID] = true;
    setCollapsedStages(allClosed);
    setExpandedTopics({});
  };

  const confirmSkip = async () => {
    if (!roadmap || !skipConfirmation || skipping) return;
    setSkipping(true);
    setSkipError(null);
    try {
      const result = await apiClient.skipPrerequisiteTopics(
        roadmap.id,
        skipConfirmation.kind === 'single'
          ? { topicId: skipConfirmation.topic.id }
          : { skipAll: true }
      );
      const skippedIds = new Set(result.skippedTopicIds);
      const unlockedIds = new Set(result.unlockedTopicIds);
      const newlyUnlockedTopics = topics.filter((topic) => unlockedIds.has(topic.id));
      setRecentlySkippedTopicIds(
        topics.filter((topic) => skippedIds.has(topic.id) && topic.status !== 'skipped').map((topic) => topic.id)
      );
      setRecentlyUnlockedTopicIds(
        topics.filter((topic) => unlockedIds.has(topic.id) && topic.status === 'locked').map((topic) => topic.id)
      );
      setTopics((current) =>
        current.map((topic) => ({
          ...topic,
          status: skippedIds.has(topic.id)
            ? 'skipped'
            : unlockedIds.has(topic.id)
              ? 'unlocked'
              : topic.status,
        }))
      );
      if (newlyUnlockedTopics.length > 0) {
        setCollapsedStages((current) => {
          const next = { ...current };
          newlyUnlockedTopics.forEach((topic) => {
            next[topic.isPrerequisiteBridge ? PREREQUISITE_BRIDGE_ID : topic.stageOrUnitId] = false;
          });
          return next;
        });
        setExpandedTopics((current) => ({
          ...current,
          ...Object.fromEntries(newlyUnlockedTopics.map((topic) => [topic.id, true])),
        }));
      }
      setSkipConfirmation(null);
    } catch (err) {
      setSkipError(formatFriendlyError(err, 'Unable to skip prerequisite topics.'));
      setSkipConfirmation(null);
    } finally {
      setSkipping(false);
    }
  };

  const renderTopicRow = (topic: Topic, index: number) => {
    const prereqNames = (topic.prerequisites || [])
      .map((id) => topicById.get(id)?.title)
      .filter((title): title is string => Boolean(title));
    const unresolvedPrerequisiteNames = (topic.prerequisiteTitles || []).filter(
      (title) =>
        !(topic.prerequisites || []).some((id) =>
          topicById.get(id)?.title?.toLocaleLowerCase() === title.toLocaleLowerCase()
        )
    );
    const unresolvedPrerequisiteIds = (topic.prerequisites || []).filter(
      (id) => !topicById.has(id)
    );
    const isLocked = topic.status === 'locked';
    const isCompleted = topic.status === 'completed';
    const isSkipped = topic.status === 'skipped';
    const canSkip = skippableTopicIds.has(topic.id) && !isCompleted && !isSkipped;
    const isExpanded = Boolean(expandedTopics[topic.id]);
    const wasJustUnlocked = recentlyUnlockedTopicIds.includes(topic.id);
    const wasJustSkipped = recentlySkippedTopicIds.includes(topic.id);
    const storedSubs = subtopicsByTopicId.get(topic.id) || [];
    const displaySubs =
      storedSubs.length > 0
        ? storedSubs
        : (topic.subtopics || []).map((title, index) => ({
            id: `${topic.id}_sub_${index}`,
            title,
            status: (isCompleted ? 'completed' : index === 0 ? 'current' : 'pending') as Subtopic['status'],
            orderIndex: index,
          }));
    const completedSubCount = displaySubs.filter((subtopic) => subtopic.status === 'completed').length;
    const allSubsDone = displaySubs.length > 0 && completedSubCount === displaySubs.length;
    const lockedMessage = `Locked: Pass the quiz for ${
      prereqNames.length > 0 ? `"${prereqNames.join(', ')}"` : 'the previous topic'
    } first to unlock "${topic.title}".`;
    const actionLabel = isCompleted || isSkipped ? 'Review' : completedSubCount > 0 ? 'Continue' : 'Start';

    return (
      <article
        key={topic.id}
        data-spatial-card="panel"
        className={`roadmap-topic-card roadmap-topic-enter border-b border-zinc-100 last:border-b-0 dark:border-zinc-800 ${
          wasJustUnlocked ? 'topic-unlocked-glow' : ''
        } ${wasJustSkipped ? 'topic-skip-feedback' : ''}`}
        style={{ animationDelay: `${Math.min(index, 7) * 35}ms` }}
      >
        <div
          className={`flex flex-col gap-2 border-l-2 py-3 pl-3 pr-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pl-4 ${
            isCompleted
              ? 'border-emerald-500'
              : isSkipped
                ? 'border-amber-500'
                : isLocked
                ? 'border-transparent'
                : 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/20'
          }`}
        >
          <button
            type="button"
            onClick={() => toggleTopicBranch(topic.id)}
            aria-expanded={isExpanded}
            className="flex min-w-0 flex-1 items-start gap-3 text-left"
          >
            <span className="mt-0.5 shrink-0">
              {isCompleted ? (
                <CheckCircle2 className="roadmap-completed-check h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : isSkipped ? (
                <SkipForward className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              ) : isLocked ? (
                <Lock className="h-4 w-4 text-zinc-400" aria-hidden="true" />
              ) : (
                <CircleDot className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {topic.title}
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                <span>{isCompleted ? 'Completed' : isSkipped ? 'Skipped' : isLocked ? 'Locked' : 'Available'}</span>
                {displaySubs.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {completedSubCount}/{displaySubs.length} subtopics
                    </span>
                  </>
                )}
                {!isSkipped && (isCompleted || topic.attemptsCount > 0) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Best score {topic.bestScore}%</span>
                  </>
                )}
                {topic.isPrerequisiteBridge && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-amber-700 dark:text-amber-400">
                      Prerequisite bridge
                    </span>
                  </>
                )}
              </span>
            </span>
            {isExpanded ? (
              <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
            ) : (
              <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
            )}
          </button>

          <div className="flex flex-wrap items-center gap-2 pl-7 sm:pl-0">
            {isLocked ? (
              <button
                type="button"
                onClick={() => setLockedNotice(lockedMessage)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Locked
              </button>
            ) : (
              <Link
                to={`/roadmaps/${roadmap?.id}/topics/${topic.id}`}
                state={{ from: `/roadmaps/${roadmap?.id}` }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isCompleted
                    ? 'border border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/30'
                    : 'spatial-magnetic bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400'
                }`}
              >
                {actionLabel}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
            {canSkip && (
              <button
                type="button"
                onClick={() => {
                  setSkipError(null);
                  setSkipConfirmation({ kind: 'single', topic });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/30"
              >
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                I Already Know This
              </button>
            )}
          </div>
        </div>

        <div
          aria-hidden={!isExpanded}
          inert={!isExpanded}
          className={`roadmap-expand ${isExpanded ? '' : 'roadmap-expand-collapsed'}`}
        >
          <div className="ml-5 space-y-3 border-l border-zinc-200 pb-4 pl-4 pr-2 dark:border-zinc-700 sm:ml-7 sm:pl-5">
            {topic.description && (
              <p className="break-words text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {topic.description}
              </p>
            )}
            {prereqNames.length > 0 && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">Requires:</span>{' '}
                {prereqNames.join(', ')}
              </p>
            )}
            {(unresolvedPrerequisiteNames.length > 0 || unresolvedPrerequisiteIds.length > 0) && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                <p className="font-medium">
                  One of this topic&apos;s saved prerequisite references could not be matched safely.
                </p>
                <p className="mt-1">
                  Existing roadmap, progress, and assessment history are preserved. The prerequisite must be reviewed before this topic can unlock.
                </p>
                <Link
                  to={roadmap?.mode === 'academic'
                    ? '/create-roadmap/syllabus'
                    : '/create-roadmap/skill'}
                  className="mt-2 inline-flex min-h-8 items-center font-semibold underline underline-offset-2"
                >
                  Create a repaired roadmap
                </Link>
              </div>
            )}

            {displaySubs.length > 0 && (
              <ol className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {displaySubs.map((subtopic, index) => {
                  const subCompleted = subtopic.status === 'completed';
                  const subCurrent = !isLocked && subtopic.status === 'current';
                  const content = (
                    <>
                      <span className="flex min-w-0 items-start gap-2.5">
                        {isLocked ? (
                          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
                        ) : subCompleted ? (
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : subCurrent ? (
                          <CircleDot
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400"
                            aria-hidden="true"
                          />
                        )}
                        <span className="break-words">
                          {index + 1}. {subtopic.title}
                        </span>
                      </span>
                      <span className="shrink-0 pl-3 text-[11px] text-zinc-500 dark:text-zinc-400">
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
                  const itemClass = `flex w-full items-start justify-between gap-3 py-2 text-left text-xs ${
                    isLocked
                      ? 'text-zinc-500 dark:text-zinc-400'
                      : subCompleted
                        ? 'text-zinc-700 hover:text-emerald-700 dark:text-zinc-300 dark:hover:text-emerald-300'
                        : subCurrent
                          ? 'font-medium text-blue-700 dark:text-blue-300'
                          : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                  }`;

                  return (
                    <li key={subtopic.id}>
                      {isLocked ? (
                        <button
                          type="button"
                          onClick={() => setLockedNotice(lockedMessage)}
                          className={itemClass}
                        >
                          {content}
                        </button>
                      ) : (
                        <Link
                          to={`/roadmaps/${roadmap?.id}/topics/${topic.id}/subtopics/${subtopic.id}`}
                          state={{ from: `/roadmaps/${roadmap?.id}` }}
                          className={itemClass}
                        >
                          {content}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}

            {isLocked ? (
              <div className="flex items-center justify-between gap-3 border-t border-dashed border-zinc-200 pt-3 text-xs text-zinc-400 dark:border-zinc-700">
                <span className="inline-flex items-center gap-2">
                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Final Topic Quiz
                </span>
                <span>Locked</span>
              </div>
            ) : isSkipped ? (
              <div className="flex items-center justify-between gap-3 border-t border-dashed border-amber-200 pt-3 text-xs text-amber-800 dark:border-amber-900 dark:text-amber-300">
                <span className="inline-flex items-center gap-2">
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                  Skipped topics do not receive assessment scores
                </span>
                <span>Review lessons anytime</span>
              </div>
            ) : isCompleted || allSubsDone ? (
              <Link
                to={`/roadmaps/${roadmap?.id}/topics/${topic.id}/assessment`}
                state={{ from: `/roadmaps/${roadmap?.id}/topics/${topic.id}` }}
                className="flex items-center justify-between gap-3 border-t border-blue-100 pt-3 text-xs font-medium text-blue-700 hover:text-blue-800 dark:border-blue-900 dark:text-blue-300 dark:hover:text-blue-200"
              >
                <span className="inline-flex items-center gap-2">
                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {isCompleted
                    ? `Final Topic Quiz (Passed · ${topic.bestScore}%)`
                    : 'Final Topic Quiz · Ready to Take'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            ) : (
              <div className="flex items-center justify-between gap-3 border-t border-dashed border-zinc-200 pt-3 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                <span className="inline-flex items-center gap-2">
                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Final Topic Quiz
                </span>
                <span>
                  Finish {displaySubs.length - completedSubCount} more subtopic
                  {displaySubs.length - completedSubCount === 1 ? '' : 's'}
                </span>
              </div>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <DashboardLayout
      breadcrumb={roadmap?.title || 'Roadmap Details'}
      hideTutorAction
      primaryAction={
        roadmap && (
          <Link
            to={`/assistant?roadmapId=${roadmap.id}`}
            state={{ from: `/roadmaps/${roadmap.id}` }}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800 sm:text-sm"
          >
            <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>Ask AI Tutor</span>
          </Link>
        )
      }
    >
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      ) : !roadmap ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="mb-2 text-xl font-semibold">Roadmap not found</h1>
          <Link to="/dashboard" className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
            Return to Dashboard
          </Link>
        </div>
      ) : (
        <div className="mx-auto max-w-5xl space-y-3">
          <section aria-labelledby="roadmap-title" className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h1
                  id="roadmap-title"
                  className="break-words text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white"
                >
                  {roadmap.title}
                </h1>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{roadmap.mode === 'academic' ? 'Academic syllabus' : 'Skill roadmap'}</span>
                  {roadmap.mode === 'skill' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{roadmap.skillLevel}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    {learningStageCount} {roadmap.mode === 'academic' ? 'units' : 'stages'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{roadmap.totalTopics} topics</span>
                  <span aria-hidden="true">·</span>
                  <span>{totalSubtopicsCount} subtopics</span>
                </p>
              </div>

              {nextTopic && (
                <Link
                  to={`/roadmaps/${roadmap.id}/topics/${nextTopic.id}`}
                  state={{ from: `/roadmaps/${roadmap.id}` }}
                  className="spatial-magnetic inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:bg-blue-500 dark:hover:bg-blue-400 dark:focus-visible:ring-offset-zinc-950 sm:self-center"
                >
                  Continue Learning
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div
                role="progressbar"
                aria-label="Roadmap completion"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercent}
                aria-valuetext={`${progressPercent}% complete`}
                className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
              >
                <div
                  className="progress-fill h-full rounded-full bg-blue-600 dark:bg-blue-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                {roadmap.completedTopics}/{roadmap.totalTopics} · {progressPercent}%
              </span>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
              {(
                [
                  { key: 'all', label: 'All Topics' },
                  { key: 'unlocked', label: 'Current' },
                  { key: 'completed', label: 'Completed' },
                  { key: 'skipped', label: 'Skipped' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  aria-pressed={filter === tab.key}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
                    filter === tab.key
                      ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-950 dark:text-white'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1">
              {availableSkipCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSkipError(null);
                    setSkipConfirmation({ kind: 'all' });
                  }}
                  className="rounded-md px-2.5 py-1.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/30"
                >
                  Skip all prerequisites ({availableSkipCount})
                </button>
              )}
              <button
                type="button"
                onClick={handleExpandAll}
                className="rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                Expand All
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                Collapse All
              </button>
            </div>
          </div>

          {lockedNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{lockedNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setLockedNotice(null)}
                className="shrink-0 font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}
          {skipError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
            >
              {skipError}
            </div>
          )}

          <section aria-label="Learning journey" className="pb-6">
            {groupedStages.length === 0 && prerequisiteTopics.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                No topics match the selected filter.
              </p>
            ) : (
              <div className="roadmap-path relative ml-3 sm:ml-4">
                {prerequisiteTopics.length > 0 && (
                  <section className="roadmap-stage-enter relative pb-3 pl-6 sm:pl-8">
                    <span
                      aria-hidden="true"
                      className="roadmap-milestone absolute -left-[13px] top-2 inline-flex h-6 w-6 items-center justify-center rounded-full border border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                      style={{ animationDelay: '140ms' }}
                    >
                      <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleStage(PREREQUISITE_BRIDGE_ID)}
                      aria-expanded={!collapsedStages[PREREQUISITE_BRIDGE_ID]}
                      className="flex w-full items-center justify-between gap-3 border-b border-zinc-200 pb-3 text-left dark:border-zinc-800"
                    >
                      <span className="min-w-0">
                        <span className="block text-xs font-medium text-amber-700 dark:text-amber-400">
                          Prerequisite bridge
                        </span>
                        <span className="mt-0.5 block text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          Preparatory modules
                        </span>
                        <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">
                          Supplemental learning before the syllabus units
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        {prerequisiteTopics.length} {prerequisiteTopics.length === 1 ? 'topic' : 'topics'}
                        {collapsedStages[PREREQUISITE_BRIDGE_ID] ? (
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                    <div
                      aria-hidden={Boolean(collapsedStages[PREREQUISITE_BRIDGE_ID])}
                      inert={Boolean(collapsedStages[PREREQUISITE_BRIDGE_ID])}
                      className={`roadmap-expand ${
                        collapsedStages[PREREQUISITE_BRIDGE_ID] ? 'roadmap-expand-collapsed' : ''
                      }`}
                    >
                      <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {prerequisiteTopics.map((topic, topicIndex) =>
                          renderTopicRow(topic, topicIndex)
                        )}
                      </div>
                    </div>
                  </section>
                )}

                {groupedStages.map((stage, stageIndex) => {
                  const isCollapsed = Boolean(collapsedStages[stage.id]);
                  const allStageTopics = topics.filter(
                    (topic) => topic.stageOrUnitId === stage.id && !topic.isPrerequisiteBridge
                  );
                  const completedCount = allStageTopics.filter(
                    (topic) => topic.status === 'completed'
                  ).length;
                  const stagePercent =
                    allStageTopics.length > 0
                      ? Math.round((completedCount / allStageTopics.length) * 100)
                      : 0;
                  const isComplete =
                    allStageTopics.length > 0 && completedCount === allStageTopics.length;
                  const hasUnlocked = allStageTopics.some((topic) => topic.status === 'unlocked');
                  const unitMatch =
                    roadmap.mode === 'academic' ? stage.title.match(/^Unit\s+([0-9IVXLCDM]+)/i) : null;
                  const milestoneNumber = unitMatch?.[1] || String(stageIndex + 1);
                  const milestoneLabel =
                    roadmap.mode === 'academic' ? `Unit ${milestoneNumber}` : `Stage ${stageIndex + 1}`;
                  const displayStageTitle =
                    unitMatch && roadmap.mode === 'academic'
                      ? stage.title.replace(/^Unit\s+[0-9IVXLCDM]+\s*[:.-]?\s*/i, '')
                      : stage.title;
                  const stageStatus = isComplete ? 'Completed' : hasUnlocked ? 'In progress' : 'Upcoming';
                  const statusColor = isComplete
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : hasUnlocked
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-zinc-500 dark:text-zinc-400';

                  return (
                    <section
                      key={stage.id}
                      className="roadmap-stage-enter relative pb-3 pl-6 sm:pl-8"
                      style={{ animationDelay: `${Math.min(stageIndex, 6) * 55}ms` }}
                    >
                      <span
                        aria-hidden="true"
                        className={`roadmap-milestone absolute -left-[13px] top-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-1 text-[10px] font-semibold tabular-nums ${
                          isComplete
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : hasUnlocked
                              ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              : 'border-zinc-300 bg-white text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400'
                        }`}
                        style={{ animationDelay: `${Math.min(stageIndex, 6) * 55 + 140}ms` }}
                      >
                        {milestoneNumber}
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleStage(stage.id)}
                        aria-expanded={!isCollapsed}
                        className="flex w-full items-center justify-between gap-3 border-b border-zinc-200 pb-3 text-left dark:border-zinc-800"
                      >
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <span className="font-medium text-blue-700 dark:text-blue-400">
                              {milestoneLabel}
                            </span>
                            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                              ·
                            </span>
                            <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
                              {completedCount}/{allStageTopics.length} topics · {stagePercent}%
                            </span>
                            <span className={statusColor}>{stageStatus}</span>
                          </span>
                          <span className="mt-1 block break-words text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {displayStageTitle}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span
                            className="hidden h-1 w-16 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800 sm:block"
                            aria-hidden="true"
                          >
                            <span
                              className="progress-fill block h-full bg-blue-600 dark:bg-blue-500"
                              style={{ width: `${stagePercent}%` }}
                            />
                          </span>
                          {isCollapsed ? (
                            <ChevronRight className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                          )}
                        </span>
                      </button>

                      <div
                        aria-hidden={isCollapsed}
                        inert={isCollapsed}
                        className={`roadmap-expand ${isCollapsed ? 'roadmap-expand-collapsed' : ''}`}
                      >
                        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                          {stage.topics.map((topic, topicIndex) =>
                            renderTopicRow(topic, topicIndex)
                          )}
                        </div>
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
      <ConfirmDialog
        open={skipConfirmation !== null}
        title={
          skipConfirmation?.kind === 'single'
            ? 'Skip this prerequisite?'
            : 'Skip all available prerequisites?'
        }
        description={
          skipConfirmation?.kind === 'single'
            ? `Mark "${skipConfirmation.topic.title}" as skipped? It will not count as completed and will not receive an assessment score. You can revisit its lessons anytime.`
            : `Mark ${availableSkipCount} available prerequisite topic${availableSkipCount === 1 ? '' : 's'} as skipped? Skipped topics do not count as completed or receive assessment scores. You can revisit their lessons anytime.`
        }
        confirmLabel={skipConfirmation?.kind === 'single' ? 'Skip topic' : 'Skip prerequisites'}
        loading={skipping}
        onConfirm={() => void confirmSkip()}
        onCancel={() => {
          if (!skipping) setSkipConfirmation(null);
        }}
      />
    </DashboardLayout>
  );
}
