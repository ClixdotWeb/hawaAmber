// Server-authoritative cart pricing, order creation, payment confirmation and status changes.
// Prices, stock and totals ALWAYS come from the database; the browser only sends variant ids + quantities.
import crypto from 'crypto';
import { prisma } from './prisma';
import { ApiError } from './http';
import { getSetting, shippingFor, onlinePaymentsConfigured } from './settings';
import { ORDER_TRANSITIONS, PAYMENT_TRANSITIONS, INDIAN_STATES, is20ml, is100ml, pack20, photoFor } from './format';
import { giftBoxInclude, priceGiftSelection } from './giftboxes';
import { cleanLine, email as readEmail, normalizePhone, PHONE_RE, PINCODE_RE } from './validate';

export const MAX_QTY_PER_LINE = 20;
const MAX_LINES = 40;

// ── Offer: buy 3 x 100 ml, the cheapest one free ─────────────────────────────
/** Only 100 ml perfume sprays take part; every other line (car perfume, attar, lotion, 50 ml, gift box…) is ignored and
 *  charged in full. Lines are expanded by quantity into single units, and floor(units / minItems) of the cheapest
 *  units are free (3 → 1 free, 6 → the 2 cheapest). Prices come from the server's own lines, never from the browser. */
export function cheapestItemOffer(lines, settings) {
  const minItems = Number(settings?.minItems) || 0;
  if (!settings?.enabled || minItems < 2) return null;
  const units = [];
  for (const l of lines) {
    if (l.unavailable || !l.is100ml) continue;
    for (let i = 0; i < l.quantity; i++) units.push(l);
  }
  if (!units.length) return null;
  const free = Math.floor(units.length / minItems);
  const freeUnits = [...units].sort((a, b) => a.unitPrice - b.unitPrice).slice(0, free);
  // the free units, grouped per bag line: this is what the lines, the totals and the saved order all show
  const freeLines = [];
  for (const u of freeUnits) {
    const f = freeLines.find((x) => x.variantId === u.variantId);
    if (f) { f.quantity += 1; f.amount += u.unitPrice; } else freeLines.push({ variantId: u.variantId, productName: u.productName, variantLabel: u.variantLabel, unitPrice: u.unitPrice, quantity: 1, amount: u.unitPrice });
  }
  return {
    minItems,
    count: units.length,
    // 100 ml units still missing for the next free one (0 right after a full set)
    remaining: units.length % minItems === 0 ? (free ? 0 : minItems) : minItems - (units.length % minItems),
    discount: freeLines.reduce((s, f) => s + f.amount, 0),
    freeCount: free,
    freeLines,
    itemName: freeLines.map((f) => `${f.productName} (${f.variantLabel})`).join(', '),
  };
}

// ── Rule: 20 ml perfumes are sold in sets (4, 8, 12 …), any fragrances, whatever else is in the bag ──
export function min20mlRule(lines, settings) {
  const min = Number(settings?.min20ml) || 0;
  const units = lines.filter((l) => !l.unavailable && l.is20ml).reduce((s, l) => s + l.quantity, 0);
  const { remaining } = pack20(units, min);
  if (!remaining) return null;
  return { min, units, remaining, message: `Add ${remaining} more 20 ml ${remaining === 1 ? 'perfume' : 'perfumes'} to check out (sets of ${min} required, any fragrances).` };
}

