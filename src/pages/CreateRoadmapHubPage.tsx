import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Code2, GraduationCap, Layers3 } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PageContainer, PageHeader, StatusMessage } from '../components/PagePrimitives';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { getRoadmapTemplates } from '../services/firestoreService';
import type { RoadmapTemplate } from '../types/models';
import { formatFriendlyError } from '../utils/errorFormat';
import { getTemplateTopicCount } from '../utils/roadmapTemplates';
import { MOTION_VARIANTS } from '../motion/motion';

export function CreateRoadmapHubPage() {
  const [templates, setTemplates] = useState<RoadmapTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getRoadmapTemplates()
      .then((items) => {
        if (active) setTemplates(items);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(formatFriendlyError(cause, 'Unable to load roadmap templates.'));
        }
      })
      .finally(() => {
        if (active) setLoadingTemplates(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const orderedTemplates = useMemo(
    () =>
      [...templates].sort(
        (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
      ),
    [templates]
  );
  const previews = orderedTemplates.slice(0, 3);
  const skillCount = templates.filter((template) => template.mode === 'skill').length;
  const academicCount = templates.filter((template) => template.mode === 'academic').length;

  return (
    <DashboardLayout>
      <PageContainer className="max-w-6xl space-y-4 sm:space-y-5">
        <PageHeader
          title="Create a roadmap"
          description="What would you like to learn today?"
        />

        <section data-motion-group="" aria-label="Roadmap creation options" className={`${MOTION_VARIANTS.pageStagger} grid grid-cols-1 gap-3 md:grid-cols-2`}>
          <article data-spatial-card="panel" className="flex min-w-0 flex-col rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
            <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              <Code2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-white">Skill Roadmap</h2>
            <p className="mt-1 text-sm leading-5 text-zinc-600 dark:text-zinc-400">
              Master any skill with a personalized AI-generated learning path.
            </p>
            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
              Skill <span aria-hidden="true">·</span> Level <span aria-hidden="true">·</span> Learning goal
            </p>
            <Link
              to="/create-roadmap/skill"
              state={{ from: '/create-roadmap' }}
              className="mt-4 inline-flex min-h-9 w-fit items-center gap-2 rounded-[var(--app-control-radius)] bg-indigo-600 px-3 text-xs font-semibold text-white  hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Create skill roadmap
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </article>

          <article data-spatial-card="panel" className="flex min-w-0 flex-col rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
            <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-white">Academic Roadmap</h2>
            <p className="mt-1 text-sm leading-5 text-zinc-600 dark:text-zinc-400">
              Turn your university syllabus into a structured study plan.
            </p>
            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
              PDF <span aria-hidden="true">·</span> Units <span aria-hidden="true">·</span> Exam preparation
            </p>
            <Link
              to="/create-roadmap/syllabus"
              state={{ from: '/create-roadmap' }}
              className="mt-4 inline-flex min-h-9 w-fit items-center gap-2 rounded-[var(--app-control-radius)] bg-indigo-600 px-3 text-xs font-semibold text-white  hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Create academic roadmap
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </article>
        </section>

        <section aria-labelledby="ready-made-roadmaps-title" className="space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 id="ready-made-roadmaps-title" className="text-base font-semibold text-zinc-950 dark:text-white">
                  Ready-made roadmaps
                </h2>
                <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                  {loadingTemplates ? 'Loading…' : `${templates.length} templates`}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {loadingTemplates
                  ? 'Loading the available Skill and Academic paths.'
                  : `Skill ${skillCount} · Academic ${academicCount}`}
              </p>
            </div>
            <Link
              to="/create-roadmap/templates"
              state={{ from: '/create-roadmap' }}
              className="inline-flex min-h-9 w-fit shrink-0 items-center gap-1.5 rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-xs font-semibold text-indigo-700  hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-indigo-300 dark:hover:bg-zinc-800"
            >
              Browse all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {error && <StatusMessage tone="error">{error}</StatusMessage>}
          {loadingTemplates ? (
            <LoadingSkeleton rows={2} />
          ) : previews.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {previews.map((template) => {
                const isAcademic = template.mode === 'academic';
                return (
                  <article
                    key={template.id}
                    className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
                        {isAcademic ? 'Academic' : 'Skill'} · {template.category}
                      </p>
                      <h3 className="mt-0.5 line-clamp-2 text-xs font-semibold leading-4 text-zinc-900 dark:text-zinc-100">
                        {template.title}
                      </h3>
                      <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                        <Layers3 className="h-3 w-3" aria-hidden="true" />
                        {template.stagesOrUnits.length} {isAcademic ? 'units' : 'stages'}
                        <BookOpen className="ml-1 h-3 w-3" aria-hidden="true" />
                        {getTemplateTopicCount(template)} topics
                      </p>
                    </div>
                    <Link
                      to={`/create-roadmap/templates?mode=${template.mode}&template=${encodeURIComponent(template.id)}`}
                      aria-label={`Preview ${template.title}`}
                      className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
                    >
                      Preview
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <StatusMessage>
              No ready-made roadmaps are available. You can still create a personalized path above.
            </StatusMessage>
          )}
        </section>
      </PageContainer>
    </DashboardLayout>
  );
}
