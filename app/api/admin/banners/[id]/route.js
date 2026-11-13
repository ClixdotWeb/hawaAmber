export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { refreshStorefront, parseBanner } from '@/lib/admin';
import { deleteIfUnreferenced } from '@/lib/file-storage';
import { MAX_HERO_BANNERS } from '@/lib/banner-specs';

export const PUT = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const before = await prisma.banner.findUnique({ where: { id } });
  if (!before) throw new ApiError('Banner not found.', 404);
  const data = parseBanner(await readJson(req));
  if (data.placement === 'HERO' && before.placement !== 'HERO' && (await prisma.banner.count({ where: { placement: 'HERO' } })) >= MAX_HERO_BANNERS) {
    throw new ApiError(`You can have up to ${MAX_HERO_BANNERS} hero banners. Delete one to add another.`, 400);
  }
  const b = await prisma.banner.update({ where: { id }, data });
  for (const k of ['image', 'mobileImage']) if (before[k] && before[k] !== b[k]) await deleteIfUnreferenced(before[k]);
  refreshStorefront();
  return ok(b);
}, 'admin update banner');

export const DELETE = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const b = await prisma.banner.delete({ where: { id } });
  for (const k of ['image', 'mobileImage']) if (b[k]) await deleteIfUnreferenced(b[k]);
  refreshStorefront();
  return ok(true);
}, 'admin delete banner');
