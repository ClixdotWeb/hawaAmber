// Dashboard statistics — computed from real order / product / customer records.
import { prisma } from './prisma';

const PLACED = { notIn: ['PENDING_PAYMENT'] };

export async function getDashboardStats() {
  const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [
    totalOrders, pendingOrders, completedOrders, cancelledOrders, reviewOrders, totalProducts, activeProducts,
    revenueAll, revenue30, customersRow, outOfStock, recentOrders, topItems, unreadMessages, daily, dailyOrders,
  ] = await Promise.all([
    prisma.order.count({ where: { status: PLACED } }),
    prisma.order.count({ where: { status: { in: ['PENDING', 'CONFIRMED', 'PROCESSING'] } } }),
    prisma.order.count({ where: { status: 'DELIVERED' } }),
    prisma.order.count({ where: { status: 'CANCELLED' } }),
    prisma.order.count({ where: { status: 'PAYMENT_REVIEW' } }),
    prisma.product.count(),
    prisma.product.count({ where: { isActive: true } }),
    // Revenue counts only money actually received: online payments, or COD orders marked paid.
    prisma.order.aggregate({ _sum: { total: true }, where: { paymentStatus: 'PAID', status: { not: 'CANCELLED' } } }),
    prisma.order.aggregate({ _sum: { total: true }, where: { paymentStatus: 'PAID', status: { not: 'CANCELLED' }, createdAt: { gte: since30 } } }),
    prisma.$queryRaw`SELECT count(*)::int AS n FROM (
        SELECT lower(email) FROM "Order" WHERE status <> 'PENDING_PAYMENT'
        UNION SELECT lower(email) FROM "User" WHERE role = 'customer' AND email IS NOT NULL) t`,
    prisma.productVariant.count({ where: { isActive: true, stock: { lte: 0 }, product: { isActive: true } } }),
    prisma.order.findMany({
      where: { status: PLACED },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: { id: true, orderNumber: true, customerName: true, total: true, status: true, paymentStatus: true, paymentMethod: true, createdAt: true },
    }),
    prisma.orderItem.groupBy({
      by: ['productId', 'productName'],
      where: { order: { status: { notIn: ['PENDING_PAYMENT', 'CANCELLED'] } } },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 5,
    }),
    prisma.contactMessage.count({ where: { status: 'unread' } }),
    prisma.$queryRaw`
      SELECT to_char(date_trunc('day', "createdAt" AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS day,
             sum(total)::int AS revenue, count(*)::int AS orders
      FROM "Order"
      WHERE "paymentStatus" = 'PAID' AND status <> 'CANCELLED' AND "createdAt" >= NOW() - INTERVAL '14 days'
      GROUP BY 1 ORDER BY 1`,
    // every placed order per day (any payment status), for the orders trend
    prisma.$queryRaw`
      SELECT to_char(date_trunc('day', "createdAt" AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS day, count(*)::int AS orders
      FROM "Order"
      WHERE status NOT IN ('PENDING_PAYMENT', 'CANCELLED') AND "createdAt" >= NOW() - INTERVAL '14 days'
      GROUP BY 1 ORDER BY 1`,
  ]);

  return {
    totalOrders, pendingOrders, completedOrders, cancelledOrders, reviewOrders,
    totalProducts, activeProducts, outOfStock, unreadMessages,
    totalCustomers: customersRow[0]?.n || 0,
    revenue: revenueAll._sum.total || 0,
    revenue30: revenue30._sum.total || 0,
    recentOrders,
    bestSellers: topItems.map((t) => ({ productId: t.productId, name: t.productName, units: t._sum.quantity || 0, sales: t._sum.lineTotal || 0 })),
    daily,
    dailyOrders,
  };
}
