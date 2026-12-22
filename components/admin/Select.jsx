'use client';
import { Children, Fragment, isValidElement, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

// Drop-in replacement for <select> in the admin: same props (value, onChange(e), disabled, required, id,
// aria-label, className) and the same <option> children, but with a styled, keyboard-friendly list.
function readOptions(children, out = []) {
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return;
    if (c.type === Fragment) return readOptions(c.props.children, out);
    if (c.type === 'option') {
      const label = Children.toArray(c.props.children).join('');
      out.push({ value: String(c.props.value ?? label), label, disabled: !!c.props.disabled });
    }
  });
  return out;
}

export default function Select({ value, onChange, children, className = '', id, disabled, required, name, ...rest }) {
  const options = useMemo(() => readOptions(children), [children]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const root = useRef(null);
  const uid = useId();
  const cur = options.findIndex((o) => o.value === String(value ?? ''));
  const label = cur >= 0 ? options[cur].label : (options[0]?.label || '');

  useEffect(() => {
    if (!open) return;
    const off = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [open]);

  const pick = (o) => {
    if (o.disabled) return;
    setOpen(false);
    if (o.value !== String(value ?? '')) onChange?.({ target: { value: o.value, name, id }, currentTarget: { value: o.value } });
  };
  const openList = () => { if (disabled) return; setHi(Math.max(cur, 0)); setOpen(true); };
  const onKey = (e) => {
    if (disabled) return;
    if (e.key === 'Escape') { setOpen(false); return; }
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      if (!open) return openList();
      setHi((h) => Math.min(options.length - 1, Math.max(0, h + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) openList(); else if (options[hi]) pick(options[hi]);
    } else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <div className={`dd ${open ? 'is-open' : ''} ${className.replace(/\bselect\b/, '').trim()}`} ref={root}>
      <button type="button" id={id} className="dd__btn" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${uid}-l`} onClick={() => (open ? setOpen(false) : openList())} onKeyDown={onKey} {...rest}>
        <span className="dd__label">{label}</span>
        <ChevronDown size={15} className="dd__chev" aria-hidden />
      </button>
      {required ? <input tabIndex={-1} aria-hidden className="dd__req" value={String(value ?? '')} required onChange={() => {}} /> : null}
      {open ? (
        <ul className="dd__list" role="listbox" id={`${uid}-l`}>
          {options.map((o, i) => (
            <li key={o.value + i} role="option" aria-selected={i === cur} aria-disabled={o.disabled || undefined}
              className={`dd__opt${i === cur ? ' is-sel' : ''}${i === hi ? ' is-hi' : ''}${o.disabled ? ' is-off' : ''}`}
              onMouseEnter={() => setHi(i)} onMouseDown={(e) => { e.preventDefault(); pick(o); }}>
              <span>{o.label}</span>{i === cur ? <Check size={15} aria-hidden /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
