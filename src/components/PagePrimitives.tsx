import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { MOTION_VARIANTS } from '../motion/motion';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'border border-transparent bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)] focus-visible:outline-blue-600',
  secondary:
    'border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 focus-visible:outline-blue-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800',
  ghost:
    'border border-transparent text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-blue-600 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white',
  danger:
    'border border-transparent bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-600',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  leadingIcon,
  trailingIcon,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const sizeClass = size === 'sm' ? 'min-h-8 gap-1.5 px-2.5 text-xs' : 'min-h-10 gap-2 px-3.5 text-sm';
  return (
    <button
      type={type}
      data-spatial-magnetic={variant === 'primary' ? '' : undefined}
      className={`inline-flex items-center justify-center rounded-[var(--app-control-radius)] font-medium  focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 ${sizeClass} ${buttonVariants[variant]} ${variant === 'primary' ? `${MOTION_VARIANTS.button.primary} spatial-magnetic` : MOTION_VARIANTS.button.secondary} ${className}`}
      {...props}
    >
      {leadingIcon}
      {children}
      {trailingIcon}
    </button>
  );
}

export function IconButton({
  label,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-[var(--app-control-radius)] text-zinc-600  hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white ${MOTION_VARIANTS.button.icon} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function PageContainer({
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={`page-container ${className}`} {...props} />;
}

interface PageHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions, className = '', ...props }: PageHeaderProps) {
  return (
    <header className={`page-header ${className}`} {...props}>
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  className = '',
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`section-header ${className}`}>
      <div className="min-w-0">
        <h2 className="section-title">{title}</h2>
        {description && <p className="section-description">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function SurfaceCard({
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div data-spatial-card="" className={`surface-card ${MOTION_VARIANTS.card.content} ${className}`} {...props} />;
}

export function StatusMessage({
  tone = 'info',
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement> & { tone?: 'info' | 'success' | 'warning' | 'error' }) {
  return <div role={tone === 'error' ? 'alert' : 'status'} className={`status-message status-message-${tone} ${MOTION_VARIANTS.feedback} ${className}`} {...props} />;
}
