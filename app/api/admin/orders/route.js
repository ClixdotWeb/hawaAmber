export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { pageParams } from '@/lib/admin';
import { ORDER_STATUS, PAYMENT_STATUS } from '@/lib/format';

// GET /api/admin/orders?q=&status=&payment=&method=&from=YYYY-MM-DD&to=YYYY-MM-DD&page=
export const GET = route(async (req) => {
  await requireAdmin();
  const { sp, page, pageSize, skip } = pageParams(req.url, 25);
  const q = (sp.get('q') || '').trim().slice(0, 80);
  const AND = [];
  if (q) {
    AND.push({
      OR: [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q.replace(/\D/g, '') || q } },
      ],
    });
  }
  const status = sp.get('status');
  if (status && ORDER_STATUS[status]) AND.push({ status });
  const payment = sp.get('payment');
  if (payment && PAYMENT_STATUS[payment]) AND.push({ paymentStatus: payment });
  const method = sp.get('method');
  if (method === 'COD' || method === 'RAZORPAY') AND.push({ paymentMethod: method });
  const from = sp.get('from');
  const to = sp.get('to');
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) AND.push({ createdAt: { gte: new Date(`${from}T00:00:00+05:30`) } });
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) AND.push({ createdAt: { lte: new Date(`${to}T23:59:59.999+05:30`) } });
  const where = { AND };
  const [total, rows, counts] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      select: {
        id: true, orderNumber: true, customerName: true, phone: true, email: true, total: true, status: true,
        paymentStatus: true, paymentMethod: true, createdAt: true, _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  return ok({
    items: rows.map(({ _count, ...o }) => ({ ...o, itemCount: _count.items })),
    total, page, pages: Math.max(1, Math.ceil(total / pageSize)),
    statusCounts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
  });
}, 'admin list orders');
