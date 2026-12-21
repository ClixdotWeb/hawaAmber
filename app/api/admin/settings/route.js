export const dynamic = 'force-dynamic';

import { ok, route, readJson, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { refreshStorefront, sanitizeSetting } from '@/lib/admin';
import { getSettings, saveSetting, SETTING_KEYS, onlinePaymentsConfigured } from '@/lib/settings';
import { isMailConfigured } from '@/lib/mailer';

export const GET = route(async () => {
  await requireAdmin();
  return ok({
    settings: await getSettings(),
    integrations: { razorpay: onlinePaymentsConfigured(), webhook: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET), email: isMailConfigured() },
  });
}, 'admin get settings');

// PUT { key, value }
export const PUT = route(async (req) => {
  await requireAdmin();
  const { key, value } = await readJson(req);
  if (!SETTING_KEYS.includes(key)) throw new ApiError('Unknown setting.', 400);
  const saved = await saveSetting(key, sanitizeSetting(key, value || {}));
  refreshStorefront();
  return ok(saved);
}, 'admin save settings');
