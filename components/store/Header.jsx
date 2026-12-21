'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, ShoppingBag, User, Heart, Menu, X, ChevronDown, ArrowRight, ArrowUpRight, LayoutGrid, Clock, TrendingUp, Sparkles } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useWishlist } from '@/context/WishlistContext';
import { api } from '@/lib/api-client';
import { formatINR, GENDERS, sortCollections } from '@/lib/format';
import ProductImage from './ProductImage';
import { getRecent } from '@/lib/recent';
import FinderPromo from './FinderPromo';

const POPULAR = ['Oud', 'Attar', 'Bakhoor', 'Musk', 'Rose', 'Amber', 'Car perfume', 'Gift'];
const SEARCH_KEY = 'ha_searches_v1';
const getSearches = () => { try { const x = JSON.parse(localStorage.getItem(SEARCH_KEY) || '[]'); return Array.isArray(x) ? x.slice(0, 5) : []; } catch { return []; } };
const saveSearch = (term) => { try { localStorage.setItem(SEARCH_KEY, JSON.stringify([term, ...getSearches().filter((x) => x.toLowerCase() !== term.toLowerCase())].slice(0, 5))); } catch { /* ignore */ } };

const MAIN = ['perfume', 'attar', 'body-lotion', 'bakhoor'];
// after "Burners" in the top navigation and the phone menu (only when the category exists and is visible)
const EXTRA = ['gift', 'combo'];

