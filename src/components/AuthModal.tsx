import React, { useState } from 'react';
import { X } from 'lucide-react';
import { resetPassword, signInWithEmail, signInWithGoogle, signUpWithEmail } from '../lib/firebase';
import { useApp } from '../contexts/AppContext';

export const AuthModal: React.FC = () => {
  const { authModalOpen, authModalMode, closeAuthModal, navigate, refreshProfile, showToast } = useApp();
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(authModalMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  React.useEffect(() => {
    if (authModalOpen) {
      setMode(authModalMode);
      setError(null);
      setInfo(null);
    }
  }, [authModalOpen, authModalMode]);

  if (!authModalOpen) return null;

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
      await refreshProfile();
      closeAuthModal();
      showToast('Signed in with Google.', 'success');
      navigate('dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in could not be completed.';
      setError(msg.replace('Firebase: ', ''));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (mode === 'forgot') {
      if (!email.trim()) {
        setError('Enter your email address.');
        return;
      }
      setBusy(true);
      try {
        await resetPassword(email.trim());
        setInfo('Password reset email sent. Check your inbox.');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Could not send reset email.';
        setError(msg.replace('Firebase: ', ''));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      if (!acceptTerms) {
        setError('Please accept the Terms of Service to continue.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email.trim(), password);
        showToast('Welcome back to TypingWorld.', 'success');
      } else {
        await signUpWithEmail(email.trim(), password, fullName.trim());
        showToast('Account created. Assigned Free plan.', 'success');
      }
      await refreshProfile();
      closeAuthModal();
      navigate('dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(msg.replace('Firebase: ', ''));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="TypingWorld authentication"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 w-8 h-8 rounded-lg flex items-center justify-center text-[#475569] dark:text-[#8B9EB3] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#EDF2F7]">
          {mode === 'login' ? 'Sign in to TypingWorld' : mode === 'signup' ? 'Create your account' : 'Reset password'}
        </h2>
        <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1">
          {mode === 'login'
            ? 'Sync your history, track weak keys, and manage Pro.'
            : mode === 'signup'
              ? 'Start free with unlimited typing tests and daily challenges.'
              : 'Enter your account email to receive a reset link.'}
        </p>

        {mode !== 'forgot' && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="mt-5 w-full py-2.5 px-4 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-black/[0.02] dark:bg-white/[0.03] hover:bg-black/5 dark:hover:bg-white/10 text-sm font-semibold text-[#0F172A] dark:text-[#EDF2F7] transition-colors cursor-pointer disabled:opacity-50"
            >
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-[#475569] dark:text-[#8B9EB3]">
              <span className="h-px flex-1 bg-black/10 dark:bg-white/10" />
              <span>or with email</span>
              <span className="h-px flex-1 bg-black/10 dark:bg-white/10" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-fullname" className="block text-xs font-medium text-[#475569] dark:text-[#8B9EB3] mb-1">
                Full name
              </label>
              <input
                id="auth-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm text-[#0F172A] dark:text-[#EDF2F7] focus:outline-none focus:border-[var(--accent)]"
                placeholder="Aarav Sharma"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#475569] dark:text-[#8B9EB3] mb-1">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm text-[#0F172A] dark:text-[#EDF2F7] focus:outline-none focus:border-[var(--accent)]"
              placeholder="you@example.com"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#475569] dark:text-[#8B9EB3] mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm text-[#0F172A] dark:text-[#EDF2F7] focus:outline-none focus:border-[var(--accent)]"
                placeholder="••••••••"
              />
            </div>
          )}

          {mode === 'signup' && (
            <>
              <div>
                <label htmlFor="auth-confirm" className="block text-xs font-medium text-[#475569] dark:text-[#8B9EB3] mb-1">
                  Confirm password
                </label>
                <input
                  id="auth-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm text-[#0F172A] dark:text-[#EDF2F7] focus:outline-none focus:border-[var(--accent)]"
                  placeholder="••••••••"
                />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-[#475569] dark:text-[#8B9EB3] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span>I agree to the TypingWorld Terms of Service and Privacy Policy.</span>
              </label>
            </>
          )}

          {error && <p className="text-xs text-red-500 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</p>}
          {info && <p className="text-xs text-emerald-500 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">{info}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50 transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Free Account'
                  : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-[#475569] dark:text-[#8B9EB3]">
          {mode === 'login' ? (
            <>
              <button type="button" onClick={() => setMode('forgot')} className="hover:underline cursor-pointer">
                Forgot password?
              </button>
              <button type="button" onClick={() => setMode('signup')} className="font-medium text-[#0F172A] dark:text-[#EDF2F7] hover:underline cursor-pointer">
                Create account
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="font-medium text-[#0F172A] dark:text-[#EDF2F7] hover:underline cursor-pointer">
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
