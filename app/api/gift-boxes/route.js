export const dynamic = 'force-dynamic';

import { ok, route } from '@/lib/http';
import { getGiftBoxes } from '@/lib/giftboxes';

// GET /api/gift-boxes?q=&featured=1&limit= — active gift boxes only
export const GET = route(async (req) => {
  const sp = new URL(req.url).searchParams;
  const limit = Math.min(48, Math.max(1, parseInt(sp.get('limit'), 10) || 24));
  return ok({ items: await getGiftBoxes({ q: sp.get('q') || '', featured: sp.get('featured') === '1', limit }) });
}, 'list gift boxes');
