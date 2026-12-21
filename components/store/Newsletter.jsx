'use client';

import { useState } from 'react';
import { Mail, Check, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api-client';

export default function Newsletter({ title, body }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ status: 'idle', message: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ status: 'loading', message: '' });
    try {
      const r = await api('/api/newsletter', { method: 'POST', body: { email } });
      setState({ status: 'done', message: r.message || 'Thank you for subscribing to HAWA AMBER.' });
      setEmail('');
    } catch (err) {
      setState({ status: 'error', message: err.message || 'Something went wrong. Please try again.' });
    }
  };

  return (
    <div className="newsletter">
      <div className="newsletter__content">
        <span className="newsletter__eyebrow">Newsletter</span>
        <h2 className="newsletter__title">{title}</h2>
        {body ? <p className="newsletter__desc">{body}</p> : null}
      </div>

      <div className="newsletter__action">
        <form className="newsletter__form" onSubmit={submit}>
          <label htmlFor="nl-email" className="sr-only">E-mail address</label>
          <div className="newsletter__input-wrap">
            <Mail size={18} className="newsletter__mail-icon" aria-hidden />
            <input
              id="nl-email"
              type="email"
              required
              placeholder="Enter your e-mail address..."
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
            <button type="submit" className="newsletter__btn" disabled={state.status === 'loading'}>
              {state.status === 'loading' ? (
                'Subscribing…'
              ) : state.status === 'done' ? (
                <><span>Joined</span><Check size={16} /></>
              ) : (
                <><span>Subscribe</span><ArrowRight size={15} /></>
              )}
            </button>
          </div>
        </form>
        {state.message ? (
          <p role="status" className={`newsletter__status${state.status === 'error' ? ' is-error' : ' is-success'}`}>
            {state.message}
          </p>
        ) : (
          <p className="newsletter__hint">No spam. Unsubscribe at any time.</p>
        )}
      </div>
    </div>
  );
}
