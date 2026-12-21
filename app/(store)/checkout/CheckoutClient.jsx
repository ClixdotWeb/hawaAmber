'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart, cartPayload } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { api, newIdempotencyKey } from '@/lib/api-client';
import { payWithRazorpay } from '@/lib/razorpay-client';
import { formatINR, INDIAN_STATES } from '@/lib/format';
import { OfferNote, RuleNote, CartLine } from '@/components/store/CartDrawer';
import ProductImage from '@/components/store/ProductImage';
import GiftDetails from '@/components/store/GiftDetails';
import { FreeUnits, OfferTotalRow } from '@/components/store/OfferBits';
import { PIN_KEY } from '@/components/store/PincodeCheck';
import { ChevronDown, ShoppingBag } from 'lucide-react';

const EMPTY = { customerName: '', email: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', customerNote: '' };

function validate(f) {
  const e = {};
  if (f.customerName.trim().length < 2) e.customerName = 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Please enter a valid e-mail address.';
  if (!/^[6-9]\d{9}$/.test(f.phone.replace(/\D/g, '').slice(-10))) e.phone = 'Enter a valid 10-digit mobile number.';
  if (f.line1.trim().length < 5) e.line1 = 'Enter your house / flat number and street.';
  if (f.city.trim().length < 2) e.city = 'Enter your city.';
  if (!f.state) e.state = 'Choose your state.';
  if (!/^[1-9]\d{5}$/.test(f.pincode.trim())) e.pincode = 'Enter a valid 6-digit PIN code.';
  return e;
}

function Field({ id, label, error, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <span className="field-error" id={`${id}-err`}>{error}</span> : null}
    </div>
  );
}

