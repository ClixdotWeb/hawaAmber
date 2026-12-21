export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { refreshStorefront } from '@/lib/admin';
import { giftBoxInclude, parseGiftBoxInput, adminGiftBox } from '@/lib/giftboxes';

// GET /api/admin/gift-boxes?q=&status=active|inactive
export const GET = route(async (req) => {
  await requireAdmin();
  const sp = new URL(req.url).searchParams;
  const q = String(sp.get('q') || '').trim().slice(0, 80);
  const status = sp.get('status');
  const rows = await prisma.giftBox.findMany({
    where: {
      deletedAt: null,
      ...(status === 'active' ? { isActive: true } : status === 'inactive' ? { isActive: false } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { slug: { contains: q, mode: 'insensitive' } }] } : {}),
    },
    include: giftBoxInclude,
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: 200,
  });
  return ok(rows.map(adminGiftBox));
}, 'admin list gift boxes');

export const POST = route(async (req) => {
  await requireAdmin();
  const { data, items } = await parseGiftBoxInput(await readJson(req));
  const created = await prisma.giftBox.create({ data: { ...data, items: { create: items } }, include: giftBoxInclude });
  refreshStorefront();
  return ok(adminGiftBox(created), 201);
}, 'admin create gift box');
