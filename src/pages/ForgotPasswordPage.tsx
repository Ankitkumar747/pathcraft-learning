import { useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, LoaderCircle, Mail } from 'lucide-react';
import { AuthErrorMessage, AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyError } from '../utils/errorFormat';
import { isRouteWithinPath, resolveSafeReturnRoute } from '../utils/routeNavigation';

interface ForgotPasswordRouteState {
  from?: unknown;
  adminFlow?: unknown;
}

function getAuthErrorCode(cause: unknown): string {
  return typeof cause === 'object' && cause !== null && 'code' in cause && typeof cause.code === 'string'
    ? cause.code
    : '';
}

export function ForgotPasswordPage() {
  const { sendResetPassword } = useAuth();
  const location = useLocation();
  const locationState = location.state as ForgotPasswordRouteState | null;
  const requestedRoute = resolveSafeReturnRoute(locationState?.from, '/dashboard');
  const adminFlow = locationState?.adminFlow === true && isRouteWithinPath(requestedRoute, '/admin');
  const backTo = adminFlow ? '/admin/login' : '/login';
  const backState = { from: requestedRoute };

  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const submissionInProgress = useRef(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submissionInProgress.current) return;
    submissionInProgress.current = true;
    setError(null);
    setSent(false);
    setLoading(true);
    try {
      await sendResetPassword(email.trim());
      setSent(true);
    } catch (cause) {
      if (getAuthErrorCode(cause) === 'auth/user-not-found') {
        setSent(true);
      } else {
        setError(formatFriendlyError(cause, 'Unable to send password reset instructions.'));
      }
    } finally {
      submissionInProgress.current = false;
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      description="Enter your registered email address to request a password reset link."
      pageTitle="Reset your password"
    >
      {error && <AuthErrorMessage>{error}</AuthErrorMessage>}

      {sent ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm leading-5 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          If an account exists for this email address, password reset instructions will be sent.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="mb-1.5 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Email address
            </label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
            <span>{loading ? 'Sending…' : 'Send Reset Link'}</span>
          </button>
        </form>
      )}

      <Link
        to={backTo}
        state={backState}
        className="mt-6 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {adminFlow ? 'Back to Admin Sign In' : 'Back to Log In'}
      </Link>
    </AuthLayout>
  );
}
