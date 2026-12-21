'use client';

import { useEffect } from 'react';

export default function StoreError({ error, reset }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="container">
      <div className="empty" style={{ minHeight: '50vh', alignContent: 'center' }}>
        <h1 style={{ fontSize: 'clamp(2rem,4vw,3rem)' }}>Something went wrong</h1>
        <p className="muted">We could not load this page. Please try again in a moment.</p>
        <button className="btn" onClick={reset}>Try again</button>
      </div>
    </div>
  );
}
