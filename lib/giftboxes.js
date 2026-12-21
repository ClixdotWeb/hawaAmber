// Gift boxes: a bundle of existing products sold at its own price, with optional packaging extras and a gift message.
// Safe on the server only (reads the database). Price maths lives here so the cart quote and the admin agree.
import { prisma } from './prisma';
import { ApiError } from './http';
import { cleanLine, clean, slugify, safeImageUrl } from './validate';

export const MAX_GIFT_MESSAGE = 200;
const MAX_CHOICES = 12;
const MAX_CONTENTS = 30;
const MAX_IMAGES = 12;

export const giftBoxInclude = {
  items: {
    orderBy: { sortOrder: 'asc' },
    include: {
      product: { select: { id: true, name: true, slug: true, isActive: true, images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } } } },
      variant: { select: { id: true, label: true, price: true, stock: true, isActive: true } },
    },
  },
};

const money = (v, label, { nullable = false } = {}) => {
  if (v === '' || v === null || v === undefined) {
    if (nullable) return null;
    throw new ApiError(`${label} is required.`, 400);
  }
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1_000_000) throw new ApiError(`${label} must be a whole number of rupees (0 – 10,00,000).`, 400);
  return n;
};

/** Packaging options as stored: { box: [{label, price}], ribbon: [{label, price}], card: {enabled, label, price} }. */
export function normalizeOptions(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const choices = (list, what) => {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).slice(0, MAX_CHOICES).map((c) => {
      const label = cleanLine(c?.label, 40);
      if (!label) return null;
      if (seen.has(label.toLowerCase())) throw new ApiError(`Two ${what} options are both called "${label}".`, 400);
      seen.add(label.toLowerCase());
      return { label, price: money(c?.price ?? 0, `Price of ${what} "${label}"`) };
    }).filter(Boolean);
  };
  const card = o.card && typeof o.card === 'object' ? o.card : {};
  return {
    box: choices(o.box, 'box type'),
    ribbon: choices(o.ribbon, 'ribbon'),
    card: { enabled: Boolean(card.enabled), label: cleanLine(card.label, 40) || 'Gift message card', price: card.enabled ? money(card.price ?? 0, 'Price of the message card') : 0 },
  };
}

/** The customer-facing shape of a gift box (no admin-only fields). */
export function publicGiftBox(g) {
  const images = (Array.isArray(g.images) ? g.images : []).filter((i) => i?.url);
  const options = normalizeOptionsSafe(g.options);
  return {
    id: g.id,
    name: g.name,
    slug: g.slug,
    description: g.description,
    images,
    image: images[0]?.url || '',
    price: g.price,
    compareAtPrice: g.compareAtPrice && g.compareAtPrice > g.price ? g.compareAtPrice : null,
    stock: Math.max(0, g.stock),
    inStock: g.stock > 0,
    isFeatured: g.isFeatured,
    options,
    hasOptions: options.box.length > 0 || options.ribbon.length > 0 || options.card.enabled,
    items: (g.items || []).map((i) => ({
      id: i.id,
      productName: i.product?.name || '',
      productSlug: i.product?.slug || '',
      variantLabel: i.variant?.label || '',
      quantity: i.quantity,
      image: i.product?.images?.[0]?.url || '',
    })),
  };
}

function normalizeOptionsSafe(raw) {
  try { return normalizeOptions(raw); } catch { return { box: [], ribbon: [], card: { enabled: false, label: 'Gift message card', price: 0 } }; }
}

const visible = { isActive: true, deletedAt: null };

/** Active gift boxes for the storefront. */
export async function getGiftBoxes({ featured = false, limit = 48, q = '' } = {}) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  const rows = await prisma.giftBox.findMany({
    where: {
      ...visible,
      ...(featured ? { isFeatured: true } : {}),
      ...(words.length ? { AND: words.map((w) => ({ OR: [{ name: { contains: w, mode: 'insensitive' } }, { description: { contains: w, mode: 'insensitive' } }] })) } : {}),
    },
    include: giftBoxInclude,
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: limit,
  });
  return rows.map(publicGiftBox);
}

export async function getGiftBoxBySlug(slug) {
  const g = await prisma.giftBox.findFirst({ where: { slug, ...visible }, include: giftBoxInclude });
  return g ? publicGiftBox(g) : null;
}

