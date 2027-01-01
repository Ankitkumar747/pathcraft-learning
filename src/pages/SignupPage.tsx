import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LoaderCircle, UserPlus } from 'lucide-react';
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

interface SignupRouteState {
  from?: unknown;
}

export function SignupPage() {
  const {
    user,
    loading: authLoading,
    signingIn,
    googleSignInError,
    clearGoogleSignInError,
    signInWithGoogle,
    signUpWithEmail,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as SignupRouteState | null;
  const requestedRoute = resolveSafeReturnRoute(locationState?.from, '/dashboard');
  const from = isRouteWithinPath(requestedRoute, '/admin') ? '/dashboard' : requestedRoute;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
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

  const handleGoogleSignup = async () => {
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

  const handleEmailSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!beginSubmission()) return;
    setError(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      finishSubmission();
      return;
    }

    try {
      await signUpWithEmail(name, email.trim(), password);
    } catch (cause) {
      const errorCode =
        typeof cause === 'object' && cause !== null && 'code' in cause && typeof cause.code === 'string'
          ? cause.code
          : '';
      if (errorCode === 'auth/email-already-in-use') {
        navigate('/login', {
          replace: true,
          state: {
            from,
            email: email.trim(),
            message: 'An account with this email already exists. Sign in using your existing method.',
          },
        });
        return;
      }
      setError(formatFriendlyError(cause, 'Registration failed.'));
    } finally {
      finishSubmission();
    }
  };

  if (authLoading || signingIn || user) {
    return (
      <AuthLayout
        title="Create your account"
        description="Start building your own personalized learning journey."
        pageTitle="Create your account"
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
      title="Create your account"
      description="Start building your own personalized learning journey."
      pageTitle="Create your account"
    >
      {error && <AuthErrorMessage>{error}</AuthErrorMessage>}

      <GoogleSignInButton disabled={loading} onClick={() => void handleGoogleSignup()}>
        {loading ? 'Connecting…' : 'Continue with Google'}
      </GoogleSignInButton>

      <AuthDivider>or create an account with email</AuthDivider>

      <form onSubmit={handleEmailSignup} className="space-y-4">
        <div>
          <label htmlFor="signup-name" className="mb-1.5 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
            className="min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        <div>
          <label htmlFor="signup-email" className="mb-1.5 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Email address
          </label>
          <input
            id="signup-email"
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
          id="signup-password"
          label="Password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="At least 6 characters"
          minLength={6}
        />

        <button
          type="submit"
          disabled={loading}
          className="spatial-magnetic inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
          <span>{loading ? 'Creating account…' : 'Create Account'}</span>
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
        Already have an account?{' '}
        <Link
          to="/login"
          state={{ from }}
          className="font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
        >
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
