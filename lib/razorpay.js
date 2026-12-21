// Razorpay helpers. The key secret never leaves the server.
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { ApiError } from './http';
import { onlinePaymentsConfigured, razorpayEnv } from './settings';

function client() {
  if (!onlinePaymentsConfigured()) throw new ApiError('Online payment is not configured.', 503);
  return new Razorpay({ key_id: razorpayEnv('RAZORPAY_KEY_ID'), key_secret: razorpayEnv('RAZORPAY_KEY_SECRET') });
}

export const publicKeyId = () => razorpayEnv('RAZORPAY_KEY_ID');

export async function createGatewayOrder(order) {
  const rzp = await client().orders.create({
    amount: order.total * 100,
    currency: 'INR',
    receipt: order.orderNumber,
    notes: { orderId: order.id, orderNumber: order.orderNumber },
  });
  return rzp;
}

function safeEqualHex(a, b) {
  const x = Buffer.from(String(a || ''), 'utf8');
  const y = Buffer.from(String(b || ''), 'utf8');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature }) {
  const expected = crypto
    .createHmac('sha256', razorpayEnv('RAZORPAY_KEY_SECRET'))
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  return safeEqualHex(expected, signature);
}

export function verifyWebhookSignature(rawBody, signature) {
  const secret = razorpayEnv('RAZORPAY_WEBHOOK_SECRET');
  if (!secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}

/** Fetches the payment from Razorpay to learn the real captured amount (never trust the browser). */
export async function fetchPayment(paymentId) {
  return client().payments.fetch(paymentId);
}
