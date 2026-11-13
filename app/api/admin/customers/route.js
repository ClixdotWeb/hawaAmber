export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { pageParams } from '@/lib/admin';

// GET /api/admin/customers?q=&page= — everyone who placed an order or registered, grouped by e-mail
export const GET = route(async (req) => {
  await requireAdmin();
  const { sp, page, pageSize, skip } = pageParams(req.url, 25);
  const q = (sp.get('q') || '').trim().slice(0, 80);
  const like = `%${q}%`;
  const rows = await prisma.$queryRaw`
    WITH people AS (
      SELECT lower(email) AS email, max("customerName") AS name, max(phone) AS phone,
             count(*) FILTER (WHERE status NOT IN ('PENDING_PAYMENT','CANCELLED'))::int AS orders,
             coalesce(sum(total) FILTER (WHERE "paymentStatus" = 'PAID'), 0)::int AS spent,
             max("createdAt") AS "lastOrderAt"
      FROM "Order" GROUP BY lower(email)
    ), combined AS (
      SELECT coalesce(p.email, lower(u.email)) AS email, coalesce(u.name, p.name) AS name, coalesce(u.phone, p.phone) AS phone,
             coalesce(p.orders, 0) AS orders, coalesce(p.spent, 0) AS spent, p."lastOrderAt", (u.id IS NOT NULL) AS registered,
             u."createdAt" AS "registeredAt"
      FROM people p FULL OUTER JOIN (SELECT * FROM "User" WHERE role = 'customer') u ON lower(u.email) = p.email
    )
    SELECT *, count(*) OVER()::int AS "totalCount" FROM combined
    WHERE ${q} = '' OR email ILIKE ${like} OR name ILIKE ${like} OR phone ILIKE ${like}
    ORDER BY coalesce("lastOrderAt", "registeredAt") DESC NULLS LAST
    LIMIT ${pageSize} OFFSET ${skip}`;
  const total = rows[0]?.totalCount || 0;
  return ok({ items: rows.map(({ totalCount, ...r }) => r), total, page, pages: Math.max(1, Math.ceil(total / pageSize)) });
}, 'admin customers');
