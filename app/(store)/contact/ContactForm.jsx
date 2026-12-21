'use client';

import { useState } from 'react';
import { api } from '@/lib/api-client';

export default function ContactForm() {
  const empty = { name: '', email: '', phone: '', subject: '', message: '' };
  const [f, setF] = useState(empty);
  const [state, setState] = useState({ status: 'idle', message: '' });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setState({ status: 'loading', message: '' });
    try {
      const r = await api('/api/contact', { method: 'POST', body: f });
      setState({ status: 'done', message: r.message });
      setF(empty);
    } catch (err) {
      setState({ status: 'error', message: err.message });
    }
  };
  return (
    <form className="card stack" onSubmit={submit}>
      <div className="form-grid form-grid--2">
        <div className="field"><label htmlFor="cn">Name</label><input id="cn" className="input" value={f.name} onChange={set('name')} required /></div>
        <div className="field"><label htmlFor="ce">E-mail</label><input id="ce" type="email" className="input" value={f.email} onChange={set('email')} required /></div>
      </div>
      <div className="form-grid form-grid--2">
        <div className="field"><label htmlFor="cp">Phone (optional)</label><input id="cp" type="tel" className="input" value={f.phone} onChange={set('phone')} /></div>
        <div className="field"><label htmlFor="cs">Subject</label><input id="cs" className="input" value={f.subject} onChange={set('subject')} /></div>
      </div>
      <div className="field"><label htmlFor="cm">Message</label><textarea id="cm" className="textarea" rows={6} value={f.message} onChange={set('message')} required /></div>
      {state.message ? <div className={`notice ${state.status === 'error' ? 'notice--error' : 'notice--success'}`} role="status">{state.message}</div> : null}
      <button className="btn" disabled={state.status === 'loading'}>{state.status === 'loading' ? 'Sending…' : 'Send message'}</button>
    </form>
  );
}
