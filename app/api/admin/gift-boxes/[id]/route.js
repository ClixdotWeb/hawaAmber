export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { refreshStorefront } from '@/lib/admin';
import { giftBoxInclude, parseGiftBoxInput, adminGiftBox } from '@/lib/giftboxes';

const find = async (id) => {
  const g = await prisma.giftBox.findFirst({ where: { id, deletedAt: null }, include: giftBoxInclude });
  if (!g) throw new ApiError('Gift box not found.', 404);
  return g;
};

export const GET = route(async (req, { params }) => {
  await requireAdmin();
  return ok(adminGiftBox(await find((await params).id)));
}, 'admin get gift box');

export const PUT = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  await find(id);
  const { data, items } = await parseGiftBoxInput(await readJson(req), { id });
  const updated = await prisma.$transaction(async (tx) => {
    await tx.giftBoxItem.deleteMany({ where: { giftBoxId: id } });
    return tx.giftBox.update({ where: { id }, data: { ...data, items: { create: items } }, include: giftBoxInclude });
  });
  refreshStorefront();
  return ok(adminGiftBox(updated));
}, 'admin update gift box');

// PATCH { isActive } — the Active / Inactive switch in the list
export const PATCH = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  await find(id);
  const body = await readJson(req);
  const updated = await prisma.giftBox.update({ where: { id }, data: { isActive: Boolean(body.isActive) }, include: giftBoxInclude });
  refreshStorefront();
  return ok(adminGiftBox(updated));
}, 'admin toggle gift box');

// Soft delete: the row stays so old orders keep their link; the slug is freed for reuse.
export const DELETE = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const g = await find(id);
  await prisma.giftBox.update({ where: { id }, data: { deletedAt: new Date(), isActive: false, slug: `${g.slug}-deleted-${Date.now().toString(36)}` } });
  refreshStorefront();
  return ok(true);
}, 'admin delete gift box');