function useLockBody(locked) {
  useEffect(() => {
    if (!locked) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [locked]);
}

function SearchPanel({ onClose, categories = [] }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState(null);
  const [giftHits, setGiftHits] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  const [recentSearches, setRecentSearches] = useState([]);
  const [recentItems, setRecentItems] = useState([]);
  useEffect(() => { inputRef.current?.focus(); }, []);
  // before typing: recent searches, recently viewed products, popular searches and categories
  useEffect(() => {
    setRecentSearches(getSearches());
    const ids = getRecent().slice(0, 4);
    if (ids.length) api(`/api/products?ids=${ids.join(',')}`).then((d) => setRecentItems(d.items || [])).catch(() => {});
  }, []);
  const go = (term) => { saveSearch(term); onClose(); router.push(`/products?q=${encodeURIComponent(term)}`); };
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits(null); setGiftHits([]); return undefined; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api(`/api/products?q=${encodeURIComponent(term)}&limit=6`, { signal: ctrl.signal });
        setHits(data);
        api(`/api/gift-boxes?q=${encodeURIComponent(term)}&limit=3`, { signal: ctrl.signal }).then((g) => setGiftHits(g.items || [])).catch(() => setGiftHits([]));
      } catch (e) {
        if (e.name !== 'AbortError') setHits({ items: [], total: 0 });
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  const submit = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    go(q.trim());
  };

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="search-panel" role="dialog" aria-modal="true" aria-label="Search products">
        <div className="container">
          <form className="search-panel__form" onSubmit={submit} role="search">
            <Search size={22} strokeWidth={1.3} aria-hidden />
            <label htmlFor="site-search" className="sr-only">Search</label>
            <input id="site-search" ref={inputRef} className="search-panel__input" placeholder="Search perfumes, attar, bakhoor…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && onClose()} autoComplete="off" />
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search"><X size={22} strokeWidth={1.3} /></button>
          </form>
          {q.trim().length < 2 ? (
            <div className="search-start">
              <FinderPromo onClick={onClose} />
              {recentSearches.length ? (
                <div className="search-start__group">
                  <div className="search-start__title"><Clock size={14} aria-hidden /> Recent searches</div>
                  <div className="chips">{recentSearches.map((t) => <button key={t} type="button" className="chip" onClick={() => go(t)}>{t}</button>)}</div>
                </div>
              ) : null}
              <div className="search-start__group">
                <div className="search-start__title"><TrendingUp size={14} aria-hidden /> Popular</div>
                <div className="chips">{POPULAR.map((t) => <button key={t} type="button" className="chip" onClick={() => go(t)}>{t}</button>)}</div>
              </div>
              {categories.length ? (
                <div className="search-start__group">
                  <div className="search-start__title"><LayoutGrid size={14} aria-hidden /> Categories</div>
                  <div className="chips">
                    {sortCollections(categories).map((c) => <Link key={c.slug} className="chip" href={`/products?category=${c.slug}`} onClick={onClose}>{c.name}</Link>)}
                  </div>
                </div>
              ) : null}
              {recentItems.length ? (
                <div className="search-start__group">
                  <div className="search-start__title"><Clock size={14} aria-hidden /> Recently viewed</div>
                  <div className="search-results">
                    {recentItems.map((p) => (
                      <Link key={p.id} href={`/product/${p.slug}`} className="search-hit" onClick={() => { saveSearch(q.trim()); onClose(); }}>
                        <ProductImage src={p.image} alt={p.alt} name="" sizes="52px" />
                        <span><span className="search-hit__name">{p.name}</span><span className="muted small" style={{ display: 'block' }}>{p.typeLabel}</span></span>
                        <span className="small">{p.fromPrice !== null ? `${p.singlePrice ? '' : 'From '}${formatINR(p.fromPrice)}` : ''}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
          {q.trim().length >= 2 ? (
            <div className="search-results">
              {loading && !hits ? <p className="muted small">Searching…</p> : null}
              {hits && hits.items.length === 0 && giftHits.length === 0 ? (
                // nothing matched: never a dead end — popular searches + the finder
                <div className="search-none">
                  <p className="muted" style={{ margin: 0 }}>No products match “{q.trim()}”. Try one of these:</p>
                  <div className="chips">{POPULAR.map((t) => <button key={t} type="button" className="chip" onClick={() => go(t)}>{t}</button>)}</div>
                  <FinderPromo onClick={onClose} />
                </div>
              ) : null}
              {hits?.items.map((p) => (
                <Link key={p.id} href={`/product/${p.slug}`} className="search-hit" onClick={onClose}>
                  <ProductImage src={p.image} alt={p.alt} name="" sizes="52px" />
                  <span>
                    <span className="search-hit__name">{p.name}</span>
                    <span className="muted small" style={{ display: 'block' }}>{p.typeLabel}{p.family ? ` · ${p.family}` : ''}</span>
                  </span>
                  <span className="small">{p.fromPrice !== null ? `${p.singlePrice ? '' : 'From '}${formatINR(p.fromPrice)}` : ''}</span>
                </Link>
              ))}
              {giftHits.map((g) => (
                <Link key={g.id} href={`/gift-boxes/${g.slug}`} className="search-hit" onClick={onClose}>
                  <ProductImage src={g.image} alt={g.name} name="" sizes="52px" />
                  <span><span className="search-hit__name">{g.name}</span><span className="muted small" style={{ display: 'block' }}>Gift box</span></span>
                  <span className="small">{formatINR(g.price)}</span>
                </Link>
              ))}
              {hits && hits.total > hits.items.length ? (
                <button type="button" className="link" style={{ background: 'none', border: 0, justifySelf: 'start', marginTop: 12 }} onClick={submit}>
                  See all {hits.total} results
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}

export default function Header({ categories, storeName, hasGiftBoxes = false }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { count: liveCount, setOpen: openCart } = useCart();
  const { user: liveUser } = useAuth();
  const { ids: liveWish } = useWishlist();
  // The header sits in a Suspense boundary, so it can hydrate after the bag / wishlist / session have already loaded
  // from the browser. Render the server values (empty) until this component has hydrated, else React reports a
  // hydration mismatch and re-renders the whole header.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);
  const count = hydrated ? liveCount : 0;
  const user = hydrated ? liveUser : null;
  const wish = hydrated ? liveWish : [];
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [ddOpen, setDdOpen] = useState(false);
  useLockBody(menu || search);

  useEffect(() => {
    const on = () => {
      const isScrolled = window.scrollY > 8;
      setScrolled(isScrolled);
      if (isScrolled) setDdOpen(false);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { setMenu(false); setSearch(false); setDdOpen(false); }, [pathname, searchParams]);
  // "/" opens search (unless typing in a field)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      e.preventDefault();
      setSearch(true);
    };
    const onOpen = () => setSearch(true); // from the phone tab bar
    window.addEventListener('keydown', onKey);
    window.addEventListener('hawa:search', onOpen);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('hawa:search', onOpen); };
  }, []);

  const bySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));
  const main = MAIN.map((s) => bySlug[s]).filter(Boolean);
  const activeCat = pathname === '/products' ? searchParams.get('category') : null;
  const groups = [
    { title: 'Collections', items: sortCollections(categories).map((c) => ({ href: `/products?category=${c.slug}`, label: c.name })) },
    { title: 'Fragrance family', items: categories.filter((c) => c.kind === 'family').map((c) => ({ href: `/products?category=${c.slug}`, label: c.name })) },
    { title: 'Shop by gender', items: Object.entries(GENDERS).map(([k, l]) => ({ href: `/products?gender=${k}`, label: l })) },
  ].filter((g) => g.items.length);

  const accountHref = user ? (user.role === 'admin' ? '/admin' : '/account') : '/login';

  const tiles = categories.filter((c) => c.image && (c.kind === 'type' || c.kind === 'format')).slice(0, 2);
  const firstName = user?.name ? String(user.name).trim().split(/\s+/)[0] : '';
  const isShop = pathname === '/products';
  const sort = isShop ? searchParams.get('sort') : null;
  const navLinks = [
    ...main.map((c) => ({ href: `/products?category=${c.slug}`, label: c.name, active: activeCat === c.slug })),
    ...(bySlug['bakhoor-burner'] ? [{ href: '/products?category=bakhoor-burner', label: 'Burners', active: activeCat === 'bakhoor-burner' }] : []),
    ...EXTRA.map((s) => bySlug[s]).filter(Boolean).map((c) => ({ href: `/products?category=${c.slug}`, label: c.name, active: activeCat === c.slug })),
    ...(hasGiftBoxes ? [{ href: '/gift-boxes', label: 'Gift Boxes', active: pathname.startsWith('/gift-boxes') }] : []),
  ];

  return (
    <>
      <header className={`hdr${scrolled ? ' is-scrolled' : ''}`}>
        {/* row 1: logo (left) · main navigation (centre) · search / account / wishlist / bag (right) */}
        <div className="container hdr__main">
          <div className="hdr__start">
            <button className="hdr__icon hdr__mob" onClick={() => setMenu(true)} aria-label="Open menu" aria-expanded={menu}><Menu size={21} strokeWidth={1.4} /></button>
            <Link href="/" className="hdr__logo" aria-label={`${storeName} — home`}>
              <img className="hdr__emblem" src="/brand/hawa-amber-emblem-dark.png" alt="" width="416" height="420" />
              <img className="hdr__name" src="/brand/hawa-amber-name-dark.png" alt={storeName} width="1006" height="160" />
            </Link>
          </div>
          <nav className="hdr__primary hdr__desk" aria-label="Main">
            <Link className="hdr__plink" href="/products" aria-current={isShop && !activeCat && !searchParams.toString() ? 'page' : undefined}>Shop all</Link>
            {navLinks.map((l) => <Link key={l.href} className="hdr__plink" href={l.href} aria-current={l.active ? 'page' : undefined}>{l.label}</Link>)}
          </nav>
          <div className="hdr__actions">
            <button type="button" className="hdr__icon" onClick={() => setSearch(true)} aria-label="Search products" title="Search perfumes, attar, bakhoor… ( / )">
              <Search size={19} strokeWidth={1.4} aria-hidden />
              <span className="sr-only">Search perfumes, attar, bakhoor…</span>
            </button>
            <Link href={accountHref} className="hdr__icon hdr__desk" title={user ? (user.role === 'admin' ? 'Dashboard' : 'My account') : 'Account'}>
              <User size={19} strokeWidth={1.4} aria-hidden />
              <span className="sr-only">{user ? `Hello${firstName ? `, ${firstName}` : ''}` : 'Hello, sign in'} — {user ? (user.role === 'admin' ? 'Dashboard' : 'My account') : 'Account'}</span>
            </Link>
            <Link href="/wishlist" className="hdr__icon hdr__desk" aria-label={`Wishlist (${wish.length})`} title="Wishlist">
              <Heart size={19} strokeWidth={1.4} />
              {wish.length ? <span className="hdr__badge">{wish.length}</span> : null}
            </Link>
            <button className="hdr__icon hdr__bag" onClick={() => openCart(true)} aria-label={`Shopping bag (${count} items)`} title="Cart">
              <ShoppingBag size={19} strokeWidth={1.4} />
              <span className="sr-only">Cart</span>
              <span className="hdr__badge">{count}</span>
            </button>
          </div>
        </div>
      </header>

      {/* row 2: categories menu · collections (phones) · quick links — outside the sticky header, so it scrolls away with the page */}
      <div className="hdr hdr--sub">
        <div className="hdr__nav-wrap">
          <nav className="container hdr__nav" aria-label="Shop">
            <div className={`hdr__mega-wrap${ddOpen ? ' is-open' : ''}`} onMouseEnter={() => setDdOpen(true)} onMouseLeave={() => setDdOpen(false)}>
              <button className="hdr__all" aria-expanded={ddOpen} aria-haspopup="true" onClick={() => setDdOpen((v) => !v)}>
                <LayoutGrid size={14} strokeWidth={1.5} /> All categories <ChevronDown size={14} className="hdr__chev" />
              </button>
              <div className="hdr__mega" role="menu">
                <div className="hdr__mega-cols">
                  {groups.map((g) => (
                    <div key={g.title}>
                      <div className="hdr__mega-title">{g.title}</div>
                      <ul className="hdr__mega-list">{g.items.map((it) => <li key={it.href}><Link href={it.href} role="menuitem">{it.label}</Link></li>)}</ul>
                    </div>
                  ))}
                </div>
                {tiles.length ? (
                  <div className="hdr__mega-tiles">
                    {tiles.map((t) => (
                      <Link key={t.slug} href={`/products?category=${t.slug}`} className="hdr__tile" role="menuitem">
                        <img src={t.image} alt="" loading="lazy" />
                        <span>{t.name} <ArrowUpRight size={15} /></span>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
            <span className="hdr__divider" aria-hidden />
            <div className="hdr__links hdr__links--mob">
              <Link className="hdr__link" href="/products" aria-current={isShop && !activeCat && !searchParams.toString() ? 'page' : undefined}>Shop all</Link>
              {navLinks.map((l) => <Link key={l.href} className="hdr__link" href={l.href} aria-current={l.active ? 'page' : undefined}>{l.label}</Link>)}
            </div>
            <div className="hdr__links hdr__links--end">
              <Link className="hdr__link" href="/products?sort=newest" aria-current={sort === 'newest' ? 'page' : undefined}>New Arrivals</Link>
              <Link className="hdr__link" href="/products?sort=bestsellers" aria-current={sort === 'bestsellers' ? 'page' : undefined}>Best Sellers <span className="hdr__hot">Hot</span></Link>
              <Link className="hdr__link" href="/finder" aria-current={pathname === '/finder' ? 'page' : undefined}>Find your scent</Link>
              <Link className="hdr__link" href="/track" aria-current={pathname === '/track' ? 'page' : undefined}>Track order</Link>
            </div>
          </nav>
        </div>
      </div>

      {menu ? (
        <>
          <div className="overlay" onClick={() => setMenu(false)} />
          <aside className="drawer drawer--left" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="drawer__head">
              <img src="/brand/hawa-amber-name-dark.png" alt={storeName} width="1006" height="160" style={{ height: 28, width: 'auto' }} />
              <button className="icon-btn" onClick={() => setMenu(false)} aria-label="Close menu"><X size={22} strokeWidth={1.3} /></button>
            </div>
            <div className="drawer__body">
              <ul className="mnav">
                <li><Link href="/">Home <ArrowRight size={16} /></Link></li>
                <li><Link href="/products">Shop all <ArrowRight size={16} /></Link></li>
                {navLinks.map((l) => <li key={l.href}><Link href={l.href}>{l.label} <ArrowRight size={16} /></Link></li>)}
                <li>
                  <details>
                    <summary>Categories <ChevronDown size={16} /></summary>
                    {groups.map((g) => (
                      <div key={g.title}>
                        <div className="mnav__group">{g.title}</div>
                        <ul className="mnav__sub">{g.items.map((i) => <li key={i.href}><Link href={i.href}>{i.label}</Link></li>)}</ul>
                      </div>
                    ))}
                  </details>
                </li>
                <li><Link href={accountHref}>{user ? 'My account' : 'Sign in'} <ArrowRight size={16} /></Link></li>
                <li><Link href="/finder">Find your fragrance <ArrowRight size={16} /></Link></li>
                <li><Link href="/wishlist">Wishlist <ArrowRight size={16} /></Link></li>
                <li><Link href="/track">Track order <ArrowRight size={16} /></Link></li>
              </ul>
            </div>
          </aside>
        </>
      ) : null}

      {search ? <SearchPanel categories={categories} onClose={() => setSearch(false)} /> : null}
    </>
  );
}
