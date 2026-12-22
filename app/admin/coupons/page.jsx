'use client';

import { useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatINR, formatDate } from '@/lib/format';
import { PageHead, Switch, useList, Modal, Notice } from '@/components/admin/ui';
import Select from '@/components/admin/Select';

const EMPTY = { code: '', type: 'PERCENT', value: '', minSubtotal: 0, maxDiscount: '', usageLimit: '', startsAt: '', expiresAt: '', isActive: true };
const toLocal = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export default function CouponsPage() {
  const { data, reload } = useList('/api/admin/coupons', {});
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setEdit((x) => ({ ...x, [k]: e && e.target ? e.target.value : e }));

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    const body = { ...edit, startsAt: edit.startsAt ? `${edit.startsAt}T00:00:00+05:30` : null, expiresAt: edit.expiresAt ? `${edit.expiresAt}T23:59:59+05:30` : null };
    try {
      if (edit.id) await api(`/api/admin/coupons/${edit.id}`, { method: 'PUT', body });
      else await api('/api/admin/coupons', { method: 'POST', body });
      setEdit(null);
      setMsg({ type: 'success', text: 'Coupon saved.' });
      reload();
    } catch (x) { setErr(x.message); }
  };
  const remove = async (c) => {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    await api(`/api/admin/coupons/${c.id}`, { method: 'DELETE' }).then(reload).catch((x) => setMsg({ type: 'error', text: x.message }));
  };
  const toggle = async (c, v) => {
    await api(`/api/admin/coupons/${c.id}`, { method: 'PUT', body: { ...c, isActive: v } }).catch((x) => setMsg({ type: 'error', text: x.message }));
    reload();
  };

  return (
    <>
      <PageHead title="Coupons" sub="Discount codes customers can enter at checkout. Validated on the server for every order.">
        <button className="btn btn--accent" onClick={() => { setErr(''); setEdit({ ...EMPTY }); }}><Plus size={16} /> New coupon</button>
      </PageHead>
      <Notice msg={msg} />
      <div className="panel">
        {data ? (data.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Code</th><th>Discount</th><th>Min. order</th><th>Used</th><th>Valid</th><th>Active</th><th /></tr></thead>
            <tbody>{data.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.code}</strong></td>
                <td>{c.type === 'PERCENT' ? `${c.value}%` : formatINR(c.value)}{c.maxDiscount ? <div className="hint">max {formatINR(c.maxDiscount)}</div> : null}</td>
                <td>{c.minSubtotal ? formatINR(c.minSubtotal) : '—'}</td>
                <td>{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                <td className="hint">{c.startsAt ? formatDate(c.startsAt) : 'Now'} – {c.expiresAt ? formatDate(c.expiresAt) : 'no expiry'}</td>
                <td><Switch checked={c.isActive} onChange={(v) => toggle(c, v)} /></td>
                <td className="num"><button className="btn btn--ghost btn--sm" onClick={() => { setErr(''); setEdit({ ...c, maxDiscount: c.maxDiscount ?? '', usageLimit: c.usageLimit ?? '', startsAt: toLocal(c.startsAt), expiresAt: toLocal(c.expiresAt) }); }}>Edit</button> <button className="icon-btn icon-btn--danger" onClick={() => remove(c)} aria-label={`Delete ${c.code}`}><Trash2 size={16} /></button></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <div className="empty-sm">No coupons yet.</div>) : <p className="muted">Loading…</p>}
      </div>
      {edit ? (
        <Modal title={edit.id ? `Edit ${edit.code}` : 'New coupon'} onClose={() => setEdit(null)}>
          <form className="stack" onSubmit={save}>
            <div className="grid-form">
              <div className="field span-6"><label htmlFor="cc">Code</label><input id="cc" className="input" value={edit.code} onChange={(e) => set('code')(e.target.value.toUpperCase())} required /></div>
              <div className="field span-3"><label htmlFor="ct">Type</label><Select id="ct" className="select" value={edit.type} onChange={set('type')}><option value="PERCENT">Percent</option><option value="FIXED">Fixed ₹</option></Select></div>
              <div className="field span-3"><label htmlFor="cv">{edit.type === 'PERCENT' ? 'Percent off' : '₹ off'}</label><input id="cv" className="input" inputMode="numeric" value={edit.value} onChange={(e) => set('value')(e.target.value.replace(/\D/g, ''))} required /></div>
              <div className="field span-4"><label htmlFor="cm">Minimum order ₹</label><input id="cm" className="input" inputMode="numeric" value={edit.minSubtotal} onChange={(e) => set('minSubtotal')(e.target.value.replace(/\D/g, ''))} /></div>
              <div className="field span-4"><label htmlFor="cx">Max discount ₹</label><input id="cx" className="input" inputMode="numeric" value={edit.maxDiscount} onChange={(e) => set('maxDiscount')(e.target.value.replace(/\D/g, ''))} placeholder="no cap" /></div>
              <div className="field span-4"><label htmlFor="cu">Total uses allowed</label><input id="cu" className="input" inputMode="numeric" value={edit.usageLimit} onChange={(e) => set('usageLimit')(e.target.value.replace(/\D/g, ''))} placeholder="unlimited" /></div>
              <div className="field span-6"><label htmlFor="cs">Starts</label><input id="cs" type="date" className="input" value={edit.startsAt} onChange={set('startsAt')} /></div>
              <div className="field span-6"><label htmlFor="ce">Expires</label><input id="ce" type="date" className="input" value={edit.expiresAt} onChange={set('expiresAt')} /></div>
              <div className="span-12"><Switch checked={edit.isActive} onChange={set('isActive')} label="Active" /></div>
            </div>
            {err ? <div className="notice notice--error">{err}</div> : null}
            <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn btn--ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn">Save coupon</button></div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
