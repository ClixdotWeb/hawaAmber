export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, rateLimit, clientIp } from '@/lib/http';
import { email as readEmail } from '@/lib/validate';

// POST /api/newsletter { email }
export const POST = route(async (req) => {
  rateLimit(`newsletter:${clientIp(req)}`, 10, 60 * 60 * 1000);
  const email = readEmail(await readJson(req), 'email');
  await prisma.newsletter.upsert({ where: { email }, update: { status: 'subscribed' }, create: { email } });
  return ok({ message: 'Thank you for subscribing.' });
}, 'newsletter');
