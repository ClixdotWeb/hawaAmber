// Helpers shared by admin API routes.
import { revalidatePath } from 'next/cache';
import { ApiError } from './http';
import { prisma } from './prisma';
import { PRODUCT_TYPES, VARIANT_TYPES, GENDERS, TYPE_CATEGORY, photoTag } from './format';
import { cleanLine, clean, slugify, safeImageUrl } from './validate';

/** Storefront pages render dynamically; this also purges any cached RSC payloads after an admin change. */
export function refreshStorefront() {
  try {
    revalidatePath('/', 'layout');
  } catch {
    /* called outside a request scope (scripts) */
  }
}

export const actorOf = (user) => `admin:${user.email || user.id}`;

export const pageParams = (url, defSize = 20) => {
  const sp = new URL(url).searchParams;
  const page = Math.max(1, parseInt(sp.get('page'), 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(sp.get('pageSize'), 10) || defSize));
  return { sp, page, pageSize, skip: (page - 1) * pageSize };
};

const toInt = (v, label, { min = 0, max = 10_000_000, nullable = false } = {}) => {
  if (v === '' || v === null || v === undefined) {
    if (nullable) return null;
    throw new ApiError(`${label} is required.`, 400);
  }
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ApiError(`${label} must be a whole number between ${min} and ${max}.`, 400);
  return n;
};

const lettersDigits = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, '');

/** "20 ml" / "6 ml Attar" / "12 ml Car Perfume" → size and type, for sizes typed by hand and left as "Standard". */
function readSize(label, type, productType) {
  const m = /^([0-9]{1,4}) *ml( |$)/i.exec(label);
  if (!m) return { type, sizeMl: null };
  const guess = /attar/i.test(label) ? 'ATTAR' : /car/i.test(label) ? 'CAR_PERFUME' : productType === 'PERFUME' ? 'SPRAY' : productType === 'BODY_LOTION' ? 'LOTION' : type;
  return { type: type === 'STANDARD' && ['PERFUME', 'BODY_LOTION'].includes(productType) ? guess : type, sizeMl: Number(m[1]) };
}

function autoSku(name, label, type, sizeMl) {
  const size = sizeMl ? { ATTAR: 'AT', CAR_PERFUME: 'CAR', GIFT_BOX: 'GIFT' }[type] || '' : '';
  return `HA-${lettersDigits(name).slice(0, 34) || 'ITEM'}-${sizeMl ? size + sizeMl : lettersDigits(label).slice(0, 16) || 'STD'}`;
}

/** Gives every variant without a SKU a free one; a SKU typed by hand that is already taken is reported clearly. */
export async function assignSkus(variants, productId = '') {
  const used = new Set(variants.filter((v) => v.sku).map((v) => v.sku));
  const taken = async (sku) => prisma.productVariant.findFirst({ where: { sku, ...(productId ? { productId: { not: productId } } : {}) }, select: { product: { select: { name: true } } } });
  for (const v of variants) {
    if (v.sku) {
      const other = await taken(v.sku);
      if (other) throw new ApiError(`SKU ${v.sku} is already used by "${other.product.name}". Change it, or leave the SKU empty to get one automatically.`, 409);
    } else {
      let sku = v.skuSeed;
      for (let n = 2; used.has(sku) || (await taken(sku)); n += 1) sku = `${v.skuSeed}-${n}`;
      used.add(sku);
      v.sku = sku;
    }
    delete v.skuSeed;
  }
  return variants;
}

/** The ticked categories plus the product line's own category, so a product always shows on its category page. */
export async function withTypeCategory(categoryIds, productType) {
  const own = TYPE_CATEGORY[productType] ? await prisma.category.findUnique({ where: { slug: TYPE_CATEGORY[productType] }, select: { id: true } }) : null;
  return own ? [...new Set([...categoryIds, own.id])] : categoryIds;
}

