'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, LayoutGrid, Search, Heart, ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';

/** Phones only: Home · Shop · Search · Wishlist · Bag, always one tap away. Hidden where a page has its own bottom bar. */
export default function MobileTabBar() {
  const pathname = usePathname();
  const { count: liveCount, setOpen } = useCart();
  const { ids } = useWishlist();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);
  useEffect(() => {
    document.body.classList.add('has-tabbar');
    return () => document.body.classList.remove('has-tabbar');
  }, []);

  if (pathname.startsWith('/checkout')) return null;
  const count = hydrated ? liveCount : 0;
  const wish = hydrated ? ids.length : 0;
  const is = (p) => (p === '/' ? pathname === '/' : pathname.startsWith(p));

  return (
    <nav className="tabbar" aria-label="Quick links">
      <Link href="/" className="tabbar__item" aria-current={is('/') ? 'page' : undefined}><Home size={20} strokeWidth={1.5} aria-hidden /><span>Home</span></Link>
      <Link href="/products" className="tabbar__item" aria-current={is('/products') ? 'page' : undefined}><LayoutGrid size={20} strokeWidth={1.5} aria-hidden /><span>Shop</span></Link>
      <button type="button" className="tabbar__item" onClick={() => window.dispatchEvent(new CustomEvent('hawa:search'))}><Search size={20} strokeWidth={1.5} aria-hidden /><span>Search</span></button>
      <Link href="/wishlist" className="tabbar__item" aria-current={is('/wishlist') ? 'page' : undefined}>
        <span className="tabbar__icon"><Heart size={20} strokeWidth={1.5} aria-hidden />{wish ? <span className="tabbar__badge">{wish}</span> : null}</span><span>Wishlist</span>
      </Link>
      <button type="button" className="tabbar__item" onClick={() => setOpen(true)} aria-label={`Bag (${count} items)`}>
        <span className="tabbar__icon"><ShoppingBag size={20} strokeWidth={1.5} aria-hidden />{count ? <span className="tabbar__badge">{count}</span> : null}</span><span>Bag</span>
      </button>
    </nav>
  );
}
