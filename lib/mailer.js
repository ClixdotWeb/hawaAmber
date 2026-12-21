// Transactional e-mail via SMTP (nodemailer). When SMTP is not configured, sending is skipped (logged).
import nodemailer from 'nodemailer';
import { formatINR, OFFER_LABEL, OFFER_HELP, ORDER_STATUS, PAYMENT_METHOD } from './format';

export const isMailConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

let transport;
function getTransport() {
  if (!transport) {
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function sendMail({ to, subject, html, text }) {
  if (!to) return { sent: false, skipped: 'no recipient' };
  if (!isMailConfigured()) {
    console.info(`[mail] SMTP not configured — skipped "${subject}"`);
    return { sent: false, skipped: 'smtp not configured' };
  }
  try {
    await getTransport().sendMail({ from: process.env.SMTP_FROM || `"HAWA AMBER" <${process.env.SMTP_USER}>`, to, subject, html, text });
    return { sent: true };
  } catch (err) {
    console.error(`[mail] failed "${subject}":`, err.message);
    return { sent: false, error: err.message };
  }
}

function layout({ title, body }) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;background:#f7f3ec;font-family:Helvetica,Arial,sans-serif;color:#1c1a17;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffdf9;border:1px solid #e6dccb;">
<tr><td align="center" style="padding:28px 24px 18px;border-bottom:1px solid #eee5d6;"><a href="${siteUrl()}"><img src="${siteUrl()}/brand/hawa-amber-wordmark-dark.png" alt="HAWA AMBER — The Fragrance World" width="200" style="display:block;width:200px;height:auto;border:0;"></a></td></tr>
<tr><td style="padding:26px 28px;font-size:14px;line-height:1.65;">${body}</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #eee5d6;font-size:12px;color:#7a7266;">© ${new Date().getFullYear()} HAWA AMBER · <a href="${siteUrl()}/contact" style="color:#7a7266;">Contact us</a></td></tr>
</table></td></tr></table></body></html>`;
}

const button = (href, label) =>
  `<a href="${esc(href)}" style="display:inline-block;background:#1c1a17;color:#f7f3ec;text-decoration:none;font-size:13px;letter-spacing:.08em;text-transform:uppercase;padding:13px 24px;">${esc(label)}</a>`;

function giftHtml(m) {
  if (!m) return '';
  const inside = (m.contents || []).map((c) => `${c.quantity > 1 ? c.quantity + ' × ' : ''}${esc(c.name)}${c.variantLabel ? ' (' + esc(c.variantLabel) + ')' : ''}`).join(', ');
  const o = m.options || {};
  const pack = [o.box, o.ribbon, o.card ? 'Message card' : ''].filter(Boolean).map(esc).join(' · ');
  return `<br><span style="color:#7a7266;font-size:12px;">${inside ? 'Includes: ' + inside : ''}${pack ? '<br>Packaging: ' + pack : ''}${m.message ? '<br>Gift message: “' + esc(m.message) + '”' : ''}</span>`;
}

function itemsTable(o) {
  const rows = (o.items || []).map((i) => `<tr>
    <td style="padding:10px 0;border-bottom:1px solid #eee5d6;">${esc(i.productName)}<br><span style="color:#7a7266;font-size:12px;">${esc(i.variantLabel)} × ${i.quantity}</span>${giftHtml(i.giftMeta)}${i.freeQty ? `<br><span style="color:#2f6b3f;font-size:12px;"><strong style="background:#2f6b3f;color:#fff;padding:1px 6px;font-size:10px;letter-spacing:.06em;">FREE</strong> ${i.freeQty} × ${esc(i.productName)} (${esc(i.variantLabel)}) <s style="color:#7a7266;">${formatINR(i.freeQty * i.unitPrice)}</s> ${formatINR(0)}</span>` : ''}</td>
    <td style="padding:10px 0;border-bottom:1px solid #eee5d6;text-align:right;white-space:nowrap;">${formatINR(i.lineTotal)}</td></tr>`).join('');
  const line = (l, v, b) => `<tr><td style="padding:4px 0;${b ? 'font-weight:700;' : 'color:#5d564c;'}">${l}</td><td style="padding:4px 0;text-align:right;${b ? 'font-weight:700;' : ''}">${v}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;font-size:14px;">${rows}
    ${line('Subtotal', formatINR(o.subtotal))}
    ${o.offerDiscount ? line(OFFER_LABEL, '− ' + formatINR(o.offerDiscount)) + `<tr><td colspan="2" style="padding:0 0 6px;color:#7a7266;font-size:12px;">${OFFER_HELP}</td></tr>` : ''}
    ${o.discount > (o.offerDiscount || 0) ? line(`Discount${o.couponCode ? ` (${esc(o.couponCode)})` : ''}`, '− ' + formatINR(o.discount - (o.offerDiscount || 0))) : ''}
    ${line('Shipping', formatINR(o.shippingCharge))}
    ${line('Total', formatINR(o.total), true)}</table>`;
}

function address(o) {
  const a = o.shippingAddress || {};
  return `<p style="margin:14px 0 0;color:#5d564c;font-size:13px;"><strong style="color:#1c1a17;">Delivering to</strong><br>${esc(o.customerName)}<br>${[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).map(esc).join(', ')}<br>${esc(o.phone)}</p>`;
}

const orderLink = (o) => `${siteUrl()}/order/${o.id}?key=${encodeURIComponent(o.accessKey)}`;

export function orderPlacedEmail(o) {
  const paid = o.paymentStatus === 'PAID';
  const subject = `Your HAWA AMBER order ${o.orderNumber} ${paid ? 'is confirmed' : 'has been received'}`;
  const intro = paid
    ? `We have received your payment of <strong>${formatINR(o.total)}</strong> and your order is confirmed.`
    : `Your Cash on Delivery order has been received. Please keep <strong>${formatINR(o.total)}</strong> ready at delivery.`;
  const html = layout({
    title: subject,
    body: `<p style="margin:0 0 6px;font-size:20px;font-family:Georgia,serif;">Thank you, ${esc(String(o.customerName).split(' ')[0])}.</p>
      <p style="margin:0 0 4px;">${intro}</p>
      <p style="margin:0;color:#7a7266;font-size:13px;">Order ${esc(o.orderNumber)} · ${esc(PAYMENT_METHOD[o.paymentMethod] || o.paymentMethod)}</p>
      ${itemsTable(o)}${address(o)}
      <p style="margin:24px 0 0;">${button(orderLink(o), 'View your order')}</p>`,
  });
  return { subject, html, text: `${subject}. Total ${formatINR(o.total)}. View: ${orderLink(o)}` };
}

const STATUS_LINES = {
  CONFIRMED: 'Your order has been confirmed and is being prepared.',
  PROCESSING: 'Your order is being packed.',
  SHIPPED: 'Your order is on its way.',
  DELIVERED: 'Your order has been delivered. We hope you enjoy it.',
  CANCELLED: 'Your order has been cancelled. If you paid online, the refund will be processed to your original payment method.',
};

export function orderStatusEmail(o) {
  const line = STATUS_LINES[o.status];
  if (!line) return null;
  const subject = `Order ${o.orderNumber}: ${ORDER_STATUS[o.status]}`;
  const tracking = o.status === 'SHIPPED' && (o.courierName || o.trackingNumber)
    ? `<p style="margin:14px 0;padding:12px 14px;background:#f7f3ec;">${o.courierName ? `Courier: <strong>${esc(o.courierName)}</strong><br>` : ''}${o.trackingNumber ? `Tracking number: <strong>${esc(o.trackingNumber)}</strong><br>` : ''}${o.trackingUrl && /^https?:\/\//.test(o.trackingUrl) ? `<a href="${esc(o.trackingUrl)}" style="color:#8a6a35;">Track shipment</a>` : ''}</p>`
    : '';
  const html = layout({
    title: subject,
    body: `<p style="margin:0 0 6px;font-size:20px;font-family:Georgia,serif;">${esc(ORDER_STATUS[o.status])}</p>
      <p style="margin:0;">Hi ${esc(String(o.customerName).split(' ')[0])}, ${esc(line.charAt(0).toLowerCase() + line.slice(1))}</p>
      ${tracking}<p style="margin:24px 0 0;">${button(orderLink(o), 'View your order')}</p>`,
  });
  return { subject, html, text: `${subject}. ${line} ${orderLink(o)}` };
}

export function passwordResetEmail({ name, resetUrl }) {
  const subject = 'Reset your HAWA AMBER password';
  const html = layout({
    title: subject,
    body: `<p style="margin:0 0 10px;">Hi ${esc(String(name || '').split(' ')[0] || 'there')}, use the button below to choose a new password. The link expires in 1 hour and can be used once.</p>
      <p style="margin:18px 0;">${button(resetUrl, 'Set a new password')}</p>
      <p style="margin:0;color:#7a7266;font-size:12px;">If you did not ask for this, you can ignore this e-mail.</p>`,
  });
  return { subject, html, text: `Reset your password (valid 1 hour): ${resetUrl}` };
}

export function sendOrderPlaced(o) {
  return sendMail({ to: o.email, ...orderPlacedEmail(o) });
}

export function sendOrderStatus(o) {
  const m = orderStatusEmail(o);
  return m ? sendMail({ to: o.email, ...m }) : Promise.resolve({ sent: false, skipped: 'no template' });
}

export function notifyAdminNewOrder(o) {
  const to = process.env.ADMIN_NOTIFY_EMAIL;
  if (!to) return Promise.resolve({ sent: false, skipped: 'no admin email' });
  const subject = `New order ${o.orderNumber} — ${formatINR(o.total)} (${PAYMENT_METHOD[o.paymentMethod]})`;
  const html = layout({ title: subject, body: `<p style="margin:0 0 8px;">${esc(o.customerName)} · ${esc(o.phone)}</p>${itemsTable(o)}<p>${button(`${siteUrl()}/admin/orders/${o.id}`, 'Open in admin')}</p>` });
  return sendMail({ to, subject, html, text: subject });
}
