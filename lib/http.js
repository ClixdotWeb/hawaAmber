// Shared helpers for API route handlers.
import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';

export class ApiError extends Error {
  constructor(message, status = 400, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export function ok(data, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function fail(message, status = 400, extra = {}) {
  return NextResponse.json({ success: false, message, ...extra }, { status });
}

/** Converts any thrown error into a safe JSON response. Internal details are logged, never returned. */
export function handleError(err, context = 'request') {
  if (err instanceof ApiError) return fail(err.message, err.status, err.extra);
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : err.meta?.target;
      return fail(`A record with this ${target || 'value'} already exists.`, 409);
    }
    if (err.code === 'P2025') return fail('Record not found.', 404);
    if (err.code === 'P2003') return fail('This record is still referenced by other data.', 409);
  }
  if (err instanceof Prisma.PrismaClientInitializationError) {
    console.error(`[api] database unavailable during ${context}:`, err.message);
    return fail('The store is temporarily unavailable. Please try again in a few minutes.', 503);
  }
  console.error(`[api] ${context} failed:`, err);
  return fail('Something went wrong. Please try again.', 500);
}

/** Wraps a route handler so every exception becomes a JSON response. */
export function route(handler, context) {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      return handleError(err, context);
    }
  };
}

export async function readJson(req) {
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('not an object');
    return body;
  } catch {
    throw new ApiError('Invalid request body.', 400);
  }
}

// ── Simple per-instance rate limiter ─────────────────────────────────────────
const buckets = new Map();
export function clientIp(req) {
  const real = req.headers.get('x-real-ip');
  if (real) return real.trim();
  const xff = (req.headers.get('x-forwarded-for') || '').split(',').map((s) => s.trim()).filter(Boolean);
  return xff.length ? xff[xff.length - 1] : 'local';
}
export function rateLimit(key, max, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const b = buckets.get(key) || { start: now, n: 0 };
  if (now - b.start > windowMs) {
    b.start = now;
    b.n = 0;
  }
  b.n += 1;
  buckets.set(key, b);
  if (buckets.size > 20000) buckets.clear();
  if (b.n > max) throw new ApiError('Too many requests. Please wait a few minutes and try again.', 429);
}