/** Cart selection → trusted unit price, a readable summary and the order snapshot. Throws a plain message on a bad choice. */
export function priceGiftSelection(gb, sel = {}) {
  const options = normalizeOptionsSafe(gb.options);
  let extra = 0;
  const picked = { box: '', ribbon: '', card: false };
  const parts = [];
  for (const key of ['box', 'ribbon']) {
    const label = cleanLine(sel[key], 40);
    if (!label) continue;
    const c = options[key].find((x) => x.label === label);
    if (!c) throw new Error(`The ${key === 'box' ? 'box type' : 'ribbon'} "${label}" is no longer available for ${gb.name}.`);
    picked[key] = c.label;
    extra += c.price;
    parts.push(c.label);
  }
  if (sel.card) {
    if (!options.card.enabled) throw new Error(`The message card is no longer available for ${gb.name}.`);
    picked.card = true;
    extra += options.card.price;
    parts.push(options.card.label);
  }
  const message = clean(sel.message, MAX_GIFT_MESSAGE).replace(/\s+/g, ' ').trim().slice(0, MAX_GIFT_MESSAGE);
  const contents = (gb.items || []).map((i) => ({ name: i.product?.name || 'Item', variantLabel: i.variant?.label || '', quantity: i.quantity }));
  return {
    unitPrice: gb.price + extra,
    summary: parts.join(' · '),
    meta: { contents, options: picked, message },
  };
}

/** Admin form → database data. Items are returned separately so the caller can replace them in a transaction. */
export async function parseGiftBoxInput(body, { id = '' } = {}) {
  const name = cleanLine(body.name, 120);
  if (name.length < 2) throw new ApiError('Please enter the gift box name.', 400, { field: 'name' });
  const slug = slugify(body.slug || name);
  if (!slug) throw new ApiError('Please enter a valid slug.', 400, { field: 'slug' });
  const clash = await prisma.giftBox.findFirst({ where: { slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
  if (clash) throw new ApiError(`The slug "${slug}" is already used by another gift box.`, 409, { field: 'slug' });

  const price = money(body.price, 'Price');
  if (price < 1) throw new ApiError('Price must be at least ₹1.', 400, { field: 'price' });
  const compareAtPrice = money(body.compareAtPrice, 'MRP', { nullable: true });
  if (compareAtPrice !== null && compareAtPrice <= price) throw new ApiError('MRP must be higher than the price (or leave it empty).', 400, { field: 'compareAtPrice' });
  const stock = money(body.stock, 'Stock');

  const images = (Array.isArray(body.images) ? body.images : []).slice(0, MAX_IMAGES)
    .map((i) => ({ url: safeImageUrl(i?.url), alt: cleanLine(i?.alt, 120) })).filter((i) => i.url);

  const rows = (Array.isArray(body.items) ? body.items : []).slice(0, MAX_CONTENTS);
  if (!rows.length) throw new ApiError('Add at least one product to the gift box.', 400, { field: 'items' });
  const variantIds = rows.map((r) => String(r?.variantId || ''));
  const variants = await prisma.productVariant.findMany({ where: { id: { in: variantIds } }, select: { id: true, productId: true } });
  const byId = Object.fromEntries(variants.map((v) => [v.id, v]));
  const items = rows.map((r, n) => {
    const v = byId[String(r?.variantId || '')];
    if (!v) throw new ApiError('One of the included products or sizes no longer exists. Remove it and pick again.', 400, { field: 'items' });
    const quantity = Number(r.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new ApiError('Each included product needs a quantity between 1 and 20.', 400, { field: 'items' });
    return { productId: v.productId, variantId: v.id, quantity, sortOrder: n };
  });

  return {
    data: {
      name, slug,
      description: clean(body.description, 4000),
      images, price, compareAtPrice, stock,
      options: normalizeOptions(body.options),
      isActive: body.isActive !== false,
      isFeatured: Boolean(body.isFeatured),
      sortOrder: Number.isInteger(Number(body.sortOrder)) ? Math.max(0, Math.min(9999, Number(body.sortOrder))) : 0,
    },
    items,
  };
}

/** The admin's view of one gift box, with ids the form needs. */
export function adminGiftBox(g) {
  return {
    ...g,
    images: Array.isArray(g.images) ? g.images : [],
    options: normalizeOptionsSafe(g.options),
    items: (g.items || []).map((i) => ({ id: i.id, productId: i.productId, variantId: i.variantId, quantity: i.quantity, productName: i.product?.name || '', variantLabel: i.variant?.label || '', price: i.variant?.price ?? 0 })),
  };
}
