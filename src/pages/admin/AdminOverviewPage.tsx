import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Layers, Library, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminGetStats, syncPrebuiltTemplatesToFirestore } from '../../services/firestoreService';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { formatFriendlyError } from '../../utils/errorFormat';

export function AdminOverviewPage() {
  const [stats, setStats] = useState<{
    totalUsers: number;
    totalRoadmaps: number;
    totalAttempts: number;
    openReports: number;
    catalogResources: number;
    catalogTopics: number;
    roadmapTemplates: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStats = () => {
    setLoading(true);
    adminGetStats()
      .then(setStats)
      .catch((err) => setError(formatFriendlyError(err, 'Unable to load admin metrics.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleSyncTemplates = async () => {
    setSyncing(true);
    setError(null);
    setSyncMessage(null);
    try {
      const res = await syncPrebuiltTemplatesToFirestore(true, true);
      setSyncMessage(
        res.synced > 0
          ? `Synced ${res.synced} pre-stored roadmaps to Firebase (${res.total} total in library).`
          : `All ${res.total} pre-stored roadmaps are already synced in Firebase.`
      );
      loadStats();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to sync pre-stored templates.'));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <AdminLayout breadcrumb="Admin Console / Overview">
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-2xl bg-slate-900 p-5 text-white shadow-md shadow-slate-900/10 sm:p-6">
          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-blue-50">
              <ShieldCheck className="h-3.5 w-3.5" />
              ADMIN CONSOLE
            </p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Platform Overview
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-blue-50/90">
              Manage registered users, pre-stored roadmap templates, curated learning resources, and reported issues.
            </p>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncTemplates()}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-blue-900 shadow-lg shadow-blue-950/10 transition-colors hover:bg-blue-50 disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing Library...' : 'Sync Pre-Stored Roadmaps'}</span>
          </button>
          </div>
        </div>

        {syncMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{syncMessage}</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {loading || !stats ? (
          <LoadingSkeleton rows={3} />
        ) : (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">Registered Users</p>
                <p className="text-2xl font-semibold tabular-nums text-zinc-950 dark:text-white">{stats.totalUsers}</p>
              </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">Student Roadmaps</p>
                <p className="text-2xl font-semibold tabular-nums text-zinc-950 dark:text-white">{stats.totalRoadmaps}</p>
              </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">Pre-Stored Templates</p>
                <p className="text-2xl font-semibold tabular-nums text-zinc-950 dark:text-white">{stats.roadmapTemplates}</p>
              </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">Assessment Attempts</p>
                <p className="text-2xl font-semibold tabular-nums text-zinc-950 dark:text-white">{stats.totalAttempts}</p>
              </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">Catalog Resources</p>
                <p className="text-2xl font-semibold tabular-nums text-zinc-950 dark:text-white">{stats.catalogResources}</p>
              </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">Catalog Topics</p>
                <p className="text-2xl font-semibold tabular-nums text-zinc-950 dark:text-white">{stats.catalogTopics}</p>
              </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">Open Resource Reports</p>
                <p className="text-2xl font-semibold tabular-nums text-zinc-950 dark:text-white">{stats.openReports}</p>
              </div>
            </section>

            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { to: '/admin/users', icon: Users, title: 'User Management', desc: 'View registered learners and grant or revoke admin access.', accent: 'blue' },
                { to: '/admin/resources', icon: Library, title: 'Learning Resources', desc: 'Maintain verified reference links and curated platform materials.', accent: 'teal' },
                { to: '/admin/topics', icon: Layers, title: 'Topic & Prerequisite Catalog', desc: 'Define canonical topic entries and prerequisite relationships.', accent: 'sky' },
                { to: '/admin/reports', icon: AlertCircle, title: 'Reported Issues', desc: 'Review and resolve broken or inaccurate resource reports from students.', accent: 'orange' },
              ].map((card) => {
                const Icon = card.icon;
                const accentStyles = {
                  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
                  teal: 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
                  sky: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
                  orange: 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
                }[card.accent];
                return (
                  <Link
                    key={card.to}
                    to={card.to}
                    className="flex items-start justify-between gap-4 rounded-2xl border border-white/80 bg-white/90 p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-blue-800"
                  >
                    <div>
                      <span className={`mb-3 inline-flex rounded-xl p-2.5 ${accentStyles}`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
                        {card.title}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{card.desc}</p>
                    </div>
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-blue-500" />
                  </Link>
                );
              })}
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
