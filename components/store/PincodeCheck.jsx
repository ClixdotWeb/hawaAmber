'use client';

import { useEffect, useState } from 'react';
import { MapPin, Truck, Banknote } from 'lucide-react';
import { api } from '@/lib/api-client';

export const PIN_KEY = 'ha_pin_v1';

const addDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
};

/** "Check delivery": PIN code → place name, delivery estimate (when set in the admin) and Cash on Delivery. */
export default function PincodeCheck({ cod, daysMin = 0, daysMax = 0 }) {
  const [pin, setPin] = useState('');
  const [state, setState] = useState({ status: 'idle' });

  const check = async (value) => {
    const p = String(value || '').replace(/\D/g, '').slice(0, 6);
    if (p.length !== 6) { setState({ status: 'error', message: 'Please enter a 6-digit PIN code.' }); return; }
    setState({ status: 'loading' });
    try {
      const r = await api(`/api/pincode/${p}`);
      setState({ status: 'ok', place: [r.city, r.state].filter(Boolean).join(', ') });
      try { localStorage.setItem(PIN_KEY, JSON.stringify(r)); } catch { /* ignore */ }
    } catch (e) {
      setState({ status: 'error', message: e.message || 'Could not check this PIN code.' });
    }
  };

  // remember the last PIN code checked (also pre-fills checkout)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PIN_KEY) || 'null');
      if (saved?.pincode) {
        setPin(saved.pincode);
        setState({ status: 'ok', place: [saved.city, saved.state].filter(Boolean).join(', ') });
      }
    } catch { /* ignore */ }
  }, []);

  const eta = daysMax > 0 ? (daysMin > 0 && daysMin !== daysMax ? `${addDays(daysMin)} – ${addDays(daysMax)}` : addDays(daysMax)) : '';

  return (
    <div className="pincheck">
      <form className="pincheck__form" onSubmit={(e) => { e.preventDefault(); check(pin); }}>
        <MapPin size={17} strokeWidth={1.5} aria-hidden />
        <label htmlFor="pdp-pin" className="sr-only">Delivery PIN code</label>
        <input
          id="pdp-pin"
          className="pincheck__input"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          placeholder="Enter PIN code to check delivery"
          value={pin}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(0, 6);
            setPin(v);
            if (state.status !== 'idle') setState({ status: 'idle' });
            if (v.length === 6) check(v);
          }}
        />
        <button type="submit" className="pincheck__btn" disabled={state.status === 'loading'}>{state.status === 'loading' ? '…' : 'Check'}</button>
      </form>
      <div aria-live="polite">
        {state.status === 'error' ? <p className="pincheck__msg pincheck__msg--err">{state.message}</p> : null}
        {state.status === 'ok' ? (
          <ul className="pincheck__list">
            <li><Truck size={15} strokeWidth={1.5} aria-hidden /> Delivers to <strong>{state.place || pin}</strong>{eta ? <> · get it by <strong>{eta}</strong></> : null}</li>
            {cod ? <li><Banknote size={15} strokeWidth={1.5} aria-hidden /> Cash on Delivery available</li> : null}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
