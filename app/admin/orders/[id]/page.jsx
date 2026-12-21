'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api-client';
import { formatINR, formatDateTime, ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHOD, ORDER_TRANSITIONS, PAYMENT_TRANSITIONS } from '@/lib/format';
import { PageHead, StatusPill, PayPill, Notice } from '@/components/admin/ui';
import ProductImage from '@/components/store/ProductImage';
import GiftDetails from '@/components/store/GiftDetails';
import { FreeUnits, OfferTotalRow } from '@/components/store/OfferBits';
import { WhatsAppIcon } from '@/components/store/WhatsAppFab';
import { waLink, customerWhatsApp } from '@/lib/whatsapp';

// Ready-made WhatsApp message for the order's current status (opens WhatsApp with the text filled in — you press send)
function whatsappUpdate(o) {
  const first = String(o.customerName || '').trim().split(/\s+/)[0] || 'there';
  const link = `${window.location.origin}/track`;
  const lines = {
    PENDING: `we have received your order ${o.orderNumber} (${formatINR(o.total)}). We will confirm it shortly.`,
    CONFIRMED: `your order ${o.orderNumber} is confirmed and is being prepared.`,
    PROCESSING: `your order ${o.orderNumber} is being packed.`,
    SHIPPED: `your order ${o.orderNumber} has been shipped${o.courierName ? ` via ${o.courierName}` : ''}${o.trackingNumber ? ` (tracking no. ${o.trackingNumber})` : ''}.${o.trackingUrl ? ` Track it here: ${o.trackingUrl}` : ''}`,
    DELIVERED: `your order ${o.orderNumber} has been delivered. We hope you love it! We'd be grateful for a quick review on our website.`,
    CANCELLED: `your order ${o.orderNumber} has been cancelled.${o.paymentStatus === 'REFUND_PENDING' ? ' Your refund is on its way.' : ''}`,
    PENDING_PAYMENT: `your order ${o.orderNumber} is waiting for payment. You can complete it from the order page.`,
    PAYMENT_REVIEW: `we are checking the payment for your order ${o.orderNumber} and will update you shortly.`,
  };
  return `Hi ${first}, ${lines[o.status] || `here is an update on your order ${o.orderNumber}.`}

Track your order (order no. ${o.orderNumber} + your mobile number): ${link}

— HAWA AMBER`;
}

const ACTION_LABEL = { CONFIRMED: 'Confirm order', PROCESSING: 'Mark processing', SHIPPED: 'Mark shipped', DELIVERED: 'Mark delivered', CANCELLED: 'Cancel order' };

