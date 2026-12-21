import Image from 'next/image';
import Link from 'next/link';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'About', alternates: { canonical: '/about' } };

export default async function AboutPage() {
  const { homepage, store } = await getSettings(['homepage', 'store']);
  const s = homepage.story;
  return (
    <div className="container" style={{ paddingBottom: 'clamp(56px,8vw,112px)' }}>
      <header className="page-head">
        <img src="/brand/hawa-amber-emblem-dark.png" alt="" width="416" height="420" style={{ width: 84, height: 'auto', opacity: 0.85 }} />
        <span className="eyebrow">{s.eyebrow || 'About us'}</span>
        <h1>{s.title || store.name}</h1>
        {store.tagline ? <p className="serif" style={{ fontSize: '1.4rem', fontStyle: 'italic' }}>{store.tagline}</p> : null}
      </header>
      <div className={`story${s.image ? '' : ' story--noimg'}`}>
        {s.image ? <div className="story__media"><Image src={s.image} alt="" fill sizes="(max-width: 860px) 100vw, 50vw" style={{ objectFit: 'cover' }} /></div> : null}
        <div className="story__body">
          {s.body ? <p>{s.body}</p> : <p className="muted">Our story is coming soon.</p>}
          <div><Link className="btn" href="/products">Explore the collection</Link></div>
        </div>
      </div>
    </div>
  );
}
