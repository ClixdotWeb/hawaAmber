import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSettings } from '@/lib/settings';

const PAGES = {
  shipping: 'Shipping Information',
  returns: 'Returns & Refunds',
  privacy: 'Privacy Policy',
  terms: 'Terms & Conditions',
};

export async function generateMetadata({ params }) {
  const slug = (await params).slug;
  const t = PAGES[slug];
  return t ? { title: t, alternates: { canonical: `/policies/${slug}` } } : {};
}

export default async function PolicyPage({ params }) {
  const { slug } = await params;
  if (!PAGES[slug]) notFound();
  const { policies, store, shipping } = await getSettings(['policies', 'store', 'shipping']);
  const body = policies[slug];
  return (
    <div className="container" style={{ paddingBottom: 'clamp(56px,8vw,112px)' }}>
      <header className="page-head"><span className="eyebrow">Customer care</span><h1>{PAGES[slug]}</h1></header>
      <article className="narrow card">
        {slug === 'shipping' && shipping.flatRate > 0 ? (
          <p className="notice" style={{ marginBottom: 20 }}>
            Shipping: ₹{shipping.flatRate} per order{shipping.freeShippingThreshold > 0 ? `, free on orders of ₹${shipping.freeShippingThreshold} or more` : ''}.{shipping.note ? ` ${shipping.note}` : ''}
          </p>
        ) : null}
        {body ? (
          <div className="prose">{body}</div>
        ) : (
          <p className="muted mb-0">
            This page is being updated. For any questions please <Link className="link" href="/contact">contact us</Link>
            {store.email ? <> at <a className="link" href={`mailto:${store.email}`}>{store.email}</a></> : null}.
          </p>
        )}
      </article>
    </div>
  );
}
