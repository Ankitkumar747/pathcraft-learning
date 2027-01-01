import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Eye } from 'lucide-react';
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
import { adminGetAllReports, adminUpdateReportStatus } from '../../services/firestoreService';
import type { ReportStatus, ResourceReport } from '../../types/models';
import { formatDate, isValidHttpUrl } from '../../utils/cn';
import { formatFriendlyError } from '../../utils/errorFormat';

const reportStatuses: ReportStatus[] = ['open', 'reviewing', 'resolved', 'dismissed'];
const updatableStatuses: ReportStatus[] = ['reviewing', 'resolved', 'dismissed'];

export function AdminReportsPage() {
  const [reports, setReports] = useState<ResourceReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selectedReport, setSelectedReport] = useState<ResourceReport | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<ReportStatus>('reviewing');
  const [pendingStatus, setPendingStatus] = useState<ReportStatus | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');

  const loadReports = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminGetAllReports();
      setReports(list);
      const savedNotes: Record<string, string> = {};
      list.forEach((report) => {
        savedNotes[report.id] = report.adminNotes || '';
      });
      setNotes(savedNotes);
    } catch (err) {
      setReports([]);
      setNotes({});
      setError(formatFriendlyError(err, 'Unable to load reported issues.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReports();
  }, []);

  const statusCounts = useMemo(() => {
    const counts: Record<'all' | ReportStatus, number> = {
      all: reports.length,
      open: 0,
      reviewing: 0,
      resolved: 0,
      dismissed: 0,
    };
    reports.forEach((report) => {
      counts[report.status] += 1;
    });
    return counts;
  }, [reports]);

  const filteredReports = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return reports.filter((report) => {
      const searchable = [
        report.resourceTitle,
        report.reporterEmail,
        report.reason,
        report.details || '',
        report.topicId || '',
      ].join(' ').toLocaleLowerCase();
      return (
        (!query || searchable.includes(query)) &&
        (statusFilter === 'all' || report.status === statusFilter)
      );
    });
  }, [reports, search, statusFilter]);
  const pagination = useAdminPagination(filteredReports, 15);

  const openReport = (report: ResourceReport) => {
    setSelectedReport(report);
    setSelectedStatus(report.status === 'open' ? 'reviewing' : report.status);
    setActionError(null);
    setSuccess(null);
  };

  const closeReport = () => {
    if (updatingId) return;
    const defaultStatus = selectedReport?.status === 'open' ? 'reviewing' : selectedReport?.status;
    const hasUnsavedChanges =
      selectedReport !== null &&
      ((notes[selectedReport.id] || '') !== (selectedReport.adminNotes || '') ||
        selectedStatus !== defaultStatus ||
        pendingStatus !== null);
    if (
      hasUnsavedChanges &&
      !window.confirm('Close this report without saving the current status selection or resolution notes?')
    ) {
      return;
    }
    if (selectedReport) {
      setNotes((current) => ({
        ...current,
        [selectedReport.id]: selectedReport.adminNotes || '',
      }));
    }
    setSelectedReport(null);
    setActionError(null);
    setPendingStatus(null);
  };

  const confirmStatusUpdate = async () => {
    if (!selectedReport || !pendingStatus) return;
    const report = selectedReport;
    const nextStatus = pendingStatus;
    setUpdatingId(report.id);
    setActionError(null);
    setError(null);
    setSuccess(null);
    try {
      await adminUpdateReportStatus(report.id, nextStatus, notes[report.id] || '');
      setPendingStatus(null);
      setSelectedReport(null);
      setSuccess(`Report for “${report.resourceTitle}” marked ${nextStatus}.`);
      await loadReports();
    } catch (err) {
      setPendingStatus(null);
      setActionError(formatFriendlyError(err, 'Unable to update report status.'));
    } finally {
      setUpdatingId(null);
    }
  };

  const columns: AdminTableColumn<ResourceReport>[] = [
    {
      key: 'resource',
      header: 'Reported resource',
      render: (report) => (
        <div className="max-w-xs">
          <p className="font-semibold text-zinc-900 dark:text-zinc-100">{report.resourceTitle}</p>
          <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">{report.reason}</p>
        </div>
      ),
    },
    {
      key: 'reporter',
      header: 'Reporter',
      className: 'max-w-[200px] truncate text-xs',
      render: (report) => report.reporterEmail,
    },
    { key: 'status', header: 'Status', render: (report) => <AdminStatusBadge status={report.status} /> },
    {
      key: 'created',
      header: 'Submitted',
      className: 'whitespace-nowrap text-xs text-zinc-500 dark:text-zinc-400',
      render: (report) => report.createdAt ? formatDate(report.createdAt) : '—',
    },
    {
      key: 'actions',
      header: 'Details',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (report) => (
        <Button
          size="sm"
          onClick={() => openReport(report)}
          leadingIcon={<Eye aria-hidden="true" className="h-3.5 w-3.5" />}
        >
          Review
        </Button>
      ),
    },
  ];

  return (
    <AdminLayout breadcrumb="Admin Console / Reported Issues">
      <div className="space-y-5">
        <PageHeader
          title="Reported Issues"
          description="Review resource concerns submitted by learners and record an admin resolution."
        />

        {success && <StatusMessage tone="success">{success}</StatusMessage>}
        {error && <StatusMessage tone="error">{error}</StatusMessage>}

        {!loading && !error && (
          <>
            <section aria-label="Report status filters" className="flex flex-wrap gap-2">
              {(['all', ...reportStatuses] as Array<'all' | ReportStatus>).map((status) => {
                const active = statusFilter === status;
                const label = status === 'all' ? 'All reports' : status;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(status)}
                    className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium capitalize transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="tabular-nums text-zinc-500 dark:text-zinc-400">{statusCounts[status]}</span>
                  </button>
                );
              })}
            </section>

            <section data-spatial-card="panel" className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
              <AdminSearch
                value={search}
                onChange={setSearch}
                placeholder="Search resource, reporter, reason, topic…"
                label="Search reports"
              />
            </section>

            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {filteredReports.length} matching reports
            </p>
          </>
        )}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error ? (
          <StatusMessage tone="error" className="flex flex-wrap items-center justify-between gap-3">
            <span>Report records could not be loaded.</span>
            <Button size="sm" onClick={() => void loadReports()}>Retry</Button>
          </StatusMessage>
        ) : (
          <>
            <AdminDataTable
              columns={columns}
              rows={pagination.pageItems}
              getRowKey={(report) => report.id}
              caption="Reported resource issues"
              emptyMessage="No reports match the current search and status filter."
              minWidthClass="min-w-[760px] lg:min-w-0"
            />
            <AdminPagination
              page={pagination.page}
              pageCount={pagination.pageCount}
              firstItem={pagination.firstItem}
              lastItem={pagination.lastItem}
              total={filteredReports.length}
              onPageChange={pagination.setPage}
            />
          </>
        )}

        <AdminDialog
          open={selectedReport !== null}
          title={selectedReport ? `Report: ${selectedReport.resourceTitle}` : 'Report details'}
          onClose={closeReport}
          sizeClass="max-w-2xl"
        >
          {selectedReport && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Submitted by <span className="font-medium text-zinc-700 dark:text-zinc-200">{selectedReport.reporterEmail}</span>
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {selectedReport.createdAt ? formatDate(selectedReport.createdAt) : 'Submission date unavailable'}
                  </p>
                </div>
                <AdminStatusBadge status={selectedReport.status} />
              </div>

              <section className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-950">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{selectedReport.resourceTitle}</h3>
                <p className="mt-2 text-sm text-zinc-700 dark:text-zinc-300">
                  <span className="font-medium">Reason:</span> {selectedReport.reason}
                </p>
                {selectedReport.details && (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                    {selectedReport.details}
                  </p>
                )}
                {selectedReport.resourceUrl && (
                  <div className="mt-3">
                    {isValidHttpUrl(selectedReport.resourceUrl) ? (
                      <a
                        href={selectedReport.resourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                      >
                        Open reported resource <ExternalLink aria-hidden="true" className="h-3 w-3" />
                      </a>
                    ) : (
                      <p className="text-xs text-red-600 dark:text-red-400">Reported URL is not a valid HTTP(S) link.</p>
                    )}
                  </div>
                )}
              </section>

              {(selectedReport.resourceId || selectedReport.topicId || selectedReport.roadmapId) && (
                <dl className="grid gap-3 text-xs sm:grid-cols-2">
                  {selectedReport.resourceId && (
                    <div><dt className="text-zinc-500 dark:text-zinc-400">Resource record</dt><dd className="mt-1 break-all font-mono text-zinc-700 dark:text-zinc-200">{selectedReport.resourceId}</dd></div>
                  )}
                  {selectedReport.topicId && (
                    <div><dt className="text-zinc-500 dark:text-zinc-400">Related topic</dt><dd className="mt-1 break-all font-mono text-zinc-700 dark:text-zinc-200">{selectedReport.topicId}</dd></div>
                  )}
                  {selectedReport.roadmapId && (
                    <div><dt className="text-zinc-500 dark:text-zinc-400">Related roadmap</dt><dd className="mt-1 break-all font-mono text-zinc-700 dark:text-zinc-200">{selectedReport.roadmapId}</dd></div>
                  )}
                </dl>
              )}

              {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}

              <div className="space-y-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                <label className="block space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <span>Admin resolution notes</span>
                  <textarea
                    rows={4}
                    maxLength={1000}
                    value={notes[selectedReport.id] || ''}
                    onChange={(event) => {
                      const note = event.target.value;
                      setNotes((current) => ({ ...current, [selectedReport.id]: note }));
                    }}
                    className={`${adminInputClass} w-full resize-y`}
                  />
                </label>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <label className="flex-1 space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    <span>Set status</span>
                    <select
                      value={selectedStatus}
                      disabled={updatingId === selectedReport.id}
                      onChange={(event) => setSelectedStatus(event.target.value as ReportStatus)}
                      className={`${adminInputClass} w-full`}
                    >
                      {updatableStatuses.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                  </label>
                  <Button
                    variant="primary"
                    disabled={updatingId === selectedReport.id || pendingStatus !== null}
                    onClick={() => setPendingStatus(selectedStatus)}
                  >
                    {updatingId === selectedReport.id ? 'Saving…' : 'Save status and notes'}
                  </Button>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Available actions preserve the existing reviewing, resolved, and dismissed statuses.
                </p>
              </div>
            </div>
          )}
        </AdminDialog>
        <ConfirmDialog
          open={pendingStatus !== null}
          title="Update report status?"
          description={
            selectedReport && pendingStatus
              ? `Change the status of “${selectedReport.resourceTitle}” from ${selectedReport.status} to ${pendingStatus} and save the current admin notes?`
              : ''
          }
          confirmLabel={pendingStatus ? `Mark ${pendingStatus}` : 'Confirm'}
          destructive={pendingStatus === 'dismissed'}
          loading={selectedReport ? updatingId === selectedReport.id : false}
          onConfirm={() => void confirmStatusUpdate()}
          onCancel={() => {
            if (!updatingId) setPendingStatus(null);
          }}
        />
      </div>
    </AdminLayout>
  );
}
