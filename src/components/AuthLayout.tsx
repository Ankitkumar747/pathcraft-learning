import { useState, type ChangeEvent, type ReactNode } from 'react';
import { ArrowLeft, BookOpenCheck, Compass, Eye, EyeOff, Flag, Route, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppearanceControl } from './AppearanceControl';
import { BrandHomeLink } from './BrandHomeLink';
import { SpatialMotionLayer } from './spatial/SpatialMotionLayer';
import { usePageMetadata } from '../utils/pageMetadata';
import { MOTION_VARIANTS } from '../motion/motion';

const learningSteps = [
  { title: 'Set your learning goal', Icon: Target },
  { title: 'Follow your personalized roadmap', Icon: Route },
  { title: 'Practice and assess your knowledge', Icon: BookOpenCheck },
  { title: 'Unlock your next milestone', Icon: Flag },
];

export function AuthLayout({
  title,
  description,
  pageTitle,
  children,
}: {
  title: string;
  description: string;
  pageTitle: string;
  children: ReactNode;
}) {
  usePageMetadata(`${pageTitle} | PathCraft Learning`, description);

  return (
    <div className="auth-page-shell motion-page-scope spatial-motion-enabled relative isolate min-h-dvh bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <SpatialMotionLayer />
      <a
        href="#auth-main-content"
        className="sr-only z-[100] rounded-lg bg-white px-3 py-2 text-sm font-semibold text-indigo-700 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:outline focus:outline-2 focus:outline-indigo-600"
      >
        Skip to authentication form
      </a>
      <aside className="auth-brand-gradient relative z-10 hidden min-h-dvh flex-col justify-between border-r border-indigo-100 px-10 py-10 dark:border-indigo-950 lg:flex xl:px-16">
        <BrandHomeLink
          to="/"
          className="inline-flex w-fit items-center gap-3 text-base font-bold tracking-tight text-zinc-950 dark:text-white"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block">PathCraft</span>
            <span className="block text-[10px] font-semibold tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              PERSONALIZED LEARNING
            </span>
          </span>
        </BrandHomeLink>

        <div className="mx-auto w-full max-w-lg py-12">
          <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">
            Your next step starts here
          </p>
          <p className="mt-4 text-4xl font-bold leading-tight tracking-tight text-zinc-950 dark:text-white xl:text-5xl">
            Learning, designed around you.
          </p>
          <p className="mt-4 max-w-md text-base leading-7 text-zinc-600 dark:text-zinc-300">
            Build knowledge one meaningful step at a time.
          </p>

          <ol className="mt-10 space-y-3">
            {learningSteps.map(({ title: stepTitle, Icon }, index) => (
              <li
                key={stepTitle}
                data-spatial-card="panel"
                className="flex items-center gap-4 rounded-xl border border-indigo-100/80 bg-white/80 p-4 dark:border-indigo-900/70 dark:bg-zinc-900/70"
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 items-center gap-3">
                  <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                    0{index + 1}
                  </span>
                  <span className="text-sm font-medium text-zinc-800 dark:text-zinc-100">{stepTitle}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          A personalized path for every learner.
        </p>
      </aside>

      <div className="relative z-10 flex min-h-dvh flex-col">
        <header className="auth-page-header flex items-center justify-between gap-3 px-4 py-4 sm:px-8 lg:px-10">
          <BrandHomeLink
            to="/"
            className="auth-header-brand inline-flex min-w-0 items-center gap-2 text-sm font-bold text-zinc-950 dark:text-white lg:hidden"
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>PathCraft</span>
          </BrandHomeLink>

          <div className="auth-header-actions ml-auto flex shrink-0 items-center gap-2">
            <Link
              to="/"
              aria-label="Back to Home"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white sm:px-3 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Back to Home</span>
              <span className="sm:hidden">Home</span>
            </Link>
            <AppearanceControl collapsed={false} compact />
          </div>
        </header>

        <main id="auth-main-content" tabIndex={-1} className="auth-page-main flex flex-1 items-center justify-center px-5 py-8 sm:px-8 lg:px-12">
          <section className="w-full max-w-[440px]" aria-labelledby="auth-page-title">
            <div className="mb-7">
              <h1 id="auth-page-title" className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
                {title}
              </h1>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{description}</p>
            </div>
            {children}
          </section>
        </main>
      </div>
    </div>
  );
}

export function AuthErrorMessage({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-5 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
    >
      {children}
    </div>
  );
}

export function GoogleSignInButton({
  children,
  disabled,
  onClick,
}: {
  children: ReactNode;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-800  hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 ${MOTION_VARIANTS.button.secondary}`}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true" className="h-4 w-4">
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 38.05 46.98 31.9 46.98 24.55Z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.45-4.89 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
        <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.75-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.97-6.19Z" />
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
      </svg>
      <span>{children}</span>
    </button>
  );
}

export function AuthDivider({ children }: { children: ReactNode }) {
  return (
    <div className="my-5 flex items-center gap-3 text-xs text-zinc-500">
      <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
      <span>{children}</span>
      <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete = 'current-password',
  placeholder = 'Enter your password',
  required = true,
  minLength,
  trailingAction,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  trailingAction?: ReactNode;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
          {label}
        </label>
        {trailingAction}
      </div>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 pr-12 text-sm text-zinc-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-1 inline-flex w-10 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-600 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
