export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { refreshStorefront, parseCategory } from '@/lib/admin';
import { deleteIfUnreferenced } from '@/lib/file-storage';

export const PUT = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const before = await prisma.category.findUnique({ where: { id } });
  if (!before) throw new ApiError('Category not found.', 404);
  const c = await prisma.category.update({ where: { id }, data: parseCategory(await readJson(req)) });
  if (before.image && before.image !== c.image) await deleteIfUnreferenced(before.image);
  refreshStorefront();
  return ok(c);
}, 'admin update category');

// Deleting a category only unlinks it from products; the products themselves are kept.
export const DELETE = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const c = await prisma.category.delete({ where: { id } });
  if (c.image) await deleteIfUnreferenced(c.image);
  refreshStorefront();
  return ok(true);
}, 'admin delete category');
