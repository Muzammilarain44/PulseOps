import { useState, type FormEvent } from 'react';
import { errorMessage, useApp } from '../context/AppContext';
import { Logo } from './Layout';

export default function AuthScreen() {
  const { login, register } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError('Enter a valid email address.');
    }
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (mode === 'register') {
      if (name.trim().length < 2) return setError('Enter your full name.');
      if (password !== confirm) return setError('Passwords do not match.');
    }
    setBusy(true);
    try {
      if (mode === 'register') await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-black px-5 py-10">
      <div className="w-full max-w-[420px] animate-fadeUp rounded-3xl border border-line bg-card p-8 shadow-card">
        <div className="flex justify-center"><Logo /></div>
        <h1 className="mt-7 text-center text-2xl font-extrabold text-white">
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h1>
        <p className="mt-2 text-center text-sm font-medium leading-relaxed text-secondary">
          {mode === 'login'
            ? 'Sign in to see your monitors, incidents and analytics.'
            : 'Start monitoring your websites and APIs in minutes.'}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-line bg-[#0a0a0a] p-1">
          {(['login', 'register'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setError(''); }}
              className={`rounded-lg py-2 text-sm font-bold transition ${
                mode === m ? 'bg-white text-black' : 'text-secondary hover:text-white'
              }`}
            >
              {m === 'login' ? 'Sign in' : 'Register'}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="label" htmlFor="auth-name">Full name</label>
              <input id="auth-name" className="input" autoComplete="name"
                placeholder="Muzammil" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          <div>
            <label className="label" htmlFor="auth-email">Email address</label>
            <input id="auth-email" className="input" type="email" autoComplete="email"
              placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="auth-password">Password</label>
            <input id="auth-password" className="input" type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="At least 8 characters" value={password}
              onChange={(e) => setPassword(e.target.value)} />
          </div>
          {mode === 'register' && (
            <div>
              <label className="label" htmlFor="auth-confirm">Confirm password</label>
              <input id="auth-confirm" className="input" type="password" autoComplete="new-password"
                placeholder="Repeat it exactly" value={confirm}
                onChange={(e) => setConfirm(e.target.value)} />
            </div>
          )}
          {error && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm font-semibold text-red-200">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary w-full !py-3" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <p className="mt-4 text-center text-xs font-medium text-muted">
          Your session is protected with short-lived access tokens and rotating refresh tokens.
        </p>
      </div>
    </div>
  );
}
