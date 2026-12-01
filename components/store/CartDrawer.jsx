'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X, Minus, Plus, Trash2, ShoppingBag, Banknote, Truck } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatINR } from '@/lib/format';
import { api } from '@/lib/api-client';
import ProductImage from './ProductImage';

export function CartLine({ line, hint, compact = false }) {
  const { setQty, remove, swapVariant } = useCart();
  const unavailable = line?.unavailable;
  const name = line?.productName || hint?.productName || 'Item';
  const maxQty = Math.min(20, line?.stock || 0);
  const variantId = line?.variantId || hint?.variantId;
  const qty = line?.quantity ?? hint?.quantity ?? 1;
  const issue = unavailable ? 'No longer available — please remove it.'
    : line && line.stock <= 0 ? 'Out of stock — please remove it.'
    : line && line.quantity > line.stock ? `Only ${line.stock} available.` : '';

  return (
    <div className="cart-line">
      <Link href={line?.slug ? `/product/${line.slug}` : '#'} aria-label={name}>
        <ProductImage src={line?.image || hint?.image} alt={name} name={name} sizes="78px" />
      </Link>
      <div>
        <div className="cart-line__top">
          <div>
            <div className="cart-line__name">{name}</div>
            {line && line.options && line.options.length > 1 && !compact ? (
              <label className="cart-line__variant">
                <span className="sr-only">Size for {name}</span>
                <select
                  className="select"
                  style={{ minHeight: 34, padding: '4px 8px', fontSize: 14, marginTop: 4, width: 'auto' }}
                  value={line.variantId}
                  onChange={(e) => {
                    const opt = line.options.find((o) => o.id === e.target.value);
                    swapVariant(line.variantId, e.target.value, { variantLabel: opt?.label });
                  }}
                >
                  {line.options.map((o) => (
                    <option key={o.id} value={o.id} disabled={!o.inStock && o.id !== line.variantId}>
                      {o.label} — {formatINR(o.price)}{o.inStock ? '' : ' (sold out)'}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="cart-line__variant">{line?.variantLabel || hint?.variantLabel}</div>
            )}
          </div>
          <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => remove(variantId)} aria-label={`Remove ${name}`}><Trash2 size={16} strokeWidth={1.4} /></button>
        </div>
        <div className="cart-line__bottom">
          {!unavailable ? (
            <div className="qty qty--sm">
              <button onClick={() => setQty(variantId, qty - 1)} aria-label="Decrease quantity"><Minus size={14} /></button>
              <span aria-live="polite">{qty}</span>
              {/* until the server quote arrives the stock limit is unknown, so increasing waits for it */}
              <button onClick={() => setQty(variantId, qty + 1)} disabled={!line || qty >= maxQty} aria-label="Increase quantity"><Plus size={14} /></button>
            </div>
          ) : <span />}
          <span>{line ? formatINR(line.lineTotal) : <span className="muted small">…</span>}</span>
        </div>
        {issue ? <div className="cart-line__issue">{issue}</div> : null}
      </div>
    </div>
  );
}

/** Only 20 ml perfumes in the bag and too few of them: what is needed to check out. */
export function RuleNote({ quote }) {
  return quote?.rule20ml ? <div className="notice notice--error" role="status" style={{ marginBottom: 14 }}>{quote.rule20ml.message}</div> : null;
}

/** "Cheapest item free": how many items are missing, or which item is free. */
export function OfferNote({ quote }) {
  const o = quote?.offer;
  if (!o) return null;
  const pct = Math.min(100, Math.round(((o.minItems - o.remaining) / o.minItems) * 100));
  return (
    <div className="free-ship" aria-live="polite">
      {o.remaining > 0
        ? <>Add {o.remaining} more {o.remaining === 1 ? 'item' : 'items'} and get your cheapest item free.</>
        : <>Offer applied: {o.itemName} is free (− {formatINR(o.discount)}).</>}
      <div className="free-ship__bar"><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export function FreeShipping({ quote }) {
  if (!quote || !quote.freeShippingThreshold) return null;
  const base = quote.subtotal - quote.discount;
  const left = quote.freeShippingThreshold - base;
  const pct = Math.min(100, Math.round((base / quote.freeShippingThreshold) * 100));
  return (
    <div className="free-ship">
      {left > 0 ? <>Add {formatINR(left)} more for free shipping.</> : <>Your order ships free.</>}
      <div className="free-ship__bar"><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

// Empty bag: a few best sellers so the customer has somewhere to go (loaded once, only when needed)
function EmptyBagPicks({ onPick }) {
  const { add } = useCart();
  const [items, setItems] = useState(null);
  useEffect(() => {
    api('/api/products?sort=bestsellers&inStock=1&limit=4').then((d) => setItems(d.items || [])).catch(() => setItems([]));
  }, []);
  if (!items?.length) return null;
  return (
    <div className="bag-picks">
      <div className="bag-picks__title">Customer favourites</div>
      {items.map((p) => (
        <div className="bag-pick" key={p.id}>
          <Link href={`/product/${p.slug}`} onClick={onPick} aria-label={p.name}><ProductImage src={p.image} alt={p.alt} name={p.name} sizes="60px" /></Link>
          <div>
            <Link href={`/product/${p.slug}`} onClick={onPick} className="bag-pick__name">{p.name}</Link>
            <div className="muted small">{p.singlePrice ? '' : 'from '}{formatINR(p.fromPrice)}</div>
          </div>
          {p.variantCount === 1 && p.quickVariant ? (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => add(p.quickVariant.id, 1, { productName: p.name, variantLabel: p.quickVariant.label, image: p.image, slug: p.slug })}>Add</button>
          ) : (
            <Link className="btn btn--ghost btn--sm" href={`/product/${p.slug}`} onClick={onPick}>View</Link>
          )}
        </div>
      ))}
    </div>
  );
}

export default function CartDrawer({ cod = false }) {
  const router = useRouter();
  const { open, setOpen, items, quote, quoting, quoteError, count } = useCart();

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [open, setOpen]);

  if (!open) return null;
  const byId = Object.fromEntries((quote?.lines || []).map((l) => [l.variantId, l]));
  const blocked = !quote || quote.issues.length > 0 || quoting;

  return (
    <>
      <div className="overlay" onClick={() => setOpen(false)} />
      <aside className="drawer drawer--right drawer--bag" role="dialog" aria-modal="true" aria-label="Shopping bag">
        <div className="drawer__head">
          <span className="drawer__title">Your bag {count ? <span className="muted small">({count})</span> : null}</span>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close bag"><X size={22} strokeWidth={1.3} /></button>
        </div>
        <div className="drawer__body">
          {items.length === 0 ? (
            <>
            <div className="empty empty--card empty--bag">
              <span className="empty__icon" aria-hidden><ShoppingBag size={26} strokeWidth={1.4} /></span>
              <h3>Your bag is empty</h3>
              <p className="muted">Discover our perfumes, attars and bakhoor.</p>
              <Link className="btn" href="/products" onClick={() => setOpen(false)}>Shop the collection</Link>
            </div>
            {open ? <EmptyBagPicks onPick={() => setOpen(false)} /> : null}
            </>
          ) : (
            <>
              <RuleNote quote={quote} />
              <OfferNote quote={quote} />
              <FreeShipping quote={quote} />
              {quoteError ? <div className="notice notice--error">{quoteError}</div> : null}
              {items.map((it) => <CartLine key={it.variantId} line={byId[it.variantId]} hint={it} />)}
            </>
          )}
        </div>
        {items.length ? (
          <div className="drawer__foot">
            <div className="totals">
              <div className="totals__row"><span>Subtotal</span><span>{quote ? formatINR(quote.subtotal) : '—'}</span></div>
              {quote?.offerDiscount ? <div className="totals__row"><span>Cheapest item free</span><span>− {formatINR(quote.offerDiscount)}</span></div> : null}
              {quote?.couponDiscount ? <div className="totals__row"><span>Discount</span><span>− {formatINR(quote.couponDiscount)}</span></div> : null}
              {quote ? <div className="totals__row"><span><Truck size={14} strokeWidth={1.5} aria-hidden /> Shipping</span><span>{quote.shippingCharge ? formatINR(quote.shippingCharge) : 'Free'}</span></div> : null}
              {quote ? <div className="totals__row totals__row--total"><span>Total</span><span>{formatINR(quote.total)}</span></div> : null}
              <p className="muted small mb-0">{cod ? <><Banknote size={14} strokeWidth={1.5} aria-hidden style={{ verticalAlign: '-2px' }} /> Cash on Delivery available · </> : null}Coupons can be added at checkout.</p>
            </div>
            <button className="btn btn--block" style={{ marginTop: 14 }} disabled={blocked} onClick={() => { setOpen(false); router.push('/checkout'); }}>
              {quoting ? <span className="spinner" aria-hidden /> : null} Checkout
            </button>
            {quote?.issues.some((x) => x.type !== 'min_20ml') ? <p className="field-error" style={{ marginTop: 8 }}>Please fix the items marked above to continue.</p> : null}
          </div>
        ) : null}
      </aside>
    </>
  );
}
