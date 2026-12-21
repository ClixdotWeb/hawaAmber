export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, rateLimit, clientIp, ApiError } from '@/lib/http';
import { getSessionUser } from '@/lib/auth';
import { productReviews, hasBought } from '@/lib/reviews';

// GET /api/reviews?productId=… → approved reviews + summary (+ the signed-in user's own review, any status)
export const GET = route(async (req) => {
  const productId = new URL(req.url).searchParams.get('productId') || '';
  if (!productId) throw new ApiError('productId is required.', 400);
  const [data, user] = await Promise.all([productReviews(productId), getSessionUser()]);
  const mine = user ? await prisma.review.findUnique({
    where: { productId_userId: { productId, userId: user.id } },
    select: { id: true, rating: true, title: true, body: true, status: true },
  }) : null;
  return ok({ ...data, mine });
}, 'reviews');

// POST /api/reviews { productId, rating, title, body } — signed-in customers; one review per product (re-posting edits it).
// Verified buyers are published straight away; others wait for the admin to approve.
export const POST = route(async (req) => {
  rateLimit(`review:${clientIp(req)}`, 20);
  const user = await getSessionUser();
  if (!user) throw new ApiError('Please sign in to write a review.', 401);
  const body = await readJson(req);
  const productId = String(body.productId || '');
  const rating = Math.round(Number(body.rating));
  const title = String(body.title || '').trim().slice(0, 120);
  const text = String(body.body || '').trim().slice(0, 2000);
  if (!(rating >= 1 && rating <= 5)) throw new ApiError('Please choose a star rating.', 400, { field: 'rating' });
  if (text.length < 10) throw new ApiError('Please write at least a few words (10+ characters).', 400, { field: 'body' });

  const product = await prisma.product.findFirst({ where: { id: productId, isActive: true }, select: { id: true } });
  if (!product) throw new ApiError('Product not found.', 404);

  const verified = await hasBought(user.id, productId);
  const status = verified ? 'APPROVED' : 'PENDING';
  const name = String(user.name || 'Customer').trim().split(/\s+/).map((w, i) => (i === 0 ? w : `${w[0]}.`)).join(' ');
  const review = await prisma.review.upsert({
    where: { productId_userId: { productId, userId: user.id } },
    update: { rating, title, body: text, verified, status, name },
    create: { productId, userId: user.id, rating, title, body: text, verified, status, name },
    select: { id: true, status: true },
  });
  return ok(review, 201);
}, 'review create');
