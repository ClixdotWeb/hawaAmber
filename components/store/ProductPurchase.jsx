'use client';

import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { formatINR, VARIANT_TYPES } from '@/lib/format';
import WishlistButton from './WishlistButton';

const LOW_STOCK = 5;

export default function ProductPurchase({ product, initialVariantId }) {
  const { add, setOpen } = useCart();
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState(initialVariantId);
  const [qty, setQty] = useState(1);
  const v = product.variants.find((x) => x.id === selectedId) || product.variants[0];
  const maxQty = Math.max(0, Math.min(20, v.stock));
  const available = v.stock > 0;

  useEffect(() => { setQty((q) => Math.max(1, Math.min(q, maxQty || 1))); }, [maxQty]);
  useEffect(() => {
    document.body.classList.add('has-sticky-buy');
    return () => document.body.classList.remove('has-sticky-buy');
  }, []);

  // group options by variant type (Perfume Spray / Attar / Car Perfume …), keeping catalogue order
  const groups = useMemo(() => {
    const out = [];
    for (const x of product.variants) {
      let g = out.find((o) => o.type === x.type);
      if (!g) out.push((g = { type: x.type, items: [] }));
      g.items.push(x);
    }
    return out;
  }, [product.variants]);

  const choose = (id) => {
    setSelectedId(id);
    const picked = product.variants.find((x) => x.id === id);
    if (picked) window.dispatchEvent(new CustomEvent('hawa:variant', { detail: { label: picked.label } }));
    const url = new URL(window.location.href);
    url.searchParams.set('variant', id);
    if (!product.format) url.searchParams.delete('format'); // the Attar / Car Perfume view keeps its format
    window.history.replaceState(null, '', url);
  };

  const addToBag = () => {
    if (!available) return;
    add(v.id, qty, { productName: product.name, variantLabel: v.label, image: product.image, slug: product.slug });
    toast(`${product.name} (${v.label}) added to your bag`, { action: { onClick: () => setOpen(true), label: 'View bag' } });
  };

  const stockLine = !available
    ? <span className="stock stock--out">Out of stock</span>
    : v.stock <= LOW_STOCK
      ? <span className="stock stock--low">Only {v.stock} left</span>
      : <span className="stock">In stock</span>;

  const single = product.variants.length === 1;

  return (
    <>
      <div className="pdp__price" aria-live="polite">
        <span>{formatINR(v.price)}</span>
        {v.compareAtPrice && v.compareAtPrice > v.price ? <s>{formatINR(v.compareAtPrice)}</s> : null}
      </div>

      {!single ? groups.map((g) => (
        <div className="vgroup" key={g.type} role="radiogroup" aria-label={VARIANT_TYPES[g.type] || 'Size'}>
          <div className="vgroup__label"><span>{groups.length > 1 ? VARIANT_TYPES[g.type] : 'Size'}</span>{g.items.some((x) => x.id === v.id) ? <span>{v.label}</span> : null}</div>
          <div className="vgroup__opts">
            {g.items.map((x) => (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={x.id === v.id}
                className={`vopt${x.stock <= 0 ? ' vopt--oos' : ''}`}
                onClick={() => choose(x.id)}
                aria-label={`${x.label}, ${formatINR(x.price)}${x.stock <= 0 ? ', out of stock' : ''}`}
              >
                <span className="vopt__label">{x.label.replace(/ (Attar|Car Perfume)$/i, '')}</span>
                <span className="vopt__price">{formatINR(x.price)}</span>
              </button>
            ))}
          </div>
        </div>
      )) : null}

      <div className="row row--between">{stockLine}{v.sku ? <span className="muted small">SKU {v.sku}</span> : null}</div>

      <div className="buy-row">
        <div className="qty" aria-label="Quantity">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={!available || qty <= 1} aria-label="Decrease quantity"><Minus size={15} /></button>
          <output aria-live="polite">{available ? qty : 0}</output>
          <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={!available || qty >= maxQty} aria-label="Increase quantity"><Plus size={15} /></button>
        </div>
        <button type="button" className="btn" onClick={addToBag} disabled={!available}>{available ? `Add to bag — ${formatINR(v.price * qty)}` : 'Out of stock'}</button>
        <WishlistButton productId={product.id} name={product.name} className="icon-btn" />
      </div>

      <div className="sticky-buy">
        <div className="sticky-buy__info">
          <div className="sticky-buy__name">{product.name}</div>
          <div className="small muted">{v.label} · {formatINR(v.price)}</div>
        </div>
        <button type="button" className="btn" onClick={addToBag} disabled={!available}>{available ? 'Add to bag' : 'Sold out'}</button>
      </div>
    </>
  );
}
