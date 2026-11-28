'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api-client';
import { getRecent } from '@/lib/recent';
import ProductCard from './ProductCard';

/** Products this browser looked at recently (stored locally). Renders nothing until there are some. */
export default function RecentlyViewed({ excludeId = '', take = 4, title = 'Recently viewed' }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const ids = getRecent().filter((id) => id !== excludeId).slice(0, take);
    if (!ids.length) return;
    api(`/api/products?ids=${ids.join(',')}`).then((d) => setItems(d.items || [])).catch(() => {});
  }, [excludeId, take]);

  if (!items.length) return null;
  return (
    <section className="section" style={{ paddingTop: 0 }}>
      <div className="section-head"><div className="section-head__text"><span className="eyebrow">Pick up where you left off</span><h2>{title}</h2></div></div>
      <div className="grid grid--products">{items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
    </section>
  );
}
