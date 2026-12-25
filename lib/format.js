// Shared constants & formatters — safe to import from server and client components.

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const formatINR = (n) => inr.format(Math.round(Number(n) || 0));

export const formatDate = (d, opts = {}) =>
  new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata', ...opts });
export const formatDateTime = (d) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });

export const PRODUCT_TYPES = {
  PERFUME: 'Perfume',
  BODY_LOTION: 'Body Lotion',
  BAKHOOR: 'Bakhoor',
  BAKHOOR_BURNER: 'Bakhoor Burner',
  GIFT: 'Gift',
  COMBO: 'Combo',
  OTHER: 'Other',
};

export const VARIANT_TYPES = {
  SPRAY: 'Perfume Spray',
  ATTAR: 'Attar',
  CAR_PERFUME: 'Car Perfume',
  LOTION: 'Body Lotion',
  // the fragrance sold packed in a gift box, at its own price and stock; listed on the Gift page
  GIFT_BOX: 'Gift box',
  STANDARD: 'Standard',
};

// Shop menus list the collections in this order; anything else added in the admin follows by its sort order.
const COLLECTION_ORDER = ['perfume', 'attar', 'body-lotion', 'bakhoor', 'bakhoor-burner', 'car-perfume', 'gift', 'combo'];
const collectionRank = (c) => (COLLECTION_ORDER.includes(c.slug) ? COLLECTION_ORDER.indexOf(c.slug) : COLLECTION_ORDER.length + (c.sortOrder || 0));
export const sortCollections = (categories) => (categories || []).filter((c) => c.kind !== 'family').sort((a, b) => collectionRank(a) - collectionRank(b));

// Product page link of a card; keeps the format (and size) of the listing the card is shown in.
export const cardHref = (card) => {
  const q = new URLSearchParams();
  if (card.preferType) q.set('format', card.preferType);
  if (card.preferSize) q.set('size', String(card.preferSize));
  const s = q.toString();
  return `/product/${card.slug}${s ? `?${s}` : ''}`;
};

/** A 100 ml perfume spray. Decided by the variant's type and size only: car perfume, attar and lotion are other variant
 *  types (often on the very same product), so neither the product's name nor its category can be used. */
export const is100ml = (v, productType) => (v.type === 'SPRAY' || (v.type === 'STANDARD' && productType === 'PERFUME')) && (v.sizeMl === 100 || String(v.label || '').replaceAll(' ', '').toLowerCase() === '100ml');
/** The flat shipping charge in rupees, added to every order. It is the default of the admin setting (Store settings →
 *  Shipping) and the only place the number 100 is written. Shipping is always charged. */
export const SHIPPING_CHARGE = 100;
/** The name of the "buy 3, cheapest 100 ml free" discount line, shown the same everywhere. */
export const OFFER_LABEL = 'Buy 3 Get Cheapest Free';
export const is20ml = (v, productType) => (v.type === 'SPRAY' || (v.type === 'STANDARD' && productType === 'PERFUME')) && (v.sizeMl === 20 || String(v.label || '').replaceAll(' ', '').toLowerCase() === '20ml');
// 20 ml perfumes are sold in sets (Admin → Store settings → "Set size for 20 ml", default 4). It is the ONE place the number
// lives: the server rule (lib/orders.js) and every note on the storefront read it from the same setting.
export const min20mlText = (min) => `20 ml is sold in sets of ${min}. Mix any fragrances.`;
/** Where a bag stands against the set size: how many 20 ml units it holds and how many more complete the next set. */
export function pack20(units, min) {
  const m = Number(min) || 0;
  const u = Number(units) || 0;
  if (m < 2 || u <= 0) return { units: u, min: m, remaining: 0, inSet: 0 };
  const r = u % m;
  return { units: u, min: m, remaining: r === 0 ? 0 : m - r, inSet: r === 0 ? m : r };
}
/** The name of the "buy 3, cheapest 100 ml free" discount line and its helper text, shown the same everywhere. */
export const OFFER_HELP = 'The lowest priced 100 ml perfume in your set of 3 is free.';

