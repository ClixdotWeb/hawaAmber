'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Download, Upload } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatINR } from '@/lib/format';
import { PageHead, Notice } from '@/components/admin/ui';

// kept in step with SIZE_COLUMNS in lib/product-import.js
const HEADER = ['Name', 'Family', 'Gender', '100 ml', '50 ml', '30 ml', '20 ml', '12 ml Attar', '6 ml Attar', '12 ml Car Perfume', 'Stock', 'Description'];
const EXAMPLE = [
  ['ROSE OUD', 'Floral', 'Unisex', '1799', '949', '599', '429', '560', '290', '', '10', ''],
  ['CITRUS MIST', 'Fresh', 'Him', '', '799', '499', '349', '', '180', '340', '0', 'Light and fresh'],
];
const LABEL = { new: 'New', update: 'Update', same: 'No change', skip: 'Skipped' };

export default function ImportProducts() {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const template = () => {
    const csv = [HEADER, ...EXAMPLE].map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hawa-amber-fragrances.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const preview = async (t) => {
    setBusy(true);
    setMsg(null);
    setPlan(null);
    try {
      setPlan(await api('/api/admin/products/import', { method: 'POST', body: { text: t } }));
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) { setMsg({ type: 'error', text: 'This is an Excel file. In Excel choose File → Save As → “CSV UTF-8 (Comma delimited)”, then choose that file here.' }); return; }
    const t = await f.text();
    setFileName(f.name);
    setText(t);
    preview(t);
  };
  const run = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api('/api/admin/products/import', { method: 'POST', body: { text, apply: true } });
      const fails = r.failed.length ? ` ${r.failed.length} could not be saved: ${r.failed.map((x) => `row ${x.line} ${x.name} (${x.message})`).join('; ')}.` : '';
      setMsg({ type: r.failed.length ? 'error' : 'success', text: `${r.created} new fragrance${r.created === 1 ? '' : 's'} added, ${r.updated} updated.${fails}` });
      setPlan(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const s = plan?.summary;
  const todo = s ? s.new + s.update : 0;
  return (
    <>
      <PageHead title="Import fragrances" sub="Add or update many perfumes at once from a spreadsheet.">
        <Link className="btn btn--ghost" href="/admin/products">Back to products</Link>
      </PageHead>
      <Notice msg={msg} />

      <section className="panel stack">
        <div className="panel__title"><h2>1 · Fill in the spreadsheet</h2><button type="button" className="btn btn--ghost btn--sm" onClick={template}><Download size={14} /> Download template</button></div>
        <p className="hint" style={{ margin: 0 }}>
          One row per fragrance. Write the price in each size column it is sold in and leave the others empty.
          Family: Fresh, Floral, Fruity, Spicy or Woody. Gender: Him, Her or Unisex. Stock applies to every new size of that row.
          A name that is already in the store gets its prices updated and missing sizes added; nothing is deleted and existing stock is kept.
          From Excel or Google Sheets, save or download it as <strong>CSV</strong>.
        </p>
      </section>

      <section className="panel stack">
        <div className="panel__title"><h2>2 · Choose the file</h2></div>
        <label className="btn btn--ghost" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>
          <Upload size={15} /> {fileName || 'Choose .csv file'}
          <input type="file" accept=".csv,text/csv,.tsv,.txt" hidden onChange={pick} disabled={busy} />
        </label>
        {busy && !plan ? <p className="muted">Reading…</p> : null}
      </section>

      {plan ? (
        <section className="panel stack">
          <div className="panel__title">
            <h2>3 · Check and import</h2>
            <span className="hint">{s.new} new · {s.update} to update · {s.same} unchanged · {s.skip} skipped</span>
          </div>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Row</th><th>Name</th><th>What happens</th><th>Sizes</th><th>Notes</th></tr></thead>
              <tbody>
                {plan.rows.map((r) => (
                  <tr key={r.line}>
                    <td className="num">{r.line}</td>
                    <td>{r.name || '—'}{r.familyName ? <div className="hint">{r.familyName}</div> : null}</td>
                    <td><span className={`pill${r.action === 'skip' ? ' pill--red' : r.action === 'new' ? ' pill--green' : r.action === 'update' ? ' pill--blue' : ''}`}>{LABEL[r.action]}</span></td>
                    <td className="small">{r.sizes.map((x) => `${x.label} ${x.change && x.change !== 'same' ? `(${x.change})` : formatINR(x.price)}`).join(' · ')}</td>
                    <td className="hint">{r.notes.join('; ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn--ghost" onClick={() => { setPlan(null); setFileName(''); setText(''); }} disabled={busy}>Cancel</button>
            <button type="button" className="btn btn--accent" onClick={run} disabled={busy || !todo}>{busy ? 'Importing…' : `Import ${todo} fragrance${todo === 1 ? '' : 's'}`}</button>
          </div>
        </section>
      ) : null}
    </>
  );
}
