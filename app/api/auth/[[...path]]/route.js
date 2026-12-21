export const dynamic = 'force-dynamic';

import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { ok, fail, route, readJson, rateLimit, clientIp, ApiError } from '@/lib/http';
import { cleanLine, email as readEmail, normalizePhone, PHONE_RE } from '@/lib/validate';
import {
  getSessionUser, requireUser, setSessionCookie, clearSessionCookie, publicUser, hashPassword, checkPassword,
} from '@/lib/auth';
import { sendMail, passwordResetEmail, siteUrl } from '@/lib/mailer';

const action = async (ctx) => ((await ctx.params).path || [])[0] || '';
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

function checkNewPassword(pw) {
  const s = String(pw || '');
  if (s.length < 8) throw new ApiError('Password must be at least 8 characters.', 400, { field: 'password' });
  if (s.length > 128) throw new ApiError('Password is too long.', 400, { field: 'password' });
  return s;
}

export const GET = route(async (req, ctx) => {
  if ((await action(ctx)) === 'me') {
    const user = await getSessionUser();
    return ok(publicUser(user));
  }
  return fail('Not found', 404);
}, 'auth');

export const POST = route(async (req, ctx) => {
  const act = await action(ctx);
  const ip = clientIp(req);

  if (act === 'register') {
    rateLimit(`register:${ip}`, 10, 60 * 60 * 1000);
    const body = await readJson(req);
    const name = cleanLine(body.name, 80);
    if (name.length < 2) throw new ApiError('Please enter your name.', 400, { field: 'name' });
    const email = readEmail(body, 'email');
    const phone = body.phone ? normalizePhone(body.phone) : '';
    if (phone && !PHONE_RE.test(phone)) throw new ApiError('Please enter a valid 10-digit mobile number.', 400, { field: 'phone' });
    const password = checkNewPassword(body.password);
    const clash = await prisma.user.findFirst({ where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] } });
    if (clash) throw new ApiError('An account with this e-mail or phone already exists. Please sign in.', 409);
    const user = await prisma.user.create({ data: { name, email, phone: phone || null, password: await hashPassword(password) } });
    await setSessionCookie(user);
    return ok(publicUser(user), 201);
  }

  if (act === 'login') {
    const body = await readJson(req);
    const id = cleanLine(body.email, 160).toLowerCase();
    rateLimit(`login:${ip}`, 30);
    rateLimit(`login-id:${id}`, 10);
    if (!id || !body.password) throw new ApiError('Please enter your e-mail and password.', 400);
    const phone = normalizePhone(id);
    const user = await prisma.user.findFirst({
      where: id.includes('@') ? { email: id } : { phone: PHONE_RE.test(phone) ? phone : '__none__' },
    });
    const valid = user && user.isActive && (await checkPassword(body.password, user.password));
    if (!valid) throw new ApiError('Incorrect e-mail or password.', 401);
    await setSessionCookie(user);
    return ok(publicUser(user));
  }

  if (act === 'logout') {
    await clearSessionCookie();
    return ok(true);
  }

  if (act === 'forgot-password') {
    rateLimit(`forgot:${ip}`, 5, 60 * 60 * 1000);
    const body = await readJson(req);
    const email = readEmail(body, 'email');
    const user = await prisma.user.findUnique({ where: { email } });
    if (user && user.isActive) {
      const token = crypto.randomBytes(32).toString('base64url');
      await prisma.user.update({
        where: { id: user.id },
        data: { resetPasswordHash: sha256(token), resetPasswordExpires: new Date(Date.now() + 60 * 60 * 1000) },
      });
      const resetUrl = `${siteUrl()}/reset-password?token=${token}`;
      await sendMail({ to: email, ...passwordResetEmail({ name: user.name, resetUrl }) });
    }
    // Same answer whether or not the account exists
    return ok({ message: 'If an account exists for this e-mail, a reset link has been sent.' });
  }

  if (act === 'reset-password') {
    rateLimit(`reset:${ip}`, 10, 60 * 60 * 1000);
    const body = await readJson(req);
    const token = String(body.token || '');
    const password = checkNewPassword(body.password);
    const user = token
      ? await prisma.user.findFirst({ where: { resetPasswordHash: sha256(token), resetPasswordExpires: { gt: new Date() } } })
      : null;
    if (!user) throw new ApiError('This reset link is invalid or has expired. Please request a new one.', 400);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { password: await hashPassword(password), resetPasswordHash: null, resetPasswordExpires: null },
    });
    await setSessionCookie(updated);
    return ok(publicUser(updated));
  }

  return fail('Not found', 404);
}, 'auth');

export const PUT = route(async (req, ctx) => {
  const act = await action(ctx);
  const user = await requireUser();
  const body = await readJson(req);

  if (act === 'profile') {
    const name = cleanLine(body.name, 80);
    if (name.length < 2) throw new ApiError('Please enter your name.', 400, { field: 'name' });
    const phone = body.phone ? normalizePhone(body.phone) : '';
    if (phone && !PHONE_RE.test(phone)) throw new ApiError('Please enter a valid 10-digit mobile number.', 400, { field: 'phone' });
    if (phone) {
      const clash = await prisma.user.findFirst({ where: { phone, id: { not: user.id } } });
      if (clash) throw new ApiError('This phone number is already used by another account.', 409);
    }
    const updated = await prisma.user.update({ where: { id: user.id }, data: { name, phone: phone || null } });
    return ok(publicUser(updated));
  }

  if (act === 'password') {
    if (!(await checkPassword(body.currentPassword, user.password))) throw new ApiError('Your current password is incorrect.', 400, { field: 'currentPassword' });
    const password = checkNewPassword(body.password);
    const updated = await prisma.user.update({ where: { id: user.id }, data: { password: await hashPassword(password) } });
    await setSessionCookie(updated); // keep this device signed in; other sessions are invalidated
    return ok(true);
  }

  return fail('Not found', 404);
}, 'auth');
