'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, ArrowUp, ArrowDown, ExternalLink } from 'lucide-react';
import { api } from '@/lib/api-client';
import { PRODUCT_TYPES, GENDERS, isComboSize } from '@/lib/format';
import { GalleryField, Switch, Notice } from './ui';
import FormatPhotos from './FormatPhotos';
import Select from '@/components/admin/Select';

const PRESETS = {
  PERFUME: ['100 ml', '50 ml', '30 ml'],
  COMBO: ['20 ml'],
  ATTAR: ['12 ml Attar', '6 ml Attar'],
  CAR: ['12 ml Car Perfume'],
  GIFT: ['Gift box'],
  BODY_LOTION: ['12 ml', '6 ml', '3 ml'],
};
// SKU, ml and size type are not asked for: the SKU and ml come from the server, the type from the size's name
const TYPE_FOR = { PERFUME: 'SPRAY', BODY_LOTION: 'LOTION' };
const typeOf = (label, productType) => (/gift ?box/i.test(label) ? 'GIFT_BOX' : /attar/i.test(label) ? 'ATTAR' : /car perfume/i.test(label) ? 'CAR_PERFUME' : TYPE_FOR[productType] || 'STANDARD');
// admin wording only: one fragrance oil is sold as a spray, an attar and a car perfume (the store still says "Perfume")
const TYPE_NAME = { PERFUME: 'Fragrance — Perfume, Attar & Car perfume' };
const SHOWN_ON = { SPRAY: 'Perfumes', ATTAR: 'Attar', CAR_PERFUME: 'Car Perfume', LOTION: 'Body Lotion', GIFT_BOX: 'Gift' };
const blankVariant = (productType) => ({ key: Math.random().toString(36).slice(2), label: '', type: TYPE_FOR[productType] || 'STANDARD', sizeMl: '', sku: '', price: '', compareAtPrice: '', stock: 0, isActive: true });

const EMPTY = {
  name: '', slug: '', productType: 'PERFUME', gender: '', shortDescription: '', description: '',
  topNotes: '', heartNotes: '', baseNotes: '', details: '', isActive: true, isFeatured: false, isBestSeller: false,
  sortOrder: 0, categoryIds: [], images: [], variants: [],
};

