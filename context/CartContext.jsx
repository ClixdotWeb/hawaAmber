'use client';

// The bag stores only { variantId, quantity } (+ display hints) in localStorage.
// Prices, stock and totals always come from the server via /api/cart/quote.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api-client';
import { SHIPPING_CHARGE } from '@/lib/format';

const KEY = 'ha_cart_v1';
const MAX_QTY = 20;
const CartContext = createContext(null);

/** What the server needs for each bag line. Gift boxes carry their packaging choices and message; prices are never sent. */
export const cartPayload = (items) => items.map((i) => (i.giftBoxId
  ? { variantId: i.variantId, giftBoxId: i.giftBoxId, box: i.box || '', ribbon: i.ribbon || '', card: Boolean(i.card), message: i.message || '', quantity: i.quantity }
  : { variantId: i.variantId, quantity: i.quantity }));

/** One bag line per gift box + packaging + message, so two different messages stay two lines. */
export const giftLineKey = (giftBoxId, sel = {}) => {
  const raw = [sel.box || '', sel.ribbon || '', sel.card ? '1' : '0', sel.message || ''].join('|');
  let h = 0;
  for (let i = 0; i < raw.length; i++) h = (Math.imul(31, h) + raw.charCodeAt(i)) | 0;
  return `gb:${giftBoxId}:${(h >>> 0).toString(36)}`;
};
export const useCart = () => useContext(CartContext);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [set20, setSet20] = useState(0); // 20 ml set size from the admin (0 = no rule)
  const [shipFlat, setShipFlat] = useState(SHIPPING_CHARGE); // flat shipping, shown until the server's quote arrives
  const reqId = useRef(0);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (Array.isArray(saved.items)) {
        setItems(saved.items.filter((i) => i && typeof i.variantId === 'string' && i.quantity > 0).slice(0, 40));
      }
      if (typeof saved.couponCode === 'string') setCouponCode(saved.couponCode);
    } catch {
      /* storage unavailable */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ items, couponCode }));
    } catch {
      /* ignore */
    }
  }, [items, couponCode, ready]);

  const refreshQuote = useCallback(async () => {
    const id = ++reqId.current;
    if (!items.length) {
      setQuote(null);
      setQuoteError('');
      return null;
    }
    setQuoting(true);
    try {
      const q = await api('/api/cart/quote', {
        method: 'POST',
        body: { items: cartPayload(items), couponCode },
      });
      if (id === reqId.current) {
        setQuote(q);
        setQuoteError('');
      }
      return q;
    } catch (err) {
      if (id === reqId.current) setQuoteError(err.message);
      return null;
    } finally {
      if (id === reqId.current) setQuoting(false);
    }
  }, [items, couponCode]);

  // Re-price whenever the bag changes (debounced)
  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(refreshQuote, 180);
    return () => clearTimeout(t);
  }, [ready, refreshQuote]);

  const add = useCallback((variantId, quantity = 1, hint = {}) => {
    setItems((xs) => {
      const found = xs.find((x) => x.variantId === variantId);
      if (found) return xs.map((x) => (x.variantId === variantId ? { ...x, quantity: Math.min(MAX_QTY, x.quantity + quantity) } : x));
      return [...xs, { variantId, quantity: Math.min(MAX_QTY, quantity), ...hint }];
    });
  }, []);
  const addGift = useCallback((giftBoxId, sel = {}, quantity = 1, hint = {}) => {
    add(giftLineKey(giftBoxId, sel), quantity, { giftBoxId, box: sel.box || '', ribbon: sel.ribbon || '', card: Boolean(sel.card), message: sel.message || '', ...hint });
  }, [add]);
  const setQty = useCallback((variantId, quantity) => {
    setItems((xs) => (quantity <= 0 ? xs.filter((x) => x.variantId !== variantId) : xs.map((x) => (x.variantId === variantId ? { ...x, quantity: Math.min(MAX_QTY, quantity) } : x))));
  }, []);
  const remove = useCallback((variantId) => setItems((xs) => xs.filter((x) => x.variantId !== variantId)), []);
  const swapVariant = useCallback((fromId, toId, hint = {}) => {
    setItems((xs) => {
      const from = xs.find((x) => x.variantId === fromId);
      if (!from) return xs;
      const rest = xs.filter((x) => x.variantId !== fromId);
      const existing = rest.find((x) => x.variantId === toId);
      if (existing) return rest.map((x) => (x.variantId === toId ? { ...x, quantity: Math.min(MAX_QTY, x.quantity + from.quantity) } : x));
      return [...rest, { ...from, ...hint, variantId: toId }];
    });
  }, []);
  const clear = useCallback(() => {
    setItems([]);
    setCouponCode('');
    setQuote(null);
  }, []);

  const count = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);

  const value = {
    items, ready, count, open, setOpen, add, addGift, setQty, remove, swapVariant, clear,
    set20, setSet20, shipFlat, setShipFlat, couponCode, setCouponCode, quote, quoting, quoteError, refreshQuote,
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
