export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { parseCoupon } from '@/lib/admin';

export const GET = route(async () => {
  await requireAdmin();
  return ok(await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } }));
}, 'admin list coupons');

export const POST = route(async (req) => {
  await requireAdmin();
  return ok(await prisma.coupon.create({ data: parseCoupon(await readJson(req)) }), 201);
}, 'admin create coupon');
