'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api-client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ status: 'idle', message: '' });
  const submit = async (e) => {
    e.preventDefault();
    setState({ status: 'loading', message: '' });
    try {
      const r = await api('/api/auth/forgot-password', { method: 'POST', body: { email } });
      setState({ status: 'done', message: r.message });
    } catch (err) {
      setState({ status: 'error', message: err.message });
    }
  };
  return (
    <div className="container" style={{ paddingBottom: 'clamp(56px,8vw,112px)' }}>
      <header className="page-head"><span className="eyebrow">Account</span><h1>Reset your password</h1><p>We will e-mail you a link to choose a new password.</p></header>
      <form className="narrower stack" onSubmit={submit}>
        <div className="field"><label htmlFor="email">E-mail</label><input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        {state.message ? <div className={`notice ${state.status === 'error' ? 'notice--error' : 'notice--success'}`} role="status">{state.message}</div> : null}
        <button className="btn btn--block" disabled={state.status === 'loading'}>Send reset link</button>
        <Link href="/login" className="text-btn center">Back to sign in</Link>
      </form>
    </div>
  );
}
