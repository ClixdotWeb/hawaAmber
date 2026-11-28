'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { RotateCcw } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatINR, formatDate, ORDER_STATUS } from '@/lib/format';

function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const { add, setOpen } = useCart();
  const { toast } = useToast();
  // Buy again: put the same sizes and quantities back in the bag (prices and stock are re-checked by the bag)
  const buyAgain = (o) => {
    const lines = o.items.filter((i) => i.variantId);
    if (!lines.length) { toast('These items are no longer available.'); return; }
    lines.forEach((i) => add(i.variantId, i.quantity, { productName: i.productName, variantLabel: i.variantLabel, image: i.image }));
    setOpen(true);
  };
  useEffect(() => { api('/api/orders').then(setOrders).catch((e) => setError(e.message)); }, []);
  if (error) return <div className="notice notice--error">{error}</div>;
  if (!orders) return <p className="muted">Loading orders…</p>;
  if (!orders.length) return <div className="empty"><h3>No orders yet</h3><Link className="btn" href="/products">Start shopping</Link></div>;
  return (
    <div className="stack">
      {orders.map((o) => (
        <div key={o.id} className="card order-card">
        <Link href={`/order/${o.id}?key=${encodeURIComponent(o.accessKey)}`} className="row row--between order-card__link">
          <span className="stack stack--sm">
            <span className="serif" style={{ fontSize: '1.25rem' }}>Order {o.orderNumber}</span>
            <span className="muted small">{formatDate(o.createdAt)} · {o.items.length} {o.items.length === 1 ? 'item' : 'items'}</span>
          </span>
          <span className="row"><span className="status-pill">{ORDER_STATUS[o.status]}</span><span>{formatINR(o.total)}</span></span>
        </Link>
        {o.status !== 'PENDING_PAYMENT' ? (
          <button type="button" className="btn btn--ghost btn--sm order-card__again" onClick={() => buyAgain(o)}><RotateCcw size={14} aria-hidden /> Buy again</button>
        ) : null}
        </div>
      ))}
    </div>
  );
}

function Profile({ user, setUser }) {
  const [f, setF] = useState({ name: user.name, phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', password: '' });
  const [msg, setMsg] = useState({});
  const saveProfile = async (e) => {
    e.preventDefault();
    try { setUser(await api('/api/auth/profile', { method: 'PUT', body: f })); setMsg({ profile: ['success', 'Profile saved.'] }); }
    catch (err) { setMsg({ profile: ['error', err.message] }); }
  };
  const savePw = async (e) => {
    e.preventDefault();
    try { await api('/api/auth/password', { method: 'PUT', body: pw }); setPw({ currentPassword: '', password: '' }); setMsg({ pw: ['success', 'Password changed.'] }); }
    catch (err) { setMsg({ pw: ['error', err.message] }); }
  };
  const note = (k) => (msg[k] ? <div className={`notice notice--${msg[k][0]}`} role="status">{msg[k][1]}</div> : null);
  return (
    <div className="form-grid form-grid--2" style={{ alignItems: 'start' }}>
      <form className="card stack" onSubmit={saveProfile}>
        <h3>Details</h3>
        <div className="field"><label htmlFor="pn">Name</label><input id="pn" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div className="field"><label>E-mail</label><input className="input" value={user.email} disabled /></div>
        <div className="field"><label htmlFor="pp">Mobile</label><input id="pp" className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        {note('profile')}
        <button className="btn">Save</button>
      </form>
      <form className="card stack" onSubmit={savePw}>
        <h3>Password</h3>
        <div className="field"><label htmlFor="cp">Current password</label><input id="cp" type="password" className="input" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} autoComplete="current-password" /></div>
        <div className="field"><label htmlFor="np">New password</label><input id="np" type="password" className="input" minLength={8} value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} autoComplete="new-password" /></div>
        {note('pw')}
        <button className="btn">Change password</button>
      </form>
    </div>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const { user, loading, logout, setUser } = useAuth();
  const [tab, setTab] = useState('orders');
  useEffect(() => { if (!loading && !user) router.replace('/login?next=/account'); }, [loading, user, router]);
  if (!user) return <div className="container section"><p className="center muted">Loading…</p></div>;
  return (
    <div className="container" style={{ paddingBottom: 'clamp(56px,8vw,112px)' }}>
      <header className="page-head"><span className="eyebrow">My account</span><h1>Hello, {user.name.split(' ')[0]}</h1>
        {user.role === 'admin' ? <Link className="btn btn--ghost btn--sm" href="/admin">Open admin dashboard</Link> : null}
      </header>
      <div className="narrow">
        <div className="tabs" role="tablist">
          <button className="tab" role="tab" aria-selected={tab === 'orders'} onClick={() => setTab('orders')}>Orders</button>
          <button className="tab" role="tab" aria-selected={tab === 'profile'} onClick={() => setTab('profile')}>Profile</button>
          <button className="tab" onClick={async () => { await logout(); router.replace('/'); }}>Sign out</button>
        </div>
        {tab === 'orders' ? <Orders /> : <Profile user={user} setUser={setUser} />}
      </div>
    </div>
  );
}
