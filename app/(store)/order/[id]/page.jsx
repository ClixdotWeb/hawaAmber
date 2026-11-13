'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api-client';
import { payWithRazorpay } from '@/lib/razorpay-client';
import { formatINR } from '@/lib/format';
import OrderSummary from '@/components/store/OrderSummary';

export default function OrderPage() {
  return <Suspense><OrderInner /></Suspense>;
}

function OrderInner() {
  const { id } = useParams();
  const key = useSearchParams().get('key') || '';
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  const load = useCallback(async () => {
    try {
      setOrder(await api(`/api/orders/${encodeURIComponent(id)}?key=${encodeURIComponent(key)}`));
      setError('');
    } catch (err) {
      setError(err.status === 404 ? 'We could not find this order. Please use the link from your confirmation e-mail, or sign in to your account.' : err.message);
    }
  }, [id, key]);
  useEffect(() => { load(); }, [load]);

  const pay = async () => {
    setPaying(true);
    setPayError('');
    try {
      await payWithRazorpay(order.payment);
    } catch (err) {
      if (!err.dismissed) setPayError(err.message);
    } finally {
      setPaying(false);
      load();
    }
  };

  if (error) {
    return <div className="container"><div className="empty"><h1 style={{ fontSize: '2.2rem' }}>Order not found</h1><p className="muted">{error}</p><Link className="btn btn--ghost" href="/track">Track an order</Link></div></div>;
  }
  if (!order) return <div className="container section"><p className="center muted">Loading your order…</p></div>;

  const pendingPay = order.status === 'PENDING_PAYMENT';
  const heading = pendingPay ? 'Complete your payment'
    : order.status === 'PAYMENT_REVIEW' ? 'We are reviewing your payment'
    : order.status === 'CANCELLED' ? 'This order was cancelled'
    : 'Thank you for your order';
  const lead = pendingPay ? `Your order is saved but not paid yet. Pay ${formatINR(order.total)} to confirm it.`
    : order.status === 'PAYMENT_REVIEW' ? 'Your payment was received. Our team needs to check one detail and will contact you shortly.'
    : order.paymentMethod === 'COD' && order.status === 'PENDING' ? `Your Cash on Delivery order has been received. Please keep ${formatINR(order.total)} ready at delivery.`
    : order.status === 'CANCELLED' ? 'If you paid online, your refund will be processed to the original payment method.'
    : `Your order is ${order.status === 'CONFIRMED' ? 'confirmed' : 'in progress'}. A confirmation has been sent to ${order.email}.`;

  return (
    <div className="container">
      <header className="page-head">
        <span className="eyebrow">Order {order.orderNumber}</span>
        <h1>{heading}</h1>
        <p>{lead}</p>
        {pendingPay && order.payment ? (
          <div className="stack stack--sm" style={{ justifyItems: 'center', marginTop: 8 }}>
            <button className="btn" onClick={pay} disabled={paying}>{paying ? <span className="spinner" aria-hidden /> : null} Pay {formatINR(order.total)}</button>
            {payError ? <span className="field-error">{payError}</span> : null}
          </div>
        ) : null}
      </header>
      <div className="narrow" style={{ paddingBottom: 'clamp(56px,8vw,112px)' }}>
        <div className="card"><OrderSummary order={order} /></div>
        <p className="center small muted" style={{ marginTop: 20 }}>Save this page’s link to check your order status anytime, or use <Link className="link" href="/track">order tracking</Link>.</p>
        <div className="center" style={{ marginTop: 12 }}><Link className="btn btn--ghost" href="/products">Continue shopping</Link></div>
      </div>
    </div>
  );
}
