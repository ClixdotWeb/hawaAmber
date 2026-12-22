'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trash2, Plus, Search, LayoutGrid, List, Star, Flame, Pencil, Upload } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatINR, PRODUCT_TYPES, GENDERS } from '@/lib/format';
import { PageHead, Switch, Pager, useList, Notice } from '@/components/admin/ui';
import ProductImage from '@/components/store/ProductImage';
import Select from '@/components/admin/Select';

const VIEW_KEY = 'hawa-admin-products-view';
const priceRange = (p) => (p.minPrice === p.maxPrice ? formatINR(p.minPrice) : `${formatINR(p.minPrice)} – ${formatINR(p.maxPrice)}`);

function StockTag({ p }) {
  if (p.totalStock === 0) return <span className="pcard-a__tag pcard-a__tag--out">Sold out</span>;
  if (p.outOfStock) return <span className="pcard-a__tag pcard-a__tag--low" title={`${p.outOfStock} size${p.outOfStock === 1 ? ' is' : 's are'} sold out`}>{p.totalStock} Stock</span>;
  return <span className="pcard-a__tag">{p.totalStock} Stock</span>;
}

export default function AdminProducts() {
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState(null);
  const [view, setView] = useState('grid');
  const { data, error, loading, reload, setData } = useList('/api/admin/products', { q, type, status, page });

  const [typeCounts, setTypeCounts] = useState({});
  useEffect(() => {
    // one small request per type for the tab counts
    Promise.all(['', ...Object.keys(PRODUCT_TYPES)].map((t) => api(`/api/admin/products${t ? `?type=${t}` : ''}`).then((r) => [t, r.total]).catch(() => [t, null])))
      .then((pairs) => setTypeCounts(Object.fromEntries(pairs)));
  }, []);
  useEffect(() => {
    try { const v = localStorage.getItem(VIEW_KEY); if (v === 'grid' || v === 'list') setView(v); } catch { /* storage unavailable */ }
  }, []);
  const changeView = (v) => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* storage unavailable */ } };

  const patch = async (p, field, value) => {
    setData((d) => ({ ...d, items: d.items.map((x) => (x.id === p.id ? { ...x, [field]: value } : x)) }));
    try {
      await api(`/api/admin/products/${p.id}`, { method: 'PATCH', body: { [field]: value } });
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
      reload();
    }
  };
  const remove = async (p) => {
    if (!window.confirm(`Delete “${p.name}” permanently? Past orders keep their own copy of the item details. To hide it instead, switch it off.`)) return;
    try {
      await api(`/api/admin/products/${p.id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: `${p.name} deleted.` });
      reload();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };
  const reset = (fn) => (e) => { fn(e.target.value); setPage(1); };

  return (
    <>
      <PageHead title="Products" sub={data ? `${data.total} products in your catalogue` : 'Manage your catalogue'}>
        <Link className="btn btn--ghost" href="/admin/products/import"><Upload size={16} /> Import</Link>
        <Link className="btn" href="/admin/products/new"><Plus size={16} /> Add product</Link>
      </PageHead>
      <Notice msg={msg} />

      <div className="tabs-adm" role="group" aria-label="Filter by type">
        {['', ...Object.keys(PRODUCT_TYPES)].filter((t) => !t || typeCounts[t]).map((t) => (
          <button key={t || 'all'} aria-pressed={type === t} onClick={() => { setType(t); setPage(1); }}>
            {t ? PRODUCT_TYPES[t] : 'All products'}<span className="n">{typeCounts[t] ?? '–'}</span>
          </button>
        ))}
      </div>
      <div className="toolbar">
        <label className="input-search">
          <Search size={16} />
          <input className="input" placeholder="Search name or SKU" value={q} onChange={reset(setQ)} aria-label="Search products" />
        </label>
        <Select className="select" value={status} onChange={reset(setStatus)} aria-label="Status">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive (hidden)</option>
          <option value="featured">Featured</option>
          <option value="bestseller">Best sellers</option>
          <option value="outofstock">Has out-of-stock sizes</option>
          <option value="noimage">Missing images</option>
        </Select>
        {loading ? <span className="spinner" aria-label="Loading" /> : null}
        <div className="toolbar__end">
          <div className="seg" role="group" aria-label="View">
            <button aria-pressed={view === 'grid'} onClick={() => changeView('grid')} aria-label="Card view" title="Card view"><LayoutGrid size={16} /></button>
            <button aria-pressed={view === 'list'} onClick={() => changeView('list')} aria-label="Table view" title="Table view"><List size={16} /></button>
          </div>
        </div>
      </div>
      {error ? <div className="notice notice--error">{error}</div> : null}

      {data ? (
        !data.items.length ? <div className="panel empty-sm">No products match.</div>
        : view === 'grid' ? (
          <div className="pgrid">
            {data.items.map((p) => (
              <article key={p.id} className={`pcard-a${p.isActive ? '' : ' is-off'}`}>
                <div className="pcard-a__media">
                  <Link href={`/admin/products/${p.id}`} aria-label={`Edit ${p.name}`}><ProductImage src={p.image} name={p.name} sizes="260px" /></Link>
                  <StockTag p={p} />
                  <div className="pcard-a__flags">
                    <button className="pcard-a__flag" aria-pressed={p.isFeatured} onClick={() => patch(p, 'isFeatured', !p.isFeatured)} aria-label="Featured on homepage" title={p.isFeatured ? 'Featured on homepage (click to remove)' : 'Feature on homepage'}><Star size={15} fill={p.isFeatured ? 'currentColor' : 'none'} /></button>
                    <button className="pcard-a__flag" aria-pressed={p.isBestSeller} onClick={() => patch(p, 'isBestSeller', !p.isBestSeller)} aria-label="Best seller" title={p.isBestSeller ? 'Best seller (click to remove)' : 'Mark as best seller'}><Flame size={15} fill={p.isBestSeller ? 'currentColor' : 'none'} /></button>
                  </div>
                </div>
                <div className="pcard-a__body">
                  <Link className="pcard-a__name" href={`/admin/products/${p.id}`}>{p.name}</Link>
                  <span className="pcard-a__meta">{PRODUCT_TYPES[p.productType]} · {p.variantCount} size{p.variantCount === 1 ? '' : 's'}{GENDERS[p.gender] ? ` · ${GENDERS[p.gender]}` : ''}{p.categories?.length ? ` — ${p.categories.join(', ')}` : ''}</span>
                  <div className="pcard-a__row">
                    <span className="pcard-a__price">{priceRange(p)}</span>
                    <Switch checked={p.isActive} onChange={(v) => patch(p, 'isActive', v)} label={<span className="sr-only">{p.isActive ? 'Live in store' : 'Hidden from store'}</span>} />
                  </div>
                </div>
                <div className="pcard-a__foot">
                  <Link className="btn btn--ghost btn--sm" href={`/admin/products/${p.id}`}><Pencil size={14} /> Edit product</Link>
                  <button className="icon-btn icon-btn--danger" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}><Trash2 size={15} /></button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="panel">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Product</th><th>Type</th><th className="num">Price</th><th>Stock</th><th className="center">Active</th><th className="center">Featured</th><th className="center">Best seller</th><th className="actions"><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {data.items.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="cell-prod">
                          <div className="thumb"><ProductImage src={p.image} name="" sizes="44px" /></div>
                          <div>
                            <Link className="rowlink" href={`/admin/products/${p.id}`}>{p.name}</Link>
                            <div className="hint">{[p.categories.join(', '), GENDERS[p.gender]].filter(Boolean).join(' · ') || '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td>{PRODUCT_TYPES[p.productType]}<div className="hint">{p.variantCount} size{p.variantCount === 1 ? '' : 's'}</div></td>
                      <td className="num">{priceRange(p)}</td>
                      <td>
                        {p.totalStock === 0 ? <span className="pill pill--red">Out of stock</span>
                          : p.outOfStock ? <span className="pill pill--amber">{p.totalStock} in stock</span>
                          : <span className="pill pill--green">{p.totalStock} in stock</span>}
                        {p.outOfStock && p.totalStock > 0 ? <div className="hint">{p.outOfStock} size{p.outOfStock === 1 ? '' : 's'} sold out</div> : null}
                      </td>
                      <td className="center"><Switch checked={p.isActive} onChange={(v) => patch(p, 'isActive', v)} label={<span className="sr-only">Active</span>} /></td>
                      <td className="center"><Switch checked={p.isFeatured} onChange={(v) => patch(p, 'isFeatured', v)} label={<span className="sr-only">Featured</span>} /></td>
                      <td className="center"><Switch checked={p.isBestSeller} onChange={(v) => patch(p, 'isBestSeller', v)} label={<span className="sr-only">Best seller</span>} /></td>
                      <td className="actions">
                        <Link className="btn btn--ghost btn--sm" href={`/admin/products/${p.id}`}>Edit</Link>
                        <button className="icon-btn icon-btn--danger" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}><Trash2 size={15} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : null}
      {data ? <Pager page={data.page} pages={data.pages} onPage={setPage} /> : null}
    </>
  );
}
