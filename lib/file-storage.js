// Image uploads are optimised with Jimp, then stored in Cloudinary (when CLOUDINARY_* is set) and served from
// res.cloudinary.com. Without Cloudinary they fall back to PostgreSQL (StoredImage), served by /api/images/[id].
import path from 'path';
import { Jimp } from 'jimp';
import { prisma } from './prisma';
import { ApiError } from './http';
import { cloudinaryEnabled, cloudinaryPublicId, deleteFromCloudinary, uploadToCloudinary } from './cloudinary';

const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_DIMENSION = 2000;

function sniffMime(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return '';
}

/** Resizes to at most 2000px and re-encodes JPEG/PNG. WebP is stored as uploaded (Jimp cannot encode it). */
async function optimise(buffer, mime) {
  if (mime === 'image/webp') return { buffer, mime, width: null, height: null };
  try {
    const img = await Jimp.read(buffer);
    if (img.width > MAX_DIMENSION || img.height > MAX_DIMENSION) {
      if (img.width >= img.height) img.resize({ w: MAX_DIMENSION });
      else img.resize({ h: MAX_DIMENSION });
    }
    // Opaque PNG photos are much smaller as JPEG; keep PNG when it has transparency.
    let hasAlpha = false;
    if (mime === 'image/png') {
      const d = img.bitmap.data;
      for (let i = 3; i < d.length; i += 16) if (d[i] < 250) { hasAlpha = true; break; }
    }
    const outMime = mime === 'image/png' && hasAlpha ? 'image/png' : 'image/jpeg';
    // Always re-encode: this also strips EXIF metadata (e.g. GPS location) from phone photos.
    const out = await img.getBuffer(outMime, outMime === 'image/jpeg' ? { quality: 84 } : undefined);
    return { buffer: out, mime: outMime, width: img.width, height: img.height };
  } catch {
    throw new ApiError('This image could not be processed. Please upload a JPG, PNG or WebP file.', 400);
  }
}

/** Accepts a File from FormData. Returns the public URL (Cloudinary https URL, or /api/images/<id>). */
export async function saveUploadedImage(file) {
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') throw new ApiError('No image was uploaded.', 400);
  if (file.size > MAX_UPLOAD_BYTES) throw new ApiError('Images must be 8 MB or smaller.', 400);
  const buffer = Buffer.from(await file.arrayBuffer());
  const mime = sniffMime(buffer);
  if (!ALLOWED[mime]) throw new ApiError('Only JPG, PNG and WebP images are allowed.', 400);
  const processed = await optimise(buffer, mime);
  if (cloudinaryEnabled()) {
    try {
      const { url } = await uploadToCloudinary(processed.buffer, processed.mime, path.basename(String(file.name || 'upload')));
      return url;
    } catch (err) {
      console.error('[upload]', err.message);
      throw new ApiError('The image could not be uploaded to Cloudinary. Please try again.', 502);
    }
  }
  const stored = await prisma.storedImage.create({
    data: {
      data: processed.buffer,
      mimeType: processed.mime,
      filename: path.basename(String(file.name || 'upload')).slice(0, 120),
      size: processed.buffer.length,
      width: processed.width,
      height: processed.height,
    },
    select: { id: true },
  });
  return `/api/images/${stored.id}`;
}

/** Deletes a stored image if the URL points to our image store (Cloudinary or PostgreSQL). Ignores other URLs. */
export async function deleteStoredImage(url) {
  if (cloudinaryPublicId(url)) {
    try {
      await deleteFromCloudinary(url);
    } catch (err) {
      console.error('[images] Cloudinary delete failed:', err.message); // never block the admin action
    }
    return;
  }
  const m = /^\/api\/images\/([A-Za-z0-9_-]{1,64})$/.exec(String(url || ''));
  if (!m) return;
  await prisma.storedImage.deleteMany({ where: { id: m[1] } });
}

/** Deletes images no longer referenced anywhere (after an image was replaced). */
export async function deleteIfUnreferenced(url) {
  if (!url || (!String(url).startsWith('/api/images/') && !cloudinaryPublicId(url))) return;
  const [p, c, b] = await Promise.all([
    prisma.productImage.count({ where: { url } }),
    prisma.category.count({ where: { image: url } }),
    prisma.banner.count({ where: { OR: [{ image: url }, { mobileImage: url }] } }),
  ]);
  const rows = await prisma.$queryRaw`SELECT COUNT(*)::int AS n FROM "Setting" WHERE value::text LIKE ${'%' + url + '%'}`;
  if (p + c + b + (rows[0]?.n || 0) === 0) await deleteStoredImage(url);
}
