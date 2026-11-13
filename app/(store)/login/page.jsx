'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

function safeNext(n) {
  return n && n.startsWith('/') && !n.startsWith('//') ? n : '';
}

function LoginInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get('next'));
  const { user, loading, login, register } = useAuth();
  const [mode, setMode] = useState(sp.get('mode') === 'register' ? 'register' : 'login');
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace(next || (user.role === 'admin' ? '/admin' : '/account'));
  }, [loading, user, next, router]);

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const u = mode === 'login' ? await login(f.email, f.password) : await register(f);
      router.replace(next || (u.role === 'admin' ? '/admin' : '/account'));
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="container" style={{ paddingBottom: 'clamp(56px,8vw,112px)' }}>
      <header className="page-head"><h1>{mode === 'login' ? 'Welcome back' : 'Create an account'}</h1></header>
      <div className="narrower">
        <div className="tabs" role="tablist">
          <button className="tab" role="tab" aria-selected={mode === 'login'} onClick={() => { setMode('login'); setError(''); }}>Sign in</button>
          <button className="tab" role="tab" aria-selected={mode === 'register'} onClick={() => { setMode('register'); setError(''); }}>Register</button>
        </div>
        <form className="stack" onSubmit={submit}>
          {mode === 'register' ? (
            <div className="field"><label htmlFor="name">Full name</label><input id="name" className="input" value={f.name} onChange={set('name')} autoComplete="name" required /></div>
          ) : null}
          <div className="field"><label htmlFor="email">{mode === 'login' ? 'E-mail or mobile number' : 'E-mail'}</label><input id="email" className="input" type={mode === 'login' ? 'text' : 'email'} value={f.email} onChange={set('email')} autoComplete="username" required /></div>
          {mode === 'register' ? (
            <div className="field"><label htmlFor="phone">Mobile number (optional)</label><input id="phone" className="input" type="tel" inputMode="numeric" value={f.phone} onChange={set('phone')} autoComplete="tel-national" /></div>
          ) : null}
          <div className="field"><label htmlFor="password">Password</label><input id="password" className="input" type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'register' ? 8 : undefined} required /></div>
          {error ? <div className="notice notice--error" role="alert">{error}</div> : null}
          <button className="btn btn--block" disabled={busy}>{busy ? <span className="spinner" aria-hidden /> : null}{mode === 'login' ? 'Sign in' : 'Create account'}</button>
          {mode === 'login' ? <Link href="/forgot-password" className="text-btn center">Forgot your password?</Link> : <p className="small muted center mb-0">At least 8 characters.</p>}
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><LoginInner /></Suspense>;
}
