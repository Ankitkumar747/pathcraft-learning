import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LoaderCircle, LogIn } from 'lucide-react';
import {
  AuthDivider,
  AuthErrorMessage,
  AuthLayout,
  GoogleSignInButton,
  PasswordInput,
} from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyError } from '../utils/errorFormat';
import { isRouteWithinPath, resolveSafeReturnRoute } from '../utils/routeNavigation';

interface LoginRouteState {
  from?: unknown;
  email?: unknown;
  message?: unknown;
}

export function LoginPage() {
  const {
    user,
    loading: authLoading,
    signingIn,
    googleSignInError,
    clearGoogleSignInError,
    signInWithGoogle,
    signInWithEmail,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as LoginRouteState | null;
  const requestedRoute = resolveSafeReturnRoute(locationState?.from, '/dashboard');
  const from = isRouteWithinPath(requestedRoute, '/admin') ? '/dashboard' : requestedRoute;
  const [email, setEmail] = useState(typeof locationState?.email === 'string' ? locationState.email : '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(typeof locationState?.message === 'string' ? locationState.message : null);
  const [loading, setLoading] = useState(false);
  const submissionInProgress = useRef(false);

  useEffect(() => {
    if (!authLoading && !signingIn && user) navigate(from, { replace: true });
  }, [authLoading, signingIn, from, navigate, user]);

  useEffect(() => {
    if (googleSignInError) setError(googleSignInError);
  }, [googleSignInError]);

  const beginSubmission = () => {
    if (submissionInProgress.current) return false;
    submissionInProgress.current = true;
    setLoading(true);
    return true;
  };

  const finishSubmission = () => {
    submissionInProgress.current = false;
    setLoading(false);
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
      setError(formatFriendlyError(cause, 'Sign-in failed.'));
    } finally {
      finishSubmission();
    }
  };

  if (authLoading || signingIn || user) {
    return (
      <AuthLayout
        title="Welcome back"
        description="Continue your personalized learning journey."
        pageTitle="Log in"
      >
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white text-center dark:border-zinc-800 dark:bg-zinc-900"
        >
          <LoaderCircle className="h-6 w-6 animate-spin text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-zinc-800 dark:text-zinc-100">
            Completing authentication…
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Welcome back"
      description="Continue your personalized learning journey."
      pageTitle="Log in"
    >
      {error && <AuthErrorMessage>{error}</AuthErrorMessage>}

      <GoogleSignInButton disabled={loading} onClick={() => void handleGoogleLogin()}>
        {loading ? 'Connecting…' : 'Continue with Google'}
      </GoogleSignInButton>

      <AuthDivider>or continue with email</AuthDivider>

      <form onSubmit={handleEmailLogin} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        <PasswordInput
          id="login-password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          trailingAction={
            <Link
              to="/forgot-password"
              state={{ from }}
              className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300"
            >
              Forgot password?
            </Link>
          }
        />

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LogIn className="h-4 w-4" aria-hidden="true" />}
          <span>{loading ? 'Signing in…' : 'Log In'}</span>
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
        Don&apos;t have an account?{' '}
        <Link
          to="/signup"
          state={{ from }}
          className="font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
        >
          Create Account
        </Link>
      </p>
    </AuthLayout>
  );
}
