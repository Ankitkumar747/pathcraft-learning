import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Compass, LogIn, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { formatFriendlyError } from '../utils/errorFormat';
import { isRouteWithinPath, resolveSafeReturnRoute } from '../utils/routeNavigation';

export function AdminLoginPage() {
  const {
    user,
    isAdmin,
    loading: authLoading,
    googleSignInError,
    clearGoogleSignInError,
    signInWithGoogle,
    signInWithEmail,
    logout,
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

  useEffect(() => {
    if (!authLoading && user && isAdmin) {
      navigate(returnTo, { replace: true });
    }
  }, [authLoading, isAdmin, navigate, returnTo, user]);

  useEffect(() => {
    if (googleSignInError) {
      setError(googleSignInError);
    }
  }, [googleSignInError]);

  const handleGoogleLogin = async () => {
    setError(null);
    clearGoogleSignInError();
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(formatFriendlyError(err, 'Google sign-in failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signInWithEmail(email.trim(), password);
      navigate(returnTo, { replace: true });
    } catch (err) {
      setError(formatFriendlyError(err, 'Admin sign-in failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await logout();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to sign out.'));
    } finally {
      setSubmitting(false);
    }
  };

  const BrandHeader = () => (
    <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
      <Link to="/" className="inline-flex items-center gap-2.5 text-base font-bold text-zinc-950 dark:text-white">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
          <Compass className="h-4 w-4" />
        </span>
        <span>PathCraft Admin</span>
      </Link>
      <ThemeToggle />
    </div>
  );

  if (authLoading) {
    return (
      <div className="auth-page flex min-h-screen flex-col justify-between p-5 sm:p-6">
        <BrandHeader />
        <div className="auth-panel mx-auto my-6 w-full max-w-md rounded-3xl border border-zinc-200/80 bg-white/95 p-6 dark:border-zinc-800 dark:bg-zinc-900/95 sm:p-7">
          <LoadingSkeleton rows={3} />
        </div>
        <div className="text-center text-xs text-zinc-500">Administrator access</div>
      </div>
    );
  }

  if (user && !isAdmin) {
    return (
      <div className="auth-page flex min-h-screen flex-col justify-between p-5 sm:p-6">
        <BrandHeader />
        <section className="auth-panel mx-auto my-6 w-full max-w-md rounded-3xl border border-zinc-200/80 bg-white/95 p-6 dark:border-zinc-800 dark:bg-zinc-900/95 sm:p-7">
          <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mb-2 text-2xl font-bold text-zinc-950 dark:text-white">Admin access required</h1>
          <p className="mb-5 text-sm text-zinc-600 dark:text-zinc-400">
            {user.email} is signed in, but this account does not have the administrator role.
          </p>
          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSignOut()}
            className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            {submitting ? 'Signing out...' : 'Sign out and use admin account'}
          </button>
          <Link
            to="/dashboard"
            className="mt-4 block text-center text-sm font-medium text-blue-700 hover:underline dark:text-blue-300"
          >
            Go to Student Workspace
          </Link>
        </section>
        <div className="text-center text-xs text-zinc-500">Administrator access</div>
      </div>
    );
  }

  return (
    <div className="auth-page flex min-h-screen flex-col justify-between p-5 sm:p-6">
      <BrandHeader />

      <section className="auth-panel mx-auto my-6 w-full max-w-md rounded-3xl border border-blue-100/80 bg-white/95 p-6 shadow-xl shadow-blue-950/5 dark:border-zinc-800 dark:bg-zinc-900/95 sm:p-7">
        <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="mb-1.5 text-2xl font-bold text-zinc-950 dark:text-white">Admin sign-in</h1>
        <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">
          Sign in with your Firebase administrator account to open the Admin Console.
        </p>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleGoogleLogin()}
          className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          Continue with Google
        </button>

        <div className="my-6 flex items-center gap-3 text-xs text-zinc-400">
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          <span>or use admin email</span>
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label htmlFor="admin-login-email" className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Admin email address
            </label>
            <input
              id="admin-login-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@example.com"
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="admin-login-password" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-300">
                Forgot password?
              </Link>
            </div>
            <input
              id="admin-login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{submitting ? 'Signing in...' : 'Sign in to Admin Console'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
          Not an admin?{' '}
          <Link to="/login" className="font-medium text-blue-700 underline underline-offset-4 dark:text-blue-300">
            Student sign-in
          </Link>
        </p>
      </section>

      <div className="text-center text-xs text-zinc-500">PathCraft Learning Platform</div>
    </div>
  );
}
