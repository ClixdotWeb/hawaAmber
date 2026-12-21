'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Search } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatINR } from '@/lib/format';
import { Switch, Notice, GalleryField } from '@/components/admin/ui';

const EMPTY = {
  name: '', slug: '', description: '', images: [], price: '', compareAtPrice: '', stock: 0,
  items: [], options: { box: [], ribbon: [], card: { enabled: false, label: 'Gift message card', price: 0 } },
  sortOrder: 0, isFeatured: false, isActive: true,
};

/** Choose what goes into the box: search products, pick a size, set the quantity. */
function ItemPicker({ items, onChange }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => api(`/api/admin/gift-boxes/picker?q=${encodeURIComponent(q)}`).then(setFound).catch(() => setFound([])), 200);
    return () => clearTimeout(t);
  }, [q]);
  const add = (p, v) => onChange([...items, { variantId: v.id, productId: p.id, productName: p.name, variantLabel: v.label, price: v.price, quantity: 1 }]);
  const setQty = (i, quantity) => onChange(items.map((x, n) => (n === i ? { ...x, quantity } : x)));
  return (
    <div className="stack">
      {items.length ? (
        <div className="adm-gift-items">
          {items.map((it, i) => (
            <div className="adm-gift-items__row" key={`${it.variantId}-${i}`}>
              <strong>{it.productName}</strong>
              <span className="muted">{it.variantLabel}{it.price ? ` · ${formatINR(it.price)}` : ''}</span>
              <input className="input" inputMode="numeric" value={it.quantity} aria-label={`Quantity of ${it.productName}`} onChange={(e) => setQty(i, e.target.value.replace(/\D/g, '').slice(0, 2))} />
              <button type="button" className="icon-btn icon-btn--danger" aria-label={`Remove ${it.productName}`} onClick={() => onChange(items.filter((_, n) => n !== i))}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      ) : <div className="empty-sm">No products in this box yet. Search below and add at least one.</div>}
      <label className="input-search"><Search size={16} /><input className="input" placeholder="Search products to add" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products to add" /></label>
      {found ? (
        <div className="stack stack--sm" style={{ maxHeight: 260, overflow: 'auto' }}>
          {found.map((p) => (
            <div key={p.id} className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              <span style={{ minWidth: 160, fontWeight: 600 }}>{p.name}</span>
              {p.variants.map((v) => <button type="button" key={v.id} className="btn btn--ghost btn--sm" onClick={() => add(p, v)}><Plus size={13} /> {v.label}</button>)}
            </div>
          ))}
          {!found.length ? <span className="hint">No products found.</span> : null}
        </div>
      ) : null}
    </div>
  );
}

/** A list of { label, price } rows (box types, ribbons). */
function ChoiceList({ title, hint, list, onChange }) {
  const set = (i, k, v) => onChange(list.map((c, n) => (n === i ? { ...c, [k]: v } : c)));
  return (
    <div className="field">
      <label>{title}</label>
      {list.map((c, i) => (
        <div className="adm-gift-opts" key={i}>
          <input className="input" placeholder="Name, e.g. Red velvet box" value={c.label} maxLength={40} onChange={(e) => set(i, 'label', e.target.value)} aria-label={`${title} name`} />
          <input className="input" inputMode="numeric" placeholder="Extra ₹" value={c.price} onChange={(e) => set(i, 'price', e.target.value.replace(/\D/g, ''))} aria-label={`${title} extra price`} />
          <button type="button" className="icon-btn icon-btn--danger" aria-label="Remove option" onClick={() => onChange(list.filter((_, n) => n !== i))}><Trash2 size={16} /></button>
        </div>
      ))}
      <div><button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange([...list, { label: '', price: 0 }])}><Plus size={14} /> Add option</button></div>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export default function GiftBoxForm({ giftBoxId }) {
  const router = useRouter();
  const [g, setG] = useState(giftBoxId ? null : EMPTY);
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(giftBoxId));

  const load = (d) => setG({ ...EMPTY, ...d, compareAtPrice: d.compareAtPrice ?? '', images: d.images.map((i) => ({ url: i.url, alt: i.alt || '' })) });
  useEffect(() => {
    if (giftBoxId) api(`/api/admin/gift-boxes/${giftBoxId}`).then(load).catch((e) => setMsg({ type: 'error', text: e.message }));
  }, [giftBoxId]);

  if (!g) return msg ? <Notice msg={msg} /> : <p className="muted">Loading…</p>;

  const set = (k) => (e) => {
    const v = e && e.target ? e.target.value : e;
    setG((x) => {
      const next = { ...x, [k]: v };
      if (k === 'name' && !slugTouched) next.slug = String(v).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      return next;
    });
  };
  const num = (k) => (e) => set(k)(e.target.value.replace(/\D/g, ''));
  const setOpt = (k) => (v) => setG((x) => ({ ...x, options: { ...x.options, [k]: v } }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const body = {
      ...g,
      price: g.price === '' ? '' : Number(g.price),
      compareAtPrice: g.compareAtPrice === '' ? null : Number(g.compareAtPrice),
      stock: Number(g.stock) || 0,
      sortOrder: Number(g.sortOrder) || 0,
      items: g.items.map((i) => ({ variantId: i.variantId, quantity: Number(i.quantity) || 0 })),
      options: {
        box: g.options.box.map((c) => ({ label: c.label, price: Number(c.price) || 0 })),
        ribbon: g.options.ribbon.map((c) => ({ label: c.label, price: Number(c.price) || 0 })),
        card: { ...g.options.card, price: Number(g.options.card.price) || 0 },
      },
    };
    try {
      if (giftBoxId) {
        load(await api(`/api/admin/gift-boxes/${giftBoxId}`, { method: 'PUT', body }));
        setMsg({ type: 'success', text: 'Saved. The storefront now shows these changes.' });
      } else {
        const d = await api('/api/admin/gift-boxes', { method: 'POST', body });
        router.replace(`/admin/gift-boxes/${d.id}?created=1`);
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const card = g.options.card;
  return (
    <form onSubmit={save}>
      <Notice msg={msg} />
      <div className="edit-layout">
        <div className="stack">
          <section className="panel">
            <div className="panel__title"><h2>Details</h2></div>
            <div className="grid-form">
              <div className="field span-12"><label htmlFor="gname">Name</label><input id="gname" className="input" value={g.name} onChange={set('name')} maxLength={120} required /></div>
              <div className="field span-12"><label htmlFor="gslug">URL</label>
                <div className="input-group"><span className="input-group__addon">/gift-boxes/</span><input id="gslug" className="input" value={g.slug} onChange={(e) => { setSlugTouched(true); set('slug')(e); }} /></div>
              </div>
              <div className="field span-12"><label htmlFor="gdesc">Description</label><textarea id="gdesc" className="textarea" rows={5} value={g.description} onChange={set('description')} /></div>
            </div>
          </section>

          <section className="panel">
            <div className="panel__title"><h2>Images</h2></div>
            <GalleryField images={g.images} onChange={(images) => setG((x) => ({ ...x, images }))} />
          </section>

          <section className="panel">
            <div className="panel__title"><h2>Price &amp; stock</h2></div>
            <div className="grid-form">
              <div className="field span-4"><label htmlFor="gprice">Price ₹</label><input id="gprice" className="input" inputMode="numeric" value={g.price} onChange={num('price')} required /></div>
              <div className="field span-4"><label htmlFor="gmrp">MRP ₹ (optional)</label><input id="gmrp" className="input" inputMode="numeric" value={g.compareAtPrice} onChange={num('compareAtPrice')} placeholder="Shown struck through" /></div>
              <div className="field span-4"><label htmlFor="gstock">Stock</label><input id="gstock" className="input" inputMode="numeric" value={g.stock} onChange={num('stock')} /></div>
            </div>
            <p className="hint" style={{ marginBottom: 0 }}>Orders reduce the gift box stock. At 0 the gift box shows as sold out.</p>
          </section>

          <section className="panel">
            <div className="panel__title"><h2>Included products</h2></div>
            <ItemPicker items={g.items} onChange={(items) => setG((x) => ({ ...x, items }))} />
          </section>

          <section className="panel">
            <div className="panel__title"><h2>Gift packaging (optional)</h2></div>
            <div className="stack">
              <ChoiceList title="Box type / colour" list={g.options.box} onChange={setOpt('box')} hint="Customers pick one. Leave empty to hide this choice." />
              <ChoiceList title="Ribbon" list={g.options.ribbon} onChange={setOpt('ribbon')} hint="Customers pick one. Leave empty to hide this choice." />
              <div className="field">
                <Switch checked={card.enabled} onChange={(v) => setOpt('card')({ ...card, enabled: v })} label="Offer a gift message card" />
                {card.enabled ? (
                  <div className="adm-gift-opts" style={{ marginTop: 8 }}>
                    <input className="input" value={card.label} maxLength={40} onChange={(e) => setOpt('card')({ ...card, label: e.target.value })} aria-label="Card name" />
                    <input className="input" inputMode="numeric" placeholder="Extra ₹" value={card.price} onChange={(e) => setOpt('card')({ ...card, price: e.target.value.replace(/\D/g, '') })} aria-label="Card extra price" />
                    <span />
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel__title"><h2>Display</h2></div>
            <div className="grid-form">
              <div className="field span-4"><label htmlFor="gorder">Display order</label><input id="gorder" className="input" inputMode="numeric" value={g.sortOrder} onChange={num('sortOrder')} /></div>
              <div className="span-8 stack stack--sm">
                <Switch checked={g.isFeatured} onChange={set('isFeatured')} label="Featured on the home page" />
                <Switch checked={g.isActive} onChange={set('isActive')} label="Active (visible in the store)" />
              </div>
            </div>
          </section>
        </div>
      </div>
      <div className="sticky-actions">
        <span className="sticky-actions__note">{giftBoxId ? 'Changes go live on the store when you save.' : 'The gift box goes live when you create it (if Active is on).'}</span>
        <Link className="btn btn--ghost" href="/admin/gift-boxes">Cancel</Link>
        <button className="btn btn--accent" disabled={saving}>{saving ? 'Saving…' : giftBoxId ? 'Save changes' : 'Create gift box'}</button>
      </div>
    </form>
  );
}
