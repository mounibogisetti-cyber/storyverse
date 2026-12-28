import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import { setAuthTokenProvider } from '../services/api';

export interface UserQuotaStatus {
  minuteUsed: number;
  minuteLimit: number;
  dailyUsed: number;
  dailyLimit: number;
  dailyRemaining: number;
  resetsAt: string;
}

interface AuthContextValue {
  user: User | null;
  emailVerified: boolean;
  authReady: boolean;
  authError: string | null;
  authPromptOpen: boolean;
  authPromptReason: string | null;
  quota: UserQuotaStatus | null;
  openAuthPrompt: (reason?: string) => void;
  closeAuthPrompt: () => void;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUser: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  refreshQuota: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function friendlyAuthMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups and try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled in the Firebase Console yet. Google Sign-In is ready immediately, or enable Email/Password in Firebase Auth > Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password did not match an account.';
    case 'auth/email-already-in-use':
      return 'An account already exists with that email address.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [quota, setQuota] = useState<UserQuotaStatus | null>(null);

  useEffect(() => {
    setAuthTokenProvider(async () => {
      const current = auth.currentUser;
      if (!current) return null;
      return current.getIdToken(false);
    });
  }, []);

  const refreshQuota = useCallback(async () => {
    const current = auth.currentUser;
    if (!current || !current.emailVerified) {
      setQuota(null);
      return;
    }
    try {
      const token = await current.getIdToken(false);
      const res = await fetch('/api/quota', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as UserQuotaStatus;
        setQuota(data);
      }
    } catch {
      // ignore quota fetch errors softly
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser?.emailVerified) {
        void refreshQuota();
      } else {
        setQuota(null);
      }
    });
    return unsub;
  }, [refreshQuota]);

  const openAuthPrompt = useCallback((reason?: string) => {
    setAuthError(null);
    setAuthPromptReason(reason ?? null);
    setAuthPromptOpen(true);
  }, []);

  const closeAuthPrompt = useCallback(() => {
    setAuthPromptOpen(false);
    setAuthPromptReason(null);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthPromptOpen(false);
      setAuthPromptReason(null);
    } catch (err) {
      setAuthError(friendlyAuthMessage(err));
      throw err;
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setAuthPromptOpen(false);
      setAuthPromptReason(null);
    } catch (err) {
      setAuthError(friendlyAuthMessage(err));
      throw err;
    }
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      setAuthError(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 100) });
        }
        await sendEmailVerification(cred.user);
        setAuthPromptOpen(false);
        setAuthPromptReason(null);
      } catch (err) {
        setAuthError(friendlyAuthMessage(err));
        throw err;
      }
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      setAuthError(friendlyAuthMessage(err));
      throw err;
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    setAuthError(null);
    try {
      await sendEmailVerification(current);
    } catch (err) {
      setAuthError(friendlyAuthMessage(err));
      throw err;
    }
  }, []);

  const [emailVerifiedFlag, setEmailVerifiedFlag] = useState(false);

  const refreshUser = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setEmailVerifiedFlag(false);
      return false;
    }
    await current.reload();
    await current.getIdToken(true);
    const verified = Boolean(auth.currentUser?.emailVerified);
    setEmailVerifiedFlag(verified);
    setUser(auth.currentUser);
    if (verified) {
      await refreshQuota();
      return true;
    }
    return false;
  }, [refreshQuota]);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    setQuota(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        emailVerified: Boolean(user?.emailVerified) || emailVerifiedFlag,
        authReady,
        authError,
        authPromptOpen,
        authPromptReason,
        quota,
        openAuthPrompt,
        closeAuthPrompt,
        clearAuthError,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshUser,
        signOutUser,
        refreshQuota,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
