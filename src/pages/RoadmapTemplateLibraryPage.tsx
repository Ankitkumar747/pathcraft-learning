import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock3,
  FileText,
  GraduationCap,
  Layers3,
  LoaderCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { Button, PageContainer, PageHeader, StatusMessage } from '../components/PagePrimitives';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useRoadmapCreationDrafts } from '../context/RoadmapCreationDraftContext';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { cloneTemplateToUserRoadmap, getRoadmapTemplates } from '../services/firestoreService';
import type { RoadmapMode, RoadmapTemplate } from '../types/models';
import { formatFriendlyError } from '../utils/errorFormat';
import { getTemplateTopicCount } from '../utils/roadmapTemplates';
import { MOTION_VARIANTS } from '../motion/motion';

const TEMPLATES_PER_PAGE = 12;

function getModeFilter(value: string | null): RoadmapMode | 'all' {
  return value === 'skill' || value === 'academic' ? value : 'all';
}

export function RoadmapTemplateLibraryPage() {
  const { user } = useAuth();
  const { syllabusDraft, setSyllabusDraft } = useRoadmapCreationDrafts();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [templates, setTemplates] = useState<RoadmapTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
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
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryCount]);

  const modeFilter = getModeFilter(searchParams.get('mode'));
  const categoryFilter = searchParams.get('category') || 'all';
  const searchQuery = searchParams.get('q') || '';
  const requestedPage = Number(searchParams.get('page'));
  const currentPage =
    Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const requestedTemplate = searchParams.get('template');

  const sortedTemplates = useMemo(
    () =>
      [...templates].sort(
        (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
      ),
    [templates]
  );
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          sortedTemplates
            .filter((template) => modeFilter === 'all' || template.mode === modeFilter)
            .map((template) => template.category)
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b)),
    [modeFilter, sortedTemplates]
  );
  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return sortedTemplates.filter((template) => {
      if (modeFilter !== 'all' && template.mode !== modeFilter) return false;
      if (categoryFilter !== 'all' && template.category !== categoryFilter) return false;
      if (!query) return true;
      const searchable = [
        template.title,
        template.subjectOrSkill,
        template.category,
        template.description,
        template.skillLevel,
      ]
        .join(' ')
        .toLocaleLowerCase();
      return searchable.includes(query);
    });
  }, [categoryFilter, modeFilter, searchQuery, sortedTemplates]);

  const pageCount = Math.max(1, Math.ceil(filteredTemplates.length / TEMPLATES_PER_PAGE));
  const pageTemplates = filteredTemplates.slice(
    (currentPage - 1) * TEMPLATES_PER_PAGE,
    currentPage * TEMPLATES_PER_PAGE
  );

  useEffect(() => {
    if (currentPage > pageCount) {
      const next = new URLSearchParams(searchParams);
      next.set('page', String(pageCount));
      setSearchParams(next, { replace: true });
    }
  }, [currentPage, pageCount, searchParams, setSearchParams]);

  useEffect(() => {
    if (!requestedTemplate || loading) return;
    if (filteredTemplates.some((template) => template.id === requestedTemplate)) {
      setExpandedId(requestedTemplate);
    }
  }, [filteredTemplates, loading, requestedTemplate]);

  const updateQuery = (
    updates: Record<string, string | null>,
    replace = false
  ) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setSearchParams(next, { replace });
  };

  const skillCount = templates.filter((template) => template.mode === 'skill').length;
  const academicCount = templates.filter((template) => template.mode === 'academic').length;
  const hasFilters =
    modeFilter !== 'all' || categoryFilter !== 'all' || Boolean(searchQuery.trim());

  const handleStartTemplate = async (template: RoadmapTemplate) => {
    if (!user || startingId) return;
    setError(null);
    setStartingId(template.id);
    try {
      const roadmapId = await cloneTemplateToUserRoadmap(user.uid, template);
      navigate(`/roadmaps/${roadmapId}`, {
        state: { from: `${location.pathname}${location.search}` },
      });
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Unable to start this roadmap template.'));
      setStartingId(null);
    }
  };

  const handleLoadAcademicTemplate = (template: RoadmapTemplate) => {
    const hasDraft =
      Boolean(syllabusDraft.subjectName.trim()) ||
      Boolean(syllabusDraft.reviewed) ||
      Boolean(syllabusDraft.syllabusText.trim()) ||
      Boolean(syllabusDraft.pdfFile);
    if (
      hasDraft &&
      !window.confirm(
        'Loading this template will replace the current syllabus review. Continue?'
      )
    ) {
      return;
    }
    setSyllabusDraft((current) => ({ ...current, templateToLoad: template }));
    navigate('/create-roadmap/syllabus', {
      state: { from: `${location.pathname}${location.search}` },
    });
  };

  return (
    <DashboardLayout>
      <PageContainer className="max-w-7xl space-y-5">
        <PageHeader
          title="Roadmap template library"
          description="Explore ready-made learning paths and start immediately."
        />

        <section
          aria-label="Template counts"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400"
        >
          <span>
            All <strong className="tabular-nums text-zinc-900 dark:text-zinc-100">{templates.length}</strong>
          </span>
          <span>
            Skill <strong className="tabular-nums text-zinc-900 dark:text-zinc-100">{skillCount}</strong>
          </span>
          <span>
            Academic <strong className="tabular-nums text-zinc-900 dark:text-zinc-100">{academicCount}</strong>
          </span>
        </section>

        <section aria-label="Template filters" className="space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex w-fit items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900" role="tablist" aria-label="Template type">
              {([
                { mode: 'all', label: 'All', count: templates.length },
                { mode: 'skill', label: 'Skill', count: skillCount },
                { mode: 'academic', label: 'Academic', count: academicCount },
              ] as const).map((tab) => (
                <button
                  key={tab.mode}
                  type="button"
                  role="tab"
                  aria-selected={modeFilter === tab.mode}
                  onClick={() =>
                    updateQuery(
                      { mode: tab.mode === 'all' ? null : tab.mode, category: null, page: null, template: null },
                      false
                    )
                  }
                  className={`min-h-8 rounded-lg px-3 text-xs font-medium  focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                    modeFilter === tab.mode
                      ? 'bg-indigo-600 text-white'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  {tab.label} <span className="tabular-nums">({tab.count})</span>
                </button>
              ))}
            </div>

            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
              <label className="relative min-w-0 flex-1 sm:min-w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) =>
                    updateQuery({ q: event.target.value || null, page: null, template: null }, true)
                  }
                  placeholder="Search skill, subject, or title"
                  aria-label="Search roadmap templates"
                  className="min-h-10 w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </label>
              <label className="sr-only" htmlFor="template-category-filter">
                Filter by category
              </label>
              <select
                id="template-category-filter"
                value={categoryFilter}
                onChange={(event) =>
                  updateQuery(
                    { category: event.target.value === 'all' ? null : event.target.value, page: null, template: null },
                    false
                  )
                }
                className="min-h-10 rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-sm text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="all">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
              {hasFilters && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    updateQuery({ mode: null, category: null, q: null, page: null, template: null }, false)
                  }
                >
                  Clear filters
                </Button>
              )}
            </div>
          </div>

          <p aria-live="polite" className="text-xs text-zinc-500 dark:text-zinc-400">
            {filteredTemplates.length} {filteredTemplates.length === 1 ? 'template' : 'templates'}
            {searchQuery.trim() ? ` matching “${searchQuery.trim()}”` : ''}
          </p>
        </section>

        {error && (
          <StatusMessage tone="error" className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={() => setRetryCount((count) => count + 1)}>
              Retry
            </Button>
          </StatusMessage>
        )}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : templates.length === 0 ? (
          <StatusMessage>No roadmap templates are available right now.</StatusMessage>
        ) : filteredTemplates.length === 0 ? (
          <StatusMessage>
            No templates match these filters. Clear the filters or try another search.
          </StatusMessage>
        ) : (
          <>
            <div data-motion-group="" className={`${MOTION_VARIANTS.pageStagger} grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3`}>
              {pageTemplates.map((template) => {
                const isAcademic = template.mode === 'academic';
                const isExpanded = expandedId === template.id;
                const isStarting = startingId === template.id;
                const topicCount = getTemplateTopicCount(template);
                const outlineId = `template-outline-${template.id}`;
                return (
                  <article
                    key={template.id}
                    data-spatial-card="panel"
                    className="flex min-w-0 flex-col rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5"
                  >
                    <div className="flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-indigo-700 dark:text-indigo-300">
                          {isAcademic ? (
                            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {isAcademic ? 'Academic' : 'Skill'}
                        </span>
                        <span className="text-zinc-500 dark:text-zinc-400">{template.category}</span>
                      </div>
                      <h2 className="break-words text-base font-semibold text-zinc-950 dark:text-white">
                        {template.title}
                      </h2>
                      <p className="mt-1.5 text-sm leading-5 text-zinc-600 dark:text-zinc-400">
                        {template.description}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {!isAcademic && <span>{template.skillLevel}</span>}
                        <span className="inline-flex items-center gap-1">
                          <Layers3 className="h-3.5 w-3.5" aria-hidden="true" />
                          {template.stagesOrUnits.length} {isAcademic ? 'units' : 'stages'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          {topicCount} topics
                        </span>
                        {template.estimatedHours != null && template.estimatedHours > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                            {template.estimatedHours} hrs
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={outlineId}
                        onClick={() => setExpandedId(isExpanded ? null : template.id)}
                        className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-300 dark:hover:text-indigo-300"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                        {isExpanded ? 'Hide outline' : 'Preview outline'}
                      </button>
                      {isExpanded && (
                        <div id={outlineId} className="mt-2 space-y-3 border-l border-indigo-200 pl-3 dark:border-indigo-900">
                          {template.stagesOrUnits.map((stage) => (
                            <div key={stage.id} className="min-w-0">
                              <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                                {stage.title}
                              </h3>
                              <ul className="mt-1 space-y-1">
                                {stage.topics.map((topic) => (
                                  <li key={topic.id} className="text-xs text-zinc-600 dark:text-zinc-400">
                                    <span>{topic.title}</span>
                                    {topic.subtopics.length > 0 && (
                                      <span className="block text-[11px] text-zinc-500 dark:text-zinc-500">
                                        {topic.subtopics.join(' · ')}
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={Boolean(startingId)}
                          onClick={() =>
                            isAcademic
                              ? handleLoadAcademicTemplate(template)
                              : void handleStartTemplate(template)
                          }
                          leadingIcon={
                            isStarting ? (
                              <LoaderCircle className="h-3.5 w-3.5 motion-spinner" aria-hidden="true" />
                            ) : isAcademic ? (
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            )
                          }
                        >
                          {isStarting ? 'Starting…' : isAcademic ? 'Review in editor' : 'Start now'}
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <nav aria-label="Template pages" className="flex items-center justify-between gap-3">
              <Button
                size="sm"
                variant="secondary"
                disabled={currentPage <= 1}
                onClick={() => updateQuery({ page: String(currentPage - 1) }, false)}
              >
                Previous
              </Button>
              <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                Page {Math.min(currentPage, pageCount)} of {pageCount}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={currentPage >= pageCount}
                onClick={() => updateQuery({ page: String(currentPage + 1) }, false)}
              >
                Next
              </Button>
            </nav>
          </>
        )}

        <Link
          to="/create-roadmap"
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300"
        >
          Back to custom roadmap options
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </PageContainer>
    </DashboardLayout>
  );
}
