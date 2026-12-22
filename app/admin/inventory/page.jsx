'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api-client';
import { formatINR, PRODUCT_TYPES, VARIANT_TYPES } from '@/lib/format';
import { PageHead, Pager, useList, Notice } from '@/components/admin/ui';
import Select from '@/components/admin/Select';

function Inventory() {
  const sp = useSearchParams();
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [filter, setFilter] = useState(sp.get('filter') || '');
  const [page, setPage] = useState(1);
  const [edits, setEdits] = useState({});
  const [bulk, setBulk] = useState('');
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);
  const { data, error, loading, reload } = useList('/api/admin/inventory', { q, type, filter, page });

  const dirty = Object.entries(edits).filter(([id, v]) => {
    const row = data?.items.find((x) => x.id === id);
    return row && v !== '' && Number(v) !== row.stock;
  });

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const updates = dirty.map(([variantId, v]) => ({ variantId, stock: Number(v), expected: data.items.find((x) => x.id === variantId).stock }));
      const r = await api('/api/admin/inventory', { method: 'PATCH', body: { updates } });
      setMsg({ type: 'success', text: `Stock saved for ${r.updated.length} variant${r.updated.length === 1 ? '' : 's'}.` });
      setEdits({});
      reload();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally {
      setSaving(false);
    }
  };
  const adjust = async (row, delta) => {
    try {
      await api('/api/admin/inventory', { method: 'PATCH', body: { updates: [{ variantId: row.id, adjust: delta }] } });
      reload();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };
  const applyBulk = () => {
    const n = bulk.replace(/\D/g, '');
    if (n === '' || !data) return;
    setEdits((x) => ({ ...x, ...Object.fromEntries(data.items.map((r) => [r.id, n])) }));
  };
  const reset = (fn) => (e) => { fn(e.target.value); setPage(1); setEdits({}); };

  return (
    <>
      <PageHead title="Inventory" sub="Stock is tracked per size / variant. Orders reduce it automatically; cancellations restore it.">
        <button className="btn" onClick={save} disabled={!dirty.length || saving}>{saving ? 'Saving…' : `Save ${dirty.length || ''} change${dirty.length === 1 ? '' : 's'}`}</button>
      </PageHead>
      <Notice msg={msg} />
      <div className="panel">
        <div className="toolbar">
          <input className="input" placeholder="Search product, size or SKU" value={q} onChange={reset(setQ)} aria-label="Search" />
          <Select className="select" value={type} onChange={reset(setType)} aria-label="Product type"><option value="">All types</option>{Object.entries(PRODUCT_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
          <Select className="select" value={filter} onChange={reset(setFilter)} aria-label="Stock filter"><option value="">All stock levels</option><option value="out">Out of stock</option><option value="low">Low stock (≤ 5)</option></Select>
          <span className="row" style={{ gap: 6 }}>
            <input className="input stock-input" style={{ minWidth: 0 }} placeholder="Qty" inputMode="numeric" value={bulk} onChange={(e) => setBulk(e.target.value)} aria-label="Set all shown to" />
            <button className="btn btn--ghost btn--sm" type="button" onClick={applyBulk} title="Fill every row on this page with this quantity (review, then Save)">Fill page</button>
          </span>
          {loading ? <span className="spinner" aria-label="Loading" /> : null}
        </div>
        {error ? <div className="notice notice--error">{error}</div> : null}
        {data ? (
          data.items.length ? (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Product</th><th>Variant</th><th>SKU</th><th className="num">Price</th><th className="num">Stock</th><th>Adjust</th></tr></thead>
                <tbody>
                  {data.items.map((r) => {
                    const val = edits[r.id] ?? String(r.stock);
                    const isDirty = edits[r.id] !== undefined && Number(edits[r.id]) !== r.stock;
                    return (
                      <tr key={r.id}>
                        <td><Link className="rowlink" href={`/admin/products/${r.productId}`}>{r.productName}</Link>{!r.productActive ? <span className="pill" style={{ marginLeft: 6 }}>hidden</span> : null}</td>
                        <td>{r.label}<div className="hint">{VARIANT_TYPES[r.type]}{!r.isActive ? ' · inactive' : ''}</div></td>
                        <td className="hint">{r.sku}</td>
                        <td className="num">{formatINR(r.price)}</td>
                        <td className="num">
                          <input className={`input stock-input${isDirty ? ' is-dirty' : ''}`} inputMode="numeric" value={val} onChange={(e) => setEdits((x) => ({ ...x, [r.id]: e.target.value.replace(/\D/g, '') }))} aria-label={`Stock for ${r.productName} ${r.label}`} />
                          {r.stock <= 0 ? <div><span className="pill pill--red">Out of stock</span></div> : r.stock <= 5 ? <div><span className="pill pill--amber">Low</span></div> : null}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <button className="btn btn--ghost btn--sm" onClick={() => adjust(r, -1)} disabled={r.stock <= 0 || isDirty}>−1</button>{' '}
                          <button className="btn btn--ghost btn--sm" onClick={() => adjust(r, 1)} disabled={isDirty}>+1</button>{' '}
                          <button className="btn btn--ghost btn--sm" onClick={() => adjust(r, 10)} disabled={isDirty}>+10</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <div className="empty-sm">No variants match.</div>
        ) : null}
        {data ? <Pager page={data.page} pages={data.pages} onPage={(n) => { setPage(n); setEdits({}); }} /> : null}
      </div>
    </>
  );
}

export default function InventoryPage() {
  return <Suspense><Inventory /></Suspense>;
}
