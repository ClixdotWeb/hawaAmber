export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { refreshStorefront, actorOf } from '@/lib/admin';
import { changeOrderStatus, changePaymentStatus, addOrderNote, orderInclude } from '@/lib/orders';
import { ORDER_STATUS, PAYMENT_STATUS } from '@/lib/format';
import { cleanLine, safeLink } from '@/lib/validate';
import { sendOrderStatus } from '@/lib/mailer';

export const GET = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: { ...orderInclude, user: { select: { id: true, name: true, email: true } } },
  });
  if (!order) throw new ApiError('Order not found.', 404);
  const { accessKey, idempotencyKey, ...safe } = order;
  return ok(safe);
}, 'admin get order');

// PATCH { action: 'status', status, note, courierName, trackingNumber, trackingUrl, notifyCustomer }
//       { action: 'payment', paymentStatus, note } | { action: 'note', note } | { action: 'tracking', ... }
export const PATCH = route(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const body = await readJson(req);
  const actor = actorOf(admin);
  const note = cleanLine(body.note, 500);
  let order;

  if (body.action === 'status') {
    if (!ORDER_STATUS[body.status]) throw new ApiError('Invalid status.', 400);
    order = await changeOrderStatus(id, body.status, {
      actor, note,
      courierName: body.courierName !== undefined ? cleanLine(body.courierName, 80) : undefined,
      trackingNumber: body.trackingNumber !== undefined ? cleanLine(body.trackingNumber, 80) : undefined,
      trackingUrl: body.trackingUrl !== undefined ? safeLink(body.trackingUrl) : undefined,
    });
    refreshStorefront(); // stock may have changed (cancellation restock)
    if (body.notifyCustomer !== false) sendOrderStatus(order).catch(() => {});
  } else if (body.action === 'payment') {
    if (!PAYMENT_STATUS[body.paymentStatus]) throw new ApiError('Invalid payment status.', 400);
    order = await changePaymentStatus(id, body.paymentStatus, { actor, note });
  } else if (body.action === 'note') {
    order = await addOrderNote(id, body.note, actor);
  } else if (body.action === 'tracking') {
    await prisma.order.update({
      where: { id },
      data: { courierName: cleanLine(body.courierName, 80), trackingNumber: cleanLine(body.trackingNumber, 80), trackingUrl: safeLink(body.trackingUrl) },
    });
    await prisma.orderEvent.create({ data: { orderId: id, type: 'NOTE', note: 'Tracking details updated', actor } });
    order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  } else {
    throw new ApiError('Unknown action.', 400);
  }
  const { accessKey, idempotencyKey, ...safe } = order;
  return ok(safe);
}, 'admin update order');
