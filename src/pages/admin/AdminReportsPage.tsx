import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminGetAllReports, adminUpdateReportStatus } from '../../services/firestoreService';
import type { ReportStatus, ResourceReport } from '../../types/models';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { formatDate, isValidHttpUrl } from '../../utils/cn';
import { formatFriendlyError } from '../../utils/errorFormat';

export function AdminReportsPage() {
  const [reports, setReports] = useState<ResourceReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    try {
      const list = await adminGetAllReports();
      setReports(list);
      const initialNotes: Record<string, string> = {};
      list.forEach((r) => {
        initialNotes[r.id] = r.adminNotes || '';
      });
      setNotes(initialNotes);
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to load reports.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleStatusUpdate = async (reportId: string, status: ReportStatus) => {
    try {
      await adminUpdateReportStatus(reportId, status, notes[reportId] || '');
      await load();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to update report.'));
    }
  };

  return (
    <AdminLayout breadcrumb="Admin Console / Reported Issues">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
            Reported Resource Issues
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Review broken links or quality reports submitted by learners.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : reports.length === 0 ? (
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
            No resource reports submitted yet.
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Reported by <strong>{rep.reporterEmail}</strong> · {formatDate(rep.createdAt)}
                  </span>
                  <span className="capitalize font-semibold text-slate-800 dark:text-slate-200">
                    Status: {rep.status}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {rep.resourceTitle}
                  </h2>
                  {rep.resourceUrl && isValidHttpUrl(rep.resourceUrl) && (
                    <a
                      href={rep.resourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-700 dark:text-blue-400"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-200">
                  Reason: <strong>{rep.reason}</strong>
                </p>
                {rep.details && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">{rep.details}</p>
                )}

                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={notes[rep.id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                    placeholder="Admin resolution notes..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    {(['reviewing', 'resolved', 'dismissed'] as ReportStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => void handleStatusUpdate(rep.id, st)}
                        className="px-3 py-1.5 text-xs font-medium capitalize rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
