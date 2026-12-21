export const dynamic = 'force-dynamic';

import { ok, route, rateLimit, clientIp, ApiError } from '@/lib/http';
import { INDIAN_STATES } from '@/lib/format';

// GET /api/pincode/682001 → { pincode, city, state, areas } (India Post directory; cached in memory)
const cache = new Map();
const MAX_CACHE = 2000;

const matchState = (name) => {
  const n = String(name || '').toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ').trim();
  return INDIAN_STATES.find((s) => s.toLowerCase() === n)
    || INDIAN_STATES.find((s) => n.includes(s.toLowerCase()) || s.toLowerCase().includes(n))
    || '';
};

export const GET = route(async (req, ctx) => {
  rateLimit(`pincode:${clientIp(req)}`, 120);
  const pin = String((await ctx.params).pin || '');
  if (!/^[1-9]\d{5}$/.test(pin)) throw new ApiError('Please enter a valid 6-digit PIN code.', 400);
  if (cache.has(pin)) return ok(cache.get(pin));

  let data;
  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: AbortSignal.timeout(6000), cache: 'no-store' });
    data = await res.json();
  } catch {
    throw new ApiError('PIN code lookup is not available right now.', 503);
  }
  const offices = data?.[0]?.Status === 'Success' ? data[0].PostOffice || [] : [];
  if (!offices.length) throw new ApiError('We could not find this PIN code.', 404);

  const first = offices[0];
  const result = {
    pincode: pin,
    city: first.District || first.Block || first.Name || '',
    state: matchState(first.State),
    areas: [...new Set(offices.map((o) => o.Name).filter(Boolean))].slice(0, 12),
  };
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
  cache.set(pin, result);
  return ok(result);
}, 'pincode');
