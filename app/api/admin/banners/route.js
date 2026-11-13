export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { MAX_HERO_BANNERS } from '@/lib/banner-specs';
import { requireAdmin } from '@/lib/auth';
import { refreshStorefront, parseBanner } from '@/lib/admin';

export const GET = route(async () => {
  await requireAdmin();
  return ok(await prisma.banner.findMany({ orderBy: [{ placement: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }] }));
}, 'admin list banners');

export const POST = route(async (req) => {
  await requireAdmin();
  const data = parseBanner(await readJson(req));
  if (data.placement === 'HERO' && (await prisma.banner.count({ where: { placement: 'HERO' } })) >= MAX_HERO_BANNERS) {
    throw new ApiError(`You can have up to ${MAX_HERO_BANNERS} hero banners. Delete one to add another.`, 400);
  }
  const b = await prisma.banner.create({ data });
  refreshStorefront();
  return ok(b, 201);
}, 'admin create banner');
