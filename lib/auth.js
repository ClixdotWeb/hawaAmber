// Session handling: a signed JWT in an httpOnly cookie. Roles are always read from the database.
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { prisma } from './prisma';
import { ApiError } from './http';

export const SESSION_COOKIE = 'ha_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) {
    throw new Error('JWT_SECRET is missing or too short (min 32 chars). Set it in the environment.');
  }
  return s;
}

// pv = fingerprint of the password hash → changing the password invalidates older sessions
const fingerprint = (hash) => String(hash || '').slice(-12);

export function signSession(user) {
  return jwt.sign({ sub: user.id, pv: fingerprint(user.password) }, secret(), { expiresIn: MAX_AGE });
}

export async function setSessionCookie(user) {
  const store = await cookies();
  store.set(SESSION_COOKIE, signSession(user), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.set(SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
}

export const publicUser = (u) =>
  u ? { id: u.id, name: u.name, email: u.email || '', phone: u.phone || '', role: u.role } : null;

/** Returns the signed-in user (full DB row) or null. */
export async function getSessionUser() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, secret());
  } catch {
    return null;
  }
  const user = await prisma.user.findUnique({ where: { id: String(payload.sub) } });
  if (!user || !user.isActive) return null;
  if (payload.pv !== fingerprint(user.password)) return null;
  return user;
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) throw new ApiError('Please sign in to continue.', 401);
  return user;
}

export async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) throw new ApiError('Please sign in to continue.', 401);
  if (user.role !== 'admin') throw new ApiError('You do not have permission to do this.', 403);
  return user;
}

export const hashPassword = (pw) => bcrypt.hash(String(pw), 11);
export const checkPassword = (pw, hash) => (pw && hash ? bcrypt.compare(String(pw), hash) : false);
