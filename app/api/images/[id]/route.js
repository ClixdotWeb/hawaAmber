export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';

// GET /api/images/:id — serves an uploaded image from PostgreSQL. Ids are immutable, so cache forever.
export async function GET(req, { params }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id || '')) return new Response('Invalid image id', { status: 400 });
  if (req.headers.get('if-none-match') === `"${id}"`) return new Response(null, { status: 304 });
  try {
    const img = await prisma.storedImage.findUnique({ where: { id }, select: { data: true, mimeType: true, size: true } });
    if (!img) return new Response('Image not found', { status: 404 });
    return new Response(img.data, {
      headers: {
        'Content-Type': img.mimeType || 'image/jpeg',
        'Content-Length': String(img.size || img.data.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        ETag: `"${id}"`,
      },
    });
  } catch (err) {
    console.error('[images] serve failed:', err.message);
    return new Response('Image temporarily unavailable', { status: 503 });
  }
}
