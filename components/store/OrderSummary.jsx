import { formatINR, formatDateTime, ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHOD } from '@/lib/format';
import ProductImage from './ProductImage';
import GiftDetails from './GiftDetails';
import { FreeUnits, OfferTotalRow } from './OfferBits';

export default function OrderSummary({ order }) {
  const a = order.shippingAddress || {};
  return (
    <div className="stack stack--lg">
      <div className="row row--between">
        <div className="stack stack--sm">
          <span className="eyebrow">Order {order.orderNumber}</span>
          <span className="muted small">Placed {formatDateTime(order.createdAt)}</span>
        </div>
        <div className="row">
          <span className="status-pill">{ORDER_STATUS[order.status]}</span>
          <span className="status-pill">{PAYMENT_METHOD[order.paymentMethod]} · {PAYMENT_STATUS[order.paymentStatus]}</span>
        </div>
      </div>
      <div>
        {order.items.map((i) => (
          <div className="mini-line" key={i.id}>
            <ProductImage src={i.image} alt={i.productName} name={i.productName} sizes="56px" />
            <div><div className="serif" style={{ fontSize: '1.1rem', lineHeight: 1.2 }}>{i.productName}</div><div className="muted small">{i.variantLabel} · {formatINR(i.unitPrice)} × {i.quantity}</div><GiftDetails meta={i.giftMeta} />{i.freeQty ? <FreeUnits qty={i.freeQty} unitPrice={i.unitPrice} name={`${i.productName} (${i.variantLabel})`} /> : null}</div>
            <div>{formatINR(i.lineTotal)}</div>
          </div>
        ))}
      </div>
      <div className="totals">
        <div className="totals__row"><span>Subtotal</span><span>{formatINR(order.subtotal)}</span></div>
        <OfferTotalRow amount={order.offerDiscount} />
        {order.discount > (order.offerDiscount || 0) ? <div className="totals__row"><span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span><span>− {formatINR(order.discount - (order.offerDiscount || 0))}</span></div> : null}
        <div className="totals__row"><span>Shipping</span><span>{formatINR(order.shippingCharge)}</span></div>
        <div className="totals__row totals__row--total"><span>Total</span><span>{formatINR(order.total)}</span></div>
      </div>
      <div className="form-grid form-grid--2">
        <div className="card">
          <div className="label" style={{ marginBottom: 8 }}>Delivering to</div>
          <div>{order.customerName}</div>
          <div className="muted small" style={{ whiteSpace: 'pre-line' }}>{[a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean).join('\n')}</div>
          <div className="muted small">{order.phone} · {order.email}</div>
        </div>
        <div className="card">
          <div className="label" style={{ marginBottom: 8 }}>Progress</div>
          <ul className="timeline">
            {(order.timeline || []).map((t, n) => <li key={n}>{ORDER_STATUS[t.status] || t.status} <span className="muted small">· {formatDateTime(t.at)}</span></li>)}
          </ul>
          {order.trackingNumber ? (
            <p className="small mb-0">{order.courierName ? `${order.courierName} · ` : ''}Tracking {order.trackingNumber}{order.trackingUrl ? <> · <a className="link" href={order.trackingUrl} target="_blank" rel="noopener noreferrer">Track</a></> : null}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
