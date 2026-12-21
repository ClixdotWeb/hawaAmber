export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { pageParams } from '@/lib/admin';

// GET /api/admin/messages?kind=contact|newsletter&status=&page=
export const GET = route(async (req) => {
  await requireAdmin();
  const { sp, page, pageSize, skip } = pageParams(req.url, 30);
  if (sp.get('kind') === 'newsletter') {
    const [total, items] = await Promise.all([
      prisma.newsletter.count(),
      prisma.newsletter.findMany({ orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    ]);
    return ok({ items, total, page, pages: Math.max(1, Math.ceil(total / pageSize)) });
  }
  const status = sp.get('status');
  const where = ['unread', 'read', 'archived'].includes(status) ? { status } : { status: { not: 'archived' } };
  const [total, items, unread] = await Promise.all([
    prisma.contactMessage.count({ where }),
    prisma.contactMessage.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    prisma.contactMessage.count({ where: { status: 'unread' } }),
  ]);
  return ok({ items, total, unread, page, pages: Math.max(1, Math.ceil(total / pageSize)) });
}, 'admin messages');

// PATCH { id, status }
export const PATCH = route(async (req) => {
  await requireAdmin();
  const { id, status } = await readJson(req);
  if (!['unread', 'read', 'archived'].includes(status)) throw new ApiError('Invalid status.', 400);
  return ok(await prisma.contactMessage.update({ where: { id: String(id) }, data: { status } }));
}, 'admin update message');