/** Validates a full product payload from the admin form. */
export function parseProductBody(body) {
  const name = cleanLine(body.name, 120);
  if (name.length < 2) throw new ApiError('Product name is required.', 400, { field: 'name' });
  // names without Latin letters (e.g. Malayalam, Arabic) get a neutral URL
  const slug = slugify(body.slug) || slugify(name) || `product-${Date.now().toString(36)}`;
  const productType = String(body.productType || '');
  if (!PRODUCT_TYPES[productType]) throw new ApiError('Choose a product type.', 400, { field: 'productType' });
  const gender = String(body.gender || '');
  if (gender && !GENDERS[gender]) throw new ApiError('Invalid gender.', 400, { field: 'gender' });

  const rawVariants = Array.isArray(body.variants) ? body.variants : [];
  if (rawVariants.length === 0) throw new ApiError('Add at least one size / variant with a price.', 400, { field: 'variants' });
  if (rawVariants.length > 30) throw new ApiError('Too many variants.', 400);
  const seenLabels = new Set();
  const seenSkus = new Set();
  const variants = rawVariants.map((v, i) => {
    const label = cleanLine(v.label, 60);
    if (!label) throw new ApiError(`Variant ${i + 1}: size / label is required.`, 400);
    const key = label.toLowerCase();
    if (seenLabels.has(key)) throw new ApiError(`Variant "${label}" is listed twice.`, 400);
    seenLabels.add(key);
    const rawType = String(v.type || 'STANDARD');
    if (!VARIANT_TYPES[rawType]) throw new ApiError(`Variant "${label}": invalid type.`, 400);
    const read = readSize(label, rawType, productType);
    const type = read.type;
    const sizeMl = toInt(v.sizeMl, `Size (ml) of "${label}"`, { min: 1, max: 10000, nullable: true }) ?? read.sizeMl;
    const sku = cleanLine(v.sku, 60).toUpperCase().replace(/\s+/g, '-');
    if (sku && !/^[A-Z0-9][A-Z0-9_-]{1,59}$/.test(sku)) throw new ApiError(`Variant "${label}": SKU must use letters, numbers and dashes.`, 400);
    if (sku && seenSkus.has(sku)) throw new ApiError(`SKU ${sku} is used twice.`, 400);
    if (sku) seenSkus.add(sku);
    const price = toInt(v.price, `Price of "${label}"`, { min: 1 });
    const compareAtPrice = toInt(v.compareAtPrice, `Original price of "${label}"`, { min: 1, nullable: true });
    if (compareAtPrice !== null && compareAtPrice <= price) throw new ApiError(`Original price of "${label}" must be higher than its price (or empty).`, 400);
    return {
      id: v.id ? String(v.id) : undefined,
      label, type, sku, price, compareAtPrice, sizeMl,
      skuSeed: autoSku(name, label, type, sizeMl),
      stock: toInt(v.stock ?? 0, `Stock of "${label}"`, { min: 0, max: 1_000_000 }),
      // stock value the form was loaded with — lets the server detect concurrent order changes
      originalStock: v.originalStock === undefined || v.originalStock === null || v.originalStock === '' ? null : toInt(v.originalStock, 'Original stock', { min: 0, max: 1_000_000 }),
      isActive: v.isActive !== false,
      sortOrder: i,
    };
  });

  const images = (Array.isArray(body.images) ? body.images : []).slice(0, 12).map((im) => ({
    url: safeImageUrl(im.url),
    // keep the size / format tag of the photo, written after the current product name
    alt: (photoTag(cleanLine(im.alt, 150)) ? `${name} — ${photoTag(cleanLine(im.alt, 150))}` : name).slice(0, 150),
  })).filter((im) => im.url);

  return {
    data: {
      name, slug, productType, gender,
      shortDescription: cleanLine(body.shortDescription, 300),
      description: clean(body.description, 5000),
      topNotes: cleanLine(body.topNotes, 300),
      heartNotes: cleanLine(body.heartNotes, 300),
      baseNotes: cleanLine(body.baseNotes, 300),
      details: clean(body.details, 3000),
      isActive: body.isActive !== false,
      isFeatured: body.isFeatured === true,
      isBestSeller: body.isBestSeller === true,
      sortOrder: toInt(body.sortOrder ?? 0, 'Sort order', { min: 0, max: 100000 }),
    },
    categoryIds: (Array.isArray(body.categoryIds) ? body.categoryIds : []).map(String).slice(0, 20),
    variants,
    images,
  };
}