export default function CheckoutClient({ methods }) {
  const router = useRouter();
  const { items, ready, quote, quoting, quoteError, couponCode, setCouponCode, refreshQuote, clear, setOpen, shipFlat } = useCart();
  const { user } = useAuth();
  // a bag whose 20 ml perfumes are not in full sets cannot be checked out: send the customer to the bag, which says what to add
  const rule20 = Boolean(quote?.rule20ml);
  useEffect(() => {
    if (!rule20) return;
    setOpen(true);
    router.replace('/products?category=combo');
  }, [rule20, router, setOpen]);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [method, setMethod] = useState(methods.online ? 'RAZORPAY' : methods.cod ? 'COD' : '');
  const [couponInput, setCouponInput] = useState(couponCode);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const keyRef = useRef('');
  const prefilled = useRef(false);
  const [pinInfo, setPinInfo] = useState({ status: 'idle' });
  const autoFilled = useRef({ pin: '' }); // the last PIN code that was looked up

  // PIN code checked on a product page → start with it
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PIN_KEY) || 'null');
      if (saved?.pincode) setForm((f) => (f.pincode ? f : { ...f, pincode: saved.pincode }));
    } catch { /* ignore */ }
  }, []);

  // 6-digit PIN code → fill in city and state.
  // The first PIN (e.g. from a saved address) only fills empty fields, so a saved city is kept;
  // when the customer types a DIFFERENT PIN, city and state always change to match it (they can still edit after).
  useEffect(() => {
    const pin = form.pincode.trim();
    if (!/^[1-9]\d{5}$/.test(pin)) { setPinInfo({ status: 'idle' }); return undefined; }
    const ctrl = new AbortController();
    setPinInfo({ status: 'loading' });
    api(`/api/pincode/${pin}`, { signal: ctrl.signal }).then((r) => {
      const changedPin = autoFilled.current.pin && autoFilled.current.pin !== pin;
      setForm((f) => {
        const next = { ...f };
        if (r.city && (changedPin || !f.city.trim())) next.city = r.city;
        if (r.state && (changedPin || !f.state)) next.state = r.state;
        return next;
      });
      autoFilled.current = { pin };
      setErrors((x) => ({ ...x, city: undefined, state: undefined, pincode: undefined }));
      setPinInfo({ status: 'ok', text: [r.city, r.state].filter(Boolean).join(', ') });
    }).catch((e) => { if (e.name !== 'AbortError') setPinInfo({ status: 'error', text: e.status === 404 ? 'We could not find this PIN code — please check it.' : '' }); });
    return () => ctrl.abort();
  }, [form.pincode]);

  // A new idempotency key whenever the bag or coupon changes; retries of the SAME bag reuse it.
  useEffect(() => { keyRef.current = newIdempotencyKey(); }, [items, couponCode]);

  useEffect(() => {
    if (!user || prefilled.current) return;
    prefilled.current = true;
    setForm((f) => ({ ...f, customerName: f.customerName || user.name || '', email: f.email || user.email || '', phone: f.phone || user.phone || '' }));
    api('/api/account/address').then((a) => {
      if (a) setForm((f) => ({ ...f, line1: f.line1 || a.line1, line2: f.line2 || a.line2, city: f.city || a.city, state: f.state || a.state, pincode: f.pincode || a.pincode, phone: f.phone || a.phone }));
    }).catch(() => {});
  }, [user]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };
  const inputProps = (k, extra = {}) => ({ id: k, className: 'input', value: form[k], onChange: set(k), 'aria-invalid': errors[k] ? 'true' : undefined, 'aria-describedby': errors[k] ? `${k}-err` : undefined, ...extra });

  if (!ready) return <div className="container section"><p className="muted center">Loading your bag…</p></div>;
  if (!items.length) {
    return (
      <div className="container">
        <div className="empty">
          <h1 style={{ fontSize: 'clamp(2rem,4vw,3rem)' }}>Your bag is empty</h1>
          <p className="muted">Add something you love, then come back to check out.</p>
          <Link className="btn" href="/products">Continue shopping</Link>
        </div>
      </div>
    );
  }

  const byId = Object.fromEntries((quote?.lines || []).map((l) => [l.variantId, l]));
  const hasIssues = Boolean(quote?.issues.length);
  const hasItemIssues = Boolean(quote?.issues.some((x) => x.type !== 'min_20ml'));
  const noMethod = !methods.cod && !methods.online;

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(Object.keys(errs)[0])?.focus();
      return;
    }
    if (!method) { setFormError('Please choose a payment method.'); return; }
    setSubmitting(true);
    try {
      const res = await api('/api/orders', {
        method: 'POST',
        body: {
          idempotencyKey: keyRef.current,
          customerName: form.customerName, email: form.email, phone: form.phone, customerNote: form.customerNote,
          address: { line1: form.line1, line2: form.line2, city: form.city, state: form.state, pincode: form.pincode },
          items: cartPayload(items),
          couponCode, paymentMethod: method,
        },
      });
      const { order, accessKey, payment } = res;
      const target = `/order/${order.id}?key=${encodeURIComponent(accessKey)}`;
      if (payment) {
        try {
          await payWithRazorpay(payment);
          clear();
          router.push(target);
        } catch (err) {
          if (err.dismissed) {
            setFormError('Payment was not completed. Your order is saved — you can try again now, or pay later from the order page.');
            setSubmitting(false);
            return;
          }
          // Verification problem: the order page shows the real status from the server.
          clear();
          router.push(target);
        }
        return;
      }
      clear();
      router.push(target);
    } catch (err) {
      if (err.data?.field && err.data.field in EMPTY) setErrors((x) => ({ ...x, [err.data.field]: err.message }));
      setFormError(err.message);
      if (err.data?.code === 'CART_CHANGED' || err.data?.code === 'STOCK' || err.data?.code === 'COUPON') refreshQuote();
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <header className="page-head"><span className="eyebrow">Secure checkout</span><h1>Checkout</h1></header>
      {/* phones: a compact summary at the top; the full summary and the Place order button sit below the form */}
      <details className="co-mini">
        <summary>
          <span><ShoppingBag size={16} strokeWidth={1.5} aria-hidden /> Order summary ({items.reduce((n, i) => n + i.quantity, 0)})</span>
          <span className="co-mini__total">{quote ? formatINR(quote.total) : '—'} <ChevronDown size={15} aria-hidden /></span>
        </summary>
        <div className="co-mini__body">
          {items.map((it) => {
            const l = byId[it.variantId];
            return (
              <div className="mini-line" key={it.variantId}>
                <ProductImage src={l?.image || it.image} alt={l?.productName || it.productName} name={l?.productName || it.productName} sizes="56px" />
                <div><div style={{ lineHeight: 1.25 }}>{l?.productName || it.productName}</div><div className="muted small">{l?.variantLabel || it.variantLabel} × {it.quantity}</div><GiftDetails meta={l?.giftMeta} />{l?.freeQty ? <FreeUnits qty={l.freeQty} unitPrice={l.unitPrice} name={`${l.productName} (${l.variantLabel})`} /> : null}</div>
                <div>{l ? formatINR(l.lineTotal) : ''}</div>
              </div>
            );
          })}
        </div>
      </details>
      <form className="checkout" onSubmit={submit} noValidate>
        <div>
          <fieldset>
            <legend><span className="co-step" aria-hidden>1</span>Contact</legend>
            <Field id="customerName" label="Full name" error={errors.customerName}><input {...inputProps('customerName', { autoComplete: 'name' })} /></Field>
            <div className="form-grid form-grid--2">
              <Field id="email" label="E-mail" error={errors.email}><input {...inputProps('email', { type: 'email', autoComplete: 'email' })} /></Field>
              <Field id="phone" label="Mobile number" error={errors.phone}><input {...inputProps('phone', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', placeholder: '10-digit number' })} /></Field>
            </div>
            {!user ? <p className="small muted mb-0">Have an account? <Link className="link" href="/login?next=/checkout">Sign in</Link> for faster checkout.</p> : null}
          </fieldset>

          <fieldset>
            <legend><span className="co-step" aria-hidden>2</span>Shipping address</legend>
            <Field id="line1" label="House / flat, street" error={errors.line1}><input {...inputProps('line1', { autoComplete: 'address-line1' })} /></Field>
            <Field id="line2" label="Area, landmark (optional)"><input {...inputProps('line2', { autoComplete: 'address-line2' })} /></Field>
            <div className="form-grid form-grid--2">
              <Field id="pincode" label="PIN code" error={errors.pincode}>
                <input {...inputProps('pincode', { inputMode: 'numeric', maxLength: 6, autoComplete: 'postal-code', placeholder: 'City & state fill in automatically' })} />
                {!errors.pincode && pinInfo.status === 'loading' ? <span className="small muted">Looking up…</span> : null}
                {!errors.pincode && pinInfo.status === 'ok' ? <span className="small" style={{ color: 'var(--success)' }}>✓ {pinInfo.text}</span> : null}
                {!errors.pincode && pinInfo.status === 'error' && pinInfo.text ? <span className="small field-error">{pinInfo.text}</span> : null}
              </Field>
              <Field id="city" label="City" error={errors.city}><input {...inputProps('city', { autoComplete: 'address-level2' })} /></Field>
            </div>
            <Field id="state" label="State" error={errors.state}>
              <select {...inputProps('state', { autoComplete: 'address-level1' })} className="select">
                <option value="">Choose state</option>
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field id="customerNote" label="Order note (optional)"><textarea {...inputProps('customerNote')} className="textarea" rows={3} maxLength={500} /></Field>
          </fieldset>

          <fieldset>
            <legend><span className="co-step" aria-hidden>3</span>Payment</legend>
            {noMethod ? <div className="notice notice--error">Checkout is temporarily unavailable. Please contact us to place your order.</div> : null}
            {methods.online ? (
              <label className="pay-opt">
                <input type="radio" name="pay" value="RAZORPAY" checked={method === 'RAZORPAY'} onChange={() => setMethod('RAZORPAY')} />
                <span><span className="pay-opt__title">Pay online</span><br /><span className="pay-opt__desc">UPI, cards, net banking and wallets via Razorpay.</span></span>
              </label>
            ) : null}
            {methods.cod ? (
              <label className="pay-opt">
                <input type="radio" name="pay" value="COD" checked={method === 'COD'} onChange={() => setMethod('COD')} />
                <span><span className="pay-opt__title">Cash on Delivery</span><br /><span className="pay-opt__desc">Pay in cash when your order arrives.</span></span>
              </label>
            ) : null}
          </fieldset>
        </div>

        <aside className="checkout__panel" aria-label="Order summary">
          <h2 style={{ fontSize: '1.7rem', marginBottom: 8 }}>Order summary</h2>
          {items.map((it) => {
            const l = byId[it.variantId];
            return l && !l.unavailable && l.stock >= l.quantity ? (
              <div className="mini-line" key={it.variantId}>
                <ProductImage src={l.image} alt={l.productName} name={l.productName} sizes="56px" />
                <div><div className="serif" style={{ fontSize: '1.08rem', lineHeight: 1.2 }}>{l.productName}</div><div className="muted small">{l.variantLabel} × {l.quantity}</div><GiftDetails meta={l.giftMeta} />{l.freeQty ? <FreeUnits qty={l.freeQty} unitPrice={l.unitPrice} name={`${l.productName} (${l.variantLabel})`} /> : null}</div>
                <div>{formatINR(l.lineTotal)}</div>
              </div>
            ) : <CartLine key={it.variantId} line={l} hint={it} compact />;
          })}

          <div className="coupon-row">
            <label htmlFor="coupon" className="sr-only">Coupon code</label>
            <input id="coupon" className="input" placeholder="Coupon code" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} />
            {couponCode ? (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setCouponCode(''); setCouponInput(''); }}>Remove</button>
            ) : (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setCouponCode(couponInput.trim())} disabled={!couponInput.trim()}>Apply</button>
            )}
          </div>
          {couponCode && quote?.couponError ? <p className="field-error" style={{ marginTop: -8 }}>{quote.couponError}</p> : null}
          {couponCode && quote?.couponCode ? <p className="small" style={{ marginTop: -8, color: 'var(--success)' }}>Coupon {quote.couponCode} applied.</p> : null}

          <RuleNote quote={quote} />
          <OfferNote quote={quote} />
          <div className="totals">
            <div className="totals__row"><span>Subtotal</span><span>{quote ? formatINR(quote.subtotal) : '—'}</span></div>
            <OfferTotalRow amount={quote?.offerDiscount} />
            {quote?.couponDiscount ? <div className="totals__row"><span>Discount</span><span>− {formatINR(quote.couponDiscount)}</span></div> : null}
            <div className="totals__row"><span>Shipping</span><span>{formatINR(quote ? quote.shippingCharge : shipFlat)}</span></div>
            <div className="totals__row totals__row--total"><span>Total</span><span>{quote ? formatINR(quote.total) : '—'}</span></div>
          </div>

          {quoteError ? <div className="notice notice--error" style={{ marginTop: 16 }}>{quoteError}</div> : null}
          {hasItemIssues ? <div className="notice notice--error" style={{ marginTop: 16 }}>Some items need your attention before you can place the order.</div> : null}
          {formError ? <div className="notice notice--error" role="alert" style={{ marginTop: 16 }}>{formError}</div> : null}

          <button type="submit" className="btn btn--block" style={{ marginTop: 18 }} disabled={submitting || quoting || !quote || hasIssues || noMethod || (couponCode && !quote?.couponCode)}>
            {submitting ? <span className="spinner" aria-hidden /> : null}
            {submitting ? 'Placing order…' : method === 'RAZORPAY' ? `Pay ${quote ? formatINR(quote.total) : ''}` : 'Place order'}
          </button>
          <p className="small muted center" style={{ marginTop: 12, marginBottom: 0 }}>Prices and stock are confirmed when you place the order.</p>
        </aside>
      </form>
    </div>
  );
}