export default function AdminOrderDetail() {
  const { id } = useParams();
  const [o, setO] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [notify, setNotify] = useState(true);
  const [track, setTrack] = useState({ courierName: '', trackingNumber: '', trackingUrl: '' });

  const load = useCallback(async () => {
    try {
      const d = await api(`/api/admin/orders/${id}`);
      setO(d);
      setTrack({ courierName: d.courierName, trackingNumber: d.trackingNumber, trackingUrl: d.trackingUrl });
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (body, ok) => {
    setBusy(true);
    setMsg(null);
    try {
      const d = await api(`/api/admin/orders/${id}`, { method: 'PATCH', body });
      setO(d);
      setMsg({ type: 'success', text: ok });
      setStatusNote('');
      return true;
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const changeStatus = (to) => {
    if (to === 'CANCELLED' && !window.confirm(`Cancel order ${o.orderNumber}?${o.stockDeducted ? ' Stock will be returned to inventory.' : ''}${o.paymentStatus === 'PAID' ? ' The payment will be marked “Refund pending” — refund it in Razorpay.' : ''}`)) return;
    act({ action: 'status', status: to, note: statusNote, notifyCustomer: notify, ...(to === 'SHIPPED' ? track : {}) }, `Order marked ${ORDER_STATUS[to].toLowerCase()}.`);
  };

  if (!o) return msg ? <Notice msg={msg} /> : <p className="muted">Loading order…</p>;
  const a = o.shippingAddress || {};
  const next = ORDER_TRANSITIONS[o.status] || [];
  const payNext = (PAYMENT_TRANSITIONS[o.paymentStatus] || []).filter((s) => !(o.paymentMethod === 'RAZORPAY' && s === 'PAID' && o.status === 'PENDING_PAYMENT'));

  return (
    <>
      <PageHead title={`Order ${o.orderNumber}`} sub={`Placed ${formatDateTime(o.createdAt)} · ${PAYMENT_METHOD[o.paymentMethod]}`}>
        <StatusPill status={o.status} /><PayPill status={o.paymentStatus} />
        <Link className="btn btn--ghost btn--sm" href="/admin/orders">All orders</Link>
      </PageHead>
      <Notice msg={msg} />
      {o.status === 'PAYMENT_REVIEW' ? <div className="notice notice--error" style={{ marginBottom: 12 }}>This order needs review — see the history below. Confirm it once stock is available, or cancel and refund it in Razorpay.</div> : null}
      {o.status === 'PENDING_PAYMENT' ? <div className="notice" style={{ marginBottom: 12 }}>The customer has not completed online payment. It confirms automatically when Razorpay reports the payment. No stock has been reserved.</div> : null}

      <div className="edit-layout">
        <div className="stack">
          <section className="panel">
            <div className="panel__title"><h2>Items</h2></div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Product</th><th>Size</th><th>SKU</th><th className="num">Price</th><th className="num">Qty</th><th className="num">Total</th></tr></thead>
                <tbody>
                  {o.items.map((i) => (
                    <tr key={i.id}>
                      <td><div className="cell-prod"><div className="thumb"><ProductImage src={i.image} name="" sizes="40px" /></div><div>{i.giftBoxId ? <Link className="rowlink" href={`/admin/gift-boxes/${i.giftBoxId}`}>{i.productName}</Link> : i.productId ? <Link className="rowlink" href={`/admin/products/${i.productId}`}>{i.productName}</Link> : i.productName}{i.giftMeta ? <GiftDetails meta={i.giftMeta} /> : null}{i.freeQty ? <FreeUnits qty={i.freeQty} unitPrice={i.unitPrice} name={`${i.productName} (${i.variantLabel})`} /> : null}</div></div></td>
                      <td>{i.variantLabel}</td><td className="hint">{i.sku}</td>
                      <td className="num">{formatINR(i.unitPrice)}</td><td className="num">{i.quantity}</td><td className="num">{formatINR(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="totals" style={{ maxWidth: 320, marginLeft: 'auto', marginTop: 12 }}>
              <div className="totals__row"><span>Subtotal</span><span>{formatINR(o.subtotal)}</span></div>
              <OfferTotalRow amount={o.offerDiscount} />
              {o.discount > (o.offerDiscount || 0) ? <div className="totals__row"><span>Discount {o.couponCode ? `(${o.couponCode})` : ''}</span><span>− {formatINR(o.discount - (o.offerDiscount || 0))}</span></div> : null}
              <div className="totals__row"><span>Shipping</span><span>{formatINR(o.shippingCharge)}</span></div>
              <div className="totals__row totals__row--total"><span>Total</span><span>{formatINR(o.total)}</span></div>
            </div>
          </section>

          <section className="panel">
            <div className="panel__title"><h2>Update status</h2></div>
            {next.length ? (
              <div className="stack">
                {next.includes('SHIPPED') ? (
                  <div className="grid-form">
                    <div className="field span-4"><label htmlFor="cour">Courier</label><input id="cour" className="input" value={track.courierName} onChange={(e) => setTrack({ ...track, courierName: e.target.value })} /></div>
                    <div className="field span-4"><label htmlFor="awb">Tracking number</label><input id="awb" className="input" value={track.trackingNumber} onChange={(e) => setTrack({ ...track, trackingNumber: e.target.value })} /></div>
                    <div className="field span-4"><label htmlFor="turl">Tracking link</label><input id="turl" className="input" placeholder="https://" value={track.trackingUrl} onChange={(e) => setTrack({ ...track, trackingUrl: e.target.value })} /></div>
                  </div>
                ) : null}
                <div className="field"><label htmlFor="snote">Note for the history (optional)</label><input id="snote" className="input" value={statusNote} onChange={(e) => setStatusNote(e.target.value)} /></div>
                <label className="check" style={{ fontSize: 14 }}><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> E-mail the customer about this change</label>
                <div className="row">
                  {next.map((s) => <button key={s} className={`btn${s === 'CANCELLED' ? ' btn--danger' : ''}`} disabled={busy} onClick={() => changeStatus(s)}>{ACTION_LABEL[s]}</button>)}
                </div>
              </div>
            ) : <p className="muted mb-0">This order is {ORDER_STATUS[o.status].toLowerCase()} — no further status changes.</p>}
          </section>

          <section className="panel">
            <div className="panel__title"><h2>History</h2></div>
            <ul className="events">
              {o.events.map((e) => (
                <li key={e.id}>
                  <div>
                    {e.type === 'NOTE' ? <strong>Note</strong> : e.type === 'PAYMENT' ? <strong>Payment: {PAYMENT_STATUS[e.to] || e.to}</strong> : <strong>{ORDER_STATUS[e.to] || e.to}</strong>}
                    {e.note ? <> — {e.note}</> : null}
                    <div className="meta">{formatDateTime(e.createdAt)} · {e.actor}</div>
                  </div>
                </li>
              ))}
            </ul>
            <form className="row" style={{ marginTop: 14 }} onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'note', note }, 'Note added.')) setNote(''); }}>
              <input className="input" style={{ flex: 1, minWidth: 200 }} placeholder="Add an internal note" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Internal note" />
              <button className="btn btn--ghost" disabled={busy || !note.trim()}>Add note</button>
            </form>
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <div className="panel__title"><h2>Customer</h2></div>
            <div>{o.customerName}</div>
            <div><a className="link" style={{ textTransform: 'none', letterSpacing: 0 }} href={`mailto:${o.email}`}>{o.email}</a></div>
            <div><a href={`tel:${o.phone}`}>{o.phone}</a></div>
            {o.phone ? (
              <a className="btn btn--ghost btn--sm" style={{ marginTop: 10, gap: 6 }} href={waLink(customerWhatsApp(o.phone))} target="_blank" rel="noopener noreferrer"
                onClick={(e) => { e.currentTarget.href = waLink(customerWhatsApp(o.phone), whatsappUpdate(o)); }}>
                <WhatsAppIcon size={15} /> Send “{ORDER_STATUS[o.status]}” update on WhatsApp
              </a>
            ) : null}
            <div className="hint" style={{ marginTop: 6 }}>{o.user ? 'Registered customer' : 'Guest checkout'}</div>
            {o.customerNote ? <div className="notice" style={{ marginTop: 10 }}><strong>Customer note:</strong> {o.customerNote}</div> : null}
          </section>
          <section className="panel">
            <div className="panel__title"><h2>Shipping address</h2></div>
            <div style={{ whiteSpace: 'pre-line' }}>{[a.line1, a.line2, `${a.city}, ${a.state} — ${a.pincode}`, a.country].filter(Boolean).join('\n')}</div>
          </section>
          <section className="panel stack">
            <div className="panel__title" style={{ marginBottom: 0 }}><h2>Payment</h2></div>
            <div className="row row--between"><span>{PAYMENT_METHOD[o.paymentMethod]}</span><PayPill status={o.paymentStatus} /></div>
            {o.razorpayPaymentId ? <div className="hint">Razorpay payment {o.razorpayPaymentId}</div> : null}
            {o.razorpayOrderId ? <div className="hint">Razorpay order {o.razorpayOrderId}</div> : null}
            {payNext.length ? (
              <div className="row">
                {payNext.map((s) => (
                  <button key={s} className="btn btn--ghost btn--sm" disabled={busy} onClick={() => window.confirm(`Change payment status to “${PAYMENT_STATUS[s]}”?`) && act({ action: 'payment', paymentStatus: s }, `Payment marked ${PAYMENT_STATUS[s].toLowerCase()}.`)}>
                    Mark {PAYMENT_STATUS[s].toLowerCase()}
                  </button>
                ))}
              </div>
            ) : null}
            {o.paymentMethod === 'COD' && o.paymentStatus === 'PENDING' ? <span className="hint">Mark as paid once the courier has collected the cash. Revenue only counts paid orders.</span> : null}
            {o.paymentStatus === 'REFUND_PENDING' ? <span className="hint">Issue the refund in your Razorpay dashboard, then mark it refunded here.</span> : null}
          </section>
          {o.status === 'SHIPPED' || o.status === 'DELIVERED' ? (
            <section className="panel stack">
              <div className="panel__title" style={{ marginBottom: 0 }}><h2>Tracking</h2></div>
              <div className="field"><label htmlFor="tc">Courier</label><input id="tc" className="input" placeholder="e.g. DTDC" value={track.courierName} onChange={(e) => setTrack({ ...track, courierName: e.target.value })} /></div>
              <div className="field"><label htmlFor="tn">Tracking number</label><input id="tn" className="input" value={track.trackingNumber} onChange={(e) => setTrack({ ...track, trackingNumber: e.target.value })} /></div>
              <div className="field"><label htmlFor="tl">Tracking link</label><input id="tl" className="input" placeholder="https://" value={track.trackingUrl} onChange={(e) => setTrack({ ...track, trackingUrl: e.target.value })} /></div>
              <button className="btn btn--ghost btn--sm" disabled={busy} onClick={() => act({ action: 'tracking', ...track }, 'Tracking updated.')}>Save tracking</button>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
