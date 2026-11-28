// Server-side catalogue queries. Every storefront page reads products through here — nothing is hard-coded.
import { prisma } from './prisma';
import { MAX_HERO_BANNERS } from './banner-specs';
import { PRODUCT_TYPES, VARIANT_TYPES, GENDERS, tintFor } from './format';
import { withRatings } from './reviews';
import { searchTerms, searchWords } from './search-terms';

const variantOrder = [{ sortOrder: 'asc' }, { price: 'desc' }];

const cardInclude = {
  images: { orderBy: { sortOrder: 'asc' } },
  variants: { where: { isActive: true }, orderBy: variantOrder },
  categories: { where: { isVisible: true }, select: { id: true, name: true, slug: true, kind: true } },
};

export const isAvailable = (v) => v.isActive && v.stock > 0;

/** Shapes a product row into what product cards need. `preferType` picks e.g. the Attar variant. */
export function toCard(p, { preferType, min = null, max = null } = {}) {
  const inRange = (v) => (min === null || v.price >= min) && (max === null || v.price <= max);
  const pool = p.variants.filter((v) => (!preferType || v.type === preferType) && inRange(v));
  const variants = pool.length ? pool : p.variants;
  const sorted = [...variants].sort((a, b) => a.price - b.price);
  const cheapest = sorted[0];
  const firstAvailable = sorted.find(isAvailable);
  const family = p.categories.find((c) => c.kind === 'family');
  // In a format listing (Attar, Car Perfume) lead with that format's photos — alt ends with " — <variant label>".
  const typed = preferType && pool.length ? p.images.filter((im) => pool.some((v) => (im.alt || '').endsWith(` — ${v.label}`))) : [];
  const shown = typed.length ? typed : p.images;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    productType: p.productType,
    typeLabel: PRODUCT_TYPES[p.productType] || 'Fragrance',
    shortDescription: p.shortDescription || '',
    family: family?.name || '',
    tint: tintFor(family?.slug, p.productType),
    gender: p.gender,
    image: shown[0]?.url || '',
    hoverImage: shown[1]?.url || '',
    alt: shown[0]?.alt || p.name,
    fromPrice: cheapest?.price ?? null,
    compareAt: cheapest?.compareAtPrice && cheapest.compareAtPrice > cheapest.price ? cheapest.compareAtPrice : null,
    variantCount: variants.length,
    singlePrice: new Set(variants.map((v) => v.price)).size <= 1,
    inStock: Boolean(firstAvailable),
    sizes: [...new Set(variants.map((v) => v.label.replace(/ (Attar|Car Perfume)$/i, '')))],
    quickVariant: firstAvailable
      ? { id: firstAvailable.id, label: firstAvailable.label, price: firstAvailable.price }
      : null,
    // every size shown on this card, for the quick size picker
    options: [...variants].sort((a, b) => a.sortOrder - b.sortOrder || b.price - a.price).map((v) => ({
      id: v.id, label: v.label, price: v.price,
      compareAtPrice: v.compareAtPrice && v.compareAtPrice > v.price ? v.compareAtPrice : null,
      inStock: isAvailable(v),
    })),
    preferType: preferType && pool.length ? preferType : '',
    narrowed: pool.length > 0 && pool.length < p.variants.length,
    isBestSeller: p.isBestSeller,
    isFeatured: p.isFeatured,
  };
}

