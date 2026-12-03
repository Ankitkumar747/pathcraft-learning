import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { useAuth } from '../../context/AuthContext';
import {
  adminDeleteCatalogResource,
  adminSaveCatalogResource,
  getCatalogResources,
} from '../../services/firestoreService';
import type { LearningResource, ResourceType, VerificationStatus } from '../../types/models';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { isValidHttpUrl } from '../../utils/cn';
import { formatFriendlyError } from '../../utils/errorFormat';

export function AdminResourcesPage() {
  const { user } = useAuth();
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType>('documentation');
  const [platform, setPlatform] = useState('');
  const [url, setUrl] = useState('');
  const [relevantTopic, setRelevantTopic] = useState('');
  const [description, setDescription] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('verified');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const list = await getCatalogResources();
      setResources(list);
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to load resources.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!isValidHttpUrl(url.trim())) {
      setError('Please enter a valid http/https URL.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await adminSaveCatalogResource({
        userId: user.uid,
        title,
        resourceType,
        platform,
        url: url.trim(),
        relevantTopic,
        description,
        verificationStatus,
      });
      setTitle('');
      setPlatform('');
      setUrl('');
      setRelevantTopic('');
      setDescription('');
      await load();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to save resource.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminDeleteCatalogResource(id);
      await load();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to delete resource.'));
    }
  };

  return (
    <AdminLayout breadcrumb="Admin Console / Resources">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
            Learning Resource Catalog
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Curate verified documentation, tutorials, and educational references.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <form
          onSubmit={handleCreate}
          className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Add Catalog Resource</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Resource Title"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={relevantTopic}
              onChange={(e) => setRelevantTopic(e.target.value)}
              placeholder="Relevant Topic (e.g., React Hooks)"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              placeholder="Platform / Source (e.g., MDN, React Docs)"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <select
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value as ResourceType)}
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="documentation">Documentation</option>
              <option value="youtube">YouTube Video</option>
              <option value="article">Article</option>
              <option value="tutorial">Tutorial</option>
              <option value="reference">Reference</option>
            </select>
            <select
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="verified">Verified</option>
              <option value="ai_suggested">AI Suggested</option>
              <option value="unable_to_verify">Unable to Verify</option>
            </select>
          </div>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description..."
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Adding...' : 'Add Resource'}</span>
          </button>
        </form>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : resources.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No catalog resources added yet.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {resources.map((r) => (
              <div key={r.id} className="p-5 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <span className="capitalize">{r.resourceType}</span>
                    <span>·</span>
                    <span>{r.platform}</span>
                    <span>·</span>
                    <span>{r.relevantTopic}</span>
                    <span>·</span>
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">{r.verificationStatus}</span>
                  </div>
                  <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">{r.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{r.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 text-slate-500 hover:text-blue-700"
                    aria-label="Open link"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleDelete(r.id)}
                    className="p-2 text-slate-400 hover:text-red-600"
                    aria-label="Delete resource"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
