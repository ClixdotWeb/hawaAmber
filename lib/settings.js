// Typed, admin-editable store settings kept in the `Setting` table.
// Defaults contain NO invented business information — empty fields are hidden on the storefront.
import { prisma } from './prisma';

export const SETTING_DEFAULTS = {
  store: {
    name: 'HAWA AMBER',
    tagline: 'The Fragrance World',
    email: '',
    phone: '',
    whatsapp: '',
    address: '',
    hours: '',
    socials: { instagram: '', facebook: '', youtube: '', whatsapp: '' },
  },
  shipping: {
    flatRate: 0, // INR, charged when subtotal is below the threshold
    freeShippingThreshold: 0, // 0 = never free unless flatRate is 0
    note: '',
    deliveryDaysMin: 0, // shown as an estimated delivery date on product pages; 0 = hide
    deliveryDaysMax: 0,
  },
  payments: { codEnabled: true, onlineEnabled: true },
  // "cheapest item free": a bag with at least `minItems` items gets the price of its cheapest item off, once per order
  offer: { enabled: true, minItems: 3 },
  // a bag holding only 20 ml perfumes needs at least this many pieces to check out; 0 = no minimum
  orderRules: { min20ml: 4 },
  announcement: { enabled: false, messages: [] },
  homepage: {
    sections: { categories: true, featured: true, bestsellers: true, gender: true, promo: true, story: true, newsletter: true },
    categoriesTitle: 'Shop by Category',
    featuredTitle: 'Featured Fragrances',
    bestsellersTitle: 'Best Sellers',
    genderTitle: 'Shop by Gender',
    story: { eyebrow: 'Our Story', title: '', body: '', image: '' },
    newsletter: { title: 'Join the HAWA AMBER circle', body: 'New arrivals and offers, straight to your inbox.' },
  },
  policies: { shipping: '', returns: '', privacy: '', terms: '' },
  seo: {
    title: 'HAWA AMBER | The Fragrance World',
    description: 'Shop perfumes, attars, body lotions, bakhoor and bakhoor burners from HAWA AMBER.',
  },
};

export const SETTING_KEYS = Object.keys(SETTING_DEFAULTS);

function merge(def, val) {
  if (Array.isArray(def)) return Array.isArray(val) ? val : def;
  if (def && typeof def === 'object') {
    const out = { ...def };
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      for (const k of Object.keys(val)) out[k] = k in def ? merge(def[k], val[k]) : val[k];
    }
    return out;
  }
  return val === undefined || val === null ? def : val;
}

export async function getSetting(key) {
  const row = await prisma.setting.findUnique({ where: { key } });
  return merge(SETTING_DEFAULTS[key], row?.value);
}

export async function getSettings(keys = SETTING_KEYS) {
  const rows = await prisma.setting.findMany({ where: { key: { in: keys } } });
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return Object.fromEntries(keys.map((k) => [k, merge(SETTING_DEFAULTS[k], byKey[k])]));
}

export async function saveSetting(key, value) {
  if (!SETTING_KEYS.includes(key)) throw new Error(`Unknown setting ${key}`);
  const merged = merge(SETTING_DEFAULTS[key], value);
  await prisma.setting.upsert({ where: { key }, update: { value: merged }, create: { key, value: merged } });
  return merged;
}

export function shippingFor(subtotal, shipping) {
  const rate = Math.max(0, Number(shipping?.flatRate) || 0);
  const threshold = Math.max(0, Number(shipping?.freeShippingThreshold) || 0);
  if (rate === 0) return 0;
  if (threshold > 0 && subtotal >= threshold) return 0;
  return rate;
}

/** A Razorpay setting from the environment, without stray spaces or quotes pasted around it in the host's panel. */
export function razorpayEnv(name) {
  return String(process.env[name] || '').trim().replace(/^(["'])(.*)\1$/, '$2').trim();
}

export function onlinePaymentsConfigured() {
  return Boolean(razorpayEnv('RAZORPAY_KEY_ID') && razorpayEnv('RAZORPAY_KEY_SECRET'));
}
