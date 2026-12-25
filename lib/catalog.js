// Server-side catalogue queries. Every storefront page reads products through here — nothing is hard-coded.
import { prisma } from './prisma';
import { MAX_HERO_BANNERS } from './banner-specs';
import { PRODUCT_TYPES, VARIANT_TYPES, GENDERS, TYPE_CATEGORY, GIFT_TAG, isPhotoOf, photoRank, photoTag, tintFor } from './format';
import { withRatings } from './reviews';
import { searchTerms, searchWords } from './search-terms';

const variantOrder = [{ sortOrder: 'asc' }, { price: 'desc' }];

const cardInclude = {
  images: { orderBy: { sortOrder: 'asc' } },
  variants: { where: { isActive: true }, orderBy: variantOrder },
  categories: { where: { isVisible: true }, select: { id: true, name: true, slug: true, kind: true } },
};

export const isAvailable = (v) => v.isActive && v.stock > 0;

// A listing can show only some of a product's sizes. `type` is the format the card links to.
// Perfumes = the spray bottles (plus sizes the admin left as "Standard"), never the attar / car perfume sizes,
// and not the 20 ml bottle: that one is sold in the Combo (client request, 2026-12-02).
export const formatScope = (type) => (type ? { type, types: [type], sizeMl: null } : null);
export const PERFUME_SCOPE = { type: 'SPRAY', types: ['SPRAY', 'STANDARD'], sizeMl: null, notSizeMl: 20 };
// Combo = every perfume's 20 ml bottle, plus combo products created in the admin.
export const COMBO_SCOPE = { type: 'SPRAY', types: ['SPRAY', 'STANDARD'], sizeMl: 20 };

const isSize = (v, ml) => v.sizeMl === ml || String(v.label).replace(/\s+/g, '').toLowerCase() === `${ml}ml`;
export const inScope = (v, scope) => !scope || (scope.types.includes(v.type) && (!scope.sizeMl || isSize(v, scope.sizeMl)) && !(scope.notSizeMl && isSize(v, scope.notSizeMl)));
const sizeWhere = (ml) => ({ OR: [{ sizeMl: ml }, { label: { in: [`${ml} ml`, `${ml}ml`], mode: 'insensitive' } }] });
const scopeWhere = (scope) => (scope ? {
  type: { in: scope.types },
  ...(scope.sizeMl ? sizeWhere(scope.sizeMl) : {}),
  ...(scope.notSizeMl ? { NOT: sizeWhere(scope.notSizeMl) } : {}),
} : {});

/** The sizes a listing shows: those in its scope and price range, or all of them when none match. */
function shownVariants(all, { scope, min = null, max = null }) {
  const inRange = (v) => (min === null || v.price >= min) && (max === null || v.price <= max);
  const scoped = all.filter((v) => inScope(v, scope) && inRange(v));
  if (scoped.length) return { variants: scoped, scoped: Boolean(scope) };
  const ranged = all.filter(inRange);
  return { variants: ranged.length ? ranged : all, scoped: false };
}

/** Products that have a size in the scope. `base` = extra conditions (stock, price) on that same size. */
function scopedProducts(scope, base = { isActive: true }) {
  const own = { variants: { some: { ...base, ...scopeWhere(scope) } } };
  if (scope !== COMBO_SCOPE) return own;
  return {
    OR: [
      { productType: 'PERFUME', ...own },
      { productType: { not: 'PERFUME' }, categories: { some: { slug: 'combo' } }, variants: { some: base } },
      { productType: 'COMBO', variants: { some: base } },
    ],
  };
}

