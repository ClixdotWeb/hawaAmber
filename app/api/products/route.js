export const dynamic = 'force-dynamic';

import { ok, route } from '@/lib/http';
import { listProducts, parseFilters, getProductCards } from '@/lib/catalog';

// GET /api/products?q=&category=&type=&gender=&min=&max=&inStock=1&sort=&page=&limit=
// GET /api/products?ids=a,b,c  → cards for those products (wishlist)
export const GET = route(async (req) => {
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  if (sp.ids) {
    const ids = sp.ids.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 100);
    const cards = ids.length ? await getProductCards({ id: { in: ids } }, { take: 100 }) : [];
    const order = Object.fromEntries(ids.map((id, i) => [id, i]));
    return ok({ items: cards.sort((a, b) => order[a.id] - order[b.id]), total: cards.length, page: 1, pages: 1 });
  }
  const limit = Math.min(24, Math.max(1, parseInt(sp.limit, 10) || 12));
  const result = await listProducts(parseFilters(sp), { pageSize: limit });
  return ok({ items: result.items, total: result.total, page: result.page, pages: result.pages });
}, 'products');
