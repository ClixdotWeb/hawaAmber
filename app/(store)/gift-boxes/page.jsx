import Link from 'next/link';
import { Gift } from 'lucide-react';
import GiftBoxCard from '@/components/store/GiftBoxCard';
import { getGiftBoxes } from '@/lib/giftboxes';

export const metadata = { title: 'Gift Boxes', description: 'Ready-made HAWA AMBER gift boxes — perfumes and more, beautifully packed with an optional gift message.', alternates: { canonical: '/gift-boxes' } };

export default async function GiftBoxesPage({ searchParams }) {
  const q = String((await searchParams)?.q || '').trim().slice(0, 80);
  const boxes = await getGiftBoxes({ q });
  return (
    <div className="container">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Gift Boxes</span></nav>
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="intro intro--sm"><h1>{q ? `Gift boxes: “${q}”` : 'Gift Boxes'}</h1></div>
        {boxes.length ? (
          <div className="grid grid--products">
            {boxes.map((b, n) => <GiftBoxCard key={b.id} box={b} priority={n < 4} sizes="(max-width: 760px) 50vw, (max-width: 1100px) 33vw, 25vw" />)}
          </div>
        ) : (
          <div className="empty empty--card">
            <span className="empty__icon" aria-hidden><Gift size={26} strokeWidth={1.4} /></span>
            <h2>{q ? 'No gift boxes found' : 'Gift boxes are coming soon'}</h2>
            <p className="muted">{q ? 'Try a different search.' : 'We are putting together something special. Explore the rest of the collection meanwhile.'}</p>
            <Link className="btn" href="/products">View all products</Link>
          </div>
        )}
      </section>
    </div>
  );
}
