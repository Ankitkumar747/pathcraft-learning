import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { BreadcrumbItem } from '../utils/routeNavigation';

export function BackButton({
  to,
  label,
  iconOnly = false,
}: {
  to: string;
  label: string;
  iconOnly?: boolean;
}) {
  return (
    <Link
      to={to}
      aria-label={`Back to ${label}`}
      title={`Back to ${label}`}
      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-zinc-600  hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white sm:text-sm"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {!iconOnly && <span className="hidden sm:inline">{label}</span>}
    </Link>
  );
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0 overflow-hidden">
      <ol className="flex min-w-0 items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 sm:text-sm">
        {items.map((item, index) => {
          const current = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1">
              {index > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-zinc-400" aria-hidden="true" />}
              {item.to && !current ? (
                <Link
                  to={item.to}
                  title={item.label}
                  className="max-w-32 truncate rounded-sm hover:text-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:text-blue-300 sm:max-w-48"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={current ? 'page' : undefined}
                  title={item.label}
                  className={`max-w-36 truncate ${current ? 'font-semibold text-zinc-900 dark:text-zinc-100' : ''} sm:max-w-56`}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function GlobalNavbar({
  backTo,
  backLabel,
  backIconOnly = false,
  breadcrumbs,
  navigationControl,
  actions,
  status,
}: {
  backTo: string | null;
  backLabel: string;
  backIconOnly?: boolean;
  breadcrumbs: BreadcrumbItem[];
  navigationControl?: ReactNode;
  actions?: ReactNode;
  status?: ReactNode;
}) {
  return (
    <header className="z-30 flex h-[var(--app-header-height)] shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-white/90 px-3 backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-950/90 sm:gap-3 sm:px-5 lg:px-7">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        {navigationControl}
        {backTo && <BackButton to={backTo} label={backLabel} iconOnly={backIconOnly} />}
        {(Boolean(backTo) || Boolean(navigationControl)) && breadcrumbs.length > 0 && (
          <span aria-hidden="true" className="h-4 w-px shrink-0 bg-zinc-200 dark:bg-zinc-700" />
        )}
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {actions}
        {status}
      </div>
    </header>
  );
}
