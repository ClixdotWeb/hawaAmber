import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import ProductGallery from '@/components/store/ProductGallery';
import ProductPurchase from '@/components/store/ProductPurchase';
import ProductCard from '@/components/store/ProductCard';
import ProductReviews from '@/components/store/ProductReviews';
import RecentlyViewed from '@/components/store/RecentlyViewed';
import Stars from '@/components/store/Stars';
import { productReviews } from '@/lib/reviews';
import { storeWhatsApp } from '@/lib/whatsapp';
import { getProductBySlug, getRelatedProducts, isAvailable } from '@/lib/catalog';
import { getSettings } from '@/lib/settings';
import { GENDERS, PRODUCT_TYPES, VARIANT_TYPES, formatINR, tintFor } from '@/lib/format';

export async function generateMetadata({ params }) {
  const p = await getProductBySlug((await params).slug);
  if (!p) return { title: 'Product not found' };
  const from = Math.min(...p.variants.map((v) => v.price));
  return {
    title: p.name,
    description: p.shortDescription || `${p.name} — ${PRODUCT_TYPES[p.productType]} from HAWA AMBER, from ${formatINR(from)}.`,
    // one URL per product: ?format= / ?variant= views point back to it
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: p.images[0] ? { images: [{ url: p.images[0].url }] } : undefined,
  };
}

