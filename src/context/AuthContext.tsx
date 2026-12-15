import React, { createContext, useContext, useEffect, useState } from 'react';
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
import { auth, googleProvider } from '../firebase/config';
import { checkIsAdmin, syncPrebuiltTemplatesToFirestore, upsertUserProfile } from '../services/firestoreService';
import type { UserProfile } from '../types/models';
import { formatFriendlyError } from '../utils/errorFormat';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  loading: boolean;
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
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [googleSignInError, setGoogleSignInError] = useState<string | null>(null);

  const syncUserState = async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setUser(firebaseUser);
    setIsAdmin(false);
    try {
      const [userProf, adminStatus] = await Promise.all([
        upsertUserProfile({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Learner',
          email: firebaseUser.email || '',
          photoURL: firebaseUser.photoURL || undefined,
        }),
        checkIsAdmin(firebaseUser.uid, firebaseUser.email, firebaseUser.emailVerified),
      ]);
      setProfile(userProf);
      setIsAdmin(adminStatus);
      if (adminStatus) {
        void syncPrebuiltTemplatesToFirestore(true).catch((err) => {
          console.error('Error syncing prebuilt roadmap templates:', err);
        });
      }
    } catch (err) {
      console.error('Error syncing user profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void getRedirectResult(auth).catch((error: unknown) => {
      console.error('Google sign-in redirect failed:', error);
      if (active) {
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
    if (window.location.hostname === 'pathcraft-learning.vercel.app') {
      await signInWithRedirect(auth, googleProvider);
    } else {
      await signInWithPopup(auth, googleProvider);
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    await sendEmailVerification(cred.user);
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
      await auth.currentUser.reload();
      await syncUserState(auth.currentUser);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        loading,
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
