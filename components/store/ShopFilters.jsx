'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import { GENDERS, PRODUCT_TYPES } from '@/lib/format';
import { SORT_LABELS } from './sort-labels';

function useParamsNav() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const set = (patch) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '' || v === undefined) next.delete(k);
      else next.set(k, v);
    }
    next.delete('page');
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return { sp, set };
}

function Group({ title, children, open = true }) {
  return (
    <details className="filters__group" open={open}>
      <summary>{title} <ChevronDown size={14} /></summary>
      <div className="filters__opts">{children}</div>
    </details>
  );
}

function Opt({ active, onClick, children }) {
  return <button type="button" className="filter-opt" aria-pressed={active} onClick={onClick}><span>{children}</span></button>;
}

export function FilterPanel({ categories }) {
  const { sp, set } = useParamsNav();
  const cur = (k) => sp.get(k) || '';
  const [min, setMin] = useState(cur('min'));
  const [max, setMax] = useState(cur('max'));
  useEffect(() => { setMin(cur('min')); setMax(cur('max')); }, [sp]); // eslint-disable-line react-hooks/exhaustive-deps

  const collections = categories.filter((c) => c.kind !== 'family');
  const families = categories.filter((c) => c.kind === 'family');
  const toggle = (k, v) => set({ [k]: cur(k) === v ? null : v });

  return (
    <div className="filters" aria-label="Filters">
      <Group title="Category">
        {collections.map((c) => <Opt key={c.slug} active={cur('category') === c.slug} onClick={() => toggle('category', c.slug)}>{c.name}</Opt>)}
      </Group>
      {families.length ? (
        <Group title="Fragrance family">
          {families.map((c) => <Opt key={c.slug} active={cur('family') === c.slug} onClick={() => toggle('family', c.slug)}>{c.name}</Opt>)}
        </Group>
      ) : null}
      <Group title="Product type">
        {Object.entries(PRODUCT_TYPES).filter(([k]) => k !== 'OTHER').map(([k, l]) => <Opt key={k} active={cur('type') === k} onClick={() => toggle('type', k)}>{l}</Opt>)}
      </Group>
      <Group title="Gender">
        {Object.entries(GENDERS).map(([k, l]) => <Opt key={k} active={cur('gender') === k} onClick={() => toggle('gender', k)}>{l}</Opt>)}
      </Group>
      <Group title="Price (₹)">
        <form className="stack stack--sm" onSubmit={(e) => { e.preventDefault(); set({ min: min.replace(/\D/g, ''), max: max.replace(/\D/g, '') }); }}>
          <div className="price-row">
            <label><span className="sr-only">Minimum price</span><input className="input" inputMode="numeric" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value)} /></label>
            <label><span className="sr-only">Maximum price</span><input className="input" inputMode="numeric" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value)} /></label>
          </div>
          <button className="btn btn--ghost btn--sm" type="submit">Apply</button>
        </form>
      </Group>
      <Group title="Availability">
        <Opt active={cur('inStock') === '1'} onClick={() => toggle('inStock', '1')}>In stock only</Opt>
      </Group>
    </div>
  );
}

export function SortSelect() {
  const { sp, set } = useParamsNav();
  const current = sp.get('sort') || 'featured';
  const options = Object.entries(SORT_LABELS);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef(null);
  const listRef = useRef(null);

  // close on outside click
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  useEffect(() => { if (open) listRef.current?.focus(); }, [open]);

  const choose = (k) => { setOpen(false); if (k !== current) set({ sort: k === 'featured' ? null : k }); };
  const openList = () => { setActive(Math.max(0, options.findIndex(([k]) => k === current))); setOpen(true); };
  const onListKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(options.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(options[active][0]); }
    else if (e.key === 'Escape' || e.key === 'Tab') { setOpen(false); }
  };

  return (
    <div className={`sortdd${open ? ' is-open' : ''}`} ref={ref}>
      <button type="button" className="sortdd__btn" aria-haspopup="listbox" aria-expanded={open} aria-label={`Sort by: ${SORT_LABELS[current] || current}`}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openList(); } }}>
        <span className="sortdd__label">Sort</span>
        <span className="sortdd__value">{SORT_LABELS[current] || current}</span>
        <ChevronDown size={15} className="sortdd__chev" aria-hidden />
      </button>
      {open ? (
        <ul className="sortdd__list" role="listbox" tabIndex={-1} ref={listRef} aria-label="Sort by" onKeyDown={onListKey}
          aria-activedescendant={`sort-opt-${options[active][0]}`}>
          {options.map(([k, l], i) => (
            <li key={k} id={`sort-opt-${k}`} role="option" aria-selected={k === current}
              className={`sortdd__opt${i === active ? ' is-active' : ''}${k === current ? ' is-current' : ''}`}
              onMouseEnter={() => setActive(i)} onClick={() => choose(k)}>
              <span>{l}</span>
              {k === current ? <Check size={15} aria-hidden /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function ActiveChips({ chips }) {
  const { set } = useParamsNav();
  if (!chips.length) return null;
  return (
    <div className="chips">
      {chips.map((c) => (
        <span key={c.key} className="chip">{c.label}<button type="button" aria-label={`Remove filter ${c.label}`} onClick={() => set(Object.fromEntries(c.keys.map((k) => [k, null])))}><X size={13} /></button></span>
      ))}
      <button type="button" className="text-btn" onClick={() => set(Object.fromEntries(['category', 'family', 'type', 'gender', 'min', 'max', 'inStock', 'q', 'format'].map((k) => [k, null])))}>Clear all</button>
    </div>
  );
}

export function MobileFilters({ categories }) {
  // Simple inline filters: the button opens a filter bar on the page itself (under the title), no pop-up panel.
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState(null);
  useEffect(() => { setSlot(document.getElementById('shop-filters-slot')); }, []);
  return (
    <>
      <button type="button" className={`shop__filter-btn${open ? ' is-open' : ''}`} aria-expanded={open} aria-controls="shop-filter-bar" onClick={() => setOpen((v) => !v)}>
        Filters {open ? <X size={15} /> : <Plus size={15} />}
      </button>
      {open && slot ? createPortal(
        <div className="filterbar" id="shop-filter-bar"><FilterPanel categories={categories} /></div>,
        slot,
      ) : null}
    </>
  );
}
