export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { refreshStorefront, pageParams, actorOf } from '@/lib/admin';
import { PRODUCT_TYPES } from '@/lib/format';

// GET /api/admin/inventory?q=&type=&filter=out|low&page= — one row per variant
export const GET = route(async (req) => {
  await requireAdmin();
  const { sp, page, pageSize, skip } = pageParams(req.url, 50);
  const q = (sp.get('q') || '').trim().slice(0, 80);
  const type = sp.get('type');
  const filter = sp.get('filter');
  const low = Math.max(1, parseInt(sp.get('low'), 10) || 5);
  const AND = [];
  if (q) AND.push({ OR: [{ sku: { contains: q, mode: 'insensitive' } }, { label: { contains: q, mode: 'insensitive' } }, { product: { name: { contains: q, mode: 'insensitive' } } }] });
  if (type && PRODUCT_TYPES[type]) AND.push({ product: { productType: type } });
  if (filter === 'out') AND.push({ stock: { lte: 0 } });
  if (filter === 'low') AND.push({ stock: { gt: 0, lte: low } });
  const where = { AND };
  const [total, rows] = await Promise.all([
    prisma.productVariant.count({ where }),
    prisma.productVariant.findMany({
      where,
      include: { product: { select: { id: true, name: true, productType: true, isActive: true } } },
      orderBy: [{ product: { sortOrder: 'asc' } }, { product: { name: 'asc' } }, { sortOrder: 'asc' }],
      skip,
      take: pageSize,
    }),
  ]);
  return ok({
    items: rows.map((v) => ({
      id: v.id, sku: v.sku, label: v.label, type: v.type, price: v.price, stock: v.stock, isActive: v.isActive,
      productId: v.product.id, productName: v.product.name, productType: v.product.productType, productActive: v.product.isActive,
    })),
    total, page, pages: Math.max(1, Math.ceil(total / pageSize)),
  });
}, 'admin inventory');

// PATCH /api/admin/inventory { updates: [{ variantId, stock, expected }] | [{ variantId, adjust }] , note }
// `expected` = the stock value shown to the admin; the write fails if an order changed it meanwhile.
export const PATCH = route(async (req) => {
  const admin = await requireAdmin();
  const body = await readJson(req);
  const updates = Array.isArray(body.updates) ? body.updates.slice(0, 500) : [];
  if (!updates.length) throw new ApiError('No stock changes to save.', 400);
  const note = String(body.note || '').slice(0, 200);
  const actor = actorOf(admin);

  const results = await prisma.$transaction(async (tx) => {
    const out = [];
    for (const u of updates) {
      const id = String(u.variantId || '');
      const v = await tx.productVariant.findUnique({ where: { id }, select: { id: true, stock: true, sku: true } });
      if (!v) throw new ApiError('A variant in this update no longer exists. Reload the page.', 404);
      let next;
      if (u.adjust !== undefined) {
        const adj = Number(u.adjust);
        if (!Number.isInteger(adj) || adj === 0) throw new ApiError(`Invalid adjustment for ${v.sku}.`, 400);
        const res = await tx.productVariant.updateMany({ where: { id, stock: { gte: Math.max(0, -adj) } }, data: { stock: { increment: adj } } });
        if (res.count !== 1) throw new ApiError(`${v.sku}: stock cannot go below zero.`, 409);
        next = (await tx.productVariant.findUnique({ where: { id }, select: { stock: true } })).stock;
        await tx.stockMovement.create({ data: { variantId: id, change: adj, resultingStock: next, reason: 'ADMIN_ADJUST', note, actor } });
      } else {
        next = Number(u.stock);
        if (!Number.isInteger(next) || next < 0 || next > 1_000_000) throw new ApiError(`Stock for ${v.sku} must be a whole number of 0 or more.`, 400);
        const expected = u.expected === undefined ? v.stock : Number(u.expected);
        if (next === expected) continue;
        const res = await tx.productVariant.updateMany({ where: { id, stock: expected }, data: { stock: next } });
        if (res.count !== 1) throw new ApiError(`Stock of ${v.sku} changed (an order was placed) since you loaded the page. Reload and try again.`, 409);
        await tx.stockMovement.create({ data: { variantId: id, change: next - expected, resultingStock: next, reason: 'ADMIN_SET', note, actor } });
      }
      out.push({ variantId: id, stock: next });
    }
    return out;
  });
  refreshStorefront();
  return ok({ updated: results });
}, 'admin update inventory');
