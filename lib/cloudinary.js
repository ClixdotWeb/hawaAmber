// Cloudinary image storage (signed REST API, no SDK). Configured by CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET
// and CLOUDINARY_FOLDER. Uploaded images are served straight from res.cloudinary.com.
import crypto from 'crypto';

const cfg = () => ({
  cloud: process.env.CLOUDINARY_CLOUD_NAME || '',
  key: process.env.CLOUDINARY_API_KEY || '',
  secret: process.env.CLOUDINARY_API_SECRET || '',
  folder: (process.env.CLOUDINARY_FOLDER || 'Nexdeck/HawaAmber').replace(/^\/+|\/+$/g, ''),
});

export const cloudinaryEnabled = () => {
  const c = cfg();
  return Boolean(c.cloud && c.key && c.secret);
};

// Signature: SHA-1 of the alphabetically sorted params ("a=1&b=2") followed by the API secret.
function sign(params, secret) {
  const base = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return crypto.createHash('sha1').update(base + secret).digest('hex');
}

async function call(path, params, file) {
  const c = cfg();
  const signed = { ...params, timestamp: Math.floor(Date.now() / 1000) };
  const form = new FormData();
  for (const [k, v] of Object.entries(signed)) form.append(k, String(v));
  form.append('api_key', c.key);
  form.append('signature', sign(signed, c.secret));
  if (file) form.append('file', new Blob([file.buffer], { type: file.mime }), file.name || 'upload');
  const res = await fetch(`https://api.cloudinary.com/v1_1/${c.cloud}/image/${path}`, { method: 'POST', body: form });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(`Cloudinary ${path} failed (${res.status}): ${json.error?.message || 'unknown error'}`);
  return json;
}

/** Uploads an image buffer into CLOUDINARY_FOLDER. Returns { url, publicId }. */
export async function uploadToCloudinary(buffer, mime, name) {
  const { folder } = cfg();
  // `folder` places the asset in the folder; `asset_folder` does the same on accounts using dynamic folders.
  const r = await call('upload', { folder, asset_folder: folder }, { buffer, mime, name });
  return { url: r.secure_url, publicId: r.public_id };
}

/** Public id of an image in OUR Cloudinary account and folder, or '' for any other URL. */
export function cloudinaryPublicId(url) {
  const { cloud, folder } = cfg();
  if (!cloud) return '';
  const prefix = `https://res.cloudinary.com/${cloud}/image/upload/`;
  const s = String(url || '');
  if (!s.startsWith(prefix)) return '';
  const id = s.slice(prefix.length).replace(/^v\d+\//, '').replace(/\.[a-z0-9]+$/i, '');
  return id.startsWith(`${folder}/`) && /^[A-Za-z0-9/_-]+$/.test(id) ? id : '';
}

/** Deletes an image from Cloudinary (and its cached copies). Ignores URLs that are not ours. */
export async function deleteFromCloudinary(url) {
  const publicId = cloudinaryPublicId(url);
  if (!publicId || !cloudinaryEnabled()) return;
  await call('destroy', { public_id: publicId, invalidate: 'true' });
}
