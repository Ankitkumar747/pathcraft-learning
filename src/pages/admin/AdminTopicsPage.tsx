import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { Button, PageHeader, StatusMessage } from '../../components/PagePrimitives';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import {
  AdminDataTable,
  AdminDialog,
  AdminPagination,
  AdminSearch,
  AdminStatusBadge,
  adminInputClass,
  useAdminPagination,
  type AdminTableColumn,
} from '../../components/admin/AdminPrimitives';
import {
  adminDeleteCatalogTopic,
  adminSaveCatalogTopic,
  getCatalogTopics,
} from '../../services/firestoreService';
import type { CatalogTopic } from '../../types/models';
import { formatFriendlyError } from '../../utils/errorFormat';

type TopicLevel = CatalogTopic['skillLevel'];

export function AdminTopicsPage() {
  const [topics, setTopics] = useState<CatalogTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [skillLevel, setSkillLevel] = useState<TopicLevel>('Beginner');
  const [prerequisitesText, setPrerequisitesText] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<CatalogTopic | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CatalogTopic | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState<'all' | TopicLevel>('all');

  const loadTopics = async () => {
    setLoading(true);
    setError(null);
    try {
      setTopics(await getCatalogTopics());
    } catch (err) {
      setTopics([]);
      setError(formatFriendlyError(err, 'Unable to load topic catalog.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTopics();
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(topics.map((topic) => topic.category).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [topics]
  );
  const filteredTopics = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return topics
      .filter((topic) => {
        const searchable = [
          topic.title,
          topic.category,
          topic.description,
          topic.prerequisites.join(' '),
        ].join(' ').toLocaleLowerCase();
        return (
          (!query || searchable.includes(query)) &&
          (categoryFilter === 'all' || topic.category === categoryFilter) &&
          (levelFilter === 'all' || topic.skillLevel === levelFilter)
        );
      })
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [topics, search, categoryFilter, levelFilter]);
  const pagination = useAdminPagination(filteredTopics, 20);

  const resetForm = () => {
    setTitle('');
    setCategory('');
    setSkillLevel('Beginner');
    setPrerequisitesText('');
    setDescription('');
    setEditingTopic(null);
    setFormError(null);
  };

  const openCreateForm = () => {
    resetForm();
    setSuccess(null);
    setFormOpen(true);
  };

  const openEditForm = (topic: CatalogTopic) => {
    setEditingTopic(topic);
    setTitle(topic.title);
    setCategory(topic.category);
    setSkillLevel(topic.skillLevel);
    setPrerequisitesText(topic.prerequisites.join(', '));
    setDescription(topic.description);
    setFormError(null);
    setSuccess(null);
    setFormOpen(true);
  };

  const formHasChanges = editingTopic
    ? title !== editingTopic.title ||
      category !== editingTopic.category ||
      skillLevel !== editingTopic.skillLevel ||
      prerequisitesText !== editingTopic.prerequisites.join(', ') ||
      description !== editingTopic.description
    : Boolean(title || category || prerequisitesText || description || skillLevel !== 'Beginner');

  const closeForm = () => {
    if (saving) return;
    if (formHasChanges && !window.confirm('Discard your unsaved topic changes?')) return;
    setFormOpen(false);
    resetForm();
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const prerequisites = prerequisitesText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (prerequisites.length > 15) {
      setFormError('A topic can have at most 15 prerequisites.');
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await adminSaveCatalogTopic({
        ...(editingTopic ? { id: editingTopic.id } : {}),
        title: title.trim(),
        category: category.trim(),
        skillLevel,
        prerequisites,
        description: description.trim(),
      });
      setFormOpen(false);
      setSuccess(editingTopic ? 'Topic changes saved.' : 'Topic added to the catalog.');
      resetForm();
      await loadTopics();
    } catch (err) {
      setFormError(formatFriendlyError(err, 'Unable to save catalog topic.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    const topic = pendingDelete;
    setDeletingId(topic.id);
    setError(null);
    setSuccess(null);
    try {
      await adminDeleteCatalogTopic(topic.id);
      setPendingDelete(null);
      setSuccess(`“${topic.title}” was removed from the topic catalog.`);
      await loadTopics();
    } catch (err) {
      setPendingDelete(null);
      setError(formatFriendlyError(err, 'Unable to delete catalog topic.'));
    } finally {
      setDeletingId(null);
    }
  };

  const columns: AdminTableColumn<CatalogTopic>[] = [
    {
      key: 'topic',
      header: 'Topic',
      render: (topic) => (
        <div className="max-w-sm">
          <p className="font-semibold text-zinc-900 dark:text-zinc-100">{topic.title}</p>
          <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">{topic.description}</p>
        </div>
      ),
    },
    { key: 'category', header: 'Category', render: (topic) => topic.category },
    { key: 'level', header: 'Level', render: (topic) => <AdminStatusBadge status={topic.skillLevel} /> },
    {
      key: 'prerequisites',
      header: 'Prerequisites',
      render: (topic) =>
        topic.prerequisites.length ? (
          <span className="text-xs text-zinc-600 dark:text-zinc-300">{topic.prerequisites.join(', ')}</span>
        ) : (
          <span className="text-xs text-zinc-400">None</span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (topic) => (
        <div className="inline-flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => openEditForm(topic)}
            leadingIcon={<Pencil aria-hidden="true" className="h-3.5 w-3.5" />}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={deletingId !== null}
            onClick={() => setPendingDelete(topic)}
            leadingIcon={<Trash2 aria-hidden="true" className="h-3.5 w-3.5" />}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout breadcrumb="Admin Console / Topic Catalog">
      <div className="space-y-5">
        <PageHeader
          title="Topic Catalog"
          description="Manage canonical topics and prerequisite relationships used across learning catalogs."
          actions={
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateForm}
              leadingIcon={<Plus aria-hidden="true" className="h-3.5 w-3.5" />}
            >
              Add topic
            </Button>
          }
        />

        {success && <StatusMessage tone="success">{success}</StatusMessage>}
        {error && <StatusMessage tone="error">{error}</StatusMessage>}

        <section
          aria-label="Topic filters"
          data-spatial-card="panel"
          className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900 md:flex-row md:items-center"
        >
          <AdminSearch
            value={search}
            onChange={setSearch}
            placeholder="Search title, category, prerequisites…"
            label="Search topic catalog"
          />
          <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Category</span>
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className={`${adminInputClass} min-w-40`}
            >
              <option value="all">All categories</option>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Level</span>
            <select
              value={levelFilter}
              onChange={(event) => setLevelFilter(event.target.value as 'all' | TopicLevel)}
              className={`${adminInputClass} min-w-36`}
            >
              <option value="all">All levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </label>
        </section>

        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {loading
            ? 'Loading topics…'
            : error
              ? 'Topic results are unavailable.'
              : `${filteredTopics.length} matching topics`}
        </p>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error ? (
          <StatusMessage tone="error" className="flex flex-wrap items-center justify-between gap-3">
            <span>Topic records could not be loaded.</span>
            <Button size="sm" onClick={() => void loadTopics()}>Retry</Button>
          </StatusMessage>
        ) : (
          <>
            <AdminDataTable
              columns={columns}
              rows={pagination.pageItems}
              getRowKey={(topic) => topic.id}
              caption="Catalog topics and prerequisites"
              emptyMessage="No topics match the current search and filters."
              minWidthClass="min-w-[760px] lg:min-w-0"
            />
            <AdminPagination
              page={pagination.page}
              pageCount={pagination.pageCount}
              firstItem={pagination.firstItem}
              lastItem={pagination.lastItem}
              total={filteredTopics.length}
              onPageChange={pagination.setPage}
            />
          </>
        )}

        <AdminDialog
          open={formOpen}
          title={editingTopic ? 'Edit catalog topic' : 'Add catalog topic'}
          onClose={closeForm}
          sizeClass="max-w-xl"
        >
          <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
            {formError && <StatusMessage tone="error">{formError}</StatusMessage>}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <span>Topic title</span>
                <input
                  type="text"
                  required
                  maxLength={200}
                  autoFocus
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className={`${adminInputClass} w-full`}
                />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <span>Category</span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className={`${adminInputClass} w-full`}
                />
              </label>
            </div>
            <label className="block space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <span>Skill level</span>
              <select
                value={skillLevel}
                onChange={(event) => setSkillLevel(event.target.value as TopicLevel)}
                className={`${adminInputClass} w-full`}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <span>Prerequisites</span>
              <input
                type="text"
                value={prerequisitesText}
                onChange={(event) => setPrerequisitesText(event.target.value)}
                placeholder="Comma-separated prerequisite titles"
                className={`${adminInputClass} w-full`}
              />
              <span className="block font-normal text-zinc-500 dark:text-zinc-400">
                Up to 15 prerequisite entries.
              </span>
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <span>Description</span>
              <textarea
                rows={4}
                maxLength={1000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={`${adminInputClass} w-full resize-y`}
              />
            </label>
            <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800 sm:flex-row sm:justify-end">
              <Button disabled={saving} onClick={closeForm}>Cancel</Button>
              <Button
                type="submit"
                variant="primary"
                disabled={saving}
                leadingIcon={<Plus aria-hidden="true" className="h-3.5 w-3.5" />}
              >
                {saving ? 'Saving…' : editingTopic ? 'Save changes' : 'Add topic'}
              </Button>
            </div>
          </form>
        </AdminDialog>

        <ConfirmDialog
          open={pendingDelete !== null}
          title="Delete catalog topic?"
          description={
            pendingDelete
              ? `Delete “${pendingDelete.title}” from the topic catalog? This cannot be undone.`
              : ''
          }
          confirmLabel="Delete topic"
          destructive
          loading={pendingDelete ? deletingId === pendingDelete.id : false}
          onConfirm={() => void handleDelete()}
          onCancel={() => {
            if (!deletingId) setPendingDelete(null);
          }}
        />
      </div>
    </AdminLayout>
  );
}
