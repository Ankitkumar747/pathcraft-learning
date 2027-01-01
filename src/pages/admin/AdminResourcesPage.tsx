import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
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
import { useAuth } from '../../context/AuthContext';
import {
  adminDeleteCatalogResource,
  adminSaveCatalogResource,
  getCatalogResources,
} from '../../services/firestoreService';
import type { LearningResource, ResourceType, VerificationStatus } from '../../types/models';
import { isValidHttpUrl } from '../../utils/cn';
import { formatFriendlyError } from '../../utils/errorFormat';

const resourceTypes: ResourceType[] = ['documentation', 'youtube', 'article', 'tutorial', 'reference'];
const verificationStatuses: VerificationStatus[] = ['verified', 'ai_suggested', 'unable_to_verify'];

export function AdminResourcesPage() {
  const { user } = useAuth();
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType>('documentation');
  const [platform, setPlatform] = useState('');
  const [url, setUrl] = useState('');
  const [relevantTopic, setRelevantTopic] = useState('');
  const [description, setDescription] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('verified');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<LearningResource | null>(null);
  const [pendingDelete, setPendingDelete] = useState<LearningResource | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ResourceType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');

  const loadResources = async () => {
    setLoading(true);
    setError(null);
    try {
      setResources(await getCatalogResources());
    } catch (err) {
      setResources([]);
      setError(formatFriendlyError(err, 'Unable to load resource catalog.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadResources();
  }, []);

  const filteredResources = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return resources
      .filter((resource) => {
        const searchable = [
          resource.title,
          resource.relevantTopic,
          resource.platform,
          resource.url,
          resource.description,
        ].join(' ').toLocaleLowerCase();
        return (
          (!query || searchable.includes(query)) &&
          (typeFilter === 'all' || resource.resourceType === typeFilter) &&
          (statusFilter === 'all' || resource.verificationStatus === statusFilter)
        );
      })
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [resources, search, typeFilter, statusFilter]);
  const pagination = useAdminPagination(filteredResources, 20);

  const resetForm = () => {
    setTitle('');
    setResourceType('documentation');
    setPlatform('');
    setUrl('');
    setRelevantTopic('');
    setDescription('');
    setVerificationStatus('verified');
    setEditingResource(null);
    setFormError(null);
  };

  const openCreateForm = () => {
    resetForm();
    setSuccess(null);
    setFormOpen(true);
  };

  const openEditForm = (resource: LearningResource) => {
    setEditingResource(resource);
    setTitle(resource.title);
    setResourceType(resource.resourceType);
    setPlatform(resource.platform);
    setUrl(resource.url);
    setRelevantTopic(resource.relevantTopic);
    setDescription(resource.description);
    setVerificationStatus(resource.verificationStatus);
    setFormError(null);
    setSuccess(null);
    setFormOpen(true);
  };

  const formHasChanges = editingResource
    ? title !== editingResource.title ||
      resourceType !== editingResource.resourceType ||
      platform !== editingResource.platform ||
      url !== editingResource.url ||
      relevantTopic !== editingResource.relevantTopic ||
      description !== editingResource.description ||
      verificationStatus !== editingResource.verificationStatus
    : Boolean(
        title ||
          platform ||
          url ||
          relevantTopic ||
          description ||
          resourceType !== 'documentation' ||
          verificationStatus !== 'verified'
      );

  const closeForm = () => {
    if (saving) return;
    if (formHasChanges && !window.confirm('Discard your unsaved resource changes?')) return;
    setFormOpen(false);
    resetForm();
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) {
      setFormError('Your administrator session is unavailable. Sign in again before saving.');
      return;
    }
    if (!isValidHttpUrl(url.trim())) {
      setFormError('Enter a valid http:// or https:// URL.');
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await adminSaveCatalogResource({
        ...(editingResource ? { id: editingResource.id } : {}),
        userId: user.uid,
        title: title.trim(),
        resourceType,
        platform: platform.trim(),
        url: url.trim(),
        relevantTopic: relevantTopic.trim(),
        description: description.trim(),
        verificationStatus,
      });
      setFormOpen(false);
      setSuccess(editingResource ? 'Resource changes saved.' : 'Resource added to the catalog.');
      resetForm();
      await loadResources();
    } catch (err) {
      setFormError(formatFriendlyError(err, 'Unable to save catalog resource.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    const resource = pendingDelete;
    setDeletingId(resource.id);
    setError(null);
    setSuccess(null);
    try {
      await adminDeleteCatalogResource(resource.id);
      setPendingDelete(null);
      setSuccess(`“${resource.title}” was removed from the resource catalog.`);
      await loadResources();
    } catch (err) {
      setPendingDelete(null);
      setError(formatFriendlyError(err, 'Unable to delete catalog resource.'));
    } finally {
      setDeletingId(null);
    }
  };

  const columns: AdminTableColumn<LearningResource>[] = [
    {
      key: 'resource',
      header: 'Resource',
      render: (resource) => (
        <div className="max-w-sm">
          <p className="font-semibold text-zinc-900 dark:text-zinc-100">{resource.title}</p>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{resource.platform}</p>
        </div>
      ),
    },
    { key: 'topic', header: 'Relevant topic', render: (resource) => resource.relevantTopic },
    {
      key: 'type',
      header: 'Type',
      render: (resource) => <span className="capitalize">{resource.resourceType}</span>,
    },
    {
      key: 'status',
      header: 'Verification',
      render: (resource) => <AdminStatusBadge status={resource.verificationStatus} />,
    },
    {
      key: 'url',
      header: 'Link',
      render: (resource) =>
        isValidHttpUrl(resource.url) ? (
          <a
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            Open <ExternalLink aria-hidden="true" className="h-3 w-3" />
          </a>
        ) : (
          <span className="text-xs text-red-600 dark:text-red-400">Invalid URL</span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (resource) => (
        <div className="inline-flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => openEditForm(resource)}
            leadingIcon={<Pencil aria-hidden="true" className="h-3.5 w-3.5" />}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={deletingId !== null}
            onClick={() => setPendingDelete(resource)}
            leadingIcon={<Trash2 aria-hidden="true" className="h-3.5 w-3.5" />}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout breadcrumb="Admin Console / Resources">
      <div className="space-y-5">
        <PageHeader
          title="Learning Resources"
          description="Manage curated catalog links and verification status. Catalog records remain distinct from learner-owned resources."
          actions={
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateForm}
              leadingIcon={<Plus aria-hidden="true" className="h-3.5 w-3.5" />}
            >
              Add resource
            </Button>
          }
        />

        {success && <StatusMessage tone="success">{success}</StatusMessage>}
        {error && <StatusMessage tone="error">{error}</StatusMessage>}

        <section
          aria-label="Resource filters"
          data-spatial-card="panel"
          className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900 lg:flex-row lg:items-center"
        >
          <AdminSearch
            value={search}
            onChange={setSearch}
            placeholder="Search title, topic, platform, URL…"
            label="Search resources"
          />
          <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Type</span>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as 'all' | ResourceType)}
              className={`${adminInputClass} min-w-40`}
            >
              <option value="all">All types</option>
              {resourceTypes.map((type) => (
                <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as 'all' | VerificationStatus)}
              className={`${adminInputClass} min-w-44`}
            >
              <option value="all">All verification</option>
              {verificationStatuses.map((status) => (
                <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
              ))}
            </select>
          </label>
        </section>

        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {loading
            ? 'Loading resources…'
            : error
              ? 'Resource results are unavailable.'
              : `${filteredResources.length} matching resources`}
        </p>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error ? (
          <StatusMessage tone="error" className="flex flex-wrap items-center justify-between gap-3">
            <span>Resource records could not be loaded.</span>
            <Button size="sm" onClick={() => void loadResources()}>Retry</Button>
          </StatusMessage>
        ) : (
          <>
            <AdminDataTable
              columns={columns}
              rows={pagination.pageItems}
              getRowKey={(resource) => resource.id}
              caption="Catalog learning resources"
              emptyMessage="No resources match the current search and filters."
              minWidthClass="min-w-[900px] xl:min-w-0"
            />
            <AdminPagination
              page={pagination.page}
              pageCount={pagination.pageCount}
              firstItem={pagination.firstItem}
              lastItem={pagination.lastItem}
              total={filteredResources.length}
              onPageChange={pagination.setPage}
            />
          </>
        )}

        <AdminDialog
          open={formOpen}
          title={editingResource ? 'Edit catalog resource' : 'Add catalog resource'}
          onClose={closeForm}
          sizeClass="max-w-2xl"
        >
          <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
            {formError && <StatusMessage tone="error">{formError}</StatusMessage>}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <span>Resource title</span>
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
                <span>Relevant topic</span>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={relevantTopic}
                  onChange={(event) => setRelevantTopic(event.target.value)}
                  className={`${adminInputClass} w-full`}
                />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <span>Platform / source</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={platform}
                  onChange={(event) => setPlatform(event.target.value)}
                  className={`${adminInputClass} w-full`}
                />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <span>URL</span>
                <input
                  type="url"
                  required
                  maxLength={1000}
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://…"
                  className={`${adminInputClass} w-full`}
                />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <span>Resource type</span>
                <select
                  value={resourceType}
                  onChange={(event) => setResourceType(event.target.value as ResourceType)}
                  className={`${adminInputClass} w-full`}
                >
                  {resourceTypes.map((type) => (
                    <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <span>Verification status</span>
                <select
                  value={verificationStatus}
                  onChange={(event) => setVerificationStatus(event.target.value as VerificationStatus)}
                  className={`${adminInputClass} w-full`}
                >
                  {verificationStatuses.map((status) => (
                    <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <span>Description</span>
              <textarea
                rows={3}
                maxLength={600}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={`${adminInputClass} w-full resize-y`}
              />
            </label>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Only valid HTTP and HTTPS URLs are opened from the catalog.
            </p>
            <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800 sm:flex-row sm:justify-end">
              <Button disabled={saving} onClick={closeForm}>Cancel</Button>
              <Button
                type="submit"
                variant="primary"
                disabled={saving}
                leadingIcon={<Plus aria-hidden="true" className="h-3.5 w-3.5" />}
              >
                {saving ? 'Saving…' : editingResource ? 'Save changes' : 'Add resource'}
              </Button>
            </div>
          </form>
        </AdminDialog>

        <ConfirmDialog
          open={pendingDelete !== null}
          title="Delete catalog resource?"
          description={
            pendingDelete
              ? `Delete “${pendingDelete.title}” from the resource catalog? This cannot be undone.`
              : ''
          }
          confirmLabel="Delete resource"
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
