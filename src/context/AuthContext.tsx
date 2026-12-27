import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase/auth';
import type { UserProfile } from '../types/models';
import { formatFriendlyError } from '../utils/errorFormat';

interface AuthContextValue {
  user: User | null;
  emailVerified: boolean;
  profile: UserProfile | null;
  isAdmin: boolean;
  adminAccessError: string | null;
  loading: boolean;
  signingIn: boolean;
  googleSignInError: string | null;
  clearGoogleSignInError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminAccessError, setAdminAccessError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [googleSignInError, setGoogleSignInError] = useState<string | null>(null);
  const authStateVersion = useRef(0);
  const signInPending = useRef(false);

  const syncUserState = async (firebaseUser: User | null) => {
    const requestVersion = ++authStateVersion.current;
    const isCurrentRequest = () => authStateVersion.current === requestVersion;
    setEmailVerified(false);
    if (!firebaseUser?.emailVerified) {
      setUser(firebaseUser);
      signInPending.current = false;
      setSigningIn(false);
      setProfile(null);
      setIsAdmin(false);
      setAdminAccessError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setUser(firebaseUser);
    setProfile(null);
    setIsAdmin(false);
    setAdminAccessError(null);
    try {
      try {
        const token = await firebaseUser.getIdTokenResult();
        if (!isCurrentRequest() || token.claims.email_verified !== true) return;
        setEmailVerified(true);
      } catch (error) {
        console.error('Unable to confirm email verification:', error);
        return;
      }
      let authServices: typeof import('../services/authService');
      try {
        authServices = await import('../services/authService');
      } catch (error) {
        if (isCurrentRequest()) {
          setProfile(null);
          setAdminAccessError(
            formatFriendlyError(error, 'Unable to verify your account. Retry the access check.'),
          );
          console.error('Error loading account services:', error);
        }
        return;
      }
      if (!isCurrentRequest()) return;

      const [profileResult, adminResult] = await Promise.allSettled([
        authServices.upsertUserProfile({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Learner',
          email: firebaseUser.email || '',
          photoURL: firebaseUser.photoURL || undefined,
        }),
        authServices.checkIsAdmin(
          firebaseUser.uid,
          firebaseUser.email,
          firebaseUser.emailVerified,
        ),
      ]);
      if (!isCurrentRequest()) return;

      if (profileResult.status === 'fulfilled') {
        setProfile(profileResult.value);
      } else {
        setProfile(null);
        console.error('Error syncing user profile:', profileResult.reason);
      }

      if (adminResult.status === 'fulfilled') {
        setIsAdmin(adminResult.value);
        setAdminAccessError(null);
      } else {
        setIsAdmin(false);
        setAdminAccessError(
          formatFriendlyError(
            adminResult.reason,
            'Unable to verify administrator access. Retry the access check.',
          ),
        );
        console.error('Error checking administrator access:', adminResult.reason);
      }

      if (adminResult.status === 'fulfilled' && adminResult.value) {
        void import('../services/firestoreService')
          .then(({ syncPrebuiltTemplatesToFirestore }) => {
            if (!isCurrentRequest()) return;
            return syncPrebuiltTemplatesToFirestore(true);
          })
          .catch((err: unknown) => {
            console.error('Error syncing prebuilt roadmap templates:', err);
          });
      }
    } finally {
      if (isCurrentRequest()) {
        setLoading(false);
        if (signInPending.current) {
          signInPending.current = false;
          setSigningIn(false);
        }
      }
    }
  };

  useEffect(() => {
    let active = true;
    // The auth observer owns loading state even when redirect resolution finishes later.
    void getRedirectResult(auth)
      .catch((error: unknown) => {
        console.error('Google sign-in redirect failed:', error);
        if (active) {
          signInPending.current = false;
          setSigningIn(false);
          setGoogleSignInError(formatFriendlyError(error, 'Google sign-in failed.'));
        }
      });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      void syncUserState(fbUser);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const signInWithGoogle = async () => {
    setGoogleSignInError(null);
    signInPending.current = true;
    setSigningIn(true);
    setLoading(true);
    try {
      if (window.location.hostname === 'pathcraft-learning.vercel.app') {
        await signInWithRedirect(auth, googleProvider);
      } else {
        await signInWithPopup(auth, googleProvider);
      }
    } catch (error) {
      signInPending.current = false;
      setSigningIn(false);
      setLoading(false);
      throw error;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    signInPending.current = true;
    setSigningIn(true);
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      signInPending.current = false;
      setSigningIn(false);
      setLoading(false);
      throw error;
    }
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    signInPending.current = true;
    setSigningIn(true);
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      await sendEmailVerification(cred.user);
    } catch (error) {
      signInPending.current = false;
      setSigningIn(false);
      setLoading(false);
      throw error;
    }
  };

  const sendResetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const refreshProfile = async () => {
    if (auth.currentUser) {
      const current = auth.currentUser;
      await current.reload();
      if (current !== auth.currentUser) return;
      if (current.emailVerified) await current.getIdToken(true);
      if (current === auth.currentUser) await syncUserState(current);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        emailVerified,
        profile,
        isAdmin,
        adminAccessError,
        loading,
        signingIn,
        googleSignInError,
        clearGoogleSignInError: () => setGoogleSignInError(null),
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendResetPassword,
        resendVerificationEmail,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
