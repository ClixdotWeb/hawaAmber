'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { X, Upload, ArrowUp, ArrowDown, Trash2, Star, Bell, Settings, ExternalLink, LogOut, ChevronsUpDown } from 'lucide-react';
import { api } from '@/lib/api-client';
import { ORDER_STATUS, PAYMENT_STATUS } from '@/lib/format';
import { sizeWarning } from '@/lib/banner-specs';

/** Shared admin data (signed-in user, nav counts, sign-out) provided by AdminShell. */
export const AdminContext = createContext({ user: {}, counts: {}, signOut: () => {} });

const initials = (name, email) => (String(name || email || 'A').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('') || 'A').toUpperCase();

function AccountMenu() {
  const { user, signOut } = useContext(AdminContext);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="adm__acct" ref={ref}>
      <button className="adm__acct-btn" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label="Account menu">
        <span className="adm__avatar">{initials(user.name, user.email)}</span>
        <ChevronsUpDown size={16} />
      </button>
      {open ? (
        <div className="adm__menu" role="menu">
          <div className="adm__menu-head"><strong>{user.name || 'Administrator'}</strong><span>{user.email}</span></div>
          <Link href="/" target="_blank" role="menuitem" onClick={() => setOpen(false)}><ExternalLink size={16} /> View store</Link>
          <Link href="/admin/settings" role="menuitem" onClick={() => setOpen(false)}><Settings size={16} /> Store settings</Link>
          <button role="menuitem" className="is-danger" onClick={signOut}><LogOut size={16} /> Sign out</button>
        </div>
      ) : null}
    </div>
  );
}

/** Page header: title (+ short description) on the left; the page's own buttons, then bell, settings and account. */
export function PageHead({ title, sub, children }) {
  const { counts } = useContext(AdminContext);
  return (
    <header className="adm-head">
      <div className="adm-head__title"><h1>{title}</h1>{sub ? <p>{sub}</p> : null}</div>
      <div className="adm-head__actions">
        {children ? <div className="adm-head__page">{children}</div> : null}
        <div className="adm-head__actions adm-head__global">
          {children ? <span className="adm-head__sep" aria-hidden /> : null}
          <Link className="adm__round" href="/admin/messages" aria-label={counts?.unread ? `Messages, ${counts.unread} unread` : 'Messages'} title="Messages"><Bell size={17} strokeWidth={1.8} />{counts?.unread ? <span className="dot" /> : null}</Link>
          <Link className="adm__round" href="/admin/settings" aria-label="Settings" title="Settings"><Settings size={17} strokeWidth={1.8} /></Link>
          <span className="adm-head__sep" aria-hidden />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}

export function Switch({ checked, onChange, label, disabled }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span className="switch__track" aria-hidden />
      {label ? <span>{label}</span> : null}
    </label>
  );
}

const STATUS_TONE = { PENDING_PAYMENT: '', PENDING: 'amber', PAYMENT_REVIEW: 'red', CONFIRMED: 'blue', PROCESSING: 'blue', SHIPPED: 'blue', DELIVERED: 'green', CANCELLED: 'red' };
const PAY_TONE = { PENDING: 'amber', PAID: 'green', FAILED: 'red', REFUND_PENDING: 'amber', REFUNDED: '' };
export const StatusPill = ({ status }) => <span className={`pill pill--${STATUS_TONE[status] || ''}`}>{ORDER_STATUS[status] || status}</span>;
export const PayPill = ({ status }) => <span className={`pill pill--${PAY_TONE[status] || ''}`}>{PAYMENT_STATUS[status] || status}</span>;

export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
      <button className="btn btn--ghost btn--sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span className="small muted">Page {page} of {pages}</span>
      <button className="btn btn--ghost btn--sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}

/** Loads a paginated admin list and reloads when the query changes. */
export function useList(base, query) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '' && v !== null && v !== undefined)).toString();
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api(`${base}${qs ? `?${qs}` : ''}`));
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [base, qs]);
  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load]);
  return { data, error, loading, reload: load, setData };
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal__head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

// Serverless hosts (Vercel) reject request bodies over ~4.5 MB, so large photos are scaled down
// in the browser first. The server still resizes, re-encodes and strips metadata as before.
const SAFE_UPLOAD_BYTES = 3.5 * 1024 * 1024;
const MAX_SIDE = 2000;

