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
import { COMBO_SCOPE, PERFUME_SCOPE, formatScope, getProductBySlug, getRelatedProducts, inScope, isAvailable } from '@/lib/catalog';
import { getSettings, shippingFor } from '@/lib/settings';
import { GENDERS, PRODUCT_TYPES, VARIANT_TYPES, formatINR, is20ml, isPhotoOf as photoOf, photoFor, photoRank, tintFor } from '@/lib/format';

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
  const [related, { policies: shipping, shipping: ship, payments, store, orderRules }, reviews] = await Promise.all([
    getRelatedProducts(product),
    getSettings(['policies', 'shipping', 'payments', 'store', 'orderRules']),
    productReviews(product.id),
  ]);
  const perks = { min20ml: Number(orderRules.min20ml) || 0, cod: payments.codEnabled, flatRate: shippingFor(ship), daysMin: Number(ship.deliveryDaysMin) || 0, daysMax: Number(ship.deliveryDaysMax) || 0 };

  // ?format=TYPE (from the Perfumes / Attar / Car Perfume listings): the page shows only that format's sizes, photos
  // and prices. ?size=20 (from the Combo listing) narrows it to that bottle.
  const format = Object.keys(VARIANT_TYPES).includes(sp.format) ? sp.format : '';
  const comboView = format === COMBO_SCOPE.type && Number(sp.size) === COMBO_SCOPE.sizeMl && product.variants.some((v) => inScope(v, COMBO_SCOPE));
  const scope = comboView ? COMBO_SCOPE : format === PERFUME_SCOPE.type ? PERFUME_SCOPE : formatScope(format);
  const byFormat = scope ? product.variants.filter((v) => inScope(v, scope)) : [];
  const formatView = byFormat.length > 0;
  const variants = formatView ? byFormat : product.variants;
  // initial variant: ?variant=id, else the size in the lead photo (the one on the shop card) when it can be bought
  // or nothing can, else first in-stock, else first
  const isPhotoOf = (im, v) => photoOf(im, v);
  const formatImage = formatView ? (comboView ? photoFor(product.images, variants[0]) : product.images.find((im) => variants.some((v) => isPhotoOf(im, v)))) : null;
  const leadImage = formatView ? formatImage : product.images[0];
  const photoVariant = variants.find((v) => isPhotoOf(leadImage, v));
  const usePhotoVariant = photoVariant && (isAvailable(photoVariant) || !variants.some(isAvailable));
  const initial = variants.find((v) => v.id === sp.variant) || (usePhotoVariant ? photoVariant : null) || variants.find(isAvailable) || variants[0];
  const isSpray = format === PERFUME_SCOPE.type;
  const giftView = format === 'GIFT_BOX';
  const formatName = !formatView ? '' : comboView ? 'Combo' : isSpray ? 'Perfumes' : giftView ? 'Gift' : VARIANT_TYPES[format];
  const formatSlug = !formatView ? '' : comboView ? 'combo' : isSpray ? 'perfume' : giftView ? 'gift' : VARIANT_TYPES[format].toLowerCase().replace(/\s+/g, '-');
  const eyebrowType = formatView && !isSpray ? VARIANT_TYPES[format] : PRODUCT_TYPES[product.productType];
  // the combo view shows only the photo of its own bottle (when there is one)
  const galleryImages = comboView && formatImage
    ? product.images.filter((im) => isPhotoOf(im, variants[0])).sort((a, b) => photoRank(b, variants[0]) - photoRank(a, variants[0]))
    : product.images;

  const family = product.categories.find((c) => c.kind === 'family');
  const type = product.categories.find((c) => c.kind === 'type');
  const hasNotes = product.topNotes || product.heartNotes || product.baseNotes;
  const client = {
    id: product.id, slug: product.slug, name: product.name, image: (formatImage || product.images[0])?.url || '',
    format: formatView ? format : '',
    variants: variants.map((v) => ({ id: v.id, label: v.label, type: v.type, price: v.price, compareAtPrice: v.compareAtPrice, stock: Math.max(0, v.stock), sku: v.sku, is20ml: is20ml(v, product.productType) })),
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
        {formatView ? <><span>/</span><Link href={`/products?category=${formatSlug}`}>{formatName}</Link></>
          : type ? <><span>/</span><Link href={`/products?category=${type.slug}`}>{type.name}</Link></> : null}
        <span>/</span><span aria-current="page">{product.name}</span>
      </nav>

      <div className="pdp">
        <div style={{ '--tint': tintFor(family?.slug, product.productType) }}><ProductGallery images={galleryImages} variants={product.variants.map((v) => ({ label: v.label, type: v.type, sizeMl: v.sizeMl }))} name={product.name} typeLabel={PRODUCT_TYPES[product.productType]} initialLabel={initial.label} /></div>
        <div className="pdp__info">
          <div className="stack stack--sm">
            <span className="eyebrow">{[eyebrowType, comboView ? variants[0].label : '', family?.name, GENDERS[product.gender]].filter(Boolean).join(' · ')}</span>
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
