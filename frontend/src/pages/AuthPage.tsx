import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, UserPlus } from 'lucide-react';
import { AmbientBackground } from '../components/AmbientBackground';
import { ThemeToggle } from '../components/ThemeToggle';
import { VoxLogo } from '../components/VoxLogo';
import { useAuth } from '../contexts/AuthContext';
import { usePreferences } from '../contexts/PreferencesContext';

export function AuthPage() {
  const { login, register } = useAuth();
  const { setHasOnboarded } = usePreferences();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await register(email, password, fullName);
      setHasOnboarded(true);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] bg-[#FAF9F6] dark:bg-[#12161F] text-slate-900 dark:text-slate-50 flex flex-col">
      <AmbientBackground />

      <div className="flex items-center justify-between px-4 sm:px-6 pt-4">
        <div className="flex items-center gap-2.5">
          <VoxLogo size={36} />
          <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            VOXPATH
          </span>
        </div>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-md vox-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center gap-2">
            <VoxLogo size={52} />
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-50">
              VOXPATH Account
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sync accessibility preferences and manage your reports.
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-slate-100/90 dark:bg-slate-900/60 p-1 border border-slate-200/80 dark:border-white/10">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`rounded-lg py-2.5 text-sm font-bold transition-colors ${
                mode === 'login'
                  ? 'bg-vox-navy text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`rounded-lg py-2.5 text-sm font-bold transition-colors ${
                mode === 'register'
                  ? 'bg-vox-navy text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-bold mb-1 text-slate-900 dark:text-slate-100"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="vox-input"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-bold mb-1 text-slate-900 dark:text-slate-100"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="vox-input"
              />
            </div>

            <div>
              <label
                htmlFor="auth-pass"
                className="block text-sm font-bold mb-1 text-slate-900 dark:text-slate-100"
              >
                Password
              </label>
              <input
                id="auth-pass"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="vox-input"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-500/40 p-3 text-sm text-red-900 dark:text-red-200"
              >
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="vox-btn-primary w-full">
              {mode === 'login' ? <LogIn size={18} /> : <UserPlus size={18} />}
              <span>{submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Register'}</span>
            </button>
          </form>

          <div className="vox-surface-subtle p-3.5 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Demo Accounts (Development):
            </div>
            <div>
              User: <code className="font-mono">user@voxpath.demo</code> /{' '}
              <code className="font-mono">VoxUser123!</code>
            </div>
            <div>
              Admin: <code className="font-mono">admin@voxpath.demo</code> /{' '}
              <code className="font-mono">VoxAdmin123!</code>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setHasOnboarded(true);
              navigate('/dashboard');
            }}
            className="vox-btn-secondary w-full text-sm"
          >
            Continue as Guest
          </button>
        </div>
      </div>
    </div>
  );
}