export function adminProductSummary(p) {
  const prices = p.variants.map((v) => v.price);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    productType: p.productType,
    gender: p.gender,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    isBestSeller: p.isBestSeller,
    image: p.images?.[0]?.url || '',
    variantCount: p.variants.length,
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
    totalStock: p.variants.reduce((s, v) => s + v.stock, 0),
    outOfStock: p.variants.filter((v) => v.isActive && v.stock <= 0).length,
    categories: (p.categories || []).map((c) => c.name),
    updatedAt: p.updatedAt,
  };
}

export const CATEGORY_KINDS = ['type', 'family', 'format'];

export function parseCategory(body) {
  const name = cleanLine(body.name, 60);
  if (name.length < 2) throw new ApiError('Category name is required.', 400, { field: 'name' });
  const kind = CATEGORY_KINDS.includes(body.kind) ? body.kind : 'type';
  const variantType = kind === 'format' ? String(body.variantType || '') : '';
  if (kind === 'format' && !VARIANT_TYPES[variantType]) throw new ApiError('Choose which variant type this category lists.', 400, { field: 'variantType' });
  const sortOrder = Number.isInteger(Number(body.sortOrder)) ? Math.max(0, Math.min(10000, Number(body.sortOrder))) : 0;
  return {
    name,
    slug: slugify(body.slug || name),
    kind,
    variantType,
    description: clean(body.description, 600),
    image: safeImageUrl(body.image),
    isVisible: body.isVisible !== false,
    showOnHome: body.showOnHome === true,
    sortOrder,
  };
}

