export const dynamic = 'force-dynamic';

import { verifyWebhookSignature } from '@/lib/razorpay';
import { confirmOnlinePayment, markPaymentFailed } from '@/lib/orders';
import { sendOrderPlaced, notifyAdminNewOrder } from '@/lib/mailer';

// POST /api/payment/razorpay/webhook — configure in Razorpay Dashboard with events payment.captured, payment.failed
export async function POST(req) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get('x-razorpay-signature'))) {
    return Response.json({ ok: false }, { status: 400 });
  }
  try {
    const payload = JSON.parse(raw);
    const payment = payload?.payload?.payment?.entity;
    if (payment?.order_id) {
      if (payload.event === 'payment.captured') {
        const r = await confirmOnlinePayment({
          razorpayOrderId: payment.order_id, razorpayPaymentId: payment.id, amountPaise: Number(payment.amount), source: 'webhook',
        });
        if (r.confirmed) {
          sendOrderPlaced(r.order).catch(() => {});
          notifyAdminNewOrder(r.order).catch(() => {});
        }
      } else if (payload.event === 'payment.failed') {
        await markPaymentFailed(payment.order_id, payment.error_description || 'Payment failed');
      }
    }
    return Response.json({ ok: true });
  } catch (err) {
    if (err?.status === 404) return Response.json({ ok: true, ignored: 'unknown order' });
    console.error('[webhook] processing failed:', err);
    return Response.json({ ok: false }, { status: 500 }); // Razorpay retries
  }
}
