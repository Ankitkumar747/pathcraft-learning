export function formatFriendlyError(err: unknown, fallback = 'An unexpected error occurred.'): string {
  if (!err) return fallback;

  let raw = err instanceof Error ? err.message : String(err);
  let emailVerified: boolean | null | undefined;
  let operationType: string | undefined;

  try {
    const parsed = JSON.parse(raw) as {
      error?: string;
      operationType?: string;
      path?: string;
      authInfo?: { emailVerified?: boolean | null };
    };
    if (parsed && typeof parsed.error === 'string') {
      raw = parsed.error;
      emailVerified = parsed.authInfo?.emailVerified;
      operationType = parsed.operationType;
    }
  } catch {
    // Not JSON-encoded FirestoreErrorInfo
  }

  if (raw.includes('Quota exceeded')) {
    return 'Firestore daily quota exceeded. Usage resets tomorrow; please check Firebase pricing or project quota limits.';
  }
  if (raw.includes('requires an index')) {
    return 'Database query is being updated. Please refresh the page and try again.';
  }
  if (raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied')) {
    if (emailVerified === false && operationType && operationType !== 'get' && operationType !== 'list') {
      return 'Please verify your email address (check your inbox or use Google Sign-In) before saving roadmaps or assessments.';
    }
    return 'You do not have permission to perform this action. Please sign in with a verified account.';
  }
  if (raw.includes('the client is offline') || raw.includes('Failed to get document because the client is offline')) {
    return 'Unable to reach Firebase. Please check your internet connection and reload.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method). You can use Google Sign-In immediately.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'The sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in was cancelled before completion. Please try again.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return 'This preview domain is not authorized for Google Sign-In in Firebase Authentication settings. Add this domain under Firebase Console > Authentication > Settings > Authorized domains.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (raw.includes('auth/email-not-verified')) {
    return 'Please verify your email using the link in your inbox before signing in. Check your spam folder if needed.';
  }

  return raw || fallback;
}
