export const dynamic = 'force-dynamic';

import { ok, route, readJson, rateLimit, clientIp } from '@/lib/http';
import { quoteCart } from '@/lib/orders';

// POST /api/cart/quote { items: [{ variantId, quantity }], couponCode } → server-priced cart
export const POST = route(async (req) => {
  rateLimit(`quote:${clientIp(req)}`, 300);
  const body = await readJson(req);
  return ok(await quoteCart(body.items || [], { couponCode: body.couponCode || '' }));
}, 'cart quote');
