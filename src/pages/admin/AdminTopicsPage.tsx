import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import {
  adminDeleteCatalogTopic,
  adminSaveCatalogTopic,
  getCatalogTopics,
} from '../../services/firestoreService';
import type { CatalogTopic } from '../../types/models';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { formatFriendlyError } from '../../utils/errorFormat';

export function AdminTopicsPage() {
  const [topics, setTopics] = useState<CatalogTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [skillLevel, setSkillLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [prerequisitesText, setPrerequisitesText] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setTopics(await getCatalogTopics());
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to load topic catalog.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const prerequisites = prerequisitesText
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      await adminSaveCatalogTopic({
        title,
        category,
        skillLevel,
        prerequisites,
        description,
      });
      setTitle('');
      setCategory('');
      setPrerequisitesText('');
      setDescription('');
      await load();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to save catalog topic.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminDeleteCatalogTopic(id);
      await load();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to delete catalog topic.'));
    }
  };

  return (
    <AdminLayout breadcrumb="Admin Console / Topic Catalog">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
            Topic &amp; Prerequisite Catalog
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Maintain standard topics and prerequisite relationships across domains.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSave}
          className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
        >
          <h2 className="text-base font-bold">Add Catalog Topic</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Topic Title"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category (e.g., Web Engineering)"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <select
              value={skillLevel}
              onChange={(e) => setSkillLevel(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')}
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
          <input
            type="text"
            value={prerequisitesText}
            onChange={(e) => setPrerequisitesText(e.target.value)}
            placeholder="Prerequisites (comma-separated, e.g., HTML Basics, CSS Layout)"
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Topic summary..."
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Add Catalog Topic'}</span>
          </button>
        </form>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : topics.length === 0 ? (
          <p className="text-sm text-slate-500">No catalog topics added yet.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {topics.map((t) => (
              <div key={t.id} className="p-5 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <span>{t.category}</span>
                    <span>·</span>
                    <span>{t.skillLevel}</span>
                  </div>
                  <p className="font-semibold text-sm">{t.title}</p>
                  {t.prerequisites.length > 0 && (
                    <p className="text-xs text-slate-500">Prerequisites: {t.prerequisites.join(', ')}</p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300">{t.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(t.id)}
                  className="p-2 text-slate-400 hover:text-red-600"
                  aria-label="Delete topic"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
