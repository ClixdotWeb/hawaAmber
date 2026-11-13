'use client';

// Wishlist is a per-device convenience (product ids in localStorage); it holds no business data.
import { createContext, useContext, useEffect, useState } from 'react';

const KEY = 'ha_wishlist_v1';
const WishlistContext = createContext({ ids: [], has: () => false, toggle: () => {} });
export const useWishlist = () => useContext(WishlistContext);

export function WishlistProvider({ children }) {
  const [ids, setIds] = useState([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(saved)) setIds(saved.filter((x) => typeof x === 'string').slice(0, 100));
    } catch {
      /* storage unavailable */
    }
  }, []);

  const persist = (next) => {
    setIds(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const has = (id) => ids.includes(id);
  const toggle = (id) => {
    const added = !ids.includes(id);
    persist(added ? [id, ...ids].slice(0, 100) : ids.filter((x) => x !== id));
    return added;
  };

  return <WishlistContext.Provider value={{ ids, has, toggle }}>{children}</WishlistContext.Provider>;
}
