'use client';

import { useState } from 'react';
import { api } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';
import { PageHead, Pager, useList } from '@/components/admin/ui';
import Select from '@/components/admin/Select';

export default function MessagesPage() {
  const [kind, setKind] = useState('contact');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useList('/api/admin/messages', { kind, status, page });
  const mark = async (m, s) => { await api('/api/admin/messages', { method: 'PATCH', body: { id: m.id, status: s } }).catch(() => {}); reload(); };

  return (
    <>
      <PageHead title="Messages" sub="Contact-form messages and newsletter subscribers." />
      <div className="tabs-adm">
        <button aria-pressed={kind === 'contact'} onClick={() => { setKind('contact'); setPage(1); }}>Contact messages</button>
        <button aria-pressed={kind === 'newsletter'} onClick={() => { setKind('newsletter'); setPage(1); }}>Newsletter</button>
      </div>
      <div className="panel">
        {kind === 'contact' ? (
          <div className="toolbar">
            <Select className="select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status"><option value="">Inbox</option><option value="unread">Unread</option><option value="read">Read</option><option value="archived">Archived</option></Select>
          </div>
        ) : null}
        {error ? <div className="notice notice--error">{error}</div> : null}
        {data ? (data.items.length ? (
          kind === 'contact' ? (
            <div className="stack">
              {data.items.map((m) => (
                <article key={m.id} className="panel" style={{ background: m.status === 'unread' ? '#fffaf0' : '#fff' }}>
                  <div className="row row--between">
                    <div><strong>{m.name}</strong> · <a className="link" style={{ textTransform: 'none', letterSpacing: 0 }} href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject || 'Your message'}`)}`}>{m.email}</a>{m.phone ? ` · ${m.phone}` : ''}<div className="hint">{formatDateTime(m.createdAt)}{m.subject ? ` · ${m.subject}` : ''}</div></div>
                    <div className="row">
                      {m.status !== 'read' ? <button className="btn btn--ghost btn--sm" onClick={() => mark(m, 'read')}>Mark read</button> : null}
                      {m.status !== 'archived' ? <button className="btn btn--ghost btn--sm" onClick={() => mark(m, 'archived')}>Archive</button> : <button className="btn btn--ghost btn--sm" onClick={() => mark(m, 'read')}>Restore</button>}
                    </div>
                  </div>
                  <p style={{ whiteSpace: 'pre-line', margin: '10px 0 0' }}>{m.message}</p>
                </article>
              ))}
            </div>
          ) : (
            <div className="tbl-wrap"><table className="tbl"><thead><tr><th>E-mail</th><th>Status</th><th>Subscribed</th></tr></thead>
              <tbody>{data.items.map((n) => <tr key={n.id}><td>{n.email}</td><td>{n.status}</td><td className="hint">{formatDateTime(n.createdAt)}</td></tr>)}</tbody></table></div>
          )
        ) : <div className="empty-sm">Nothing here yet.</div>) : <p className="muted">Loading…</p>}
        {data ? <Pager page={data.page} pages={data.pages} onPage={setPage} /> : null}
      </div>
    </>
  );
}
