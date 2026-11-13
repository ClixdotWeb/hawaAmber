'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useWishlist } from '@/context/WishlistContext';
import { api } from '@/lib/api-client';
import ProductCardClient from '@/components/store/ProductCard';

export default function WishlistPage() {
  const { ids } = useWishlist();
  const [items, setItems] = useState(null);

  useEffect(() => {
    if (!ids.length) { setItems([]); return; }
    api(`/api/products?ids=${ids.map(encodeURIComponent).join(',')}`).then((d) => setItems(d.items)).catch(() => setItems([]));
  }, [ids]);

  return (
    <div className="container" style={{ paddingBottom: 'clamp(56px,8vw,112px)' }}>
      <header className="page-head"><h1>Your wishlist</h1></header>
      {items === null ? <p className="center muted">Loading…</p> : items.length ? (
        <div className="grid grid--products">{items.map((p) => <ProductCardClient key={p.id} product={p} />)}</div>
      ) : (
        <div className="empty empty--card"><span className="empty__icon" aria-hidden><Heart size={26} strokeWidth={1.4} /></span><h2>Nothing saved yet</h2><p className="muted">Tap the heart on any product to save it here.</p><Link className="btn" href="/products">Explore the collection</Link></div>
      )}
    </div>
  );
}
