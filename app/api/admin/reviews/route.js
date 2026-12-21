export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { pageParams } from '@/lib/admin';

const STATUSES = ['PENDING', 'APPROVED', 'HIDDEN'];

// GET /api/admin/reviews?status=PENDING|APPROVED|HIDDEN&page=
export const GET = route(async (req) => {
  await requireAdmin();
  const { sp, page, pageSize, skip } = pageParams(req.url, 30);
  const status = sp.get('status');
  const where = STATUSES.includes(status) ? { status } : {};
  const [total, items, pending] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where, orderBy: { createdAt: 'desc' }, skip, take: pageSize,
      include: { product: { select: { name: true, slug: true } }, user: { select: { email: true, phone: true } } },
    }),
    prisma.review.count({ where: { status: 'PENDING' } }),
  ]);
  return ok({ items, total, pending, page, pages: Math.max(1, Math.ceil(total / pageSize)) });
}, 'admin reviews');

// PATCH { id, status }
export const PATCH = route(async (req) => {
  await requireAdmin();
  const { id, status } = await readJson(req);
  if (!STATUSES.includes(status)) throw new ApiError('Invalid status.', 400);
  return ok(await prisma.review.update({ where: { id: String(id) }, data: { status } }));
}, 'admin update review');

// DELETE { id }
export const DELETE = route(async (req) => {
  await requireAdmin();
  const { id } = await readJson(req);
  await prisma.review.delete({ where: { id: String(id) } });
  return ok({ deleted: true });
}, 'admin delete review');
