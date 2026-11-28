// Product reviews: only APPROVED reviews are shown on the storefront.
import { prisma } from './prisma';

/** { [productId]: { avg, count } } for approved reviews. */
export async function ratingsFor(productIds) {
  const ids = [...new Set((productIds || []).filter(Boolean))];
  if (!ids.length) return {};
  const rows = await prisma.review.groupBy({
    by: ['productId'],
    where: { productId: { in: ids }, status: 'APPROVED' },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return Object.fromEntries(rows.map((r) => [r.productId, { avg: Math.round((r._avg.rating || 0) * 10) / 10, count: r._count._all }]));
}

/** Adds `rating: { avg, count } | null` to product cards. */
export async function withRatings(cards) {
  const map = await ratingsFor(cards.map((c) => c.id));
  return cards.map((c) => ({ ...c, rating: map[c.id] || null }));
}

export async function productReviews(productId, { take = 30 } = {}) {
  const [items, summary] = await Promise.all([
    prisma.review.findMany({
      where: { productId, status: 'APPROVED' },
      orderBy: [{ verified: 'desc' }, { createdAt: 'desc' }],
      take,
      select: { id: true, name: true, rating: true, title: true, body: true, verified: true, createdAt: true },
    }),
    prisma.review.groupBy({ by: ['rating'], where: { productId, status: 'APPROVED' }, _count: { _all: true } }),
  ]);
  const breakdown = [5, 4, 3, 2, 1].map((star) => ({ star, count: summary.find((s) => s.rating === star)?._count._all || 0 }));
  const count = breakdown.reduce((s, b) => s + b.count, 0);
  const avg = count ? Math.round((breakdown.reduce((s, b) => s + b.star * b.count, 0) / count) * 10) / 10 : 0;
  return { items, count, avg, breakdown };
}

/** True when this user has a delivered (or at least non-cancelled, paid/COD) order containing the product. */
export async function hasBought(userId, productId) {
  if (!userId) return false;
  const hit = await prisma.orderItem.findFirst({
    where: { productId, order: { userId, status: { in: ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] } } },
    select: { id: true },
  });
  return Boolean(hit);
}

export const REVIEW_STATUS = { PENDING: 'Waiting for approval', APPROVED: 'Published', HIDDEN: 'Hidden' };
