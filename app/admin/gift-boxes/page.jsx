'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Search, Trash2 } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatINR } from '@/lib/format';
import { PageHead, Switch, useList, Notice } from '@/components/admin/ui';
import Select from '@/components/admin/Select';

export default function GiftBoxesAdminPage() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = useList('/api/admin/gift-boxes', { q, status });
  const [msg, setMsg] = useState(null);

  const toggle = async (g, isActive) => {
    await api(`/api/admin/gift-boxes/${g.id}`, { method: 'PATCH', body: { isActive } }).catch((x) => setMsg({ type: 'error', text: x.message }));
    reload();
  };
  const remove = async (g) => {
    if (!window.confirm(`Delete "${g.name}"? It disappears from the store; past orders keep their details.`)) return;
    await api(`/api/admin/gift-boxes/${g.id}`, { method: 'DELETE' }).then(() => setMsg({ type: 'success', text: 'Gift box deleted.' })).catch((x) => setMsg({ type: 'error', text: x.message }));
    reload();
  };

  return (
    <>
      <PageHead title="Gift Boxes" sub="Bundles of products sold at their own price, with optional packaging and a gift message.">
        <Link className="btn btn--accent" href="/admin/gift-boxes/new"><Plus size={16} /> Add gift box</Link>
      </PageHead>
      <Notice msg={msg} />
      <div className="toolbar">
        <label className="input-search">
          <Search size={16} />
          <input className="input" placeholder="Search name or URL" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search gift boxes" />
        </label>
        <Select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive (hidden)</option>
        </Select>
        {loading ? <span className="spinner" aria-label="Loading" /> : null}
      </div>
      {error ? <div className="notice notice--error">{error}</div> : null}
      <div className="panel">
        {data ? (data.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Gift box</th><th>Price</th><th>Contains</th><th>Stock</th><th>Active</th><th /></tr></thead>
            <tbody>{data.map((g) => (
              <tr key={g.id}>
                <td><div className="cell-prod"><div className="thumb">{g.images[0] ? <img src={g.images[0].url} alt="" /> : null}</div>
                  <div><Link className="rowlink" href={`/admin/gift-boxes/${g.id}`}>{g.name}</Link>{g.isFeatured ? <span className="pill pill--dark" style={{ marginLeft: 8 }}>Home</span> : null}<div className="hint">/gift-boxes/{g.slug}</div></div></div></td>
                <td>{formatINR(g.price)}{g.compareAtPrice ? <div className="hint"><s>{formatINR(g.compareAtPrice)}</s></div> : null}</td>
                <td className="hint">{g.items.length} {g.items.length === 1 ? 'item' : 'items'}</td>
                <td>{g.stock > 0 ? g.stock : <span className="pill pill--bad">Sold out</span>}</td>
                <td><Switch checked={g.isActive} onChange={(v) => toggle(g, v)} /></td>
                <td className="num"><Link className="btn btn--ghost btn--sm" href={`/admin/gift-boxes/${g.id}`}>Edit</Link> <button className="icon-btn icon-btn--danger" onClick={() => remove(g)} aria-label={`Delete ${g.name}`}><Trash2 size={16} /></button></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <div className="empty-sm">{q || status ? 'No gift boxes match.' : 'No gift boxes yet. Add your first one.'}</div>) : <p className="muted">Loading…</p>}
      </div>
    </>
  );
}