const boolOf = (v) => v === true;
const str = (v, max = 200) => cleanLine(v, max);
const text = (v, max = 5000) => clean(v, max);
const httpsOrEmpty = (v) => {
  const s = cleanLine(v, 300);
  if (!s) return '';
  if (!/^https:\/\//i.test(s)) throw new ApiError('Social links must start with https://', 400);
  return s;
};
const linkOrEmpty = (v) => {
  const s = cleanLine(v, 300);
  if (!s) return '';
  if ((s.startsWith('/') && !s.startsWith('//')) || /^https?:\/\//i.test(s)) return s;
  throw new ApiError('Links must start with "/" or "https://".', 400);
};
const money = (v, label) => {
  const n = Number(v ?? 0);
  if (!Number.isInteger(n) || n < 0 || n > 1_000_000) throw new ApiError(`${label} must be a whole number of rupees (0 or more).`, 400);
  return n;
};

export function parseBanner(body) {
  return {
    placement: body.placement === 'PROMO' ? 'PROMO' : 'HERO',
    eyebrow: str(body.eyebrow, 80),
    title: str(body.title, 140),
    description: text(body.description, 500),
    image: safeImageUrl(body.image),
    mobileImage: safeImageUrl(body.mobileImage),
    ctaText: str(body.ctaText, 40),
    ctaLink: linkOrEmpty(body.ctaLink),
    isActive: body.isActive !== false,
    sortOrder: Number.isInteger(Number(body.sortOrder)) ? Math.max(0, Math.min(1000, Number(body.sortOrder))) : 0,
  };
}

export function parseCoupon(body) {
  const code = cleanLine(body.code, 30).toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new ApiError('Coupon code must be 3–30 letters / numbers.', 400, { field: 'code' });
  const type = body.type === 'FIXED' ? 'FIXED' : 'PERCENT';
  const value = Number(body.value);
  if (!Number.isInteger(value) || value < 1 || (type === 'PERCENT' && value > 90) || value > 100000) {
    throw new ApiError(type === 'PERCENT' ? 'Percentage must be between 1 and 90.' : 'Discount amount must be a whole number of rupees.', 400, { field: 'value' });
  }
  const optInt = (v, label) => (v === '' || v === null || v === undefined ? null : money(v, label));
  const optDate = (v) => {
    if (!v) return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) throw new ApiError('Invalid date.', 400);
    return d;
  };
  const startsAt = optDate(body.startsAt);
  const expiresAt = optDate(body.expiresAt);
  if (startsAt && expiresAt && expiresAt <= startsAt) throw new ApiError('Expiry must be after the start date.', 400);
  const usageLimit = optInt(body.usageLimit, 'Usage limit');
  return {
    code, type, value,
    minSubtotal: money(body.minSubtotal, 'Minimum order value'),
    maxDiscount: optInt(body.maxDiscount, 'Maximum discount'),
    usageLimit: usageLimit === 0 ? null : usageLimit,
    startsAt, expiresAt,
    isActive: body.isActive !== false,
  };
}

/** Whitelists and validates each settings group before it is stored. */
export function sanitizeSetting(key, v) {
  switch (key) {
    case 'store': {
      const s = v.socials || {};
      const email = cleanLine(v.email, 160).toLowerCase();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new ApiError('Store e-mail is invalid.', 400);
      return {
        name: str(v.name, 80) || 'HAWA AMBER', tagline: str(v.tagline, 120), email,
        phone: str(v.phone, 30), whatsapp: str(v.whatsapp, 30).replace(/[^\d+]/g, ''),
        address: text(v.address, 400), hours: str(v.hours, 120),
        socials: { instagram: httpsOrEmpty(s.instagram), facebook: httpsOrEmpty(s.facebook), youtube: httpsOrEmpty(s.youtube), whatsapp: httpsOrEmpty(s.whatsapp) },
      };
    }
    case 'shipping': {
      const deliveryDaysMin = toInt(v.deliveryDaysMin || 0, 'Minimum delivery days', { max: 90 });
      const deliveryDaysMax = toInt(v.deliveryDaysMax || 0, 'Maximum delivery days', { max: 90 });
      if (deliveryDaysMax && deliveryDaysMin > deliveryDaysMax) throw new ApiError('Minimum delivery days cannot be more than the maximum.', 400);
      const flatRate = money(v.flatRate, 'Shipping charge');
      if (flatRate < 1) throw new ApiError('The shipping charge must be at least ₹1. Shipping is charged on every order.', 400, { field: 'flatRate' });
      return { flatRate, note: str(v.note, 200), deliveryDaysMin, deliveryDaysMax };
    }
    case 'payments': {
      const out = { codEnabled: boolOf(v.codEnabled), onlineEnabled: boolOf(v.onlineEnabled) };
      if (!out.codEnabled && !out.onlineEnabled) throw new ApiError('Enable at least one payment method.', 400);
      return out;
    }
    case 'orderRules':
      return { min20ml: toInt(v.min20ml || 0, 'Minimum 20 ml pieces', { max: 20 }) };
    case 'offer':
      return { enabled: boolOf(v.enabled), minItems: toInt(v.minItems, 'Number of items for the offer', { min: 2, max: 50 }) };
    case 'announcement':
      return {
        enabled: boolOf(v.enabled),
        messages: (Array.isArray(v.messages) ? v.messages : []).slice(0, 5)
          .map((m) => ({ text: str(m?.text, 140), link: linkOrEmpty(m?.link) })).filter((m) => m.text),
      };
    case 'homepage': {
      const sec = v.sections || {};
      const story = v.story || {};
      const nl = v.newsletter || {};
      return {
        sections: Object.fromEntries(['categories', 'featured', 'bestsellers', 'gender', 'promo', 'story', 'newsletter'].map((k) => [k, sec[k] !== false])),
        categoriesTitle: str(v.categoriesTitle, 80), featuredTitle: str(v.featuredTitle, 80),
        bestsellersTitle: str(v.bestsellersTitle, 80), genderTitle: str(v.genderTitle, 80),
        story: { eyebrow: str(story.eyebrow, 60), title: str(story.title, 140), body: text(story.body, 3000), image: safeImageUrl(story.image) },
        newsletter: { title: str(nl.title, 100), body: str(nl.body, 200) },
      };
    }
    case 'policies':
      return Object.fromEntries(['shipping', 'returns', 'privacy', 'terms'].map((k) => [k, text(v[k], 30000)]));
    case 'seo':
      return { title: str(v.title, 90), description: str(v.description, 300) };
    default:
      throw new ApiError('Unknown setting.', 400);
  }
}

