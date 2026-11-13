export const dynamic = 'force-dynamic';

import { ok, route } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { getDashboardStats } from '@/lib/stats';

export const GET = route(async () => {
  await requireAdmin();
  return ok(await getDashboardStats());
}, 'admin stats');
