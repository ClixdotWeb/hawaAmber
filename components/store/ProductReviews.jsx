'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import Stars from './Stars';

function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  return (
    <div className="star-input" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''} — ${labels[n]}`}
          className={(hover || value) >= n ? 'is-on' : ''} onMouseEnter={() => setHover(n)} onClick={() => onChange(n)}>★</button>
      ))}
      <span className="small muted">{labels[hover || value] || 'Tap to rate'}</span>
    </div>
  );
}

/** Reviews on the product page: summary, list, and a form for signed-in customers. */
export default function ProductReviews({ productId, slug, initial }) {
  const { user } = useAuth();
  const [data, setData] = useState(initial);
  const [mine, setMine] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ rating: 0, title: '', body: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);

  // the signed-in customer's own review (any status), to edit it
  useEffect(() => {
    if (!user) { setMine(null); return; }
    api(`/api/reviews?productId=${productId}`).then((d) => {
      setData(d);
      setMine(d.mine);
      if (d.mine) setForm({ rating: d.mine.rating, title: d.mine.title, body: d.mine.body });
    }).catch(() => {});
  }, [user, productId]);

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (!form.rating) { setMsg(['error', 'Please choose a star rating.']); return; }
    setBusy(true);
    try {
      const r = await api('/api/reviews', { method: 'POST', body: { productId, ...form } });
      setMine({ ...form, status: r.status });
      setOpen(false);
      setMsg(['success', r.status === 'APPROVED' ? 'Thank you! Your review is now live.' : 'Thank you! Your review will appear once it has been checked.']);
      if (r.status === 'APPROVED') setData(await api(`/api/reviews?productId=${productId}`));
    } catch (err) {
      setMsg(['error', err.message]);
    } finally {
      setBusy(false);
    }
  };

  const items = showAll ? data.items : data.items.slice(0, 4);

  return (
    <section className="section reviews" id="reviews" style={{ paddingTop: 0 }}>
      <div className="section-head"><div className="section-head__text"><span className="eyebrow">What customers say</span><h2>Reviews</h2></div></div>

      <div className="reviews__layout">
        <div className="reviews__summary">
          {data.count ? (
            <>
              <div className="reviews__avg">{data.avg.toFixed(1)}</div>
              <Stars value={data.avg} size={18} />
              <div className="small muted">Based on {data.count} review{data.count === 1 ? '' : 's'}</div>
              <ul className="reviews__bars">
                {data.breakdown.map((b) => (
                  <li key={b.star}><span>{b.star}★</span><span className="reviews__bar"><span style={{ width: `${data.count ? (b.count / data.count) * 100 : 0}%` }} /></span><span className="small muted">{b.count}</span></li>
                ))}
              </ul>
            </>
          ) : <p className="muted" style={{ marginTop: 0 }}>No reviews yet. Be the first to share what you think.</p>}

          {msg ? <div className={`notice notice--${msg[0]}`} role="status">{msg[1]}</div> : null}
          {user ? (
            !open ? (
              <button type="button" className="btn btn--ghost btn--block" onClick={() => setOpen(true)}>
                {mine ? 'Edit your review' : 'Write a review'}
              </button>
            ) : null
          ) : (
            <Link className="btn btn--ghost btn--block" href={`/login?next=${encodeURIComponent(`/product/${slug}#reviews`)}`}>Sign in to write a review</Link>
          )}
          {mine && mine.status === 'PENDING' && !open ? <p className="small muted">Your review is waiting to be checked.</p> : null}
        </div>

        <div className="reviews__list">
          {open ? (
            <form className="review-form card" onSubmit={submit}>
              <StarInput value={form.rating} onChange={(rating) => setForm({ ...form, rating })} />
              <div className="field"><label htmlFor="rv-title">Title (optional)</label><input id="rv-title" className="input" maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Lasts all day" /></div>
              <div className="field"><label htmlFor="rv-body">Your review</label><textarea id="rv-body" className="textarea" rows={4} maxLength={2000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="How does it smell? How long does it last?" /></div>
              <div className="row">
                <button type="submit" className="btn" disabled={busy}>{busy ? 'Sending…' : 'Submit review'}</button>
                <button type="button" className="btn btn--ghost" onClick={() => setOpen(false)}>Cancel</button>
              </div>
            </form>
          ) : null}
          {items.map((r) => (
            <article key={r.id} className="review">
              <div className="row row--between">
                <Stars value={r.rating} />
                <span className="small muted">{formatDate(r.createdAt)}</span>
              </div>
              {r.title ? <h3 className="review__title">{r.title}</h3> : null}
              <p className="review__body">{r.body}</p>
              <div className="small muted review__by">{r.name}{r.verified ? <span className="review__verified"><BadgeCheck size={14} aria-hidden /> Verified buyer</span> : null}</div>
            </article>
          ))}
          {data.items.length > 4 && !showAll ? <button type="button" className="btn btn--ghost" onClick={() => setShowAll(true)}>Show all {data.items.length} reviews</button> : null}
        </div>
      </div>
    </section>
  );
}
