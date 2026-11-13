'use client';

import { useState } from 'react';
import { api } from '@/lib/api-client';
import { formatINR, formatDateTime, ORDER_STATUS } from '@/lib/format';

export default function TrackPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      setResult(await api('/api/orders/track', { method: 'POST', body: { orderNumber, phone } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ paddingBottom: 'clamp(56px,8vw,112px)' }}>
      <header className="page-head"><span className="eyebrow">Orders</span><h1>Track your order</h1><p>Enter your order number (e.g. HA1001) and the mobile number used at checkout.</p></header>
      <div className="narrower">
        <form className="stack" onSubmit={submit}>
          <div className="field"><label htmlFor="on">Order number</label><input id="on" className="input" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} required /></div>
          <div className="field"><label htmlFor="ph">Mobile number</label><input id="ph" className="input" type="tel" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} required /></div>
          <button className="btn btn--block" disabled={loading}>{loading ? 'Checking…' : 'Track order'}</button>
          {error ? <div className="notice notice--error" role="alert">{error}</div> : null}
        </form>
        {result ? (
          <div className="card stack" style={{ marginTop: 28 }}>
            <div className="row row--between"><span className="eyebrow">Order {result.orderNumber}</span><span className="status-pill">{result.statusLabel}</span></div>
            <ul className="mnav__sub" style={{ margin: 0 }}>{result.items.map((i, n) => <li key={n}>{i.productName} — {i.variantLabel} × {i.quantity}</li>)}</ul>
            <div className="small">Total {formatINR(result.total)}</div>
            <ul className="timeline">{result.timeline.map((t, n) => <li key={n}>{ORDER_STATUS[t.status] || t.status} <span className="muted small">· {formatDateTime(t.at)}</span></li>)}</ul>
            {result.trackingNumber ? <p className="small mb-0">{result.courierName ? `${result.courierName} · ` : ''}Tracking {result.trackingNumber}{result.trackingUrl ? <> · <a className="link" href={result.trackingUrl} target="_blank" rel="noopener noreferrer">Track shipment</a></> : null}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