// The category page of each product type. Products of the type are always listed there.
export const TYPE_CATEGORY = { PERFUME: 'perfume', BODY_LOTION: 'body-lotion', BAKHOOR: 'bakhoor', BAKHOOR_BURNER: 'bakhoor-burner', GIFT: 'gift', COMBO: 'combo' };

// A photo belongs to a size when its alt text ends with " — <size>" (e.g. "ROSE OUD — 100 ml"), or to every size
// of a format when it ends with " — <format tag>" (chosen per photo in the admin). Photos without either show for every size.
export const PHOTO_TAGS = { SPRAY: 'Perfume', ATTAR: 'Attar', CAR_PERFUME: 'Car Perfume', LOTION: 'Body Lotion', GIFT_BOX: 'Gift box' };
export const photoTag = (alt) => {
  const a = String(alt || '');
  const i = a.lastIndexOf(' — ');
  return i >= 0 ? a.slice(i + 3) : '';
};
// The 20 ml perfume bottle is sold as the Combo and can have photos of its own ("ROSE OUD — Combo").
export const COMBO_TAG = 'Combo';
// Photos of the fragrance in its gift box: they lead the card on the Gift page and show with every size on the product page.
export const GIFT_TAG = 'Gift box';
export const isComboSize = (v) => ['SPRAY', 'STANDARD'].includes(v.type) && (v.sizeMl === 20 || String(v.label || '').replaceAll(' ', '').toLowerCase() === '20ml');
/** How well a photo fits a size: 3 its own size, 2 a Combo photo for the 20 ml, 1 a photo of its format, 0 none. */
export const photoRank = (im, v) => {
  const tag = photoTag(im?.alt);
  if (!tag) return 0;
  if (tag === v.label) return 3;
  if (tag === COMBO_TAG) return isComboSize(v) ? 2 : 0;
  return tag === PHOTO_TAGS[v.type] ? 1 : 0;
};
export const isPhotoOf = (im, v) => photoRank(im, v) > 0;
/** The best photo for a size, or undefined. */
export const photoFor = (images, v) => {
  let best;
  for (const im of images || []) if (photoRank(im, v) > (best ? photoRank(best, v) : 0)) best = im;
  return best;
};

export const GENDERS = { him: 'For Him', her: 'For Her', unisex: 'Unisex' };

export const ORDER_STATUS = {
  PENDING_PAYMENT: 'Awaiting payment',
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  PAYMENT_REVIEW: 'Needs review',
};

export const PAYMENT_STATUS = {
  PENDING: 'Pending',
  PAID: 'Paid',
  FAILED: 'Failed',
  REFUND_PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
};

export const PAYMENT_METHOD = { RAZORPAY: 'Online (Razorpay)', COD: 'Cash on Delivery' };

// Allowed manual transitions in the admin. PENDING_PAYMENT → CONFIRMED only happens via a verified payment.
export const ORDER_TRANSITIONS = {
  PENDING_PAYMENT: ['CANCELLED'],
  PENDING: ['CONFIRMED', 'CANCELLED'],
  PAYMENT_REVIEW: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const PAYMENT_TRANSITIONS = {
  PENDING: ['PAID', 'FAILED'],
  FAILED: ['PAID'],
  PAID: ['REFUND_PENDING', 'REFUNDED'],
  REFUND_PENDING: ['REFUNDED'],
  REFUNDED: [],
};

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

// Soft tile tints per fragrance family / product type (adds colour behind product images)
export const TINTS = {
  fresh: "#e2f0f2", floral: "#f7e6ec", fruity: "#f9e9df", spicy: "#f5e2da", woody: "#eee6dc",
  PERFUME: "#efece6", BODY_LOTION: "#efe9f2", BAKHOOR: "#f1e7d8", BAKHOOR_BURNER: "#eee5d9", GIFT: "#efe8dc", COMBO: "#ece7df", OTHER: "#f0efec",
};
export const tintFor = (familySlug, productType) => TINTS[familySlug] || TINTS[productType] || "#f3f3f2";
