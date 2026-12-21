export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { refreshStorefront, parseCategory } from '@/lib/admin';

export const GET = route(async () => {
  await requireAdmin();
  const rows = await prisma.category.findMany({ orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }], include: { _count: { select: { products: true } } } });
  return ok(rows.map(({ _count, ...c }) => ({ ...c, productCount: _count.products })));
}, 'admin list categories');

export const POST = route(async (req) => {
  await requireAdmin();
  const data = parseCategory(await readJson(req));
  const c = await prisma.category.create({ data });
  refreshStorefront();
  return ok(c, 201);
}, 'admin create category');