export default async function ProductPage({ params, searchParams }) {
  const { slug } = await params;
  const sp = await searchParams;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const [related, { policies: shipping, shipping: ship, payments, store }, reviews] = await Promise.all([
    getRelatedProducts(product),
    getSettings(['policies', 'shipping', 'payments', 'store']),
    productReviews(product.id),
  ]);
  const perks = { cod: payments.codEnabled, flatRate: Number(ship.flatRate) || 0, freeShippingThreshold: Number(ship.freeShippingThreshold) || 0, daysMin: Number(ship.deliveryDaysMin) || 0, daysMax: Number(ship.deliveryDaysMax) || 0 };

  // ?format=TYPE (from the Attar / Car Perfume listings): the page shows only that format's sizes, photos and prices.
  const byFormat = sp.format ? product.variants.filter((v) => v.type === sp.format) : [];
  const formatView = byFormat.length > 0;
  const variants = formatView ? byFormat : product.variants;
  // initial variant: ?variant=id, else the size in the lead photo (the one on the shop card) when it can be bought
  // or nothing can, else first in-stock, else first
  const photoVariant = formatView ? null : variants.find((v) => (product.images[0]?.alt || '').endsWith(` — ${v.label}`));
  const usePhotoVariant = photoVariant && (isAvailable(photoVariant) || !variants.some(isAvailable));
  const initial = variants.find((v) => v.id === sp.variant) || (usePhotoVariant ? photoVariant : null) || variants.find(isAvailable) || variants[0];
  const formatImage = formatView ? product.images.find((im) => variants.some((v) => (im.alt || '').endsWith(` — ${v.label}`))) : null;
  const formatSlug = formatView ? VARIANT_TYPES[sp.format].toLowerCase().replace(/\s+/g, '-') : '';

  const family = product.categories.find((c) => c.kind === 'family');
  const type = product.categories.find((c) => c.kind === 'type');
  const hasNotes = product.topNotes || product.heartNotes || product.baseNotes;
  const client = {
    id: product.id, slug: product.slug, name: product.name, image: (formatImage || product.images[0])?.url || '',
    format: formatView ? sp.format : '',
    variants: variants.map((v) => ({ id: v.id, label: v.label, type: v.type, price: v.price, compareAtPrice: v.compareAtPrice, stock: Math.max(0, v.stock), sku: v.sku })),
  };
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: product.images.map((i) => i.url),
    description: product.shortDescription || product.description || undefined,
    brand: { '@type': 'Brand', name: 'HAWA AMBER' },
    ...(reviews.count ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: reviews.avg, reviewCount: reviews.count } } : {}),
    offers: product.variants.map((v) => ({
      '@type': 'Offer', sku: v.sku, name: v.label, price: v.price, priceCurrency: 'INR',
      availability: v.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    })),
  };

  return (
    <div className="container">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><span>/</span><Link href="/products">Shop</Link>
        {formatView ? <><span>/</span><Link href={`/products?category=${formatSlug}`}>{VARIANT_TYPES[sp.format]}</Link></>
          : type ? <><span>/</span><Link href={`/products?category=${type.slug}`}>{type.name}</Link></> : null}
        <span>/</span><span aria-current="page">{product.name}</span>
      </nav>

      <div className="pdp">
        <div style={{ '--tint': tintFor(family?.slug, product.productType) }}><ProductGallery images={product.images} variants={product.variants.map((v) => ({ label: v.label, type: v.type }))} name={product.name} typeLabel={PRODUCT_TYPES[product.productType]} initialLabel={initial.label} /></div>
        <div className="pdp__info">
          <div className="stack stack--sm">
            <span className="eyebrow">{[formatView ? VARIANT_TYPES[sp.format] : PRODUCT_TYPES[product.productType], family?.name, GENDERS[product.gender]].filter(Boolean).join(' · ')}</span>
            <h1 className="pdp__title">{product.name}</h1>
            {reviews.count ? <a href="#reviews" className="pdp__rating"><Stars value={reviews.avg} count={reviews.count} showValue size={15} /></a> : null}
            {product.shortDescription ? <p className="pdp__short">{product.shortDescription}</p> : null}
          </div>

          <ProductPurchase product={client} initialVariantId={initial.id} initialQty={sp.qty} perks={perks} whatsapp={storeWhatsApp(store)} />

          <div className="pdp__acc">
            {product.description ? (
              <details className="acc" open>
                <summary>Description <ChevronDown size={14} /></summary>
                <div className="acc__body">{product.description}</div>
              </details>
            ) : null}
            {hasNotes ? (
              <details className="acc" open={!product.description}>
                <summary>Fragrance notes <ChevronDown size={14} /></summary>
                <div className="acc__body">
                  <div className="notes">
                    {[['Top', product.topNotes], ['Heart', product.heartNotes], ['Base', product.baseNotes]].filter(([, x]) => x).map(([k, x]) => (
                      <div className="note" key={k}><div className="note__k">{k} notes</div><div className="note__v">{x}</div></div>
                    ))}
                  </div>
                </div>
              </details>
            ) : null}
            <details className="acc">
              <summary>Product information <ChevronDown size={14} /></summary>
              <div className="acc__body">
                <dl className="specs">
                  <dt>Type</dt><dd>{PRODUCT_TYPES[product.productType]}</dd>
                  {family ? <><dt>Fragrance family</dt><dd>{family.name}</dd></> : null}
                  {product.gender ? <><dt>Suitable for</dt><dd>{GENDERS[product.gender]}</dd></> : null}
                  <dt>Available sizes</dt><dd>{variants.map((v) => v.label).join(', ')}</dd>
                </dl>
                {product.details ? <p style={{ marginTop: 14, marginBottom: 0 }}>{product.details}</p> : null}
              </div>
            </details>
            {shipping.shipping || shipping.returns ? (
              <details className="acc">
                <summary>Shipping &amp; returns <ChevronDown size={14} /></summary>
                <div className="acc__body">
                  See our <Link className="link" href="/policies/shipping">shipping information</Link> and <Link className="link" href="/policies/returns">returns policy</Link>.
                </div>
              </details>
            ) : null}
          </div>
        </div>
      </div>

      <ProductReviews productId={product.id} slug={product.slug} initial={{ ...reviews, items: reviews.items.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) }} />

      {related.length ? (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="section-head"><div className="section-head__text"><span className="eyebrow">You may also like</span><h2>Related fragrances</h2></div></div>
          <div className="grid grid--products">{related.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      ) : null}
      <RecentlyViewed excludeId={product.id} />
    </div>
  );
}
