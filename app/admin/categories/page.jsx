'use client';

import { useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { api } from '@/lib/api-client';
import { VARIANT_TYPES } from '@/lib/format';
import { PageHead, Switch, useList, Modal, ImageField, Notice } from '@/components/admin/ui';
import Select from '@/components/admin/Select';

const KIND = { type: 'Product line', family: 'Fragrance family', format: 'Format' };
const EMPTY = { name: '', slug: '', kind: 'type', variantType: '', description: '', image: '', isVisible: true, showOnHome: false, sortOrder: 0 };

export default function CategoriesPage() {
  const { data, error, reload, setData } = useList('/api/admin/categories', {});
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState(null);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormErr('');
    try {
      if (edit.id) await api(`/api/admin/categories/${edit.id}`, { method: 'PUT', body: edit });
      else await api('/api/admin/categories', { method: 'POST', body: edit });
      setMsg({ type: 'success', text: `Category “${edit.name}” saved.` });
      setEdit(null);
      reload();
    } catch (err) {
      setFormErr(err.message);
    } finally {
      setSaving(false);
    }
  };
  const quick = async (c, field, value) => {
    setData((rows) => rows.map((r) => (r.id === c.id ? { ...r, [field]: value } : r)));
    try { await api(`/api/admin/categories/${c.id}`, { method: 'PUT', body: { ...c, [field]: value } }); }
    catch (err) { setMsg({ type: 'error', text: err.message }); reload(); }
  };
  const remove = async (c) => {
    if (!window.confirm(`Delete category “${c.name}”? Its ${c.productCount} product(s) are kept, only unlinked from this category.`)) return;
    try { await api(`/api/admin/categories/${c.id}`, { method: 'DELETE' }); reload(); setMsg({ type: 'success', text: 'Category deleted.' }); }
    catch (err) { setMsg({ type: 'error', text: err.message }); }
  };
  const set = (k) => (v) => setEdit((x) => ({ ...x, [k]: v && v.target ? v.target.value : v }));

  return (
    <>
      <PageHead title="Categories" sub="Product lines, fragrance families and formats. Visible categories appear in the menu and filters.">
        <button className="btn btn--accent" onClick={() => { setFormErr(''); setEdit({ ...EMPTY }); }}><Plus size={16} /> Add category</button>
      </PageHead>
      <Notice msg={msg} />
      {error ? <div className="notice notice--error">{error}</div> : null}
      <div className="panel">
        {data ? (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Category</th><th>Kind</th><th className="num">Products</th><th className="num">Order</th><th>Visible</th><th>On homepage</th><th /></tr></thead>
              <tbody>
                {data.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="cell-prod">
                        <div className="thumb">{c.image ? <img src={c.image} alt="" /> : null}</div>
                        <div><button className="rowlink text-btn" style={{ color: 'var(--ink)', textDecoration: 'none', fontSize: 14 }} onClick={() => { setFormErr(''); setEdit({ ...c }); }}>{c.name}</button><div className="hint">/{c.slug}</div></div>
                      </div>
                    </td>
                    <td>{KIND[c.kind]}{c.kind === 'format' ? <div className="hint">{VARIANT_TYPES[c.variantType]}</div> : null}</td>
                    <td className="num">{c.kind === 'format' ? 'auto' : c.productCount}</td>
                    <td className="num">{c.sortOrder}</td>
                    <td><Switch checked={c.isVisible} onChange={(v) => quick(c, 'isVisible', v)} /></td>
                    <td><Switch checked={c.showOnHome} onChange={(v) => quick(c, 'showOnHome', v)} /></td>
                    <td className="num"><button className="btn btn--ghost btn--sm" onClick={() => { setFormErr(''); setEdit({ ...c }); }}>Edit</button> <button className="icon-btn icon-btn--danger" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}><Trash2 size={16} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted">Loading…</p>}
      </div>

      {edit ? (
        <Modal title={edit.id ? `Edit ${edit.name}` : 'New category'} onClose={() => setEdit(null)}>
          <form className="stack" onSubmit={save}>
            <div className="grid-form">
              <div className="field span-6"><label htmlFor="cn">Name</label><input id="cn" className="input" value={edit.name} onChange={set('name')} required /></div>
              <div className="field span-6"><label htmlFor="cs">URL slug</label><input id="cs" className="input" value={edit.slug} onChange={set('slug')} placeholder="auto from name" /></div>
              <div className="field span-6"><label htmlFor="ck">Kind</label>
                <Select id="ck" className="select" value={edit.kind} onChange={set('kind')}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
              </div>
              {edit.kind === 'format' ? (
                <div className="field span-6"><label htmlFor="cv">Lists variants of type</label>
                  <Select id="cv" className="select" value={edit.variantType} onChange={set('variantType')} required><option value="">Choose…</option>{Object.entries(VARIANT_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
                </div>
              ) : <div className="field span-6"><label htmlFor="co">Sort order</label><input id="co" className="input" inputMode="numeric" value={edit.sortOrder} onChange={(e) => set('sortOrder')(e.target.value.replace(/\D/g, ''))} /></div>}
              <div className="field span-12"><label htmlFor="cd">Description</label><textarea id="cd" className="textarea" rows={3} value={edit.description} onChange={set('description')} /></div>
              <div className="span-6"><ImageField value={edit.image} onChange={set('image')} label="Tile image" aspect="1 / 1.08" /></div>
              <div className="span-6 stack">
                <Switch checked={edit.isVisible} onChange={set('isVisible')} label="Visible in store" />
                <Switch checked={edit.showOnHome} onChange={set('showOnHome')} label="Show on homepage" />
              </div>
            </div>
            {formErr ? <div className="notice notice--error">{formErr}</div> : null}
            <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn btn--ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
