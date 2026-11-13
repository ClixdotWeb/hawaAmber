import Link from 'next/link';

export default function RootNotFound() {
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24 }}>
      <div className="stack" style={{ justifyItems: 'center' }}>
        <img src="/brand/hawa-amber-wordmark-dark.png" alt="HAWA AMBER" width="1006" height="271" style={{ width: 220, height: 'auto' }} />
        <h1 style={{ fontSize: '2.4rem' }}>Page not found</h1>
        <Link className="btn" href="/">Back to the store</Link>
      </div>
    </main>
  );
}