export default function ProductForm({ productId }) {
  const router = useRouter();
  const [p, setP] = useState(productId ? null : EMPTY);
  const [cats, setCats] = useState([]);
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(productId));

  useEffect(() => {
    if (productId && new URLSearchParams(window.location.search).get('created')) setMsg({ type: 'success', text: 'Product created and saved. Check its stock below: a size with stock 0 shows as “Sold out”.' });
    api('/api/admin/categories').then(setCats).catch((e) => setMsg({ type: 'error', text: e.message }));
    if (!productId) return;
    api(`/api/admin/products/${productId}`).then((d) => {
      setP({
        ...EMPTY, ...d,
        images: d.images.map((i) => ({ url: i.url, alt: i.alt })),
        variants: d.variants.map((v) => ({ ...v, key: v.id, sizeMl: v.sizeMl ?? '', compareAtPrice: v.compareAtPrice ?? '', originalStock: v.stock })),
      });
    }).catch((e) => setMsg({ type: 'error', text: e.message }));
  }, [productId]);

  if (!p) return msg ? <Notice msg={msg} /> : <p className="muted">Loading product…</p>;

  // changing the product type also changes the type of the sizes not saved yet
  const setProductType = (e) => { const productType = e.target.value; setP((x) => ({ ...x, productType, variants: x.variants.map((v) => (v.id ? v : { ...v, type: typeOf(v.label, productType) })) })); };
  const setLabel = (i, label) => setP((x) => ({ ...x, variants: x.variants.map((row, n) => (n === i ? { ...row, label, type: typeOf(label, x.productType), sizeMl: '' } : row)) }));
  const set = (k) => (e) => {
    const v = e && e.target ? e.target.value : e;
    setP((x) => {
      const next = { ...x, [k]: v };
      if (k === 'name' && !slugTouched) next.slug = String(v).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      return next;
    });
  };
  const setVar = (i, k, v) => setP((x) => ({ ...x, variants: x.variants.map((row, n) => (n === i ? { ...row, [k]: v } : row)) }));
  const moveVar = (i, d) => setP((x) => { const vs = [...x.variants]; [vs[i], vs[i + d]] = [vs[i + d], vs[i]]; return { ...x, variants: vs }; });
  const addPreset = (preset) => setP((x) => {
    const have = new Set(x.variants.map((v) => v.label.toLowerCase()));
    const add = PRESETS[preset].filter((l) => !have.has(l.toLowerCase())).map((label) => ({ ...blankVariant(), label, type: typeOf(label, x.productType) }));
    return { ...x, variants: [...x.variants, ...add] };
  });
  const toggleCat = (id) => setP((x) => ({ ...x, categoryIds: x.categoryIds.includes(id) ? x.categoryIds.filter((c) => c !== id) : [...x.categoryIds, id] }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const body = {
      ...p,
      sortOrder: Number(p.sortOrder) || 0,
      variants: p.variants.map((v) => ({
        id: v.id, label: v.label, type: v.type, sku: v.sku, // empty: the server picks a free one
        sizeMl: v.sizeMl === '' ? null : Number(v.sizeMl), price: v.price === '' ? '' : Number(v.price),
        compareAtPrice: v.compareAtPrice === '' ? null : Number(v.compareAtPrice), stock: Number(v.stock) || 0,
        originalStock: v.originalStock, isActive: v.isActive,
      })),
    };
    try {
      if (productId) {
        const d = await api(`/api/admin/products/${productId}`, { method: 'PUT', body });
        setP((x) => ({ ...x, ...d, images: d.images.map((i) => ({ url: i.url, alt: i.alt })), variants: d.variants.map((v) => ({ ...v, key: v.id, sizeMl: v.sizeMl ?? '', compareAtPrice: v.compareAtPrice ?? '', originalStock: v.stock })) }));
        setMsg({ type: 'success', text: 'Saved. The storefront now shows these changes.' });
      } else {
        const d = await api('/api/admin/products', { method: 'POST', body });
        router.replace(`/admin/products/${d.id}?created=1`);
        window.scrollTo({ top: 0 });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
      window.scrollTo({ top: 0, behavior: 'smooth' }); // the message is at the top of the form
    } finally {
      setSaving(false);
    }
  };

  // The product line and the Attar / Car Perfume pages follow from the product type and sizes, so only the fragrance
  // family and extra pages are ticked by hand. A perfume reaches the Combo through its 20 ml size, so it is not offered there.
  const ownLine = { PERFUME: 'perfume', BODY_LOTION: 'body-lotion', BAKHOOR: 'bakhoor', BAKHOOR_BURNER: 'bakhoor-burner', GIFT: 'gift', COMBO: 'combo' }[p.productType];
  const extraPages = cats.filter((c) => (p.productType === 'PERFUME' ? ['gift'] : ['gift', 'combo']).includes(c.slug) && c.slug !== ownLine);
  const groups = [['Fragrance family', cats.filter((c) => c.kind === 'family')], ['Also show in', extraPages]];

  return (
    <form onSubmit={save}>
      <Notice msg={msg} />
      <div className="edit-layout">
        <div className="stack">
          <section className="panel">
            <div className="panel__title"><h2>Details</h2></div>
            <div className="grid-form">
              <div className="field span-8"><label htmlFor="pname">Product name</label><input id="pname" className="input" value={p.name} onChange={set('name')} required /></div>
              <div className="field span-4"><label htmlFor="ptype">Product type</label>
                <Select id="ptype" className="select" value={p.productType} onChange={setProductType}>{Object.entries(PRODUCT_TYPES).map(([k, l]) => <option key={k} value={k}>{TYPE_NAME[k] || l}</option>)}</Select>
              </div>
              <div className="field span-12"><label htmlFor="pslug">URL</label>
                <div className="input-group"><span className="input-group__addon">/product/</span><input id="pslug" className="input" value={p.slug} onChange={(e) => { setSlugTouched(true); set('slug')(e); }} /></div>
              </div>
              <div className="field span-12"><label htmlFor="pshort">Short description</label><input id="pshort" className="input" value={p.shortDescription} onChange={set('shortDescription')} maxLength={300} placeholder="One line shown under the product name" /></div>
              <div className="field span-12"><label htmlFor="pdesc">Description</label><textarea id="pdesc" className="textarea" rows={6} value={p.description} onChange={set('description')} /></div>
            </div>
          </section>

          <section className="panel">
            <div className="panel__title"><h2>Images</h2></div>
            {p.productType === 'PERFUME'
              ? <FormatPhotos name={p.name} images={p.images} variants={p.variants} onChange={(images) => setP((x) => ({ ...x, images }))} />
              : <GalleryField images={p.images} onChange={(images) => setP((x) => ({ ...x, images }))} />}
          </section>

        </div>

        <div className="stack edit-layout__side">
          <section className="panel stack">
            <div className="panel__title" style={{ marginBottom: 0 }}><h2>Visibility</h2>{productId && p.slug ? <Link className="btn btn--ghost btn--sm" href={`/product/${p.slug}`} target="_blank"><ExternalLink size={13} /> View</Link> : null}</div>
            <Switch checked={p.isActive} onChange={set('isActive')} label="Active (visible in store)" />
            <Switch checked={p.isFeatured} onChange={set('isFeatured')} label="Featured on homepage" />
            <Switch checked={p.isBestSeller} onChange={set('isBestSeller')} label="Best seller" />
            <div className="field"><label htmlFor="sort">Sort order</label><input id="sort" className="input" inputMode="numeric" value={p.sortOrder} onChange={(e) => set('sortOrder')(e.target.value.replace(/\D/g, ''))} /><span className="hint">Lower numbers appear first in the shop.</span></div>
          </section>
          <section className="panel stack">
            <div className="panel__title" style={{ marginBottom: 0 }}><h2>Gender</h2></div>
            <Select className="select" value={p.gender} onChange={set('gender')} aria-label="Gender">
              <option value="">Not assigned</option>
              {Object.entries(GENDERS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </Select>
          </section>
          <section className="panel stack">
            <div className="panel__title" style={{ marginBottom: 0 }}><h2>Categories</h2><Link className="hint" href="/admin/categories">Manage</Link></div>
            {groups.map(([title, list]) => {
              if (!list.length) return null;
              return (
                <div key={title} className="side-group">
                  <span className="label">{title}</span>
                  {list.map((c) => (
                    <label key={c.id} className="check">
                      <input type="checkbox" checked={p.categoryIds.includes(c.id)} onChange={() => toggleCat(c.id)} />
                      <span>{c.name}{!c.isVisible ? <span className="hint"> (hidden)</span> : null}</span>
                    </label>
                  ))}
                  {title === 'Also show in' ? <p className="hint" style={{ margin: '8px 0 0' }}>The product is already on its own page and, by its sizes, on the Attar, Car Perfume and Combo pages. Tick to show it on another page too.</p> : null}
                </div>
              );
            })}
          </section>
        </div>
      </div>
      <div className="stack" style={{ marginTop: 16 }}>
      <section className="panel">
        <div className="panel__title">
          <h2>Sizes, prices &amp; stock</h2>
          <div className="row">
            {p.productType === 'PERFUME' ? (
              <>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => addPreset('PERFUME')}>+ Perfume sizes</button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => addPreset('ATTAR')}>+ Attar sizes</button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => addPreset('CAR')}>+ Car perfume</button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => addPreset('COMBO')}>+ Combo (20 ml)</button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => addPreset('GIFT')}>+ Gift box</button>
              </>
            ) : null}
            {p.productType === 'BODY_LOTION' ? <button type="button" className="btn btn--ghost btn--sm" onClick={() => addPreset('BODY_LOTION')}>+ Lotion sizes</button> : null}
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setP((x) => ({ ...x, variants: [...x.variants, blankVariant(x.productType)] }))}><Plus size={13} /> Custom size</button>
          </div>
        </div>
        {p.variants.length ? (
          <div className="tbl-wrap">
            <table className="tbl var-table">
              <thead><tr><th>Size</th><th className="col-page">Shown on</th><th className="num col-num">Price ₹</th><th className="num col-num">Original ₹</th><th className="num col-num">Stock</th><th className="center col-on">Active</th><th className="actions col-act"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {p.variants.map((v, i) => (
                  <tr key={v.key}>
                    <td>
                      <input className="input" value={v.label} onChange={(e) => setLabel(i, e.target.value)} placeholder="e.g. 50 ml, 6 ml Attar, Pack of 4" aria-label="Size" required />
                    </td>
                    <td className="var-table__page">{p.productType === 'PERFUME' && isComboSize(v) ? 'Combo' : SHOWN_ON[v.type] || PRODUCT_TYPES[p.productType]}</td>
                    <td><input className="input stock-input" inputMode="numeric" value={v.price} onChange={(e) => setVar(i, 'price', e.target.value.replace(/\D/g, ''))} aria-label="Price" required /></td>
                    <td><input className="input stock-input" inputMode="numeric" value={v.compareAtPrice} onChange={(e) => setVar(i, 'compareAtPrice', e.target.value.replace(/\D/g, ''))} placeholder="—" aria-label="Original price (optional)" /></td>
                    <td><input className={`input stock-input${v.originalStock !== undefined && Number(v.stock) !== v.originalStock ? ' is-dirty' : ''}`} inputMode="numeric" value={v.stock} onChange={(e) => setVar(i, 'stock', e.target.value.replace(/\D/g, ''))} aria-label="Stock" /></td>
                    <td className="center"><Switch checked={v.isActive} onChange={(val) => setVar(i, 'isActive', val)} /></td>
                    <td className="actions">
                      <button type="button" className="icon-btn" onClick={() => moveVar(i, -1)} disabled={i === 0} aria-label="Move up"><ArrowUp size={14} /></button>
                      <button type="button" className="icon-btn" onClick={() => moveVar(i, 1)} disabled={i === p.variants.length - 1} aria-label="Move down"><ArrowDown size={14} /></button>
                      <button type="button" className="icon-btn icon-btn--danger" onClick={() => setP((x) => ({ ...x, variants: x.variants.filter((_, n) => n !== i) }))} aria-label="Remove variant" data-danger><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="empty-sm">Add at least one size with a price. For attar, write “Attar” in the size, e.g. “6 ml Attar”.</div>}
        <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>“Original ₹” is optional — when higher than the price it is shown struck through. Stock is tracked per variant; orders reduce it automatically.</p>
      </section>

      {p.productType === 'PERFUME' || p.topNotes || p.heartNotes || p.baseNotes ? (
        <section className="panel">
          <div className="panel__title"><h2>Fragrance notes (optional)</h2></div>
          <div className="grid-form">
            <div className="field span-4"><label htmlFor="tn">Top notes</label><input id="tn" className="input" value={p.topNotes} onChange={set('topNotes')} /></div>
            <div className="field span-4"><label htmlFor="hn">Heart notes</label><input id="hn" className="input" value={p.heartNotes} onChange={set('heartNotes')} /></div>
            <div className="field span-4"><label htmlFor="bn">Base notes</label><input id="bn" className="input" value={p.baseNotes} onChange={set('baseNotes')} /></div>
          </div>
        </section>
      ) : null}

      <section className="panel">
        <div className="panel__title"><h2>Additional information (optional)</h2></div>
        <textarea className="textarea" rows={4} value={p.details} onChange={set('details')} aria-label="Additional information" placeholder="Usage, ingredients, care instructions…" />
      </section>
      </div>
      <div className="sticky-actions">
        <span className="sticky-actions__note">{productId ? 'Changes go live on the store when you save.' : 'The product goes live when you create it (if Active is on).'}</span>
        <Link className="btn btn--ghost" href="/admin/products">Cancel</Link>
        <button className="btn btn--accent" disabled={saving}>{saving ? 'Saving…' : productId ? 'Save changes' : 'Create product'}</button>
      </div>
    </form>
  );
}
