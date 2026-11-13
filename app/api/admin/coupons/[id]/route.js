export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { parseCoupon } from '@/lib/admin';

export const PUT = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  return ok(await prisma.coupon.update({ where: { id }, data: parseCoupon(await readJson(req)) }));
}, 'admin update coupon');

export const DELETE = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  await prisma.coupon.delete({ where: { id } });
  return ok(true);
}, 'admin delete coupon');
