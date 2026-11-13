export const dynamic = 'force-dynamic';

import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { ok, route, ApiError } from '@/lib/http';
import { getSessionUser } from '@/lib/auth';
import { publicOrder, orderInclude } from '@/lib/orders';
import { publicKeyId } from '@/lib/razorpay';

const sameKey = (a, b) => {
  const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
};

// GET /api/orders/:id?key=… — visible to the owner, an admin, or whoever holds the order's secret key
export const GET = route(async (req, { params }) => {
  const { id } = await params;
  const key = new URL(req.url).searchParams.get('key');
  const order = await prisma.order.findUnique({ where: { id: String(id) }, include: orderInclude });
  const user = await getSessionUser();
  const allowed = order && (sameKey(key, order.accessKey) || (user && (user.role === 'admin' || user.id === order.userId)));
  if (!allowed) throw new ApiError('Order not found.', 404);
  const data = publicOrder(order);
  if (order.status === 'PENDING_PAYMENT' && order.razorpayOrderId) {
    data.payment = {
      keyId: publicKeyId(), razorpayOrderId: order.razorpayOrderId, amount: order.total * 100, currency: 'INR',
      name: 'HAWA AMBER', description: `Order ${order.orderNumber}`,
      prefill: { name: order.customerName, email: order.email, contact: order.phone },
    };
  }
  return ok(data);
}, 'get order');
