'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { formatINR, min20mlText, pack20 } from '@/lib/format';
import ProductImage from './ProductImage';

/** Quick size picker opened from a product card: pick a size and add to the bag without leaving the page. */
export default function SizeSheet({ product, qty = 1, href, onClose }) {
  const { add, setOpen, quote, set20 } = useCart();
  const { toast } = useToast();
  const options = product.options || [];
  const [picked, setPicked] = useState(() => (options.find((o) => o.id === product.quickVariant?.id) || options.find((o) => o.inStock) || options[0])?.id);
  const v = options.find((o) => o.id === picked);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const addToBag = () => {
    if (!v?.inStock) return;
    add(v.id, qty, { productName: product.name, variantLabel: v.label, image: product.image, slug: product.slug });
    toast(`${qty > 1 ? `${qty}× ` : ''}${product.name} (${v.label}) added to your bag`, { action: { onClick: () => setOpen(true), label: 'View bag' } });
    onClose();
  };

  // rendered at the store root: product cards can be animated (transformed), which would trap a fixed panel
  const root = typeof document !== 'undefined' ? document.querySelector('.lux') || document.body : null;
  if (!root) return null;
  return createPortal(
    <>
      <div className="overlay" onClick={onClose} />
      <div className="size-sheet" role="dialog" aria-modal="true" aria-label={`Choose a size for ${product.name}`}>
        <div className="size-sheet__head">
          <ProductImage src={product.image} alt={product.alt} name={product.name} sizes="64px" />
          <div>
            <div className="size-sheet__name">{product.name}</div>
            <div className="small muted">{v ? formatINR(v.price * qty) : ''}{qty > 1 ? ` · ${qty} pcs` : ''}</div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} strokeWidth={1.4} /></button>
        </div>
        <div className="vgroup__opts size-sheet__opts" role="radiogroup" aria-label="Size">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={o.id === picked}
              className={`vopt${o.inStock ? '' : ' vopt--oos'}`}
              onClick={() => setPicked(o.id)}
              aria-label={`${o.label}, ${formatINR(o.price)}${o.inStock ? '' : ', out of stock'}`}
            >
              <span className="vopt__label">{o.label}</span>
              <span className="vopt__price">{formatINR(o.price)}</span>
            </button>
          ))}
        </div>
        {set20 > 1 && /^20\s*ml$/i.test(String(v?.label || '').trim()) ? (() => {
          const have = (quote?.lines || []).filter((l) => l.is20ml && !l.unavailable).reduce((s, l) => s + l.quantity, 0);
          const p = pack20(have, set20);
          return <p className="pdp__perk pdp__perk--set" role="note">{min20mlText(set20)}{have > 0 ? ` You have ${p.inSet} of ${set20} selected.` : ''}</p>;
        })() : null}
        <button type="button" className="btn btn--block" onClick={addToBag} disabled={!v?.inStock}>
          {v?.inStock ? `Add to bag — ${formatINR(v.price * qty)}` : 'This size is sold out'}
        </button>
        <Link href={href} className="link size-sheet__more" onClick={onClose}>See full details</Link>
      </div>
    </>,
    root,
  );
}