/** Shapes a product row into what product cards need. `scope` picks e.g. the Attar sizes. */
export function toCard(p, { scope = null, min = null, max = null, lead = '' } = {}) {
  const { variants, scoped } = shownVariants(p.variants, { scope: p.productType === 'PERFUME' || scope !== COMBO_SCOPE ? scope : null, min, max });
  const sorted = [...variants].sort((a, b) => a.price - b.price);
  const cheapest = sorted[0];
  const firstAvailable = sorted.find(isAvailable);
  const family = p.categories.find((c) => c.kind === 'family');
  // In a format listing (Attar, Car Perfume) lead with that format's photos — alt ends with " — <variant label>".
  // best fitting photos first (e.g. the Combo photos lead the Combo card, ahead of the general perfume photos)
  const fit = (im) => Math.max(...variants.map((v) => photoRank(im, v)));
  const typed = scoped ? p.images.filter((im) => variants.some((v) => isPhotoOf(im, v))).sort((a, b) => fit(b) - fit(a)) : [];
  // a listing can ask for photos with a given tag first (the Gift page leads with the gift box photos)
  const tagged = lead ? p.images.filter((im) => photoTag(im.alt) === lead) : [];
  const shown = tagged.length ? [...tagged, ...p.images.filter((im) => !tagged.includes(im))] : typed.length ? typed : p.images;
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
    preferType: scoped ? scope.type : '',
    preferSize: scoped ? scope.sizeMl : null,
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
  const isCombo = category?.slug === 'combo';
  const isFormat = category?.kind === 'format' && category.variantType;
  let scope = formatScope(f.format);

  if (isFormat) scope = formatScope(category.variantType);
  else if (isCombo || f.type === 'COMBO') scope = COMBO_SCOPE;
  else if (!scope && (category?.slug === 'perfume' || f.type === 'PERFUME')) scope = PERFUME_SCOPE;
  if (category && !isFormat && !isCombo) {
    // a product line lists every product of its type, even when its category was not ticked in the admin;
    // the Gift page also lists every product sold in a gift box
    const ofType = Object.keys(TYPE_CATEGORY).find((t) => TYPE_CATEGORY[t] === category.slug);
    const giftBoxes = category.slug === 'gift' ? [{ variants: { some: { isActive: true, type: 'GIFT_BOX' } } }] : [];
    AND.push({ OR: [{ categories: { some: { id: category.id } } }, ...(ofType ? [{ productType: ofType }] : []), ...giftBoxes] });
  }
  if (f.family) AND.push({ categories: { some: { slug: f.family, kind: 'family' } } });
  if (f.type && !(f.type === 'COMBO' && scope === COMBO_SCOPE)) AND.push({ productType: f.type });
  if (f.gender) AND.push({ gender: f.gender });

  const variantCond = { isActive: true };
  if (f.inStock) variantCond.stock = { gt: 0 };
  if (f.min !== null || f.max !== null) {
    variantCond.price = { ...(f.min !== null ? { gte: f.min } : {}), ...(f.max !== null ? { lte: f.max } : {}) };
  }
  if (scope || Object.keys(variantCond).length > 1) AND.push(scopedProducts(scope, variantCond));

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
  return { where: { AND }, scope };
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
  const { where, scope } = buildWhere(filters, category);
  // on the Gift page a product's gift box size sets the card's price (other products show all their sizes)
  const isGift = category?.slug === 'gift';
  const view = { scope: scope || (isGift ? formatScope('GIFT_BOX') : null), min: filters.min, max: filters.max, lead: isGift ? GIFT_TAG : '' };

  const lean = await prisma.product.findMany({
    where,
    select: {
      id: true, createdAt: true, isFeatured: true, isBestSeller: true, sortOrder: true,
      variants: { where: { isActive: true }, select: { price: true, type: true, sizeMl: true, label: true } },
    },
  });

  const minPrice = (p) => Math.min(...shownVariants(p.variants, view).variants.map((v) => v.price));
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
  const items = await withRatings(ids.map((id) => byId[id]).filter(Boolean).map((p) => toCard(p, view)));

  return { items, total, page, pages, category };
}

export async function getProductCards(where, { take = 8, orderBy = [{ sortOrder: 'asc' }, { createdAt: 'desc' }], scope = null } = {}) {
  const rows = await prisma.product.findMany({
    where: { AND: [{ isActive: true, variants: { some: { isActive: true } }, ...where }, ...(scope ? [scopedProducts(scope)] : [])] },
    include: cardInclude,
    orderBy,
    take,
  });
  return withRatings(rows.map((p) => toCard(p, { scope })));
}

/** Homepage tabs, in menu order. Only tabs with products whose category is visible. `where` narrows them (e.g. featured). */
export async function getBrowseTabs(where, categories, { take = 8 } = {}) {
  const tabs = [
    { slug: 'perfume', label: 'Perfume', where: { productType: 'PERFUME' }, scope: PERFUME_SCOPE },
    { slug: 'attar', label: 'Attar', scope: formatScope('ATTAR') },
    { slug: 'body-lotion', label: 'Body Lotion', where: { productType: 'BODY_LOTION' } },
    { slug: 'bakhoor', label: 'Bakhoor', where: { productType: 'BAKHOOR' } },
    { slug: 'bakhoor-burner', label: 'Bakhoor Burner', where: { productType: 'BAKHOOR_BURNER' } },
    { slug: 'gift', label: 'Gift', where: { productType: 'GIFT' } },
    { slug: 'combo', label: 'Combo', scope: COMBO_SCOPE },
  ].filter((t) => categories.some((c) => c.slug === t.slug));
  const lists = await Promise.all(tabs.map((t) => getProductCards({ ...where, ...t.where }, { take, scope: t.scope || null })));
  return tabs.map(({ slug, label }, i) => ({ slug, label, products: lists[i] })).filter((t) => t.products.length);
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
