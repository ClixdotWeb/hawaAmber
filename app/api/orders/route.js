export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, rateLimit, clientIp, ApiError } from '@/lib/http';
import { getSessionUser, requireUser } from '@/lib/auth';
import { parseCheckout, createOrder, publicOrder, orderInclude } from '@/lib/orders';
import { createGatewayOrder, publicKeyId } from '@/lib/razorpay';
import { sendOrderPlaced, notifyAdminNewOrder } from '@/lib/mailer';

function razorpayPayload(order) {
  return {
    keyId: publicKeyId(),
    razorpayOrderId: order.razorpayOrderId,
    amount: order.total * 100,
    currency: 'INR',
    name: 'HAWA AMBER',
    description: `Order ${order.orderNumber}`,
    prefill: { name: order.customerName, email: order.email, contact: order.phone },
  };
}

// POST /api/orders — place an order (prices, stock and totals are computed on the server)
export const POST = route(async (req) => {
  rateLimit(`checkout:${clientIp(req)}`, 30);
  const input = parseCheckout(await readJson(req));
  const user = await getSessionUser();
  let { order, duplicate } = await createOrder(input, { user });

  if (order.paymentMethod === 'RAZORPAY' && order.status === 'PENDING_PAYMENT') {
    if (!order.razorpayOrderId) {
      try {
        const rzp = await createGatewayOrder(order);
        order = await prisma.order.update({ where: { id: order.id }, data: { razorpayOrderId: rzp.id }, include: orderInclude });
      } catch (err) {
        console.error('[orders] Razorpay order creation failed:', err?.error?.description || err.message);
        throw new ApiError('We could not start the online payment. Please try again in a few minutes, or contact us on WhatsApp.', 502);
      }
    }
    return ok({ order: publicOrder(order), accessKey: order.accessKey, payment: razorpayPayload(order) }, duplicate ? 200 : 201);
  }

  if (!duplicate) {
    sendOrderPlaced(order).catch(() => {});
    notifyAdminNewOrder(order).catch(() => {});
  }
  return ok({ order: publicOrder(order), accessKey: order.accessKey, payment: null }, duplicate ? 200 : 201);
}, 'create order');

// GET /api/orders — the signed-in customer's orders
export const GET = route(async () => {
  const user = await requireUser();
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    include: { items: true },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return ok(orders.map((o) => ({ ...publicOrder(o), accessKey: o.accessKey })));
}, 'list my orders');
