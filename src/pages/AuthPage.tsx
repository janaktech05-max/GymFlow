import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Mail, Phone, RefreshCw, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

type AuthMode = 'login' | 'register' | 'forgot';

export function AuthPage() {
  const {
    firebaseUser,
    needsEmailVerification,
    signInWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshVerificationStatus,
    logout,
  } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleGoogle = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);

    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else if (mode === 'register') {
        if (!name.trim()) {
          setErrorMsg('Please enter your full name.');
          setBusy(false);
          return;
        }
        if (password.length < 6) {
          setErrorMsg('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        await registerWithEmail(name, email, password, phone);
        setInfoMsg('Account created. A verification link has been sent to your email.');
      } else {
        await sendPasswordReset(email);
        setInfoMsg('Password reset instructions sent to your email address.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Use "Continue with Google" below for immediate access.'
        );
      } else if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
        setErrorMsg('Invalid email or password. Please check your credentials.');
      } else if (msg.includes('email-already-in-use')) {
        setErrorMsg('An account with this email already exists. Try signing in instead.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    setBusy(true);
    try {
      const verified = await refreshVerificationStatus();
      if (!verified) {
        showToast('Email is not verified yet. Please click the link in your inbox.', 'info');
      } else {
        showToast('Email verified! Welcome to IronGrid.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    try {
      await resendVerificationEmail();
      showToast('Verification email resent.');
    } catch {
      showToast('Please wait a moment before requesting another email.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (needsEmailVerification && firebaseUser) {
    return (
      <div className="min-h-screen bg-[#090A0C] text-[#F3F4F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#121418] border border-[#242830] rounded-xl p-8 space-y-6">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/gym_brand_emblem_1795850783302.jpg"
              alt="IronGrid"
              className="w-10 h-10 rounded-lg object-cover border border-[#242830]"
            />
            <div>
              <h1 className="text-xl font-display font-bold text-white">Verify Your Email</h1>
              <p className="text-xs text-zinc-400">{firebaseUser.email}</p>
            </div>
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed">
            For account security, please click the verification link we sent to your inbox before accessing the gym portal.
          </p>
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleCheckVerified}
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
              I Verified My Email — Continue
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={busy}
              className="w-full py-2.5 px-4 text-sm font-medium bg-[#181B20] border border-[#2A303B] text-zinc-200 rounded-lg hover:border-zinc-500 transition-colors"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full py-2 text-xs text-zinc-400 hover:text-white transition-colors"
            >
              Sign out and use a different account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F3F4F6] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Brand / Architectural Visual Panel */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#0D0F12] border-r border-[#1F232B]">
        <img
          src="/src/assets/images/gym_login_hero_1795850783544.jpg"
          alt="IronGrid athletic strength floor"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090A0C] via-[#090A0C]/60 to-[#090A0C]/30" />
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/gym_brand_emblem_1795850783302.jpg"
              alt="IronGrid emblem"
              className="w-10 h-10 rounded-lg object-cover border border-[#242830]"
            />
            <span className="font-display font-bold text-xl tracking-tight text-white">
              IronGrid Gym Management
            </span>
          </div>

          <div className="max-w-lg space-y-5">
            <h2 className="text-4xl font-display font-bold text-white leading-tight text-balance">
              Precision operations for modern strength clubs.
            </h2>
            <p className="text-base text-zinc-300 leading-relaxed">
              Manage member lifecycles, QR floor check-ins, billing invoices, trainer coaching schedules, and progress analytics from one unified control center.
            </p>
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10 text-xs text-zinc-300">
              <div>
                <p className="font-display font-semibold text-white">Owner Portal</p>
                <p className="text-zinc-400 mt-0.5">Revenue, billing & reports</p>
              </div>
              <div>
                <p className="font-display font-semibold text-white">Coach Suite</p>
                <p className="text-zinc-400 mt-0.5">Workouts, diets & PT logs</p>
              </div>
              <div>
                <p className="font-display font-semibold text-white">Member Pass</p>
                <p className="text-zinc-400 mt-0.5">QR check-in & tracking</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="max-w-md w-full space-y-7">
          <div className="lg:hidden flex items-center gap-3 mb-4">
            <img
              src="/src/assets/images/gym_brand_emblem_1795850783302.jpg"
              alt="IronGrid"
              className="w-9 h-9 rounded-lg object-cover border border-[#242830]"
            />
            <span className="font-display font-bold text-lg text-white">
              IronGrid Gym Management
            </span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
              {mode === 'login'
                ? 'Sign in to your club'
                : mode === 'register'
                ? 'Create member account'
                : 'Reset password'}
            </h1>
            <p className="mt-1.5 text-sm text-zinc-400">
              {mode === 'login'
                ? 'Access your Owner, Trainer, or Member workspace.'
                : mode === 'register'
                ? 'Register with your email to link your club membership.'
                : 'Enter your registered email to receive a reset link.'}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#121418] border border-[#242830] rounded-lg">
            {(
              [
                { id: 'login', label: 'Sign In' },
                { id: 'register', label: 'Register' },
                { id: 'forgot', label: 'Reset' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === tab.id
                    ? 'bg-[#1D2128] text-white border border-[#2E3440]'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200 leading-relaxed">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="p-3.5 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs text-[#DCFCE7] flex items-start gap-2 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#121418] border border-[#242830] rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#22C55E]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#121418] border border-[#242830] rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#22C55E]"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#121418] border border-[#242830] rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#22C55E]"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#121418] border border-[#242830] rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#22C55E]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] transition-colors disabled:opacity-50"
            >
              <span>
                {busy
                  ? 'Processing...'
                  : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                  ? 'Create Account'
                  : 'Send Reset Link'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#242830]" />
            <span className="shrink mx-3 text-xs text-zinc-500">or continue with</span>
            <div className="flex-grow border-t border-[#242830]" />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={busy}
            className="w-full flex items-center justify-center gap-3 py-2.5 px-4 text-sm font-medium bg-[#121418] border border-[#2A303B] text-white rounded-lg hover:border-[#22C55E]/60 hover:bg-[#161920] transition-colors disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>
        </div>
      </div>
    </div>
  );
}
