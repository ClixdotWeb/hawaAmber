export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { ok, route, readJson, rateLimit, clientIp, ApiError } from '@/lib/http';
import { cleanLine, clean, email as readEmail, normalizePhone } from '@/lib/validate';

// POST /api/contact { name, email, phone, subject, message }
export const POST = route(async (req) => {
  rateLimit(`contact:${clientIp(req)}`, 5, 60 * 60 * 1000);
  const body = await readJson(req);
  const name = cleanLine(body.name, 80);
  const message = clean(body.message, 3000);
  if (name.length < 2) throw new ApiError('Please enter your name.', 400, { field: 'name' });
  if (message.length < 5) throw new ApiError('Please write a short message.', 400, { field: 'message' });
  await prisma.contactMessage.create({
    data: { name, email: readEmail(body, 'email'), phone: normalizePhone(body.phone), subject: cleanLine(body.subject, 150), message },
  });
  return ok({ message: 'Thank you — we will get back to you soon.' }, 201);
}, 'contact');
