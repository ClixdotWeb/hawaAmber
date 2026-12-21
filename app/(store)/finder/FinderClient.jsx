'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { api } from '@/lib/api-client';
import ProductCard from '@/components/store/ProductCard';

const WHO = [
  { value: 'him', label: 'For him', hint: 'Bold, warm and woody' },
  { value: 'her', label: 'For her', hint: 'Soft, floral and sweet' },
  { value: 'unisex', label: 'For anyone', hint: 'Unisex favourites' },
  { value: '', label: "It's a gift / not sure", hint: 'Show me everything' },
];

const FAMILY_HINTS = {
  fresh: 'Clean, citrus, airy — great for daytime',
  floral: 'Rose, jasmine, soft petals',
  fruity: 'Juicy, sweet, playful',
  spicy: 'Warm spices, rich and bold',
  woody: 'Oud, sandalwood, amber — deep and long-lasting',
};

const FORMS = [
  { value: { type: 'PERFUME' }, key: 'spray', label: 'Perfume spray', hint: 'Easy everyday wear' },
  { value: { format: 'ATTAR' }, key: 'attar', label: 'Attar (oil)', hint: 'Alcohol-free, long-lasting' },
  { value: { type: 'BAKHOOR' }, key: 'bakhoor', label: 'Bakhoor', hint: 'Fragrance for your home' },
  { value: { format: 'CAR_PERFUME' }, key: 'car', label: 'Car perfume', hint: 'For your drive' },
  { value: {}, key: 'any', label: 'Any type', hint: 'Show me all' },
];

const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();

export default function FinderClient({ families }) {
  const [step, setStep] = useState(0);
  const [who, setWho] = useState(null);
  const [family, setFamily] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const FAMILIES = [...families.map((f) => ({ value: f.slug, label: f.name, hint: f.description || FAMILY_HINTS[f.slug] || '' })), { value: '', label: 'Surprise me', hint: 'Any fragrance family' }];

  // Ask for an exact match first, then relax one answer at a time so there is always something to show.
  const finish = async (form) => {
    setStep(3);
    setLoading(true);
    const base = { sort: 'bestsellers', inStock: '1', limit: '8' };
    const tries = [
      { ...base, gender: who, family, ...form.value },
      { ...base, family, ...form.value },
      { ...base, gender: who, ...form.value },
      { ...base, ...form.value },
      { ...base },
    ];
    let picked = null;
    for (let i = 0; i < tries.length; i += 1) {
      try {
        const d = await api(`/api/products?${qs(tries[i])}`);
        if (d.items.length) { picked = { ...d, exact: i === 0, query: qs({ ...tries[i], limit: '', inStock: '' }) }; break; }
      } catch { /* try the next one */ }
    }
    setResult(picked || { items: [], total: 0, exact: false, query: '' });
    setLoading(false);
  };

  const restart = () => { setStep(0); setWho(null); setFamily(null); setResult(null); };
  const Option = ({ o, onPick }) => (
    <button type="button" className="finder__opt" onClick={onPick}>
      <span className="finder__opt-label">{o.label}</span>
      {o.hint ? <span className="finder__opt-hint">{o.hint}</span> : null}
    </button>
  );

  return (
    <div className="container finder">
      <header className="page-head">
        <span className="eyebrow">Fragrance finder</span>
        <h1>Find your fragrance</h1>
        {step < 3 ? <p className="muted">Three quick questions — about 20 seconds.</p> : null}
      </header>

      {step < 3 ? (
        <>
          <div className="finder__progress" aria-hidden><span style={{ width: `${((step + 1) / 3) * 100}%` }} /></div>
          <p className="small muted" aria-live="polite">Question {step + 1} of 3</p>
        </>
      ) : null}

      {step === 0 ? (
        <section className="finder__step">
          <h2>Who is it for?</h2>
          <div className="finder__opts">{WHO.map((o) => <Option key={o.label} o={o} onPick={() => { setWho(o.value); setStep(1); }} />)}</div>
        </section>
      ) : null}

      {step === 1 ? (
        <section className="finder__step">
          <h2>Which kind of scent do you like?</h2>
          <div className="finder__opts">{FAMILIES.map((o) => <Option key={o.label} o={o} onPick={() => { setFamily(o.value); setStep(2); }} />)}</div>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="finder__step">
          <h2>How would you like to wear it?</h2>
          <div className="finder__opts">{FORMS.map((o) => <Option key={o.key} o={o} onPick={() => finish(o)} />)}</div>
        </section>
      ) : null}

      {step > 0 && step < 3 ? (
        <button type="button" className="link finder__back" onClick={() => setStep(step - 1)}><ArrowLeft size={15} aria-hidden /> Back</button>
      ) : null}

      {step === 3 ? (
        <section className="finder__result" aria-live="polite">
          {loading ? <p className="muted">Finding your matches…</p> : (
            <>
              <div className="row row--between" style={{ marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
                <h2 style={{ margin: 0 }}>{result.items.length ? (result.exact ? 'Your matches' : 'You might love these') : 'No matches right now'}</h2>
                <div className="row">
                  <button type="button" className="btn btn--ghost btn--sm" onClick={restart}><RotateCcw size={14} aria-hidden /> Start again</button>
                  {result.query ? <Link className="btn btn--sm" href={`/products?${result.query}`}>See all {result.total}</Link> : null}
                </div>
              </div>
              {!result.exact && result.items.length ? <p className="muted">We didn’t find an exact match for every answer, so here are the closest picks.</p> : null}
              <div className="grid grid--products">{result.items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
