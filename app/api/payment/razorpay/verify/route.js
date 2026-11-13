export const dynamic = 'force-dynamic';

import { ok, route, readJson, rateLimit, clientIp, ApiError } from '@/lib/http';
import { verifyCheckoutSignature, fetchPayment } from '@/lib/razorpay';
import { confirmOnlinePayment, publicOrder } from '@/lib/orders';
import { sendOrderPlaced, notifyAdminNewOrder } from '@/lib/mailer';

// POST /api/payment/razorpay/verify — called by the browser after Razorpay Checkout succeeds.
// The HMAC signature proves the payment; the amount is read from Razorpay, never from the browser.
export const POST = route(async (req) => {
  rateLimit(`verify:${clientIp(req)}`, 60);
  const body = await readJson(req);
  const razorpayOrderId = String(body.razorpay_order_id || '');
  const razorpayPaymentId = String(body.razorpay_payment_id || '');
  const signature = String(body.razorpay_signature || '');
  if (!razorpayOrderId || !razorpayPaymentId || !signature) throw new ApiError('Missing payment details.', 400);
  if (!verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature })) throw new ApiError('Payment verification failed.', 400);

  let amountPaise;
  try {
    const p = await fetchPayment(razorpayPaymentId);
    if (p.order_id !== razorpayOrderId) throw new ApiError('Payment does not belong to this order.', 400);
    amountPaise = Number(p.amount);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    // Signature is already valid; if Razorpay's API is briefly unreachable, the webhook re-checks the amount.
    console.warn('[verify] could not fetch payment details:', err?.error?.description || err.message);
  }

  const result = await confirmOnlinePayment({ razorpayOrderId, razorpayPaymentId, amountPaise, source: 'checkout' });
  if (result.confirmed) {
    sendOrderPlaced(result.order).catch(() => {});
    notifyAdminNewOrder(result.order).catch(() => {});
  }
  return ok({ order: publicOrder(result.order), accessKey: result.order.accessKey });
}, 'verify payment');