export async function getVisibleCategories({ kind, homeOnly = false } = {}) {
  return prisma.category.findMany({
    where: { isVisible: true, ...(kind ? { kind } : {}), ...(homeOnly ? { showOnHome: true } : {}) },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
}

export async function getCategoryBySlug(slug) {
  if (!slug) return null;
  return prisma.category.findFirst({ where: { slug: String(slug), isVisible: true } });
}

export const SORTS = {
  newest: 'Newest',
  featured: 'Featured',
  bestsellers: 'Best Sellers',
  price_asc: 'Price: Low to High',
  price_desc: 'Price: High to Low',
};

/** Parses URL search params into a normalised filter object. */
export function parseFilters(sp = {}) {
  const get = (k) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]) || '';
  const num = (k) => {
    const n = parseInt(get(k), 10);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  const sort = get('sort');
  return {
    q: get('q').trim().slice(0, 80),
    category: get('category').slice(0, 80),
    family: get('family').slice(0, 80),
    type: Object.keys(PRODUCT_TYPES).includes(get('type')) ? get('type') : '',
    format: Object.keys(VARIANT_TYPES).includes(get('format')) ? get('format') : '',
    gender: Object.keys(GENDERS).includes(get('gender')) ? get('gender') : '',
    min: num('min'),
    max: num('max'),
    inStock: get('inStock') === '1',
    sort: SORTS[sort] ? sort : 'featured',
    page: Math.max(1, num('page') || 1),
  };
}

function buildWhere(f, category) {
  const AND = [{ isActive: true }, { variants: { some: { isActive: true } } }];
  let preferType = f.format || '';

  if (category) {
    if (category.kind === 'format' && category.variantType) {
      preferType = category.variantType;
    } else {
      AND.push({ categories: { some: { id: category.id } } });
    }
  }
  if (f.family) AND.push({ categories: { some: { slug: f.family, kind: 'family' } } });
  if (f.type) AND.push({ productType: f.type });
  if (f.gender) AND.push({ gender: f.gender });

  const variantCond = { isActive: true };
  if (preferType) variantCond.type = preferType;
  if (f.inStock) variantCond.stock = { gt: 0 };
  if (f.min !== null || f.max !== null) {
    variantCond.price = { ...(f.min !== null ? { gte: f.min } : {}), ...(f.max !== null ? { lte: f.max } : {}) };
  }
  if (Object.keys(variantCond).length > 1) AND.push({ variants: { some: variantCond } });

  if (f.q) {
    // the whole phrase (any spelling), or — for several words — every word somewhere in the product
    const words = searchWords(f.q);
    AND.push({
      OR: [
        ...searchTerms(f.q).map(textMatch),
        ...(words.length ? [{ AND: words.map((spellings) => ({ OR: spellings.map(textMatch) })) }] : []),
      ],
    });
  }
  return { where: { AND }, preferType };
}

// one spelling of the search text → conditions over name, notes, categories, sizes, SKU and product type
function textMatch(q) {
  const typeHits = Object.entries(PRODUCT_TYPES).filter(([, l]) => l.toLowerCase().includes(q.toLowerCase())).map(([k]) => k);
  const formatHits = Object.entries(VARIANT_TYPES).filter(([, l]) => l.toLowerCase().includes(q.toLowerCase())).map(([k]) => k);
  return {
    OR: [
      { name: { contains: q, mode: 'insensitive' } },
      { shortDescription: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { topNotes: { contains: q, mode: 'insensitive' } },
      { heartNotes: { contains: q, mode: 'insensitive' } },
      { baseNotes: { contains: q, mode: 'insensitive' } },
      { categories: { some: { name: { contains: q, mode: 'insensitive' } } } },
      { variants: { some: { isActive: true, OR: [{ label: { contains: q, mode: 'insensitive' } }, { sku: { contains: q, mode: 'insensitive' } }] } } },
      ...(typeHits.length ? [{ productType: { in: typeHits } }] : []),
      ...(formatHits.length ? [{ variants: { some: { isActive: true, type: { in: formatHits } } } }] : []),
    ],
  };
}

async function unitsSoldByProduct(ids) {
  if (!ids.length) return {};
  const rows = await prisma.orderItem.groupBy({
    by: ['productId'],
    where: { productId: { in: ids }, order: { status: { notIn: ['CANCELLED', 'PENDING_PAYMENT'] } } },
    _sum: { quantity: true },
  });
  return Object.fromEntries(rows.map((r) => [r.productId, r._sum.quantity || 0]));
}

/**
 * Lists products for the shop page. Filters run in the database; ordering by price uses the
 * lowest active variant price (computed from a lean query), then only the requested page is loaded.
 */
export async function listProducts(filters, { pageSize = 12 } = {}) {
  const category = filters.category ? await getCategoryBySlug(filters.category) : null;
  const { where, preferType } = buildWhere(filters, category);

  const lean = await prisma.product.findMany({
    where,
    select: {
      id: true, createdAt: true, isFeatured: true, isBestSeller: true, sortOrder: true,
      variants: { where: { isActive: true, ...(preferType ? { type: preferType } : {}), ...(filters.min !== null || filters.max !== null ? { price: { ...(filters.min !== null ? { gte: filters.min } : {}), ...(filters.max !== null ? { lte: filters.max } : {}) } } : {}) }, select: { price: true } },
    },
  });

  const minPrice = (p) => (p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : Infinity);
  const byNewest = (a, b) => b.createdAt - a.createdAt;
  let sold = {};
  if (filters.sort === 'bestsellers') sold = await unitsSoldByProduct(lean.map((p) => p.id));

  const cmp = {
    newest: byNewest,
    price_asc: (a, b) => minPrice(a) - minPrice(b) || byNewest(a, b),
    price_desc: (a, b) => minPrice(b) - minPrice(a) || byNewest(a, b),
    featured: (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.sortOrder - b.sortOrder || byNewest(a, b),
    bestsellers: (a, b) => Number(b.isBestSeller) - Number(a.isBestSeller) || (sold[b.id] || 0) - (sold[a.id] || 0) || byNewest(a, b),
  }[filters.sort];
  lean.sort(cmp);

  const total = lean.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(filters.page, pages);
  const ids = lean.slice((page - 1) * pageSize, page * pageSize).map((p) => p.id);

  const rows = ids.length ? await prisma.product.findMany({ where: { id: { in: ids } }, include: cardInclude }) : [];
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  const items = await withRatings(ids.map((id) => byId[id]).filter(Boolean).map((p) => toCard(p, { preferType, min: filters.min, max: filters.max })));

  return { items, total, page, pages, category, preferType };
}

export async function getProductCards(where, { take = 8, orderBy = [{ sortOrder: 'asc' }, { createdAt: 'desc' }] } = {}) {
  const rows = await prisma.product.findMany({
    where: { isActive: true, variants: { some: { isActive: true } }, ...where },
    include: cardInclude,
    orderBy,
    take,
  });
  return withRatings(rows.map((p) => toCard(p)));
}

export async function getProductBySlug(slug) {
  const p = await prisma.product.findFirst({
    where: { slug: String(slug), isActive: true },
    include: {
      images: { orderBy: { sortOrder: 'asc' } },
      variants: { where: { isActive: true }, orderBy: variantOrder },
      categories: { where: { isVisible: true }, orderBy: { sortOrder: 'asc' } },
    },
  });
  if (!p || p.variants.length === 0) return null;
  return p;
}

export async function getRelatedProducts(product, take = 4) {
  const familyIds = product.categories.filter((c) => c.kind === 'family').map((c) => c.id);
  const sameFamily = familyIds.length
    ? await getProductCards({ id: { not: product.id }, categories: { some: { id: { in: familyIds } } } }, { take })
    : [];
  if (sameFamily.length >= take) return sameFamily;
  const more = await getProductCards(
    { id: { notIn: [product.id, ...sameFamily.map((p) => p.id)] }, productType: product.productType },
    { take: take - sameFamily.length },
  );
  return [...sameFamily, ...more];
}

export async function getActiveBanners(placement) {
  return prisma.banner.findMany({
    where: { placement, isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    ...(placement === 'HERO' ? { take: MAX_HERO_BANNERS } : {}),
  });
}
