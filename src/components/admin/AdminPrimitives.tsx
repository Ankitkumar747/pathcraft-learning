import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { Button } from '../PagePrimitives';

export const adminInputClass =
  'min-h-10 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500';

export function AdminSearch({
  value,
  onChange,
  placeholder,
  label = 'Search records',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label?: string;
}) {
  return (
    <label className="relative block min-w-0 flex-1">
      <span className="sr-only">{label}</span>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`${adminInputClass} w-full pl-9`}
      />
    </label>
  );
}

export function AdminStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    open: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
    reviewing: 'bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
    resolved: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
    dismissed: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
    verified: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
    ai_suggested: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
    unable_to_verify: 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-300',
    skill: 'bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
    academic: 'bg-violet-50 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300',
    Beginner: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
    Intermediate: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
    Advanced: 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-300',
    Academic: 'bg-violet-50 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${
        styles[status] || 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
      }`}
    >
      {status.replaceAll('_', ' ')}
    </span>
  );
}

export interface AdminTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
}

export function AdminDataTable<T>({
  columns,
  rows,
  getRowKey,
  caption,
  emptyMessage,
  minWidthClass = 'min-w-[720px] lg:min-w-0',
}: {
  columns: AdminTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  caption: string;
  emptyMessage: string;
  minWidthClass?: string;
}) {
  return (
    <div data-spatial-card="panel" className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <table className={`w-full ${minWidthClass} text-left text-sm`}>
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-zinc-50 dark:bg-zinc-950/60">
          <tr className="border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`px-4 py-3 ${column.headerClassName || ''}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.length ? (
            rows.map((row) => (
              <tr
                key={getRowKey(row)}
                className="text-zinc-700 transition-colors hover:bg-zinc-50/80 dark:text-zinc-200 dark:hover:bg-zinc-800/40"
              >
                {columns.map((column) => (
                  <td key={column.key} className={`px-4 py-3.5 align-middle ${column.className || ''}`}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={columns.length}
                className="px-5 py-12 text-center text-sm text-zinc-500 dark:text-zinc-400"
              >
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function AdminEmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 bg-white px-5 py-12 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
      {children}
    </div>
  );
}

export function AdminDialog({
  open,
  title,
  onClose,
  children,
  sizeClass = 'max-w-2xl',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  sizeClass?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
      className={`m-auto max-h-[90dvh] w-[calc(100vw-2rem)] ${sizeClass} overflow-hidden rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/60 backdrop:backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100`}
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800 sm:px-6">
          <h2 id={titleId} className="min-w-0 text-lg font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </dialog>
  );
}

export function useAdminPagination<T>(items: T[], pageSize: number) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const startIndex = items.length ? (page - 1) * pageSize : 0;
  return {
    page,
    setPage,
    pageCount,
    pageItems: items.slice(startIndex, startIndex + pageSize),
    firstItem: items.length ? startIndex + 1 : 0,
    lastItem: Math.min(startIndex + pageSize, items.length),
  };
}

export function AdminPagination({
  page,
  pageCount,
  firstItem,
  lastItem,
  total,
  onPageChange,
}: {
  page: number;
  pageCount: number;
  firstItem: number;
  lastItem: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;

  return (
    <nav
      aria-label="Table pagination"
      className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400"
    >
      <p>
        Showing <span className="font-semibold text-zinc-700 dark:text-zinc-200">{firstItem}–{lastItem}</span> of{' '}
        <span className="font-semibold text-zinc-700 dark:text-zinc-200">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          leadingIcon={<ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />}
          aria-label="Previous page"
        >
          Previous
        </Button>
        <span aria-current="page" className="min-w-16 text-center font-medium text-zinc-700 dark:text-zinc-200">
          Page {page} of {pageCount}
        </span>
        <Button
          size="sm"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
          trailingIcon={<ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />}
          aria-label="Next page"
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