// ── Coupons ──────────────────────────────────────────────────────────────────
export async function findValidCoupon(code, subtotal, db = prisma) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return { coupon: null, discount: 0, error: '' };
  const coupon = await db.coupon.findUnique({ where: { code: c } });
  const now = new Date();
  if (!coupon || !coupon.isActive) return { coupon: null, discount: 0, error: 'This coupon code is not valid.' };
  if (coupon.startsAt && coupon.startsAt > now) return { coupon: null, discount: 0, error: 'This coupon is not active yet.' };
  if (coupon.expiresAt && coupon.expiresAt < now) return { coupon: null, discount: 0, error: 'This coupon has expired.' };
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return { coupon: null, discount: 0, error: 'This coupon has reached its usage limit.' };
  if (subtotal < coupon.minSubtotal) return { coupon: null, discount: 0, error: `Add items worth ₹${coupon.minSubtotal - subtotal} more to use this coupon.` };
  let discount = coupon.type === 'PERCENT' ? Math.floor((subtotal * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.max(0, Math.min(discount, subtotal));
  return { coupon, discount, error: '' };
}

// ── Cart quote ───────────────────────────────────────────────────────────────
/** items: [{ variantId, quantity }] → trusted lines, totals and any problems (stock / availability). */
export async function quoteCart(rawItems, { couponCode = '', db = prisma } = {}) {
  if (!Array.isArray(rawItems)) throw new ApiError('Invalid cart.', 400);
  const qtyById = new Map();
  const giftRaw = [];
  for (const it of rawItems.slice(0, MAX_LINES)) {
    if (it?.giftBoxId) {
      const q = Math.floor(Number(it.quantity));
      if (Number.isFinite(q) && q >= 1) giftRaw.push({ ...it, giftBoxId: String(it.giftBoxId).slice(0, 40), quantity: Math.min(MAX_QTY_PER_LINE, q) });
      continue;
    }
    const id = String(it?.variantId || '').slice(0, 40);
    const q = Math.floor(Number(it?.quantity));
    if (!id || !Number.isFinite(q) || q < 1) continue;
    qtyById.set(id, Math.min(MAX_QTY_PER_LINE, (qtyById.get(id) || 0) + q));
  }
  const ids = [...qtyById.keys()];
  const variants = ids.length
    ? await db.productVariant.findMany({
        where: { id: { in: ids } },
        include: {
          product: {
            include: {
              images: { orderBy: { sortOrder: 'asc' }, take: 12, select: { url: true, alt: true } },
              variants: { where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }], select: { id: true, label: true, price: true, stock: true } },
            },
          },
        },
      })
    : [];
  const byId = Object.fromEntries(variants.map((v) => [v.id, v]));

  const lines = [];
  const issues = [];
  for (const id of ids) {
    const v = byId[id];
    const quantity = qtyById.get(id);
    if (!v || !v.isActive || !v.product.isActive) {
      issues.push({ variantId: id, type: 'unavailable', message: 'An item in your bag is no longer available.' });
      lines.push({ variantId: id, unavailable: true, quantity, productName: 'Unavailable item', variantLabel: '', unitPrice: 0, lineTotal: 0, stock: 0 });
      continue;
    }
    const line = {
      variantId: v.id,
      productId: v.productId,
      productName: v.product.name,
      slug: v.product.slug,
      variantLabel: v.label,
      variantType: v.type,
      is20ml: is20ml(v, v.product.productType),
      is100ml: is100ml(v, v.product.productType),
      sku: v.sku,
      // the photo of this size when there is one (alt ends with ' — <size>'), else the main photo
      image: (photoFor(v.product.images, v) || v.product.images[0])?.url || '',
      unitPrice: v.price,
      compareAtPrice: v.compareAtPrice && v.compareAtPrice > v.price ? v.compareAtPrice : null,
      quantity,
      lineTotal: v.price * quantity,
      stock: Math.max(0, v.stock),
      unavailable: false,
      options: v.product.variants.map((o) => ({ id: o.id, label: o.label, price: o.price, inStock: o.stock > 0 })),
    };
    if (v.stock <= 0) {
      issues.push({ variantId: v.id, type: 'out_of_stock', message: `${v.product.name} (${v.label}) is out of stock.` });
    } else if (v.stock < quantity) {
      issues.push({ variantId: v.id, type: 'insufficient', available: v.stock, message: `Only ${v.stock} left of ${v.product.name} (${v.label}).` });
    }
    lines.push(line);
  }

  // Gift boxes: priced from the database (box price + chosen packaging extras), never from the browser.
  if (giftRaw.length) {
    const boxes = await db.giftBox.findMany({ where: { id: { in: [...new Set(giftRaw.map((g) => g.giftBoxId))] } }, include: giftBoxInclude });
    const boxById = Object.fromEntries(boxes.map((b) => [b.id, b]));
    for (const g of giftRaw) {
      const key = String(g.variantId || `gb:${g.giftBoxId}`).slice(0, 200);
      const gb = boxById[g.giftBoxId];
      if (!gb || !gb.isActive || gb.deletedAt) {
        issues.push({ variantId: key, type: 'unavailable', message: 'A gift box in your bag is no longer available.' });
        lines.push({ variantId: key, giftBoxId: g.giftBoxId, unavailable: true, quantity: g.quantity, productName: 'Unavailable gift box', variantLabel: '', unitPrice: 0, lineTotal: 0, stock: 0 });
        continue;
      }
      let priced;
      try {
        priced = priceGiftSelection(gb, g);
      } catch (e) {
        issues.push({ variantId: key, type: 'unavailable', message: e.message });
        lines.push({ variantId: key, giftBoxId: gb.id, unavailable: true, quantity: g.quantity, productName: gb.name, variantLabel: '', unitPrice: 0, lineTotal: 0, stock: 0 });
        continue;
      }
      const image = (Array.isArray(gb.images) ? gb.images : [])[0]?.url || '';
      lines.push({
        variantId: key, giftBoxId: gb.id, productId: null,
        productName: gb.name, slug: gb.slug, href: `/gift-boxes/${gb.slug}`,
        variantLabel: priced.summary || 'Gift box', variantType: 'GIFT_BOX', is20ml: false,
        sku: `GB-${gb.slug}`.slice(0, 60), image,
        unitPrice: priced.unitPrice, compareAtPrice: null, quantity: g.quantity, lineTotal: priced.unitPrice * g.quantity,
        stock: Math.max(0, gb.stock), unavailable: false, options: [], giftMeta: priced.meta,
      });
      if (gb.stock <= 0) issues.push({ variantId: key, type: 'out_of_stock', message: `${gb.name} is out of stock.` });
      else if (gb.stock < g.quantity) issues.push({ variantId: key, type: 'insufficient', available: gb.stock, message: `Only ${gb.stock} left of ${gb.name}.` });
    }
  }

  const rule20ml = min20mlRule(lines, await getSetting('orderRules'));
  if (rule20ml) issues.push({ type: 'min_20ml', message: rule20ml.message });

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const offer = cheapestItemOffer(lines, await getSetting('offer'));
  const offerDiscount = offer?.discount || 0;
  for (const f of offer?.freeLines || []) {
    const l = lines.find((x) => x.variantId === f.variantId);
    if (l) l.freeQty = f.quantity;
  }
  // a coupon works on what is left after the offer
  const { coupon, discount: couponDiscount, error: couponError } = couponCode ? await findValidCoupon(couponCode, subtotal - offerDiscount, db) : { coupon: null, discount: 0, error: '' };
  const discount = offerDiscount + couponDiscount;
  const shipping = await getSetting('shipping');
  const shippingCharge = lines.length ? shippingFor(shipping) : 0;
  const total = Math.max(0, subtotal - discount) + shippingCharge;

  return {
    lines,
    issues,
    subtotal,
    discount,
    offerDiscount,
    offerItems: (offer?.freeLines || []).map(({ productName, variantLabel, quantity, unitPrice, amount }) => ({ productName, variantLabel, quantity, unitPrice, amount })),
    couponDiscount,
    offer,
    rule20ml,
    couponCode: coupon?.code || '',
    couponError,
    shippingCharge,
    total,
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────
async function nextOrderNumber(tx) {
  const rows = await tx.$queryRaw`SELECT nextval('order_number_seq')::int AS n`;
  return `HA${rows[0].n}`;
}

async function event(tx, orderId, { type = 'STATUS', from = '', to = '', note = '', actor = 'system' }) {
  await tx.orderEvent.create({ data: { orderId, type, from, to, note: String(note).slice(0, 500), actor } });
}

/** Decrements stock for every item; throws (rolling back the transaction) if any line is short. */
async function deductStock(tx, items, { orderId, actor }) {
  for (const it of items) {
    if (it.giftBoxId) {
      const g = await tx.giftBox.updateMany({ where: { id: it.giftBoxId, stock: { gte: it.quantity } }, data: { stock: { decrement: it.quantity } } });
      if (g.count !== 1) throw new ApiError(`Sorry, ${it.productName} just went out of stock.`, 409, { code: 'STOCK' });
      continue;
    }
    if (!it.variantId) continue;
    const res = await tx.productVariant.updateMany({
      where: { id: it.variantId, stock: { gte: it.quantity } },
      data: { stock: { decrement: it.quantity } },
    });
    if (res.count !== 1) {
      throw new ApiError(`Sorry, ${it.productName} (${it.variantLabel}) just went out of stock.`, 409, { code: 'STOCK' });
    }
    const v = await tx.productVariant.findUnique({ where: { id: it.variantId }, select: { stock: true } });
    await tx.stockMovement.create({ data: { variantId: it.variantId, change: -it.quantity, resultingStock: v.stock, reason: 'ORDER', orderId, actor } });
  }
}

async function restoreStock(tx, items, { orderId, actor }) {
  for (const it of items) {
    if (it.giftBoxId) {
      await tx.giftBox.updateMany({ where: { id: it.giftBoxId }, data: { stock: { increment: it.quantity } } });
      continue;
    }
    if (!it.variantId) continue;
    const exists = await tx.productVariant.findUnique({ where: { id: it.variantId }, select: { id: true } });
    if (!exists) continue; // variant deleted since — nothing to restock
    const v = await tx.productVariant.update({ where: { id: it.variantId }, data: { stock: { increment: it.quantity } }, select: { stock: true } });
    await tx.stockMovement.create({ data: { variantId: it.variantId, change: it.quantity, resultingStock: v.stock, reason: 'CANCEL', orderId, actor } });
  }
}

async function claimCoupon(tx, code) {
  if (!code) return;
  const n = await tx.$executeRaw`UPDATE "Coupon" SET "usedCount" = "usedCount" + 1, "updatedAt" = NOW()
    WHERE code = ${code} AND "isActive" = true AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")`;
  if (n !== 1) throw new ApiError('This coupon has just reached its usage limit. Please remove it and try again.', 409, { code: 'COUPON' });
}

async function releaseCoupon(tx, code) {
  if (!code) return;
  await tx.$executeRaw`UPDATE "Coupon" SET "usedCount" = GREATEST("usedCount" - 1, 0), "updatedAt" = NOW() WHERE code = ${code}`;
}

export const orderInclude = {
  items: true,
  events: { orderBy: { createdAt: 'asc' } },
};

// ── Create order ─────────────────────────────────────────────────────────────
export function parseCheckout(body) {
  const customerName = cleanLine(body.customerName, 120);
  if (customerName.length < 2) throw new ApiError('Please enter your full name.', 400, { field: 'customerName' });
  const email = readEmail(body, 'email');
  const phone = normalizePhone(body.phone);
  if (!PHONE_RE.test(phone)) throw new ApiError('Please enter a valid 10-digit Indian mobile number.', 400, { field: 'phone' });
  const a = body.address || {};
  const address = {
    line1: cleanLine(a.line1, 200),
    line2: cleanLine(a.line2, 200),
    city: cleanLine(a.city, 80),
    state: cleanLine(a.state, 60),
    pincode: cleanLine(a.pincode, 6),
    country: 'India',
  };
  if (address.line1.length < 5) throw new ApiError('Please enter your house / flat number and street.', 400, { field: 'line1' });
  if (address.city.length < 2) throw new ApiError('Please enter your city.', 400, { field: 'city' });
  if (!INDIAN_STATES.includes(address.state)) throw new ApiError('Please choose your state.', 400, { field: 'state' });
  if (!PINCODE_RE.test(address.pincode)) throw new ApiError('Please enter a valid 6-digit PIN code.', 400, { field: 'pincode' });
  const paymentMethod = body.paymentMethod === 'COD' ? 'COD' : body.paymentMethod === 'RAZORPAY' ? 'RAZORPAY' : '';
  if (!paymentMethod) throw new ApiError('Please choose a payment method.', 400, { field: 'paymentMethod' });
  const idempotencyKey = String(body.idempotencyKey || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(idempotencyKey)) throw new ApiError('Invalid checkout session. Please refresh the page.', 400);
  return {
    customerName, email, phone, address, paymentMethod, idempotencyKey,
    customerNote: cleanLine(body.customerNote, 500),
    couponCode: cleanLine(body.couponCode, 40).toUpperCase(),
    items: body.items,
  };
}

export async function createOrder(input, { user } = {}) {
  // Same checkout submitted twice (double click / retry) → return the original order, never a duplicate.
  const existing = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: orderInclude });
  if (existing) return { order: existing, duplicate: true };

  const payments = await getSetting('payments');
  if (input.paymentMethod === 'COD' && !payments.codEnabled) throw new ApiError('Cash on Delivery is currently unavailable.', 400);
  if (input.paymentMethod === 'RAZORPAY' && !(payments.onlineEnabled && onlinePaymentsConfigured())) {
    throw new ApiError(payments.codEnabled ? 'Online payment is currently unavailable. Please choose Cash on Delivery.' : 'Online payment is currently unavailable. Please try again later.', 400);
  }

  const quote = await quoteCart(input.items, { couponCode: input.couponCode });
  if (!quote.lines.length) throw new ApiError('Your bag is empty.', 400);
  if (quote.issues.length) throw new ApiError(quote.issues[0].message, 409, { code: 'CART_CHANGED', issues: quote.issues });
  if (input.couponCode && !quote.couponCode) throw new ApiError(quote.couponError || 'This coupon code is not valid.', 409, { code: 'COUPON' });

  const isCod = input.paymentMethod === 'COD';
  const items = quote.lines.map((l) => ({
    productId: l.productId || null, variantId: l.giftBoxId ? null : l.variantId, productName: l.productName, variantLabel: l.variantLabel,
    sku: l.sku, image: l.image, unitPrice: l.unitPrice, quantity: l.quantity, lineTotal: l.lineTotal, freeQty: l.freeQty || 0,
    ...(l.giftBoxId ? { giftBoxId: l.giftBoxId, giftMeta: l.giftMeta } : {}),
  }));

  try {
    const order = await prisma.$transaction(async (tx) => {
      const orderNumber = await nextOrderNumber(tx);
      const created = await tx.order.create({
        data: {
          orderNumber,
          accessKey: crypto.randomBytes(24).toString('base64url'),
          idempotencyKey: input.idempotencyKey,
          userId: user?.id || null,
          customerName: input.customerName,
          email: input.email,
          phone: input.phone,
          shippingAddress: input.address,
          subtotal: quote.subtotal,
          discount: quote.discount,
          offerDiscount: quote.offerDiscount,
          offerItems: quote.offerItems,
          couponCode: quote.couponCode,
          shippingCharge: quote.shippingCharge,
          total: quote.total,
          paymentMethod: input.paymentMethod,
          paymentStatus: 'PENDING',
          status: isCod ? 'PENDING' : 'PENDING_PAYMENT',
          stockDeducted: isCod,
          customerNote: input.customerNote,
          items: { create: items },
        },
      });
      if (isCod) {
        await deductStock(tx, items, { orderId: created.id, actor: 'checkout' });
        await claimCoupon(tx, quote.couponCode);
        await event(tx, created.id, { to: 'PENDING', note: 'Cash on Delivery order placed' });
      } else {
        await event(tx, created.id, { to: 'PENDING_PAYMENT', note: 'Order created, awaiting online payment' });
      }
      if (user?.id) {
        const hasDefault = await tx.address.count({ where: { userId: user.id } });
        if (!hasDefault) {
          await tx.address.create({
            data: { userId: user.id, name: input.customerName, phone: input.phone, line1: input.address.line1, line2: input.address.line2, city: input.address.city, state: input.address.state, pincode: input.address.pincode, isDefault: true },
          });
        }
      }
      return created;
    });
    const full = await prisma.order.findUnique({ where: { id: order.id }, include: orderInclude });
    return { order: full, duplicate: false };
  } catch (err) {
    // A concurrent duplicate submission won the race on idempotencyKey → return that order.
    if (err?.code === 'P2002') {
      const dup = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: orderInclude });
      if (dup) return { order: dup, duplicate: true };
    }
    throw err;
  }
}

