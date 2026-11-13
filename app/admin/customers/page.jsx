'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatINR, formatDate } from '@/lib/format';
import { PageHead, Pager, useList } from '@/components/admin/ui';

export default function CustomersPage() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading } = useList('/api/admin/customers', { q, page });
  return (
    <>
      <PageHead title="Customers" sub={data ? `${data.total} customers (registered accounts and guest buyers)` : ''} />
      <div className="panel">
        <div className="toolbar">
          <input className="input" placeholder="Search name, e-mail or phone" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search customers" />
          {loading ? <span className="spinner" aria-label="Loading" /> : null}
        </div>
        {error ? <div className="notice notice--error">{error}</div> : null}
        {data ? (data.items.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Customer</th><th>Phone</th><th>Account</th><th className="num">Orders</th><th className="num">Paid total</th><th>Last order</th></tr></thead>
            <tbody>{data.items.map((c) => (
              <tr key={c.email}>
                <td>{c.name || '—'}<div className="hint">{c.email}</div></td>
                <td>{c.phone || '—'}</td>
                <td>{c.registered ? <span className="pill pill--blue">Registered</span> : <span className="pill">Guest</span>}</td>
                <td className="num">{c.orders ? <Link className="rowlink" href={`/admin/orders?q=${encodeURIComponent(c.email)}`}>{c.orders}</Link> : 0}</td>
                <td className="num">{formatINR(c.spent)}</td>
                <td className="hint">{c.lastOrderAt ? formatDate(c.lastOrderAt) : '—'}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <div className="empty-sm">No customers yet.</div>) : null}
        {data ? <Pager page={data.page} pages={data.pages} onPage={setPage} /> : null}
      </div>
    </>
  );
}
