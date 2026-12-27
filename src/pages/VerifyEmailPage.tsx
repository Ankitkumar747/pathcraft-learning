import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AuthErrorMessage, AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyError } from '../utils/errorFormat';
import { resolveSafeReturnRoute } from '../utils/routeNavigation';

export default function VerifyEmailPage() {
  const { user, emailVerified, loading, signingIn, refreshProfile, resendVerificationEmail, logout } = useAuth();
  const { state } = useLocation();
  const [pending, setPending] = useState<'refresh' | 'resend' | 'logout' | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (loading || signingIn) return <p role="status" className="p-8">Checking your account...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (emailVerified) return <Navigate to={resolveSafeReturnRoute(state?.from, '/dashboard')} replace />;

  async function run(action: 'refresh' | 'resend' | 'logout') {
    setPending(action);
    setError('');
    setMessage('');
    try {
      if (action === 'logout') {
        await logout();
      } else if (action === 'resend') {
        await resendVerificationEmail();
        setMessage('Verification email sent. Check your inbox and spam folder.');
      } else {
        await refreshProfile();
        setMessage('Verification is still pending. Open the link in your email and try again.');
      }
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Unable to complete this action. Please try again.'));
    } finally {
      setPending(null);
    }
  }

  return (
    <AuthLayout
      pageTitle="Verify email"
      title="Verify your email"
      description="Open the verification link in your inbox, then return here to continue."
    >
      <div className="space-y-4 text-center">
        <p className="break-words text-sm font-medium">{user.email}</p>
        {error && <AuthErrorMessage>{error}</AuthErrorMessage>}
        {message && <p role="status" className="text-sm text-zinc-600 dark:text-zinc-300">{message}</p>}
        <button type="button" disabled={!!pending} onClick={() => run('refresh')}
          className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          {pending === 'refresh' ? 'Checking...' : "I've verified my email"}
        </button>
        <button type="button" disabled={!!pending} onClick={() => run('resend')}
          className="w-full rounded-xl border border-zinc-300 px-4 py-3 font-medium dark:border-zinc-700 disabled:opacity-60">
          {pending === 'resend' ? 'Sending...' : 'Resend verification email'}
        </button>
        <button type="button" disabled={!!pending} onClick={() => run('logout')}
          className="text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300">
          Log out
        </button>
      </div>
    </AuthLayout>
  );
}