async function shrinkForUpload(file) {
  if (file.size <= SAFE_UPLOAD_BYTES || typeof createImageBitmap !== 'function') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    // PNG may have transparency → WebP keeps it; everything else → JPEG.
    const type = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
    for (const q of [0.9, 0.8, 0.7]) {
      const blob = await new Promise((res) => canvas.toBlob(res, type, q));
      if (blob && blob.size <= SAFE_UPLOAD_BYTES) {
        const name = file.name.replace(/\.[^.]+$/, '') + (type === 'image/webp' ? '.webp' : '.jpg');
        return new File([blob], name, { type });
      }
    }
  } catch {
    /* fall through and let the server report the problem */
  }
  return file;
}

export async function uploadImage(file) {
  const form = new FormData();
  form.append('file', await shrinkForUpload(file));
  const r = await api('/api/admin/upload', { method: 'POST', form });
  return r.url;
}

/** Single image field (category / banner / story). */
// spec (optional): { w, h, minW, note } — shows the recommended size and warns when the image is too small / wrong shape.
export function ImageField({ value, onChange, label = 'Image', aspect = '4 / 3', hint, spec }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [dims, setDims] = useState(null);
  useEffect(() => setDims(null), [value]);
  const warning = spec && dims ? sizeWarning(spec, dims.w, dims.h) : '';
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    setErr('');
    try { onChange(await uploadImage(f)); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="field">
      <span className="label">{label}</span>
      {value ? (
        <div className="single-img" style={{ aspectRatio: aspect }}>
          <img src={value} alt="" onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
          <div className="img-item__bar" style={{ justifyContent: 'flex-end' }}>
            <button type="button" onClick={() => ref.current?.click()} aria-label="Replace image"><Upload size={15} /></button>
            <button type="button" onClick={() => onChange('')} aria-label="Remove image"><Trash2 size={15} /></button>
          </div>
        </div>
      ) : (
        <button type="button" className="upload-box" style={{ aspectRatio: aspect }} onClick={() => ref.current?.click()} disabled={busy}>
          {busy ? 'Uploading…' : <span><Upload size={18} /><br />Upload image</span>}
        </button>
      )}
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
      {spec ? <span className="hint"><strong>Recommended: {spec.w} × {spec.h} px</strong> (JPG, under 8 MB).{spec.note ? ' ' + spec.note : ''}{dims && !warning ? ' ✓ Size looks good.' : ''}</span> : null}
      {hint ? <span className="hint">{hint}</span> : null}
      {warning ? <span className="field-error" style={{ color: '#9a6700' }}>{warning}</span> : null}
      {err ? <span className="field-error">{err}</span> : null}
    </div>
  );
}

/** Multiple ordered images (product gallery). First image is the main one. */
// extra(image, index): optional control shown under each photo (e.g. which sizes the photo is for)
export function GalleryField({ images, onChange, extra }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState('');
  const pick = async (e) => {
    const files = [...(e.target.files || [])].slice(0, 12 - images.length);
    e.target.value = '';
    setErr('');
    let next = [...images];
    for (const f of files) {
      setBusy((n) => n + 1);
      try {
        next = [...next, { url: await uploadImage(f), alt: '' }];
        onChange(next);
      } catch (x) {
        setErr(x.message);
      } finally {
        setBusy((n) => n - 1);
      }
    }
  };
  const move = (i, d) => {
    const next = [...images];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="stack stack--sm">
      <div className="img-grid">
        {images.map((im, i) => (
          <div className="img-cell" key={im.url}>
          <div className="img-item">
            <img src={im.url} alt={im.alt || ''} />
            {i === 0 ? <span className="pill pill--dark img-item__main"><Star size={11} /> Main</span> : null}
            <div className="img-item__bar">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier"><ArrowUp size={14} /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label="Move later"><ArrowDown size={14} /></button>
              <button type="button" onClick={() => onChange(images.filter((_, n) => n !== i))} aria-label="Remove image"><Trash2 size={14} /></button>
            </div>
          </div>
          {extra ? extra(im, i) : null}
          </div>
        ))}
        {images.length < 12 ? (
          <button type="button" className="upload-box" onClick={() => ref.current?.click()} disabled={busy > 0}>
            {busy ? `Uploading ${busy}…` : <span><Upload size={18} /><br />Add images</span>}
          </button>
        ) : null}
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={pick} />
      <span className="hint">JPG, PNG or WebP up to 8 MB. Images are resized and optimised automatically. Portrait 4:5 looks best.</span>
      {err ? <span className="field-error">{err}</span> : null}
    </div>
  );
}

export function Notice({ msg }) {
  if (!msg) return null;
  return <div className={`notice notice--${msg.type === 'error' ? 'error' : 'success'}`} role="status" style={{ marginBottom: 12 }}>{msg.text}</div>;
}
