'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';
import { PageHead, Pager, useList } from '@/components/admin/ui';

const Stars = ({ n }) => <span aria-label={`${n} out of 5 stars`} style={{ color: '#b8862e', letterSpacing: 1 }}>{'★'.repeat(n)}<span style={{ color: '#d9cfc2' }}>{'★'.repeat(5 - n)}</span></span>;

export default function ReviewsPage() {
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useList('/api/admin/reviews', { status, page });
  const mark = async (r, s) => { await api('/api/admin/reviews', { method: 'PATCH', body: { id: r.id, status: s } }).catch(() => {}); reload(); };
  const del = async (r) => {
    if (!window.confirm('Delete this review permanently?')) return;
    await api('/api/admin/reviews', { method: 'DELETE', body: { id: r.id } }).catch(() => {});
    reload();
  };

  return (
    <>
      <PageHead title="Reviews" sub="Reviews from verified buyers are published automatically. Other reviews wait here for your approval." />
      <div className="tabs-adm">
        {[['PENDING', `Waiting${data?.pending ? ` (${data.pending})` : ''}`], ['APPROVED', 'Published'], ['HIDDEN', 'Hidden'], ['', 'All']].map(([k, l]) => (
          <button key={k || 'all'} aria-pressed={status === k} onClick={() => { setStatus(k); setPage(1); }}>{l}</button>
        ))}
      </div>
      <div className="panel">
        {error ? <div className="notice notice--error">{error}</div> : null}
        {data ? (data.items.length ? (
          <div className="stack">
            {data.items.map((r) => (
              <article key={r.id} className="panel" style={{ background: r.status === 'PENDING' ? '#fffaf0' : '#fff' }}>
                <div className="row row--between">
                  <div>
                    <Stars n={r.rating} /> <strong>{r.title || 'No title'}</strong>
                    <div className="hint">
                      {r.name}{r.user?.email ? ` · ${r.user.email}` : ''}{r.verified ? ' · Verified buyer' : ''} · {formatDateTime(r.createdAt)} ·{' '}
                      <Link className="link" style={{ textTransform: 'none', letterSpacing: 0 }} href={`/product/${r.product?.slug}`} target="_blank">{r.product?.name}</Link>
                    </div>
                  </div>
                  <div className="row">
                    {r.status !== 'APPROVED' ? <button className="btn btn--sm" onClick={() => mark(r, 'APPROVED')}>Publish</button> : null}
                    {r.status !== 'HIDDEN' ? <button className="btn btn--ghost btn--sm" onClick={() => mark(r, 'HIDDEN')}>Hide</button> : null}
                    <button className="btn btn--ghost btn--sm" onClick={() => del(r)}>Delete</button>
                  </div>
                </div>
                <p style={{ whiteSpace: 'pre-line', margin: '10px 0 0' }}>{r.body}</p>
              </article>
            ))}
          </div>
        ) : <div className="empty-sm">No reviews here.</div>) : <p className="muted">Loading…</p>}
        {data ? <Pager page={data.page} pages={data.pages} onPage={setPage} /> : null}
      </div>
    </>
  );
}
