import { ArrowRight, BookOpen, CheckCircle2, Compass, GraduationCap } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Roadmap, Topic } from '../types/models';
import { MOTION_VARIANTS } from '../motion/motion';
import {
  getRoadmapLearningStatus,
  getRoadmapMetadata,
  type RoadmapLearningStatus,
} from '../utils/roadmapLibrary';
import { RoadmapActionsMenu } from './RoadmapActionsMenu';

function statusLabel(status: RoadmapLearningStatus): string {
  if (status === 'completed') return 'Completed';
  return status === 'in-progress' ? 'In progress' : 'Not started';
}

export function RoadmapLibraryCard({
  roadmap,
  topics,
  activityByRoadmap,
  topic,
  displayMode,
  returnTo,
  onDelete,
}: {
  roadmap: Roadmap;
  topics: Topic[];
  activityByRoadmap: Map<string, number>;
  topic: Topic | null;
  displayMode: 'grid' | 'list';
  returnTo: string;
  onDelete: () => void;
}) {
  const isAcademic = roadmap.mode === 'academic';
  const Icon = isAcademic ? GraduationCap : Compass;
  const status = getRoadmapLearningStatus(roadmap, activityByRoadmap);
  const progress = Math.max(0, Math.min(100, roadmap.progressPercent || 0));
  const detailPath = `/roadmaps/${roadmap.id}`;
  const actionLabel =
    status === 'completed' ? 'Review' : status === 'not-started' ? 'Start Learning' : 'Continue';
  const actionPath =
    status === 'completed' || !topic
      ? detailPath
      : `${detailPath}/topics/${topic.id}`;

  return (
    <article
      data-spatial-card="panel"
      className={`flex min-w-0 flex-col gap-3 rounded-xl border border-zinc-200 bg-white  hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/80 dark:hover:border-zinc-700 ${MOTION_VARIANTS.card.content} ${
        displayMode === 'grid'
          ? 'p-4'
          : 'p-3 @2xl:grid @2xl:grid-cols-[minmax(0,1.5fr)_minmax(9rem,0.7fr)_auto] @2xl:items-center @2xl:gap-4 @2xl:p-4'
      }`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            isAcademic
              ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300'
              : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
          }`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 flex-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {isAcademic ? 'Academic Roadmap' : 'Skill Roadmap'}
            </span>
            <RoadmapActionsMenu roadmapTitle={roadmap.title} onDelete={onDelete} />
          </div>
          <Link
            to={detailPath}
            state={{ from: returnTo }}
            className="mt-1 block whitespace-normal break-words text-sm font-semibold leading-5 text-zinc-950 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-white dark:hover:text-blue-300"
          >
            {roadmap.title}
          </Link>
          <p className="mt-1 break-words text-xs leading-4 text-zinc-500 dark:text-zinc-400">
            {getRoadmapMetadata(roadmap, topics)}
          </p>
        </div>
      </div>

      <div className="min-w-0">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
            {status === 'completed' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <BookOpen className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            )}
            {statusLabel(status)}
          </span>
          <span className="shrink-0 text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">
            {progress}%
          </span>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
          role="progressbar"
          aria-label={`${roadmap.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-valuetext={`${progress}% complete`}
        >
          <div
            className={`motion-progress h-full rounded-full bg-blue-600   dark:bg-blue-500`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div
        className={`flex items-center justify-end ${
          displayMode === 'grid' ? 'mt-auto' : '@2xl:justify-end'
        }`}
      >
        <Link
          to={actionPath}
          state={{ from: returnTo }}
          aria-label={`${actionLabel}: ${roadmap.title}`}
          data-spatial-magnetic=""
          className={`spatial-magnetic ${MOTION_VARIANTS.button.primary} inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white  hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:bg-blue-500 dark:hover:bg-blue-400 dark:focus-visible:ring-offset-zinc-900`}
        >
          {actionLabel}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
