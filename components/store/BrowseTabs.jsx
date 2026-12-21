'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import ProductCard from './ProductCard';

const SIZES = '(max-width: 760px) 50vw, (max-width: 1100px) 33vw, 25vw';

/** "Browse All You Need" — pill tabs per collection that switch the grid in place. tabs: [{ slug, label, products }] */
export default function BrowseTabs({ products, tabs = [], limit = 8 }) {
  const [slug, setSlug] = useState('');
  const tab = tabs.find((t) => t.slug === slug) || null;
  const list = (tab ? tab.products : products).slice(0, limit);
  const viewAll = tab ? `/products?category=${tab.slug}` : '/products';
  return (
    <>
      {tabs.length > 1 ? (
        <div className="pill-tabs" role="tablist" aria-label="Filter by type">
          <button role="tab" aria-selected={!tab} onClick={() => setSlug('')}>All</button>
          {tabs.map((t) => <button key={t.slug} role="tab" aria-selected={tab === t} onClick={() => setSlug(t.slug)}>{t.label}</button>)}
        </div>
      ) : null}
      <div className="grid grid--products">{list.map((p, n) => <ProductCard key={`${slug}-${p.id}`} product={p} priority={n < 2} sizes={SIZES} />)}</div>
      <div className="section-cta">
        <Link className="hero-btn hero-btn--dark" href={viewAll}>
          <span className="hero-btn__text">View all{tab ? ` ${tab.label}` : ' products'}</span>
          <span className="hero-btn__go" aria-hidden><ArrowUpRight size={18} strokeWidth={1.8} /></span>
        </Link>
      </div>
    </>
  );
}
