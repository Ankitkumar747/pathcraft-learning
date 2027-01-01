import { CountUpValue } from '../../components/spatial/CountUpValue';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Layers,
  Library,
  Map,
  RefreshCw,
  Users,
} from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { Button, PageHeader, StatusMessage } from '../../components/PagePrimitives';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { adminGetStats, syncPrebuiltTemplatesToFirestore } from '../../services/firestoreService';
import { useAuth } from '../../context/AuthContext';
import { formatFriendlyError } from '../../utils/errorFormat';
import { MOTION_VARIANTS } from '../../motion/motion';

type AdminStats = Awaited<ReturnType<typeof adminGetStats>>;

const managementLinks = [
  {
    to: '/admin/users',
    title: 'Users',
    description: 'Review registered accounts and administrator access.',
    icon: Users,
    countKey: 'totalUsers',
    countLabel: 'accounts',
  },
  {
    to: '/admin/topics',
    title: 'Topic Catalog',
    description: 'Maintain canonical topics and prerequisite relationships.',
    icon: Layers,
    countKey: 'catalogTopics',
    countLabel: 'topics',
  },
  {
    to: '/admin/resources',
    title: 'Learning Resources',
    description: 'Curate catalog links and verification status.',
    icon: Library,
    countKey: 'catalogResources',
    countLabel: 'resources',
  },
  {
    to: '/admin/reports',
    title: 'Resource Reports',
    description: 'Review learner-submitted resource issues.',
    icon: AlertCircle,
    countKey: 'openReports',
    countLabel: 'open reports',
  },
] as const;

function MetricCard({
  to,
  label,
  value,
  icon: Icon,
  detail,
}: {
  to?: string;
  label: string;
  value: number;
  icon: typeof Users;
  detail?: string;
}) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-950 dark:text-white"><CountUpValue value={String(value)} /></p>
          {detail && <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">{detail}</p>}
        </div>
        <Icon
          data-motion-icon=""
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-zinc-400  group-hover:text-blue-600 dark:group-hover:text-blue-400"
        />
      </div>
    </>
  );
  const className =
    'group rounded-xl border border-zinc-200 bg-white p-4  dark:border-zinc-800 dark:bg-zinc-900';
  return to ? (
    <Link to={to} data-spatial-card="tilt" className={`${className} ${MOTION_VARIANTS.card.stat} hover:border-blue-300 hover:bg-blue-50/40 dark:hover:border-blue-800 dark:hover:bg-blue-950/20`}>
      {content}
    </Link>
  ) : (
    <div data-spatial-card="tilt" className={`${className} ${MOTION_VARIANTS.card.stat}`}>{content}</div>
  );
}

