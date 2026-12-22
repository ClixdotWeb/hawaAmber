'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { formatINR, formatDateTime, ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHOD } from '@/lib/format';
import { PageHead, Pager, useList, StatusPill, PayPill } from '@/components/admin/ui';
import Select from '@/components/admin/Select';

const TABS = ['', 'PENDING', 'PAYMENT_REVIEW', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'PENDING_PAYMENT'];

export default function AdminOrdersPage() {
  return <Suspense><AdminOrders /></Suspense>;
}

function AdminOrders() {
  const sp = useSearchParams();
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');
  const [method, setMethod] = useState('');
  const [q, setQ] = useState(sp.get('q') || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading } = useList('/api/admin/orders', { status, payment, method, q, from, to, page });
  const counts = data?.statusCounts || {};
  const all = Object.values(counts).reduce((s, n) => s + n, 0);
  const reset = (fn) => (e) => { fn(e.target ? e.target.value : e); setPage(1); };

  return (
    <>
      <PageHead title="Orders" sub="Newest first. Click an order to update its status." />
      <div className="tabs-adm" role="group" aria-label="Filter by status">
        {TABS.map((s) => (
          <button key={s || 'all'} aria-pressed={status === s} onClick={() => reset(setStatus)(s)}>
            {s ? ORDER_STATUS[s] : 'All'}<span className="n">{s ? counts[s] || 0 : all}</span>
          </button>
        ))}
      </div>
      <div className="panel">
        <div className="toolbar">
          <input className="input" placeholder="Order no., name, e-mail or phone" value={q} onChange={reset(setQ)} aria-label="Search orders" />
          <Select className="select" value={payment} onChange={reset(setPayment)} aria-label="Payment status"><option value="">Any payment status</option>{Object.entries(PAYMENT_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
          <Select className="select" value={method} onChange={reset(setMethod)} aria-label="Payment method"><option value="">Any method</option><option value="COD">Cash on Delivery</option><option value="RAZORPAY">Online</option></Select>
          <label className="row" style={{ gap: 6 }}><span className="hint">From</span><input type="date" className="input" style={{ minWidth: 0 }} value={from} onChange={reset(setFrom)} /></label>
          <label className="row" style={{ gap: 6 }}><span className="hint">To</span><input type="date" className="input" style={{ minWidth: 0 }} value={to} onChange={reset(setTo)} /></label>
          {loading ? <span className="spinner" aria-label="Loading" /> : null}
        </div>
        {error ? <div className="notice notice--error">{error}</div> : null}
        {data ? (
          data.items.length ? (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th className="num">Items</th><th>Status</th><th>Payment</th><th className="num">Total</th></tr></thead>
                <tbody>
                  {data.items.map((o) => (
                    <tr key={o.id}>
                      <td><Link className="rowlink" href={`/admin/orders/${o.id}`}>{o.orderNumber}</Link></td>
                      <td className="hint">{formatDateTime(o.createdAt)}</td>
                      <td>{o.customerName}<div className="hint">{o.phone}</div></td>
                      <td className="num">{o.itemCount}</td>
                      <td><StatusPill status={o.status} /></td>
                      <td><PayPill status={o.paymentStatus} /><div className="hint">{PAYMENT_METHOD[o.paymentMethod]}</div></td>
                      <td className="num">{formatINR(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="empty-sm">No orders match these filters.</div>
        ) : null}
        {data ? <Pager page={data.page} pages={data.pages} onPage={setPage} /> : null}
      </div>
    </>
  );
}
