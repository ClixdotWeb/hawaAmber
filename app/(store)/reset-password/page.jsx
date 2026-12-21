'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api-client';
import { useAuth } from '@/context/AuthContext';

function ResetInner() {
  const token = useSearchParams().get('token') || '';
  const router = useRouter();
  const { setUser } = useAuth();
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setUser(await api('/api/auth/reset-password', { method: 'POST', body: { token, password: pw } }));
      router.replace('/account');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <div className="container" style={{ paddingBottom: 'clamp(56px,8vw,112px)' }}>
      <header className="page-head"><span className="eyebrow">Account</span><h1>Choose a new password</h1></header>
      <form className="narrower stack" onSubmit={submit}>
        <div className="field"><label htmlFor="pw">New password</label><input id="pw" className="input" type="password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required /></div>
        {error ? <div className="notice notice--error" role="alert">{error}</div> : null}
        <button className="btn btn--block" disabled={busy || !token}>Save password</button>
        {!token ? <p className="field-error center">This link is incomplete. Please use the link from your e-mail.</p> : null}
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return <Suspense><ResetInner /></Suspense>;
}
