import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import GiftBoxGallery from '@/components/store/GiftBoxGallery';
import GiftBoxPurchase from '@/components/store/GiftBoxPurchase';
import ProductImage from '@/components/store/ProductImage';
import { getGiftBoxBySlug } from '@/lib/giftboxes';
import { getSetting } from '@/lib/settings';
import { storeWhatsApp } from '@/lib/whatsapp';

export async function generateMetadata({ params }) {
  const box = await getGiftBoxBySlug((await params).slug);
  if (!box) return { title: 'Gift box not found' };
  return { title: box.name, description: box.description.slice(0, 160) || `${box.name} — a HAWA AMBER gift box.`, alternates: { canonical: `/gift-boxes/${box.slug}` } };
}

export default async function GiftBoxPage({ params }) {
  const box = await getGiftBoxBySlug((await params).slug);
  if (!box) notFound();
  const store = await getSetting('store');
  return (
    <div className="container">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><span>/</span><Link href="/gift-boxes">Gift Boxes</Link><span>/</span><span aria-current="page">{box.name}</span>
      </nav>
      <div className="pdp">
        <GiftBoxGallery images={box.images} name={box.name} />
        <div className="pdp__info">
          <div className="stack stack--sm">
            <span className="eyebrow">Gift box</span>
            <h1 className="pdp__title">{box.name}</h1>
          </div>

          <GiftBoxPurchase box={box} whatsapp={storeWhatsApp(store)} />

          <div className="pdp__acc">
            <details className="acc" open>
              <summary>What’s inside <ChevronDown size={14} /></summary>
              <div className="acc__body">
                <ul className="gift-contents">
                  {box.items.map((i) => (
                    <li key={i.id}>
                      <span className="gift-contents__img"><ProductImage src={i.image} alt="" name={i.productName} sizes="48px" /></span>
                      <span>{i.productSlug ? <Link className="link" href={`/product/${i.productSlug}`}>{i.productName}</Link> : i.productName}{i.variantLabel ? <span className="muted small"> · {i.variantLabel}</span> : null}</span>
                      <span className="muted">× {i.quantity}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
            {box.description ? (
              <details className="acc" open>
                <summary>Description <ChevronDown size={14} /></summary>
                <div className="acc__body">{box.description}</div>
              </details>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
