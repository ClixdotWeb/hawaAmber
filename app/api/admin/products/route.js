export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { parseProductBody, assignSkus, withTypeCategory, adminProductSummary, refreshStorefront, pageParams, actorOf } from '@/lib/admin';
import { PRODUCT_TYPES } from '@/lib/format';

// GET /api/admin/products?q=&type=&status=active|inactive|featured|bestseller|outofstock&page=
export const GET = route(async (req) => {
  await requireAdmin();
  const { sp, page, pageSize, skip } = pageParams(req.url, 25);
  const q = (sp.get('q') || '').trim().slice(0, 80);
  const type = sp.get('type');
  const status = sp.get('status');
  const AND = [];
  if (q) AND.push({ OR: [{ name: { contains: q, mode: 'insensitive' } }, { variants: { some: { sku: { contains: q, mode: 'insensitive' } } } }] });
  if (type && PRODUCT_TYPES[type]) AND.push({ productType: type });
  if (status === 'active') AND.push({ isActive: true });
  if (status === 'inactive') AND.push({ isActive: false });
  if (status === 'featured') AND.push({ isFeatured: true });
  if (status === 'bestseller') AND.push({ isBestSeller: true });
  if (status === 'outofstock') AND.push({ variants: { some: { isActive: true, stock: { lte: 0 } } } });
  if (status === 'noimage') AND.push({ images: { none: {} } });
  const where = { AND };
  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: { variants: { select: { price: true, stock: true, isActive: true } }, images: { take: 1, orderBy: { sortOrder: 'asc' } }, categories: { select: { name: true } } },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: pageSize,
    }),
  ]);
  return ok({ items: rows.map(adminProductSummary), total, page, pages: Math.max(1, Math.ceil(total / pageSize)) });
}, 'admin list products');

// POST /api/admin/products — create a product with variants, images and categories
export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const { data, categoryIds, variants, images } = parseProductBody(await readJson(req));
  if (await prisma.product.findUnique({ where: { slug: data.slug } })) throw new ApiError('Another product already uses this URL (slug).', 409, { field: 'slug' });
  await assignSkus(variants);
  const catIds = await withTypeCategory(categoryIds, data.productType);
  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        ...data,
        categories: { connect: catIds.map((id) => ({ id })) },
        variants: { create: variants.map(({ id, originalStock, ...v }) => v) },
        images: { create: images.map((im, i) => ({ ...im, sortOrder: i })) },
      },
      include: { variants: true },
    });
    for (const v of created.variants.filter((x) => x.stock > 0)) {
      await tx.stockMovement.create({ data: { variantId: v.id, change: v.stock, resultingStock: v.stock, reason: 'ADMIN_SET', note: 'Initial stock', actor: actorOf(admin) } });
    }
    return created;
  });
  refreshStorefront();
  return ok({ id: product.id }, 201);
}, 'admin create product');
