import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import Hero from '@/components/store/Hero';
import ProductCard from '@/components/store/ProductCard';
import ProductImage from '@/components/store/ProductImage';
import BrowseTabs from '@/components/store/BrowseTabs';
import { getSettings } from '@/lib/settings';
import { getActiveBanners, getBrowseTabs, getProductCards, getVisibleCategories } from '@/lib/catalog';
import { prisma } from '@/lib/prisma';
import GiftBoxCard from '@/components/store/GiftBoxCard';
import { getGiftBoxes } from '@/lib/giftboxes';

export const metadata = { alternates: { canonical: '/' } };
import { GENDERS, formatINR } from '@/lib/format';
import RecentlyViewed from '@/components/store/RecentlyViewed';
const CARD_SIZES = '(max-width: 760px) 50vw, (max-width: 1100px) 33vw, 25vw';

export default async function HomePage() {
  const [{ homepage: hp, store }, heroes, promos, categories, featured, bestsellers, newest, genderCounts, productCount, homeGiftBoxes] = await Promise.all([
    getSettings(['homepage', 'store']),
    getActiveBanners('HERO'),
    getActiveBanners('PROMO'),
    getVisibleCategories(),
    getProductCards({ isFeatured: true }, { take: 24 }),
    getProductCards({ isBestSeller: true }, { take: 4 }),
    getProductCards({}, { take: 1, orderBy: [{ createdAt: 'desc' }] }),
    prisma.product.groupBy({ by: ['gender'], where: { isActive: true, gender: { not: '' } }, _count: { _all: true } }),
    prisma.product.count({ where: { isActive: true } }),
    getGiftBoxes({ featured: true, limit: 4 }),
  ]);
  const sec = hp.sections;
  // Until the admin marks products as Featured, the catalogue itself is shown (no invented picks).
  const browse = featured.length >= 4 ? featured : await getProductCards({}, { take: 24 });
  const homeCats = categories.filter((c) => c.showOnHome);
  const browseTabs = await getBrowseTabs(featured.length >= 4 ? { isFeatured: true } : {}, categories);
  const browseTitle = featured.length >= 4 ? hp.featuredTitle || 'Featured' : 'Browse the collection';
  const genders = Object.fromEntries(genderCounts.map((g) => [g.gender, g._count._all]));
  const promo = promos[0];
  const arrival = newest[0];
  const story = hp.story;

  const fallbackHero = {
    eyebrow: 'HAWA AMBER',
    title: store.tagline || store.name || 'HAWA AMBER',
    description: 'Perfumes · Attar · Body Lotion · Bakhoor',
    ctaText: 'Shop the collection',
    ctaLink: '/products',
  };

  const hawaAmberHeroes = heroes.filter((h) =>
    (h.eyebrow || h.title || '').toLowerCase().includes('hawa amber')
  );
  const heroSlides = (hawaAmberHeroes.length > 0 ? hawaAmberHeroes.slice(0, 1) : heroes.slice(0, 1)).map((s) => ({
    ...s,
    eyebrow: 'HAWA AMBER',
  }));

  return (
    <>
      <Hero slides={heroSlides} fallback={fallbackHero} />

      {sec.featured && browse.length ? (
        <section className="section">
          <div className="container">
            <div className="intro intro--sm"><h2>{browseTitle}</h2></div>
            <BrowseTabs products={browse} tabs={browseTabs} limit={8} />
          </div>
        </section>
      ) : null}

      {/* intro: editorial layout — big photo card, staggered heading across its edge, small product card, text + pill button */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="fw">
            {sec.promo && promo ? (
              <Link href={promo.ctaLink || '/products'} className="fw__photo">
                <span className="fw__photo-media">
                  {promo.image ? <Image src={promo.image} alt="" fill sizes="(max-width: 860px) 100vw, 55vw" style={{ objectFit: 'cover' }} /> : <img className="bento__mark" src="/brand/hawa-amber-emblem-dark.png" alt="" width="416" height="420" />}
                </span>
                <span className="fw__photo-text">
                  {promo.title ? <span className="fw__photo-title">{promo.title}</span> : null}
                  {promo.description ? <span className="fw__photo-sub">— {promo.description}</span> : null}
                </span>
              </Link>
            ) : (
              <Link href="/products" className="fw__photo">
                <span className="fw__photo-media"><img className="bento__mark" src="/brand/hawa-amber-emblem-dark.png" alt="" width="416" height="420" /></span>
                <span className="fw__photo-text"><span className="fw__photo-title">Discover the collection</span><span className="fw__photo-sub">— {productCount} products to explore</span></span>
              </Link>
            )}

            <h2 className="fw__title">
              {String(store.tagline || store.name).split(/\s+/).map((w, k) => <span key={k} className="fw__word">{w} </span>)}
            </h2>

            {arrival ? (
              <Link href={`/product/${arrival.slug}`} className="fw__thumb" aria-label={`Just arrived — ${arrival.name}`}>
                <span className="fw__thumb-img"><ProductImage src={arrival.image} alt="" name={arrival.name} sizes="260px" /></span>
                <span className="fw__thumb-label">
                  <span className="fw__thumb-tag">Just arrived</span>
                  <span className="fw__thumb-name">{arrival.name}</span>
                  <span className="fw__thumb-price">{arrival.fromPrice !== null ? `${arrival.singlePrice ? '' : 'from '}${formatINR(arrival.fromPrice)}` : arrival.typeLabel}</span>
                </span>
                <span className="fw__thumb-go" aria-hidden><ArrowUpRight size={16} strokeWidth={1.8} /></span>
              </Link>
            ) : null}

            <div className="fw__text">
              <p>Perfumes, attar, body lotions, bakhoor and burners — {productCount} products in one place.</p>
              <Link href="/products" className="fw__btn">
                <span>Shop all</span>
                <span className="fw__btn-go" aria-hidden><ArrowUpRight size={16} strokeWidth={1.8} /></span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {sec.categories && homeCats.length ? (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="intro intro--sm"><h2>{hp.categoriesTitle || 'Shop by Category'}</h2></div>
            <div className="cat-grid">
              {homeCats.map((c) => (
                <Link key={c.id} href={`/products?category=${c.slug}`} className={`cat-tile${c.image ? ' cat-tile--img' : ''}`}>
                  <span className="cat-tile__media">
                    {c.image ? <Image src={c.image} alt="" fill sizes="(max-width: 900px) 50vw, 25vw" style={{ objectFit: 'cover' }} /> : <img className="cat-tile__mark" src="/brand/hawa-amber-emblem-dark.png" alt="" width="416" height="420" />}
                  </span>
                  <span className="cat-tile__body">
                    <span className="cat-tile__name">{c.name}</span>
                    <span className="cat-tile__cta" aria-hidden><ArrowUpRight size={16} /></span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {homeGiftBoxes.length ? (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="intro intro--sm row row--between" style={{ alignItems: 'baseline' }}><h2>Gift Boxes</h2><Link className="link" href="/gift-boxes">View all</Link></div>
            <div className="grid grid--products">{homeGiftBoxes.map((b) => <GiftBoxCard key={b.id} box={b} sizes={CARD_SIZES} />)}</div>
          </div>
        </section>
      ) : null}

      {sec.bestsellers && bestsellers.length ? (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="intro intro--sm"><h2>{hp.bestsellersTitle || 'Best Sellers'}</h2></div>
            <div className="grid grid--products">{bestsellers.map((p) => <ProductCard key={p.id} product={p} sizes={CARD_SIZES} />)}</div>
          </div>
        </section>
      ) : null}

      <div className="container"><RecentlyViewed /></div>

      {sec.gender && Object.keys(genders).length ? (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="intro intro--sm"><h2>{hp.genderTitle || 'Shop by Gender'}</h2></div>
            <div className="gender-grid">
              {Object.entries(GENDERS).map(([k, label]) => (
                <Link key={k} href={`/products?gender=${k}`} className="gender-tile">
                  <h3>{label}</h3>
                  <span className="gender-tile__count">{genders[k] || 0} {genders[k] === 1 ? 'product' : 'products'}</span>
                  <span className="cat-tile__cta" aria-hidden><ArrowUpRight size={16} /></span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {sec.story && (story.title || story.body) ? (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className={`story${story.image ? '' : ' story--noimg'}`}>
              {story.image ? (
                <div className="story__media"><Image src={story.image} alt="" fill sizes="(max-width: 860px) 100vw, 50vw" style={{ objectFit: 'cover' }} /></div>
              ) : null}
              <div className="story__body">
                {story.eyebrow ? <span className="eyebrow">{story.eyebrow}</span> : null}
                {story.title ? <h2>{story.title}</h2> : null}
                {story.body ? <p>{story.body}</p> : null}
                <Link className="link" href="/about">Read more</Link>
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
