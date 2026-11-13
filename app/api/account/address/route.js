export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route } from '@/lib/http';
import { getSessionUser } from '@/lib/auth';

// GET /api/account/address — the signed-in customer's default address (for checkout pre-fill)
export const GET = route(async () => {
  const user = await getSessionUser();
  if (!user) return ok(null);
  const a = await prisma.address.findFirst({ where: { userId: user.id }, orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }] });
  return ok(a ? { name: a.name, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, pincode: a.pincode } : null);
}, 'account address');
