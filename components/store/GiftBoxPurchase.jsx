'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Minus, Plus } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { formatINR } from '@/lib/format';
import { waLink } from '@/lib/whatsapp';
import { WhatsAppIcon } from './WhatsAppFab';

const MAX_MESSAGE = 200;

export default function GiftBoxPurchase({ box, whatsapp = '' }) {
  const router = useRouter();
  const { addGift, setOpen } = useCart();
  const { toast } = useToast();
  const o = box.options;
  const [sel, setSel] = useState({ box: '', ribbon: '', card: false, message: '' });
  const [qty, setQty] = useState(1);
  const available = box.inStock;
  const maxQty = Math.max(1, Math.min(20, box.stock));

  const extra = (o.box.find((c) => c.label === sel.box)?.price || 0) + (o.ribbon.find((c) => c.label === sel.ribbon)?.price || 0) + (sel.card ? o.card.price : 0);
  const unit = box.price + extra;
  const hint = { productName: box.name, variantLabel: [sel.box, sel.ribbon, sel.card ? o.card.label : ''].filter(Boolean).join(' · ') || 'Gift box', image: box.image, href: `/gift-boxes/${box.slug}` };
  const put = () => addGift(box.id, sel, qty, hint);
  const addToBag = () => { if (!available) return; put(); toast(`${box.name} added to your bag`, { action: { onClick: () => setOpen(true), label: 'View bag' } }); };
  const buyNow = () => { if (!available) return; put(); router.push('/checkout'); };
  const pick = (k, label) => setSel((s) => ({ ...s, [k]: s[k] === label ? '' : label }));

  const askLink = whatsapp ? waLink(whatsapp, `Hi HAWA AMBER, I'm interested in the gift box "${box.name}". ${typeof window !== 'undefined' ? `${window.location.origin}/gift-boxes/${box.slug}` : ''}`) : '';
  const group = (k, title) => (o[k].length ? (
    <div className="vgroup" role="radiogroup" aria-label={title}>
      <div className="vgroup__label"><span>{title}</span><span>{sel[k] || 'None'}</span></div>
      <div className="vgroup__opts">
        {o[k].map((c) => (
          <button key={c.label} type="button" role="radio" aria-checked={sel[k] === c.label} className="vopt" onClick={() => pick(k, c.label)}>
            <span className="vopt__label">{c.label}</span>
            <span className="vopt__price">{c.price ? `+${formatINR(c.price)}` : 'Free'}</span>
          </button>
        ))}
      </div>
    </div>
  ) : null);

  return (
    <>
      <div className="pdp__price" aria-live="polite">
        <span>{formatINR(unit)}</span>
        {box.compareAtPrice && !extra ? <s>{formatINR(box.compareAtPrice)}</s> : null}
      </div>
      <div className="row row--between">{available ? (box.stock <= 5 ? <span className="stock stock--low">Only {box.stock} left</span> : <span className="stock">In stock</span>) : <span className="stock stock--out">Out of stock</span>}</div>

      <div className="gift-opts">
        {group('box', 'Box type')}
        {group('ribbon', 'Ribbon')}
        {o.card.enabled ? (
          <label className="vopt" style={{ justifyContent: 'space-between', gap: 12, cursor: 'pointer' }}>
            <span className="vopt__label"><input type="checkbox" checked={sel.card} onChange={(e) => setSel((s) => ({ ...s, card: e.target.checked }))} /> {o.card.label}</span>
            <span className="vopt__price">{o.card.price ? `+${formatINR(o.card.price)}` : 'Free'}</span>
          </label>
        ) : null}
        <div>
          <label htmlFor="gift-msg" className="gift-opts__label">Add a gift message (optional)</label>
          <textarea id="gift-msg" className="textarea" rows={3} maxLength={MAX_MESSAGE} value={sel.message} onChange={(e) => setSel((s) => ({ ...s, message: e.target.value }))} placeholder="Write a short note for the receiver" />
          <div className="gift-msg__count">{sel.message.length}/{MAX_MESSAGE}</div>
        </div>
      </div>

      <div className="buy-row">
        <div className="qty" aria-label="Quantity">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={!available || qty <= 1} aria-label="Decrease quantity"><Minus size={15} /></button>
          <output aria-live="polite">{available ? qty : 0}</output>
          <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={!available || qty >= maxQty} aria-label="Increase quantity"><Plus size={15} /></button>
        </div>
        <button type="button" className="btn" onClick={addToBag} disabled={!available}>{available ? `Add to bag — ${formatINR(unit * qty)}` : 'Out of stock'}</button>
      </div>
      {available ? <button type="button" className="btn btn--ghost btn--block buy-now" onClick={buyNow}>Buy now</button> : null}
      {askLink ? <a className="pdp__ask" href={askLink} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={16} /> Questions? Ask us on WhatsApp</a> : null}

      <div className="sticky-buy">
        <div className="sticky-buy__info"><div className="sticky-buy__name">{box.name}</div><div className="small muted">{formatINR(unit)}</div></div>
        <div className="sticky-buy__btns">
          {available ? <button type="button" className="btn btn--ghost" onClick={buyNow}>Buy now</button> : null}
          <button type="button" className="btn" onClick={addToBag} disabled={!available}>{available ? 'Add to bag' : 'Sold out'}</button>
        </div>
      </div>
    </>
  );
}