// ── Online payment confirmation (idempotent; called by verify endpoint and webhook) ─────
export async function confirmOnlinePayment({ razorpayOrderId, razorpayPaymentId, amountPaise, source }) {
  const order = await prisma.order.findUnique({ where: { razorpayOrderId }, include: { items: true } });
  if (!order) throw new ApiError('Order not found for this payment.', 404);
  if (order.paymentStatus === 'PAID') return { order, alreadyPaid: true };

  const result = await prisma.$transaction(async (tx) => {
    // Claim the order — only one of (browser verify, webhook) proceeds.
    const claim = await tx.order.updateMany({
      where: { id: order.id, paymentStatus: { in: ['PENDING', 'FAILED'] }, status: { in: ['PENDING_PAYMENT', 'CANCELLED'] } },
      data: { paymentStatus: 'PAID', razorpayPaymentId },
    });
    if (claim.count === 0) return { alreadyPaid: true };
    await event(tx, order.id, { type: 'PAYMENT', from: order.paymentStatus, to: 'PAID', note: `Razorpay payment ${razorpayPaymentId} (${source})` });

    if (amountPaise !== undefined && amountPaise < order.total * 100) {
      await tx.order.update({ where: { id: order.id }, data: { status: 'PAYMENT_REVIEW' } });
      await event(tx, order.id, { from: order.status, to: 'PAYMENT_REVIEW', note: `Paid ₹${amountPaise / 100} but order total is ₹${order.total}` });
      return { review: true };
    }
    if (order.status === 'CANCELLED') {
      // Paid after the admin cancelled it: keep cancelled, flag the refund.
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: 'REFUND_PENDING' } });
      await event(tx, order.id, { type: 'PAYMENT', from: 'PAID', to: 'REFUND_PENDING', note: 'Payment received for a cancelled order — refund required' });
      return { review: true };
    }
    try {
      await deductStock(tx, order.items, { orderId: order.id, actor: 'payment' });
      await claimCoupon(tx, order.couponCode);
    } catch (err) {
      if (err instanceof ApiError) throw Object.assign(err, { stockShortfall: true });
      throw err;
    }
    await tx.order.update({ where: { id: order.id }, data: { status: 'CONFIRMED', stockDeducted: true } });
    await event(tx, order.id, { from: 'PENDING_PAYMENT', to: 'CONFIRMED', note: 'Payment verified' });
    return { confirmed: true };
  }).catch(async (err) => {
    if (!err?.stockShortfall) throw err;
    // Stock ran out between checkout and payment: record the payment and send to review (no overselling).
    await prisma.$transaction(async (tx) => {
      const claim = await tx.order.updateMany({
        where: { id: order.id, paymentStatus: { in: ['PENDING', 'FAILED'] } },
        data: { paymentStatus: 'PAID', razorpayPaymentId, status: 'PAYMENT_REVIEW' },
      });
      if (claim.count === 1) {
        await event(tx, order.id, { type: 'PAYMENT', from: order.paymentStatus, to: 'PAID', note: `Razorpay payment ${razorpayPaymentId} (${source})` });
        await event(tx, order.id, { from: 'PENDING_PAYMENT', to: 'PAYMENT_REVIEW', note: `Paid, but could not be confirmed automatically: ${err.message}` });
      }
    });
    return { review: true };
  });

  const fresh = await prisma.order.findUnique({ where: { id: order.id }, include: orderInclude });
  return { order: fresh, ...result };
}

