import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Eye, RefreshCw } from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { Button, PageHeader, StatusMessage } from '../../components/PagePrimitives';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import {
  AdminDataTable,
  AdminDialog,
  AdminEmptyState,
  AdminPagination,
  AdminSearch,
  AdminStatusBadge,
  adminInputClass,
  useAdminPagination,
  type AdminTableColumn,
} from '../../components/admin/AdminPrimitives';
import { useAuth } from '../../context/AuthContext';
import { getRoadmapTemplates, syncPrebuiltTemplatesToFirestore } from '../../services/firestoreService';
import type { RoadmapTemplate } from '../../types/models';
import { formatDate } from '../../utils/cn';
import { formatFriendlyError } from '../../utils/errorFormat';

type ModeFilter = 'all' | 'skill' | 'academic';
type LevelFilter = 'all' | 'Beginner' | 'Intermediate' | 'Advanced' | 'Academic';

function TemplateDetails({ template }: { template: RoadmapTemplate }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">{template.description}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <AdminStatusBadge status={template.mode} />
          <AdminStatusBadge status={template.skillLevel} />
          <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {template.category}
          </span>
          {typeof template.estimatedHours === 'number' && (
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {template.estimatedHours} estimated hours
            </span>
          )}
        </div>
        {template.learningGoal && (
          <p className="mt-3 rounded-lg bg-zinc-50 p-3 text-sm text-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
            <span className="font-semibold">Learning goal: </span>
            {template.learningGoal}
          </p>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Curriculum</h3>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {template.stagesOrUnits.length} stages · {template.topicsCount} topics
          </span>
        </div>
        {template.stagesOrUnits.map((stage, index) => (
          <section
            key={stage.id}
            className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">{stage.title}</h4>
                {stage.description && (
                  <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">{stage.description}</p>
                )}
              </div>
            </div>
            <div className="mt-3 space-y-3 pl-10">
              {stage.topics.map((topic) => (
                <article key={topic.id} className="border-l-2 border-zinc-200 pl-3 dark:border-zinc-700">
                  <h5 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{topic.title}</h5>
                  {topic.description && (
                    <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">{topic.description}</p>
                  )}
                  {topic.subtopics.length > 0 && (
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                      Subtopics: {topic.subtopics.join(', ')}
                    </p>
                  )}
                  {topic.learningObjectives.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-zinc-600 dark:text-zinc-300">
                      {topic.learningObjectives.map((objective) => (
                        <li key={objective}>{objective}</li>
                      ))}
                    </ul>
                  )}
                  {topic.prerequisiteTitles && topic.prerequisiteTitles.length > 0 && (
                    <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                      Prerequisites: {topic.prerequisiteTitles.join(', ')}
                    </p>
                  )}
                  {topic.practicalTasks && topic.practicalTasks.length > 0 && (
                    <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                      Practical tasks: {topic.practicalTasks.join('; ')}
                    </p>
                  )}
                  {topic.suggestedProjects && topic.suggestedProjects.length > 0 && (
                    <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                      Suggested projects: {topic.suggestedProjects.join('; ')}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function AdminTemplatesPage() {
  const { isAdmin } = useAuth();
  const [templates, setTemplates] = useState<RoadmapTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [sortBy, setSortBy] = useState<'title' | 'mode' | 'level'>('title');
  const [selectedTemplate, setSelectedTemplate] = useState<RoadmapTemplate | null>(null);

  const loadTemplates = async () => {
    setLoading(true);
    setError(null);
    try {
      setTemplates(await getRoadmapTemplates(true));
    } catch (err) {
      setTemplates([]);
      setError(formatFriendlyError(err, 'Unable to load roadmap templates.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTemplates();
  }, []);

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return templates
      .filter((template) => {
        const matchesSearch =
          !query ||
          [template.title, template.subjectOrSkill, template.category, template.description]
            .some((value) => value.toLocaleLowerCase().includes(query));
        const matchesMode = modeFilter === 'all' || template.mode === modeFilter;
        const matchesLevel = levelFilter === 'all' || template.skillLevel === levelFilter;
        return matchesSearch && matchesMode && matchesLevel;
      })
      .sort((a, b) => {
        if (sortBy === 'mode') {
          return a.mode.localeCompare(b.mode) || a.title.localeCompare(b.title);
        }
        if (sortBy === 'level') {
          return a.skillLevel.localeCompare(b.skillLevel) || a.title.localeCompare(b.title);
        }
        return a.title.localeCompare(b.title);
      });
  }, [templates, search, modeFilter, levelFilter, sortBy]);

  const pagination = useAdminPagination(filteredTemplates, 12);

  const handleSync = async () => {
    setSyncing(true);
    setError(null);
    setFeedback(null);
    try {
      const result = await syncPrebuiltTemplatesToFirestore(isAdmin, true);
      setFeedback(
        result.synced > 0
          ? `Synced ${result.synced} prebuilt templates to Firebase (${result.total} bundled templates in the sync set).`
          : `All ${result.total} bundled templates in the sync set are already up to date in Firebase.`
      );
      await loadTemplates();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to sync prebuilt roadmap templates.'));
    } finally {
      setSyncing(false);
    }
  };

  const columns: AdminTableColumn<RoadmapTemplate>[] = [
    {
      key: 'template',
      header: 'Template',
      render: (template) => (
        <div className="max-w-sm">
          <p className="font-semibold text-zinc-900 dark:text-zinc-100">{template.title}</p>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{template.subjectOrSkill}</p>
        </div>
      ),
    },
    { key: 'mode', header: 'Mode', render: (template) => <AdminStatusBadge status={template.mode} /> },
    { key: 'category', header: 'Category', render: (template) => template.category },
    { key: 'level', header: 'Level', render: (template) => <AdminStatusBadge status={template.skillLevel} /> },
    {
      key: 'curriculum',
      header: 'Curriculum',
      className: 'whitespace-nowrap text-xs',
      render: (template) => `${template.stagesOrUnits.length} stages · ${template.topicsCount} topics`,
    },
    {
      key: 'updated',
      header: 'Updated',
      className: 'whitespace-nowrap text-xs text-zinc-500 dark:text-zinc-400',
      render: (template) => {
        const timestamp = template.updatedAt ?? template.createdAt;
        return timestamp ? formatDate(timestamp) : '—';
      },
    },
    {
      key: 'actions',
      header: 'Action',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (template) => (
        <Button
          size="sm"
          onClick={() => setSelectedTemplate(template)}
          leadingIcon={<Eye aria-hidden="true" className="h-3.5 w-3.5" />}
        >
          Preview
        </Button>
      ),
    },
  ];

  return (
    <AdminLayout breadcrumb="Admin Console / Roadmap Templates">
      <div className="space-y-6">
        <PageHeader
          title="Roadmap Templates"
          description="Review the shared skill and academic roadmap library. The supported admin action is syncing bundled templates to Firebase."
          actions={
            <Button
              variant="primary"
              size="sm"
              disabled={syncing}
              onClick={() => void handleSync()}
              leadingIcon={<RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'motion-spinner' : ''}`} />}
            >
              {syncing ? 'Syncing…' : 'Sync prebuilt templates'}
            </Button>
          }
        />

        {feedback && (
          <StatusMessage tone="success" className="flex items-center gap-2">
            <BookOpen aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </StatusMessage>
        )}
        {error && <StatusMessage tone="error">{error}</StatusMessage>}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error ? (
          <StatusMessage tone="error" className="flex flex-wrap items-center justify-between gap-3">
            <span>Roadmap template records could not be loaded.</span>
            <Button size="sm" onClick={() => void loadTemplates()}>Retry</Button>
          </StatusMessage>
        ) : templates.length === 0 ? (
          <AdminEmptyState>No roadmap templates are available.</AdminEmptyState>
        ) : (
          <>
            <section
              aria-label="Template filters"
              data-spatial-card="panel"
              className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900 md:flex-row md:items-center"
            >
              <AdminSearch
                value={search}
                onChange={setSearch}
                placeholder="Search title, skill, category…"
                label="Search roadmap templates"
              />
              <label className="flex min-w-0 items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="shrink-0">Mode</span>
                <select
                  value={modeFilter}
                  onChange={(event) => setModeFilter(event.target.value as ModeFilter)}
                  className={`${adminInputClass} w-full md:w-36`}
                >
                  <option value="all">All modes</option>
                  <option value="skill">Skill</option>
                  <option value="academic">Academic</option>
                </select>
              </label>
              <label className="flex min-w-0 items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="shrink-0">Level</span>
                <select
                  value={levelFilter}
                  onChange={(event) => setLevelFilter(event.target.value as LevelFilter)}
                  className={`${adminInputClass} w-full md:w-40`}
                >
                  <option value="all">All levels</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Academic">Academic</option>
                </select>
              </label>
              <label className="flex min-w-0 items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="shrink-0">Sort</span>
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
                  className={`${adminInputClass} w-full md:w-36`}
                >
                  <option value="title">Title A–Z</option>
                  <option value="mode">Mode</option>
                  <option value="level">Level</option>
                </select>
              </label>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <p>{filteredTemplates.length} matching templates</p>
              <p>Templates remain shared across learner roadmaps; this page does not edit or remove them.</p>
            </div>

            <AdminDataTable
              columns={columns}
              rows={pagination.pageItems}
              getRowKey={(template) => template.id}
              caption="Shared roadmap templates"
              emptyMessage="No templates match the current search and filters."
            />
            <AdminPagination
              page={pagination.page}
              pageCount={pagination.pageCount}
              firstItem={pagination.firstItem}
              lastItem={pagination.lastItem}
              total={filteredTemplates.length}
              onPageChange={pagination.setPage}
            />
          </>
        )}

        <AdminDialog
          open={selectedTemplate !== null}
          title={selectedTemplate?.title || 'Template preview'}
          onClose={() => setSelectedTemplate(null)}
          sizeClass="max-w-3xl"
        >
          {selectedTemplate && <TemplateDetails template={selectedTemplate} />}
        </AdminDialog>
      </div>
    </AdminLayout>
  );
}
