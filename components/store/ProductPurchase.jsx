'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Minus, Plus, Truck } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { formatINR, min20mlText, pack20, VARIANT_TYPES } from '@/lib/format';
import { pushRecent } from '@/lib/recent';
import { waLink } from '@/lib/whatsapp';
import WishlistButton from './WishlistButton';
import PincodeCheck from './PincodeCheck';
import { WhatsAppIcon } from './WhatsAppFab';

const LOW_STOCK = 5;

// perks: { cod, flatRate, daysMin, daysMax } from the admin settings; whatsapp: store number (digits)
export default function ProductPurchase({ product, initialVariantId, initialQty = 1, perks = {}, whatsapp = '' }) {
  const router = useRouter();
  const { add, setOpen, quote } = useCart();
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState(initialVariantId);
  // ?qty= from the product card's quantity stepper
  const [qty, setQty] = useState(() => Math.max(1, Math.min(20, Math.floor(Number(initialQty)) || 1)));
  const v = product.variants.find((x) => x.id === selectedId) || product.variants[0];
  const maxQty = Math.max(0, Math.min(20, v.stock));
  const available = v.stock > 0;

  useEffect(() => { setQty((q) => Math.max(1, Math.min(q, maxQty || 1))); }, [maxQty]);
  const [origin, setOrigin] = useState('');
  useEffect(() => { pushRecent(product.id); setOrigin(window.location.origin); }, [product.id]);
  useEffect(() => {
    document.body.classList.add('has-sticky-buy');
    return () => document.body.classList.remove('has-sticky-buy');
  }, []);

  // group options by variant type (Perfume Spray / Attar / Car Perfume …), keeping catalogue order.
  // The 20 ml perfume is sold as the Combo (any 4), so it gets its own group instead of sitting with the sprays.
  const groups = useMemo(() => {
    const out = [];
    for (const x of product.variants) {
      const type = x.is20ml ? 'COMBO_20' : x.type;
      let g = out.find((o) => o.type === type);
      if (!g) out.push((g = { type, label: x.is20ml ? 'Combo · 20 ml' : VARIANT_TYPES[x.type], items: [] }));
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

  // Buy now: add this size and go straight to checkout
  // 20 ml perfumes are sold in sets: how many are already in the bag (from the server's quote)
  const set20 = Number(perks.min20ml) || 0;
  const have20 = (quote?.lines || []).filter((l) => l.is20ml && !l.unavailable).reduce((s, l) => s + l.quantity, 0);
  const pack = pack20(have20, set20);
  const buyNow = () => {
    if (!available) return;
    add(v.id, qty, { productName: product.name, variantLabel: v.label, image: product.image, slug: product.slug });
    // Buy now must not skip the 20 ml set rule: when the bag would not be in full sets, open the bag, which says what to add
    if (v.is20ml && pack20(have20 + qty, set20).remaining) { setOpen(true); return; }
    router.push('/checkout');
  };

  const askLink = whatsapp ? waLink(whatsapp, `Hi HAWA AMBER, I'm interested in ${product.name} (${v.label}). ${origin}/product/${product.slug}`) : '';
  // one flat shipping charge on every order (from the admin setting), shown before the customer even opens the bag
  const shipLine = Number(perks.flatRate) > 0 ? `Shipping: ${formatINR(perks.flatRate)} flat per order` : '';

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
        <div className="vgroup" key={g.type} role="radiogroup" aria-label={g.label || 'Size'}>
          <div className="vgroup__label"><span>{groups.length > 1 ? g.label : 'Size'}</span>{g.items.some((x) => x.id === v.id) ? <span>{v.label}</span> : null}</div>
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

      {set20 > 1 && v.is20ml ? (
        <p className="pdp__perk pdp__perk--set" role="note">
          {min20mlText(set20)}
          {have20 > 0 ? <> You have {pack.inSet} of {set20} selected{pack.remaining ? ` — add ${pack.remaining} more to complete the set` : ' — set complete'}.</> : null}
        </p>
      ) : null}

      <div className="buy-row">
        <div className="qty" aria-label="Quantity">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={!available || qty <= 1} aria-label="Decrease quantity"><Minus size={15} /></button>
          <output aria-live="polite">{available ? qty : 0}</output>
          <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={!available || qty >= maxQty} aria-label="Increase quantity"><Plus size={15} /></button>
        </div>
        <button type="button" className="btn" onClick={addToBag} disabled={!available}>{available ? `Add to bag — ${formatINR(v.price * qty)}` : 'Out of stock'}</button>
        <WishlistButton productId={product.id} name={product.name} className="icon-btn" />
      </div>
      {available ? (
        <button type="button" className="btn btn--ghost btn--block buy-now" onClick={buyNow}>
          Buy now
        </button>
      ) : null}

      {shipLine ? <p className="pdp__perk"><Truck size={15} strokeWidth={1.5} aria-hidden /> {shipLine}</p> : null}
      <PincodeCheck cod={Boolean(perks.cod)} daysMin={Number(perks.daysMin) || 0} daysMax={Number(perks.daysMax) || 0} />
      {askLink ? (
        <a className="pdp__ask" href={askLink} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon size={16} /> Questions? Ask us on WhatsApp
        </a>
      ) : null}

      <div className="sticky-buy">
        <div className="sticky-buy__info">
          <div className="sticky-buy__name">{product.name}</div>
          <div className="small muted">{v.label} · {formatINR(v.price)}</div>
        </div>
        <div className="sticky-buy__btns">
          {available ? <button type="button" className="btn btn--ghost" onClick={buyNow}>Buy now</button> : null}
          <button type="button" className="btn" onClick={addToBag} disabled={!available}>{available ? 'Add to bag' : 'Sold out'}</button>
        </div>
      </div>
    </>
  );
}
