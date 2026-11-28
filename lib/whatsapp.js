// WhatsApp click-to-chat links (no API key needed). Safe on server and client.

/** The store's WhatsApp number as digits (with country code), or '' when none is set in the admin. */
export function storeWhatsApp(store) {
  const raw = store?.whatsapp || store?.socials?.whatsapp || '';
  const fromLink = String(raw).match(/wa\.me\/(\d+)/);
  const digits = (fromLink ? fromLink[1] : String(raw)).replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits; // a bare Indian mobile number
}

/** wa.me link to `number` (digits) with a pre-filled message. */
export function waLink(number, text = '') {
  const n = String(number || '').replace(/\D/g, '');
  const q = text ? `?text=${encodeURIComponent(text)}` : '';
  return n ? `https://wa.me/${n}${q}` : '';
}

/** A customer's 10-digit Indian mobile → wa.me number. */
export function customerWhatsApp(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 10) return `91${d}`;
  if (d.length === 12 && d.startsWith('91')) return d;
  return d;
}
