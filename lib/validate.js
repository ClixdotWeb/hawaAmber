// Minimal input validation helpers (no extra dependency).
import { ApiError } from './http';
import { cloudinaryPublicId } from './cloudinary';

export const clean = (v, max = 200) =>
  String(v ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, max);

export const cleanLine = (v, max = 200) => clean(v, max * 2).replace(/\s+/g, ' ').slice(0, max);

export function str(body, key, { required = false, max = 200, label = key, multiline = false } = {}) {
  const value = multiline ? clean(body?.[key], max) : cleanLine(body?.[key], max);
  if (required && !value) throw new ApiError(`${label} is required.`, 400, { field: key });
  return value;
}

export function int(body, key, { required = false, min = -Infinity, max = Infinity, label = key, nullable = false } = {}) {
  const raw = body?.[key];
  if (raw === undefined || raw === null || raw === '') {
    if (required) throw new ApiError(`${label} is required.`, 400, { field: key });
    return nullable ? null : undefined;
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw new ApiError(`${label} must be a whole number.`, 400, { field: key });
  if (n < min || n > max) throw new ApiError(`${label} must be between ${min} and ${max}.`, 400, { field: key });
  return n;
}

export function bool(body, key) {
  const v = body?.[key];
  if (v === undefined) return undefined;
  return v === true || v === 'true' || v === 1 || v === '1' || v === 'on';
}

export function oneOf(value, allowed, label = 'value') {
  if (!allowed.includes(value)) throw new ApiError(`Invalid ${label}.`, 400);
  return value;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^[6-9]\d{9}$/;
export const PINCODE_RE = /^[1-9]\d{5}$/;

export function normalizePhone(p) {
  const digits = String(p || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function email(body, key = 'email', { required = true } = {}) {
  const v = cleanLine(body?.[key], 160).toLowerCase();
  if (!v && !required) return '';
  if (!EMAIL_RE.test(v)) throw new ApiError('Please enter a valid e-mail address.', 400, { field: key });
  return v;
}

export function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Only allow same-site relative links or http(s) URLs for admin-entered links. */
export function safeLink(v) {
  const s = cleanLine(v, 300);
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  if (/^https?:\/\//i.test(s)) return s;
  throw new ApiError('Links must start with "/" or "https://".', 400);
}

/** Image URLs must come from our own image store (uploaded through the admin) or the brand folder. */
export function safeImageUrl(v) {
  const s = cleanLine(v, 400);
  if (!s) return '';
  if (/^\/api\/images\/[A-Za-z0-9_-]{1,64}$/.test(s) || /^\/(brand|catalog-art|media|products)\/[A-Za-z0-9._-]+$/.test(s)) return s;
  if (cloudinaryPublicId(s)) return s; // uploaded through the admin to our Cloudinary folder
  throw new ApiError('Please upload images through the admin uploader.', 400);
}
