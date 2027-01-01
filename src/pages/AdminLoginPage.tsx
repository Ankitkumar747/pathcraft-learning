import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Compass, LoaderCircle, LogIn, ShieldAlert, ShieldCheck } from 'lucide-react';
import { AppearanceControl } from '../components/AppearanceControl';
import {
  AuthErrorMessage,
  GoogleSignInButton,
  PasswordInput,
} from '../components/AuthLayout';
import { BrandHomeLink } from '../components/BrandHomeLink';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { SpatialMotionLayer } from '../components/spatial/SpatialMotionLayer';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyError } from '../utils/errorFormat';
import { isRouteWithinPath, resolveSafeReturnRoute } from '../utils/routeNavigation';
import { usePageMetadata } from '../utils/pageMetadata';

export function AdminLoginPage() {
  const {
    user,
    isAdmin,
    adminAccessError,
    loading: authLoading,
    signingIn,
    googleSignInError,
    clearGoogleSignInError,
    signInWithGoogle,
    signInWithEmail,
    logout,
    refreshProfile,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as { from?: unknown } | null;
  const requestedRoute = resolveSafeReturnRoute(locationState?.from, '/admin');
  const returnTo = isRouteWithinPath(requestedRoute, '/admin') ? requestedRoute : '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submissionInProgress = useRef(false);

  usePageMetadata(
    'Administrator Login | PathCraft Learning',
    'Sign in to PathCraft Administration with an authorized administrator account.'
  );

  useEffect(() => {
    if (!authLoading && !signingIn && user && isAdmin) navigate(returnTo, { replace: true });
  }, [authLoading, signingIn, isAdmin, navigate, returnTo, user]);

  useEffect(() => {
    if (googleSignInError) setError(googleSignInError);
  }, [googleSignInError]);

  useEffect(() => {
    setError(adminAccessError);
  }, [adminAccessError]);

  const beginSubmission = () => {
    if (submissionInProgress.current) return false;
    submissionInProgress.current = true;
    setSubmitting(true);
    return true;
  };

  const finishSubmission = () => {
    submissionInProgress.current = false;
    setSubmitting(false);
  };

  const handleGoogleLogin = async () => {
    if (!beginSubmission()) return;
    setError(null);
    clearGoogleSignInError();
    try {
      await signInWithGoogle();
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Google sign-in failed.'));
    } finally {
      finishSubmission();
    }
  };

  const handleEmailLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!beginSubmission()) return;
    setError(null);
    try {
      await signInWithEmail(email.trim(), password);
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Admin sign-in failed.'));
    } finally {
      finishSubmission();
    }
  };

  const handleSignOut = async () => {
    if (!beginSubmission()) return;
    setError(null);
    try {
      await logout();
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Unable to sign out.'));
    } finally {
      finishSubmission();
    }
  };

  const handleRefreshAdminAccess = async () => {
    if (!beginSubmission()) return;
    setError(null);
    try {
      await refreshProfile();
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Unable to refresh administrator access.'));
    } finally {
      finishSubmission();
    }
  };

  return (
    <div className="auth-page-shell spatial-motion-enabled relative isolate flex min-h-dvh flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <SpatialMotionLayer />
      <a
        href="#admin-login-main"
        className="sr-only z-[100] rounded-lg bg-white px-3 py-2 text-sm font-semibold text-indigo-700 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:outline focus:outline-2 focus:outline-indigo-600"
      >
        Skip to administrator sign-in
      </a>
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <BrandHomeLink
          to="/"
          className="inline-flex items-center gap-2.5 text-sm font-bold tracking-tight text-zinc-950 dark:text-white"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>
            <span className="block">PathCraft</span>
            <span className="block text-[9px] font-semibold tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              ADMINISTRATION
            </span>
          </span>
        </BrandHomeLink>
        <AppearanceControl collapsed={false} compact />
      </header>

      <main id="admin-login-main" tabIndex={-1} className="auth-page-main flex flex-1 items-center justify-center px-4 py-8">
        {authLoading || signingIn ? (
          <section aria-label="Checking administrator access" className="w-full max-w-[420px] rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
            <LoadingSkeleton rows={3} />
          </section>
        ) : user && !isAdmin ? (
          <section className="w-full max-w-[420px] rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
            <div className="mb-5 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white">Admin access required</h1>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              {adminAccessError
                ? 'Administrator access could not be verified.'
                : !user.emailVerified
                  ? 'Administrator access requires a verified email. Learner access is still available for this account.'
                  : `${user.email} is signed in, but this account does not have administrator access.`}
            </p>
            {error && <div className="mt-5"><AuthErrorMessage>{error}</AuthErrorMessage></div>}
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleRefreshAdminAccess()}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-zinc-300 px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {submitting && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {submitting ? 'Checking access…' : 'Refresh administrator access'}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSignOut()}
              className="spatial-magnetic mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60"
            >
              {submitting && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {submitting ? 'Signing out…' : 'Sign out and use an admin account'}
            </button>
            <Link
              to="/dashboard"
              className="mt-4 inline-flex min-h-9 w-full items-center justify-center rounded-lg px-3 text-sm font-medium text-indigo-700 hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
            >
              Go to Learner Workspace
            </Link>
          </section>
        ) : (
          <section className="w-full max-w-[420px] rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
            <div className="mb-5 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">Administrator Login</h1>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Sign in to PathCraft Administration with an authorized account.
            </p>

            {error && <div className="mt-5"><AuthErrorMessage>{error}</AuthErrorMessage></div>}

            <div className="mt-6">
              <GoogleSignInButton disabled={submitting} onClick={() => void handleGoogleLogin()}>
                {submitting ? 'Connecting…' : 'Continue with Google'}
              </GoogleSignInButton>
            </div>

            <div className="my-5 flex items-center gap-3 text-xs text-zinc-500">
              <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
              or use administrator email
              <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label htmlFor="admin-login-email" className="mb-1.5 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Administrator email
                </label>
                <input
                  id="admin-login-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="admin@example.com"
                  className="min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <PasswordInput
                id="admin-login-password"
                label="Password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                trailingAction={
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300"
                  >
                    Forgot password?
                  </Link>
                }
              />

              <button
                type="submit"
                disabled={submitting}
                className="spatial-magnetic inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LogIn className="h-4 w-4" aria-hidden="true" />}
                <span>{submitting ? 'Signing in…' : 'Sign In'}</span>
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-zinc-600 dark:text-zinc-400">
              Not an administrator?{' '}
              <Link to="/login" className="font-semibold text-indigo-700 hover:underline dark:text-indigo-300">
                Learner sign-in
              </Link>
            </p>
          </section>
        )}
      </main>
      <footer className="px-4 py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
        PathCraft Administration
      </footer>
    </div>
  );
}
