export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';

// GET /api/admin/gift-boxes/picker?q= — products with their sizes, for choosing what goes into a gift box
export const GET = route(async (req) => {
  await requireAdmin();
  const q = String(new URL(req.url).searchParams.get('q') || '').trim().slice(0, 80);
  const rows = await prisma.product.findMany({
    where: { isActive: true, ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}) },
    select: { id: true, name: true, variants: { where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { price: 'desc' }], select: { id: true, label: true, price: true, stock: true } } },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    take: 20,
  });
  return ok(rows.filter((p) => p.variants.length));
}, 'admin gift box picker');
