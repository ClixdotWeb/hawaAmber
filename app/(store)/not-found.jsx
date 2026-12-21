import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container">
      <div className="empty" style={{ minHeight: '50vh', alignContent: 'center' }}>
        <img src="/brand/hawa-amber-emblem-dark.png" alt="" width="416" height="420" style={{ width: 72, height: 'auto', opacity: 0.6 }} />
        <h1 style={{ fontSize: 'clamp(2rem,4vw,3rem)' }}>Page not found</h1>
        <p className="muted">The page you are looking for has moved or no longer exists.</p>
        <Link className="btn" href="/products">Shop the collection</Link>
      </div>
    </div>
  );
}
