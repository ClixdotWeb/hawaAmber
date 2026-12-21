export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { parseProductBody, assignSkus, withTypeCategory, refreshStorefront, actorOf } from '@/lib/admin';
import { deleteIfUnreferenced } from '@/lib/file-storage';

const fullInclude = {
  variants: { orderBy: { sortOrder: 'asc' } },
  images: { orderBy: { sortOrder: 'asc' } },
  categories: { select: { id: true, name: true } },
};

export const GET = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const p = await prisma.product.findUnique({ where: { id }, include: fullInclude });
  if (!p) throw new ApiError('Product not found.', 404);
  return ok({ ...p, categoryIds: p.categories.map((c) => c.id) });
}, 'admin get product');

// PUT — full update. Variants are diffed: matched by id → updated, new → created, missing → removed.
export const PUT = route(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const { data, categoryIds, variants, images } = parseProductBody(await readJson(req));
  const current = await prisma.product.findUnique({ where: { id }, include: { variants: true, images: true } });
  if (!current) throw new ApiError('Product not found.', 404);
  const slugOwner = await prisma.product.findUnique({ where: { slug: data.slug }, select: { id: true } });
  if (slugOwner && slugOwner.id !== id) throw new ApiError('Another product already uses this URL (slug).', 409, { field: 'slug' });

  await assignSkus(variants, id);
  const catIds = await withTypeCategory(categoryIds, data.productType);

  const existingById = Object.fromEntries(current.variants.map((v) => [v.id, v]));
  const keepIds = new Set(variants.filter((v) => v.id && existingById[v.id]).map((v) => v.id));
  const actor = actorOf(admin);

  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id }, data: { ...data, categories: { set: catIds.map((cid) => ({ id: cid })) } } });

    // Remove variants dropped from the form first (frees their SKU / label for reuse)
    const removed = current.variants.filter((v) => !keepIds.has(v.id)).map((v) => v.id);
    if (removed.length) await tx.productVariant.deleteMany({ where: { id: { in: removed } } });

    // Labels and SKUs are unique: park the ones that change first, so sizes can swap them
    for (const v of variants) {
      const prev = v.id && existingById[v.id];
      if (prev && (prev.label !== v.label || prev.sku !== v.sku)) {
        await tx.productVariant.update({ where: { id: v.id }, data: { label: `~${v.id}`, sku: `~${v.id}` } });
      }
    }

    for (const v of variants) {
      const { id: vid, stock, originalStock, ...fields } = v;
      const prev = vid && existingById[vid];
      if (prev) {
        // Stock is written only if the admin changed it, and only if no order changed it since the form loaded.
        const base = originalStock ?? prev.stock;
        const stockChanged = stock !== base;
        const res = await tx.productVariant.updateMany({
          where: { id: vid, ...(stockChanged ? { stock: base } : {}) },
          data: { ...fields, ...(stockChanged ? { stock } : {}) },
        });
        if (res.count !== 1) throw new ApiError(`Stock of "${v.label}" changed (an order was placed) while you were editing. Reload and try again.`, 409);
        if (stockChanged) {
          await tx.stockMovement.create({ data: { variantId: vid, change: stock - base, resultingStock: stock, reason: 'ADMIN_SET', actor } });
        }
      } else {
        const created = await tx.productVariant.create({ data: { ...fields, stock, productId: id } });
        if (stock > 0) await tx.stockMovement.create({ data: { variantId: created.id, change: stock, resultingStock: stock, reason: 'ADMIN_SET', note: 'Initial stock', actor } });
      }
    }

    await tx.productImage.deleteMany({ where: { productId: id } });
    if (images.length) await tx.productImage.createMany({ data: images.map((im, i) => ({ ...im, productId: id, sortOrder: i })) });
  });

  const keptUrls = new Set(images.map((i) => i.url));
  for (const im of current.images) if (!keptUrls.has(im.url)) await deleteIfUnreferenced(im.url);
  refreshStorefront();
  const fresh = await prisma.product.findUnique({ where: { id }, include: fullInclude });
  return ok({ ...fresh, categoryIds: fresh.categories.map((c) => c.id) });
}, 'admin update product');

// PATCH — quick toggles from the product list
export const PATCH = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const body = await readJson(req);
  const data = {};
  for (const k of ['isActive', 'isFeatured', 'isBestSeller']) if (typeof body[k] === 'boolean') data[k] = body[k];
  if (!Object.keys(data).length) throw new ApiError('Nothing to update.', 400);
  const p = await prisma.product.update({ where: { id }, data, select: { id: true, isActive: true, isFeatured: true, isBestSeller: true } });
  refreshStorefront();
  return ok(p);
}, 'admin patch product');

// DELETE — past orders keep their own copy of name / size / price, so history is preserved.
export const DELETE = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const p = await prisma.product.findUnique({ where: { id }, include: { images: true } });
  if (!p) throw new ApiError('Product not found.', 404);
  await prisma.product.delete({ where: { id } });
  for (const im of p.images) await deleteIfUnreferenced(im.url);
  refreshStorefront();
  return ok(true);
}, 'admin delete product');