export async function markPaymentFailed(razorpayOrderId, note) {
  const order = await prisma.order.findUnique({ where: { razorpayOrderId } });
  if (!order || order.paymentStatus !== 'PENDING') return;
  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { paymentStatus: 'FAILED' } });
    await event(tx, order.id, { type: 'PAYMENT', from: 'PENDING', to: 'FAILED', note });
  });
}

// ── Admin: status & payment changes ──────────────────────────────────────────
export async function changeOrderStatus(orderId, to, { actor, note = '', courierName, trackingNumber, trackingUrl } = {}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) throw new ApiError('Order not found.', 404);
    const allowed = ORDER_TRANSITIONS[order.status] || [];
    if (!allowed.includes(to)) throw new ApiError(`An order that is ${order.status.toLowerCase().replace('_', ' ')} cannot be changed to ${to.toLowerCase().replace('_', ' ')}.`, 409);
    // Optimistic lock: fail if someone else changed the status meanwhile
    const data = { status: to };
    if (to === 'SHIPPED') {
      if (courierName !== undefined) data.courierName = courierName;
      if (trackingNumber !== undefined) data.trackingNumber = trackingNumber;
      if (trackingUrl !== undefined) data.trackingUrl = trackingUrl;
    }
    if (to === 'CANCELLED') {
      if (order.stockDeducted) {
        await restoreStock(tx, order.items, { orderId, actor });
        data.stockDeducted = false;
        // A coupon use is counted exactly when stock is deducted, so release it together.
        await releaseCoupon(tx, order.couponCode);
      }
      if (order.paymentStatus === 'PAID') {
        data.paymentStatus = 'REFUND_PENDING';
      }
    }
    if (to === 'CONFIRMED' && !order.stockDeducted) {
      await deductStock(tx, order.items, { orderId, actor });
      data.stockDeducted = true;
      // Admin approval of a reviewed order counts the coupon even if its limit was reached meanwhile.
      if (order.couponCode) await tx.$executeRaw`UPDATE "Coupon" SET "usedCount" = "usedCount" + 1 WHERE code = ${order.couponCode}`;
    }
    const res = await tx.order.updateMany({ where: { id: orderId, status: order.status }, data });
    if (res.count !== 1) throw new ApiError('This order was just updated by someone else. Please reload.', 409);
    await event(tx, orderId, { from: order.status, to, note, actor });
    if (data.paymentStatus === 'REFUND_PENDING') {
      await event(tx, orderId, { type: 'PAYMENT', from: 'PAID', to: 'REFUND_PENDING', note: 'Order cancelled after payment', actor });
    }
    return tx.order.findUnique({ where: { id: orderId }, include: orderInclude });
  });
}

