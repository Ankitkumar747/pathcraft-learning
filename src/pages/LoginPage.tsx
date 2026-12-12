import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Compass, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { formatFriendlyError } from '../utils/errorFormat';
import { isRouteWithinPath, resolveSafeReturnRoute } from '../utils/routeNavigation';

export function LoginPage() {
  const {
    user,
    loading: authLoading,
    googleSignInError,
    clearGoogleSignInError,
    signInWithGoogle,
    signInWithEmail,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as { from?: string; email?: string; message?: string } | null;
  const requestedRoute = resolveSafeReturnRoute(locationState?.from, '/dashboard');
  const from = isRouteWithinPath(requestedRoute, '/admin') ? '/dashboard' : requestedRoute;

  const [email, setEmail] = useState(locationState?.email || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(locationState?.message || null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && user) {
      navigate(from, { replace: true });
    }
  }, [authLoading, from, navigate, user]);

  useEffect(() => {
    if (googleSignInError) {
      setError(googleSignInError);
    }
  }, [googleSignInError]);

  const handleGoogleLogin = async () => {
    setError(null);
    clearGoogleSignInError();
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(formatFriendlyError(err, 'Google sign-in failed.'));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signInWithEmail(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(formatFriendlyError(err, 'Sign-in failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page min-h-screen flex flex-col justify-between p-5 sm:p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2.5 text-base font-bold text-zinc-950 dark:text-white">
          <span className="w-9 h-9 rounded-xl bg-blue-600 text-white inline-flex items-center justify-center">
            <Compass className="w-4 h-4" />
          </span>
          <span>PathCraft Learning</span>
        </Link>
        <ThemeToggle />
      </div>

      <div className="auth-panel max-w-md w-full mx-auto my-6 bg-white/95 dark:bg-zinc-900/95 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl p-6 sm:p-7">
        <h1 className="text-2xl font-bold text-zinc-950 dark:text-white mb-1.5">Welcome back</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-6">
          Sign in to continue your roadmaps and topic quizzes.
        </p>

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleLogin}
          className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/80 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-xl transition-colors disabled:opacity-60 cursor-pointer"
        >
          <span>Continue with Google</span>
        </button>

        <div className="my-6 flex items-center gap-3 text-xs text-zinc-400">
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          <span>or sign in with email</span>
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors disabled:opacity-60 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
          Don&apos;t have an account?{' '}
          <Link to="/signup" className="font-medium text-zinc-950 dark:text-white underline underline-offset-4">
            Create an account
          </Link>
        </p>
        <p className="mt-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
          Administrator?{' '}
          <Link to="/admin/login" className="font-medium text-indigo-700 hover:underline dark:text-indigo-300">
            Admin sign-in
          </Link>
        </p>
      </div>

      <div className="text-center text-xs text-zinc-500 dark:text-zinc-500">
        PathCraft Learning Platform
      </div>
    </div>
  );
}
