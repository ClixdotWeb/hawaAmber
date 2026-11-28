'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import ProductCard from './ProductCard';
import { PRODUCT_TYPES } from '@/lib/format';

const SIZES = '(max-width: 760px) 50vw, (max-width: 1100px) 33vw, 25vw';

/** "Browse All You Need" — pill tabs per product type that filter the grid in place. */
export default function BrowseTabs({ products, limit = 8 }) {
  const types = useMemo(() => Object.keys(PRODUCT_TYPES).filter((t) => products.some((p) => p.productType === t)), [products]);
  const [tab, setTab] = useState('');
  const list = (tab ? products.filter((p) => p.productType === tab) : products).slice(0, limit);
  const viewAll = tab ? `/products?category=${{ PERFUME: 'perfume', BODY_LOTION: 'body-lotion', BAKHOOR: 'bakhoor', BAKHOOR_BURNER: 'bakhoor-burner', GIFT: 'gift', COMBO: 'combo' }[tab] || ''}` : '/products';
  return (
    <>
      {types.length > 1 ? (
        <div className="pill-tabs" role="tablist" aria-label="Filter by type">
          <button role="tab" aria-selected={tab === ''} onClick={() => setTab('')}>All</button>
          {types.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{PRODUCT_TYPES[t]}</button>)}
        </div>
      ) : null}
      <div className="grid grid--products">{list.map((p, n) => <ProductCard key={p.id} product={p} priority={n < 2} sizes={SIZES} />)}</div>
      <div className="section-cta">
        <Link className="hero-btn hero-btn--dark" href={viewAll}>
          <span className="hero-btn__text">View all{tab ? ` ${PRODUCT_TYPES[tab]}` : ' products'}</span>
          <span className="hero-btn__go" aria-hidden><ArrowUpRight size={18} strokeWidth={1.8} /></span>
        </Link>
      </div>
    </>
  );
}
