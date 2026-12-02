export const dynamic = 'force-dynamic';

import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { actorOf } from '@/lib/admin';
import { planImport, runImport } from '@/lib/product-import';

// POST /api/admin/products/import { text, apply } — without `apply` it only previews what would change
export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const { text, apply } = await readJson(req);
  if (typeof text !== 'string' || !text.trim()) throw new ApiError('Choose a spreadsheet (.csv) file first.', 400);
  if (text.length > 2_000_000) throw new ApiError('The file is too large (2 MB at most).', 400);
  return ok(apply === true ? await runImport(text, actorOf(admin)) : await planImport(text));
}, 'admin product import');
