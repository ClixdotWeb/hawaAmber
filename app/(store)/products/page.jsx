import { Suspense } from 'react';
import Link from 'next/link';
import { SearchX } from 'lucide-react';
import ProductCard from '@/components/store/ProductCard';
import FinderPromo from '@/components/store/FinderPromo';
import { SortSelect, ActiveChips, MobileFilters } from '@/components/store/ShopFilters';
import { listProducts, parseFilters, getVisibleCategories } from '@/lib/catalog';
import { GENDERS, PRODUCT_TYPES, VARIANT_TYPES, formatINR, min20mlText } from '@/lib/format';
import { getSetting } from '@/lib/settings';

export async function generateMetadata({ searchParams }) {
  const f = parseFilters(await searchParams);
  // search results and sorted / filtered / paged views are not separate pages for search engines
  if (f.q) return { title: `Search: ${f.q}`, robots: { index: false, follow: true } };
  if (f.category) {
    const cats = await getVisibleCategories();
    const c = cats.find((x) => x.slug === f.category);
    if (c) {
      return {
        title: c.name,
        description: c.description || `Shop ${c.name} from HAWA AMBER — perfumes, attar, body lotions, bakhoor and burners, delivered across India.`,
        alternates: { canonical: `/products?category=${c.slug}` },
      };
    }
  }
  return { title: 'Shop', alternates: { canonical: '/products' } };
}

export default async function ProductsPage({ searchParams }) {
  const sp = await searchParams;
  const f = parseFilters(sp);
  const [result, categories, rules] = await Promise.all([listProducts(f), getVisibleCategories(), getSetting('orderRules')]);
  const { items, total, page, pages, category } = result;
  const nav = categories.map(({ id, name, slug, kind }) => ({ id, name, slug, kind }));
  const catName = (slug) => categories.find((c) => c.slug === slug)?.name || slug;

  const chips = [
    f.q && { key: 'q', keys: ['q'], label: `“${f.q}”` },
    f.category && { key: 'category', keys: ['category'], label: catName(f.category) },
    f.family && { key: 'family', keys: ['family'], label: catName(f.family) },
    f.type && { key: 'type', keys: ['type'], label: PRODUCT_TYPES[f.type] },
    f.format && { key: 'format', keys: ['format'], label: VARIANT_TYPES[f.format] },
    f.gender && { key: 'gender', keys: ['gender'], label: GENDERS[f.gender] },
    (f.min !== null || f.max !== null) && { key: 'price', keys: ['min', 'max'], label: `${f.min !== null ? formatINR(f.min) : '₹0'} – ${f.max !== null ? formatINR(f.max) : 'any'}` },
    f.inStock && { key: 'stock', keys: ['inStock'], label: 'In stock' },
  ].filter(Boolean);

  const title = f.q ? `“${f.q}”` : category?.name || (f.gender ? GENDERS[f.gender] : f.type ? PRODUCT_TYPES[f.type] : 'Catalog');
  const pageHref = (n) => {
    const q = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]])));
    if (n > 1) q.set('page', String(n)); else q.delete('page');
    const s = q.toString();
    return s ? `/products?${s}` : '/products';
  };

  return (
    <div className="container">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/products">Shop</Link>{category ? <><span>/</span><span>{category.name}</span></> : null}</nav>
      <header className="shop-head">
        <div>
          <h1>{title}</h1>
          {category?.description ? <p>{category.description}</p> : null}
          {category?.slug === 'combo' && rules.min20ml > 1 ? <p>{min20mlText(rules.min20ml)}</p> : null}
        </div>
        <div className="shop__toolbar">
          <Suspense><SortSelect /></Suspense>
          <span className="shop__count">{total} {total === 1 ? 'product' : 'products'}</span>
          <Suspense><MobileFilters categories={nav} total={total} /></Suspense>
        </div>
      </header>
      {/* inline filter bar (opened by the Filters button) renders here */}
      <div id="shop-filters-slot" />
      <div className="shop">
        <section aria-label="Products">
          <Suspense><ActiveChips chips={chips} /></Suspense>
          {/* first page of the shop / a category: offer the finder before the grid */}
          {items.length && page === 1 && !f.q ? <FinderPromo /> : null}
          {items.length ? (
            <div className="grid grid--products">
              {items.map((p, n) => <ProductCard key={p.id} product={p} priority={n < 4} sizes="(max-width: 760px) 50vw, (max-width: 1100px) 33vw, 25vw" />)}
            </div>
          ) : (
            <div className="empty empty--card">
              <span className="empty__icon" aria-hidden><SearchX size={26} strokeWidth={1.4} /></span>
              {/* a category with nothing in it yet (e.g. a new Gift / Combo line) is "coming soon", not a failed filter */}
              {category && chips.length <= 1 ? (
                <>
                  <h2>Coming soon</h2>
                  <p className="muted">New {category.name.toLowerCase()} pieces are on their way. Explore the rest of the collection meanwhile.</p>
                </>
              ) : (
                <>
                  <h2>No products found</h2>
                  <p className="muted">Try removing a filter or searching for something else.</p>
                  <div className="chips" style={{ justifyContent: 'center', marginBottom: 16 }}>
                    {['Oud', 'Attar', 'Bakhoor', 'Musk', 'Rose', 'Amber'].map((t) => <Link key={t} className="chip" href={`/products?q=${encodeURIComponent(t)}`}>{t}</Link>)}
                    <Link className="chip chip--accent" href="/finder">Find your fragrance</Link>
                  </div>
                </>
              )}
              <Link className="btn" href="/products">View all products</Link>
            </div>
          )}
          {pages > 1 ? (
            <nav className="pager" aria-label="Pagination">
              {page > 1 ? <Link href={pageHref(page - 1)}>Prev</Link> : null}
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (n === page ? <span key={n} aria-current="page">{n}</span> : <Link key={n} href={pageHref(n)}>{n}</Link>))}
              {page < pages ? <Link href={pageHref(page + 1)}>Next</Link> : null}
            </nav>
          ) : null}
        </section>
      </div>
    </div>
  );
}