export async function changePaymentStatus(orderId, to, { actor, note = '' } = {}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new ApiError('Order not found.', 404);
    const allowed = PAYMENT_TRANSITIONS[order.paymentStatus] || [];
    if (!allowed.includes(to)) throw new ApiError(`Payment status cannot change from ${order.paymentStatus} to ${to}.`, 409);
    if (order.paymentMethod === 'RAZORPAY' && to === 'PAID' && order.status === 'PENDING_PAYMENT') {
      throw new ApiError('Online payments are confirmed automatically by Razorpay. Check the Razorpay dashboard.', 409);
    }
    const res = await tx.order.updateMany({ where: { id: orderId, paymentStatus: order.paymentStatus }, data: { paymentStatus: to } });
    if (res.count !== 1) throw new ApiError('This order was just updated by someone else. Please reload.', 409);
    await event(tx, orderId, { type: 'PAYMENT', from: order.paymentStatus, to, note, actor });
    return tx.order.findUnique({ where: { id: orderId }, include: orderInclude });
  });
}

export async function addOrderNote(orderId, note, actor) {
  const text = cleanLine(note, 500);
  if (!text) throw new ApiError('Note is empty.', 400);
  await prisma.orderEvent.create({ data: { orderId, type: 'NOTE', note: text, actor } });
  return prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
}

/** What a customer may see about their order. */
export function publicOrder(o) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    paymentStatus: o.paymentStatus,
    paymentMethod: o.paymentMethod,
    customerName: o.customerName,
    email: o.email,
    phone: o.phone,
    shippingAddress: o.shippingAddress,
    subtotal: o.subtotal,
    discount: o.discount,
    offerDiscount: o.offerDiscount,
    offerItems: o.offerItems || [],
    couponCode: o.couponCode,
    shippingCharge: o.shippingCharge,
    total: o.total,
    courierName: o.courierName,
    trackingNumber: o.trackingNumber,
    trackingUrl: o.trackingUrl,
    createdAt: o.createdAt,
    items: (o.items || []).map((i) => ({
      id: i.id, productName: i.productName, variantLabel: i.variantLabel, image: i.image,
      unitPrice: i.unitPrice, quantity: i.quantity, lineTotal: i.lineTotal, productId: i.productId, variantId: i.variantId,
      giftBoxId: i.giftBoxId || null, giftMeta: i.giftMeta || null, freeQty: i.freeQty || 0,
    })),
    timeline: (o.events || []).filter((e) => e.type === 'STATUS').map((e) => ({ status: e.to, at: e.createdAt })),
  };
}