export function AdminOverviewPage() {
  const { isAdmin } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStats = async () => {
    setLoading(true);
    setError(null);
    try {
      setStats(await adminGetStats());
    } catch (err) {
      setStats(null);
      setError(formatFriendlyError(err, 'Unable to load admin metrics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStats();
  }, []);

  const handleSyncTemplates = async () => {
    setSyncing(true);
    setError(null);
    setSyncMessage(null);
    try {
      const result = await syncPrebuiltTemplatesToFirestore(isAdmin, true);
      setSyncMessage(
        result.synced > 0
          ? `Synced ${result.synced} prebuilt roadmaps to Firebase (${result.total} bundled roadmaps in the sync set).`
          : `All ${result.total} bundled roadmaps in the sync set are already up to date in Firebase.`
      );
      await loadStats();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to sync prebuilt roadmap templates.'));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <AdminLayout breadcrumb="Admin Console / Overview">
      <div className="space-y-7">
        <PageHeader
          title="Platform Overview"
          description="Manage accounts, shared learning catalogs, roadmap templates, and reported resource issues."
          actions={
            <Button
              variant="primary"
              size="sm"
              disabled={syncing}
              onClick={() => void handleSyncTemplates()}
              leadingIcon={<RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'motion-spinner' : ''}`} />}
            >
              {syncing ? 'Syncing templates…' : 'Sync prebuilt templates'}
            </Button>
          }
        />

        {syncMessage && (
          <StatusMessage tone="success" className="flex items-center gap-2">
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{syncMessage}</span>
          </StatusMessage>
        )}
        {error && <StatusMessage tone="error">{error}</StatusMessage>}

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : !stats ? (
          <StatusMessage tone="error" className="flex flex-wrap items-center justify-between gap-3">
            <span>Platform metrics could not be loaded. No counts are available until the request succeeds.</span>
            <Button size="sm" onClick={() => void loadStats()}>
              Retry
            </Button>
          </StatusMessage>
        ) : (
          <>
            <section data-motion-group="" aria-label="Platform metrics" className={`${MOTION_VARIANTS.pageStagger} grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4`}>
              <MetricCard to="/admin/users" label="Registered users" value={stats.totalUsers} icon={Users} />
              <MetricCard
                label="Learner-created roadmaps"
                value={stats.totalRoadmaps}
                icon={Map}
                detail="Separate from shared templates"
              />
              <MetricCard
                to="/admin/templates"
                label="Shared roadmap templates"
                value={stats.roadmapTemplates}
                icon={BookOpen}
              />
              <MetricCard
                to="/admin/reports"
                label="Open resource reports"
                value={stats.openReports}
                icon={AlertCircle}
              />
              <MetricCard to="/admin/topics" label="Catalog topics" value={stats.catalogTopics} icon={Layers} />
              <MetricCard
                to="/admin/resources"
                label="Catalog resources"
                value={stats.catalogResources}
                icon={Library}
              />
              <MetricCard
                label="Assessment attempts"
                value={stats.totalAttempts}
                icon={Activity}
                detail="Recorded across learner roadmaps"
              />
            </section>

            <section data-spatial-card="panel" className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-zinc-950 dark:text-white">Shared roadmap templates</h2>
                  <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                    Skill and academic templates available in the shared library.
                  </p>
                </div>
                <Link
                  to="/admin/templates"
                  className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-zinc-200 px-3 text-xs font-semibold text-zinc-700  hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Manage templates <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-5 space-y-4">
                {[
                  { label: 'Skill roadmaps', count: stats.skillTemplates, tone: 'bg-blue-600' },
                  { label: 'Academic roadmaps', count: stats.academicTemplates, tone: 'bg-violet-600' },
                ].map((item) => {
                  const percentage =
                    stats.roadmapTemplates > 0
                      ? Math.round((item.count / stats.roadmapTemplates) * 100)
                      : 0;
                  return (
                    <div key={item.label}>
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium text-zinc-700 dark:text-zinc-200">{item.label}</span>
                        <span className="tabular-nums text-zinc-500 dark:text-zinc-400">{item.count}</span>
                      </div>
                      <div
                        role="img"
                        aria-label={`${item.count} ${item.label.toLowerCase()} out of ${stats.roadmapTemplates} templates`}
                        className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
                      >
                        <div
                          className={`motion-progress h-full rounded-full ${item.tone}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section aria-labelledby="admin-management-heading" className="space-y-3">
              <div>
                <h2 id="admin-management-heading" className="text-base font-semibold text-zinc-950 dark:text-white">
                  Management
                </h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Open an admin workspace to review and maintain its records.
                </p>
              </div>
              <div data-motion-group="" className={`${MOTION_VARIANTS.pageStagger} grid grid-cols-1 gap-3 md:grid-cols-2`}>
                {managementLinks.map((item) => {
                  const Icon = item.icon;
                  const count = stats[item.countKey];
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      data-spatial-card="panel"
                      className="group flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4  hover:border-blue-300 hover:bg-blue-50/40 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-blue-800 dark:hover:bg-blue-950/20"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          <Icon aria-hidden="true" className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">{item.title}</h3>
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{item.description}</p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        <span className="tabular-nums">{count}</span> {item.countLabel}
                        <ArrowRight
                          aria-hidden="true"
                          className="h-3.5 w-3.5 text-blue-600  group-hover:translate-x-0.5 dark:text-blue-400"
                        />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
