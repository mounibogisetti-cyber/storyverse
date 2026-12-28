import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Lock, Mail, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

type AuthTab = 'signin' | 'signup' | 'reset';

export function AuthModal() {
  const {
    authPromptOpen,
    authPromptReason,
    authError,
    closeAuthPrompt,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
  } = useAuth();

  const [tab, setTab] = useState<AuthTab>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!authPromptOpen) return;
    setNotice(null);
    setTab('signin');
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthPrompt();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authPromptOpen, closeAuthPrompt]);

  if (!authPromptOpen) return null;

  const handleGoogle = async () => {
    setSubmitting(true);
    setNotice(null);
    try {
      await signInWithGoogle();
    } catch {
      // handled in context
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);
    clearAuthError();
    try {
      if (tab === 'signin') {
        await signInWithEmail(email, password);
      } else if (tab === 'signup') {
        await signUpWithEmail(email, password, name);
        setNotice(
          'Account created! Please check your inbox and click the verification link before enabling cloud sync or AI coaching.'
        );
      } else {
        await sendPasswordReset(email);
        setNotice('Password reset link sent if an account matches that email.');
      }
    } catch {
      // error already shown from context
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2A2338]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E9E2F2] rounded-2xl shadow-xl p-6 sm:p-7 space-y-5 relative sv-fade-in">
        <button
          ref={closeBtnRef}
          type="button"
          onClick={closeAuthPrompt}
          aria-label="Close sign-in dialog"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#746988] hover:bg-[#F3EFF9] hover:text-[#2A2338]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1.5 pr-7">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#734FA8]">
            <Lock className="w-3.5 h-3.5" />
            <span>StoryVerse Account</span>
          </div>
          <h2 id="auth-modal-title" className="font-display text-2xl font-semibold text-[#2A2338]">
            {tab === 'signin'
              ? 'Sign in to StoryVerse'
              : tab === 'signup'
                ? 'Create your writer account'
                : 'Reset your password'}
          </h2>
          <p className="text-sm text-[#5D5371] leading-relaxed">
            {authPromptReason ||
              'Sign in to unlock protected AI coaching quotas and optional encrypted cloud sync. Local-only browser writing remains available without an account.'}
          </p>
        </div>

        {/* Google Sign-In */}
        <button
          type="button"
          onClick={handleGoogle}
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#D8CCE8] bg-[#FAF8FC] px-4 py-2.5 text-sm font-medium text-[#2A2338] hover:bg-[#F1EBF9] transition-colors disabled:opacity-60"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.5 12.3c0-.8-.1-1.6-.2-2.4H12v4.6h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.7-3.8H1.4v3.1A12 12 0 0 0 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.4a12 12 0 0 0 0 10.8l4-3.1Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8Z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#8F84A4]">
          <span className="flex-1 h-px bg-[#EDE7F5]" />
          <span>or with email</span>
          <span className="flex-1 h-px bg-[#EDE7F5]" />
        </div>

        {/* Mode switch */}
        <div className="flex rounded-xl bg-[#F5F1FA] p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setTab('signin');
              setNotice(null);
              clearAuthError();
            }}
            className={`flex-1 rounded-lg py-1.5 transition-colors ${
              tab === 'signin' ? 'bg-white text-[#2A2338] shadow-xs' : 'text-[#655B78]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setNotice(null);
              clearAuthError();
            }}
            className={`flex-1 rounded-lg py-1.5 transition-colors ${
              tab === 'signup' ? 'bg-white text-[#2A2338] shadow-xs' : 'text-[#655B78]'
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {tab === 'signup' && (
            <div className="space-y-1">
              <label htmlFor="auth-name" className="text-xs font-medium text-[#5D5371]">
                Display Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your pen name"
                className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-3.5 py-2 text-sm text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="auth-email" className="text-xs font-medium text-[#5D5371]">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-3.5 py-2 text-sm text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />
          </div>

          {tab !== 'reset' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="text-xs font-medium text-[#5D5371]">
                  Password
                </label>
                {tab === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('reset');
                      setNotice(null);
                      clearAuthError();
                    }}
                    className="text-[11px] font-medium text-[#734FA8] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-3.5 py-2 text-sm text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
              />
            </div>
          )}

          {authError && (
            <div className="rounded-xl border border-[#E7C2CF] bg-[#FDF3F6] p-3 flex items-start gap-2.5 text-xs text-[#84304E]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {notice && (
            <div className="rounded-xl border border-[#C6E3D5] bg-[#F3FAF6] p-3 flex items-start gap-2.5 text-xs text-[#285E45]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#734FA8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Mail className="w-4 h-4" />
            )}
            <span>
              {tab === 'signin'
                ? 'Sign in with Email'
                : tab === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
            </span>
          </button>

          {tab === 'reset' && (
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setNotice(null);
              }}
              className="w-full text-center text-xs font-medium text-[#655B78] hover:text-[#2A2338]"
            >
              Back to sign in
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
