export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, rateLimit, clientIp, ApiError } from '@/lib/http';
import { normalizePhone } from '@/lib/validate';
import { ORDER_STATUS } from '@/lib/format';

// POST /api/orders/track { orderNumber, phone } → limited status information
export const POST = route(async (req) => {
  rateLimit(`track:${clientIp(req)}`, 20);
  const body = await readJson(req);
  const orderNumber = String(body.orderNumber || '').trim().toUpperCase().replace(/\s+/g, '');
  const phone = normalizePhone(body.phone);
  if (!orderNumber || phone.length !== 10) throw new ApiError('Enter your order number and the mobile number used at checkout.', 400);
  const o = await prisma.order.findUnique({
    where: { orderNumber },
    include: { items: { select: { productName: true, variantLabel: true, quantity: true } }, events: { where: { type: 'STATUS' }, orderBy: { createdAt: 'asc' } } },
  });
  if (!o || o.phone !== phone) throw new ApiError('No order matches these details.', 404);
  return ok({
    orderNumber: o.orderNumber,
    status: o.status,
    statusLabel: ORDER_STATUS[o.status],
    createdAt: o.createdAt,
    total: o.total,
    courierName: o.courierName,
    trackingNumber: o.trackingNumber,
    trackingUrl: o.trackingUrl,
    items: o.items,
    timeline: o.events.map((e) => ({ status: e.to, at: e.createdAt })),
  });
}, 'track order');
