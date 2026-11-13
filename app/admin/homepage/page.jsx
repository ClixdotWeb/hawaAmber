'use client';

import { useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { api } from '@/lib/api-client';
import { PageHead, Switch, useList, Modal, ImageField, Notice } from '@/components/admin/ui';
import { useSettings } from '@/components/admin/useSettings';
import { BANNER_IMAGE_SPECS as SPEC, MAX_HERO_BANNERS } from '@/lib/banner-specs';

const EMPTY_BANNER = { placement: 'HERO', eyebrow: '', title: '', description: '', image: '', mobileImage: '', ctaText: 'Shop now', ctaLink: '/products', isActive: true, sortOrder: 0 };
const SECTIONS = [['categories', 'Shop by Category'], ['featured', 'Featured products'], ['bestsellers', 'Best sellers'], ['gender', 'Shop by Gender'], ['promo', 'Promotional banner'], ['story', 'Brand story'], ['newsletter', 'Newsletter sign-up']];

function Banners({ setMsg }) {
  const { data, reload } = useList('/api/admin/banners', {});
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      if (edit.id) await api(`/api/admin/banners/${edit.id}`, { method: 'PUT', body: edit });
      else await api('/api/admin/banners', { method: 'POST', body: edit });
      setEdit(null);
      setMsg({ type: 'success', text: 'Banner saved.' });
      reload();
    } catch (x) { setErr(x.message); }
  };
  const remove = async (b) => {
    if (!window.confirm('Delete this banner?')) return;
    await api(`/api/admin/banners/${b.id}`, { method: 'DELETE' }).then(reload).catch((x) => setMsg({ type: 'error', text: x.message }));
  };
  const toggle = async (b, v) => { await api(`/api/admin/banners/${b.id}`, { method: 'PUT', body: { ...b, isActive: v } }).catch((x) => setMsg({ type: 'error', text: x.message })); reload(); };
  const set = (k) => (v) => setEdit((x) => ({ ...x, [k]: v && v.target ? v.target.value : v }));

  const group = (placement, title, hint, max) => {
    const list = (data || []).filter((b) => b.placement === placement);
    const full = max && list.length >= max;
    return (
      <section className="panel">
        <div className="panel__title">
          <h2>{title}{max ? <span className="pill" style={{ marginLeft: 8 }}>{list.length} / {max}</span> : null}</h2>
          <button className="btn btn--ghost btn--sm" disabled={full} title={full ? `Up to ${max} banners — delete one to add another` : undefined} onClick={() => { setErr(''); setEdit({ ...EMPTY_BANNER, placement, sortOrder: list.length + 1 }); }}><Plus size={13} /> Add</button>
        </div>
        <p className="hint" style={{ marginTop: -6 }}>{hint}</p>
        {full ? <p className="hint" style={{ marginTop: -4 }}><strong>Maximum {max} banners reached.</strong> Edit one, or delete one to add a new banner.</p> : null}
        {list.length ? (
          <div className="tbl-wrap"><table className="tbl"><tbody>
            {list.map((b) => (
              <tr key={b.id}>
                <td style={{ width: 120 }}><div className="single-img" style={{ aspectRatio: b.placement === 'HERO' ? '3/1' : '1/1', width: b.placement === 'HERO' ? 120 : 40 }}>{b.image ? <img src={b.image} alt="" /> : <span className="hint" style={{ display: 'grid', placeItems: 'center', height: '100%' }}>No image</span>}</div></td>
                <td><strong>{b.title || '(no title)'}</strong><div className="hint">{b.ctaText ? `${b.ctaText} → ${b.ctaLink}` : 'No button'}</div></td>
                <td className="num">#{b.sortOrder}</td>
                <td><Switch checked={b.isActive} onChange={(v) => toggle(b, v)} label="Active" /></td>
                <td className="num"><button className="btn btn--ghost btn--sm" onClick={() => { setErr(''); setEdit({ ...b }); }}>Edit</button> <button className="icon-btn icon-btn--danger" onClick={() => remove(b)} aria-label="Delete banner"><Trash2 size={16} /></button></td>
              </tr>
            ))}
          </tbody></table></div>
        ) : <div className="empty-sm">None yet.</div>}
      </section>
    );
  };

  return (
    <>
      {group('HERO', 'Hero banners (slider)', `Up to ${MAX_HERO_BANNERS} banners rotate at the top of the homepage. Image sizes: desktop ${SPEC.heroDesktop.w} × ${SPEC.heroDesktop.h} px (${SPEC.heroDesktop.ratio}), mobile ${SPEC.heroMobile.w} × ${SPEC.heroMobile.h} px (${SPEC.heroMobile.ratio}). Text is optional — leave title and description empty for an image-only banner; the whole banner then links to the button link. Without any active banner, a dark brand banner with your tagline is shown.`, MAX_HERO_BANNERS)}
      {group('PROMO', 'Promotional banner', `The first active promo banner appears mid-page. Image size: ${SPEC.promo.w} × ${SPEC.promo.h} px (square).`)}
      {edit ? (
        <Modal title={edit.id ? 'Edit banner' : 'New banner'} onClose={() => setEdit(null)}>
          <form className="stack" onSubmit={save}>
            <div className="grid-form">
              <div className="field span-6"><label htmlFor="be">Small heading</label><input id="be" className="input" value={edit.eyebrow} onChange={set('eyebrow')} /></div>
              <div className="field span-6"><label htmlFor="bo">Order</label><input id="bo" className="input" inputMode="numeric" value={edit.sortOrder} onChange={(e) => set('sortOrder')(e.target.value.replace(/\D/g, ''))} /></div>
              <div className="field span-12"><label htmlFor="bt">Title</label><input id="bt" className="input" value={edit.title} onChange={set('title')} /></div>
              <div className="field span-12"><label htmlFor="bd">Description</label><textarea id="bd" className="textarea" rows={2} value={edit.description} onChange={set('description')} /></div>
              <div className="field span-6"><label htmlFor="bct">Button text</label><input id="bct" className="input" value={edit.ctaText} onChange={set('ctaText')} /></div>
              <div className="field span-6"><label htmlFor="bcl">Button link</label><input id="bcl" className="input" value={edit.ctaLink} onChange={set('ctaLink')} placeholder="/products?category=attar" /></div>
              {edit.placement === 'HERO' ? (
                <>
                  <div className="span-8"><ImageField value={edit.image} onChange={set('image')} label="Desktop image" aspect="3 / 1" spec={SPEC.heroDesktop} /></div>
                  <div className="span-4"><ImageField value={edit.mobileImage} onChange={set('mobileImage')} label="Mobile image (optional)" aspect="16 / 9" spec={SPEC.heroMobile} /></div>
                </>
              ) : (
                <div className="span-6"><ImageField value={edit.image} onChange={set('image')} label="Image" aspect="1 / 1" spec={SPEC.promo} /></div>
              )}
              <div className="span-12"><Switch checked={edit.isActive} onChange={set('isActive')} label="Active" /></div>
            </div>
            {err ? <div className="notice notice--error">{err}</div> : null}
            <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn btn--ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn">Save banner</button></div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}

export default function HomepageAdmin() {
  const { settings, error, save, patch } = useSettings();
  const [msg, setMsg] = useState(null);
  const doSave = async (key) => {
    setMsg(null);
    try { await save(key, settings[key]); setMsg({ type: 'success', text: 'Saved — the homepage is updated.' }); }
    catch (e) { setMsg({ type: 'error', text: e.message }); }
  };
  if (error) return <div className="notice notice--error">{error}</div>;
  const hp = settings?.homepage;
  const an = settings?.announcement;
  const setHp = (fn) => patch('homepage', fn);

  return (
    <>
      <PageHead title="Homepage" sub="Hero, banners, sections and announcement bar." />
      <Notice msg={msg} />
      <Banners setMsg={setMsg} />
      {hp ? (
        <>
          <section className="panel">
            <div className="panel__title"><h2>Sections &amp; titles</h2><button className="btn btn--sm" onClick={() => doSave('homepage')}>Save</button></div>
            <span className="label" style={{ display: 'block', marginBottom: 12 }}>Show on the homepage</span>
            <div className="grid-form" style={{ rowGap: 14 }}>
              {SECTIONS.map(([k, l]) => <div key={k} className="span-4"><Switch checked={hp.sections[k]} onChange={(v) => setHp((h) => ({ ...h, sections: { ...h.sections, [k]: v } }))} label={l} /></div>)}
            </div>
            <div className="grid-form" style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid var(--a-line)' }}>
              {[['categoriesTitle', 'Category section title'], ['featuredTitle', 'Featured section title'], ['bestsellersTitle', 'Best sellers title'], ['genderTitle', 'Gender section title']].map(([k, l]) => (
                <div key={k} className="field span-6"><label htmlFor={k}>{l}</label><input id={k} className="input" value={hp[k]} onChange={(e) => setHp((h) => ({ ...h, [k]: e.target.value }))} /></div>
              ))}
            </div>
            <p className="hint" style={{ margin: '16px 0 0' }}>Featured and best-seller products are chosen with the switches on each product. Category tiles are chosen with “On homepage” in Categories. If no product is featured, the homepage shows the catalogue instead.</p>
          </section>
          <section className="panel">
            <div className="panel__title"><h2>Brand story</h2><button className="btn btn--sm" onClick={() => doSave('homepage')}>Save</button></div>
            <div className="grid-form">
              <div className="span-8 stack">
                <div className="field"><label htmlFor="se">Small heading</label><input id="se" className="input" value={hp.story.eyebrow} onChange={(e) => setHp((h) => ({ ...h, story: { ...h.story, eyebrow: e.target.value } }))} /></div>
                <div className="field"><label htmlFor="st">Title</label><input id="st" className="input" value={hp.story.title} onChange={(e) => setHp((h) => ({ ...h, story: { ...h.story, title: e.target.value } }))} /></div>
                <div className="field"><label htmlFor="sb">Story</label><textarea id="sb" className="textarea" rows={7} value={hp.story.body} onChange={(e) => setHp((h) => ({ ...h, story: { ...h.story, body: e.target.value } }))} placeholder="Your genuine brand story — shown on the homepage and the About page." /></div>
              </div>
              <div className="span-4"><ImageField value={hp.story.image} onChange={(v) => setHp((h) => ({ ...h, story: { ...h.story, image: v } }))} label="Story image" aspect="4 / 5" /></div>
            </div>
          </section>
          <section className="panel">
            <div className="panel__title"><h2>Newsletter</h2><button className="btn btn--sm" onClick={() => doSave('homepage')}>Save</button></div>
            <div className="grid-form">
              <div className="field span-6"><label htmlFor="nt">Title</label><input id="nt" className="input" value={hp.newsletter.title} onChange={(e) => setHp((h) => ({ ...h, newsletter: { ...h.newsletter, title: e.target.value } }))} /></div>
              <div className="field span-6"><label htmlFor="nb">Text</label><input id="nb" className="input" value={hp.newsletter.body} onChange={(e) => setHp((h) => ({ ...h, newsletter: { ...h.newsletter, body: e.target.value } }))} /></div>
            </div>
          </section>
        </>
      ) : null}
      {an ? (
        <section className="panel">
          <div className="panel__title"><h2>Announcement bar</h2><button className="btn btn--sm" onClick={() => doSave('announcement')}>Save</button></div>
          <div className="stack">
            <Switch checked={an.enabled} onChange={(v) => patch('announcement', (a) => ({ ...a, enabled: v }))} label="Show announcement bar" />
            {an.messages.map((m, i) => (
              <div className="row" key={i}>
                <input className="input" style={{ flex: 2, minWidth: 220 }} placeholder="Message" value={m.text} onChange={(e) => patch('announcement', (a) => ({ ...a, messages: a.messages.map((x, n) => (n === i ? { ...x, text: e.target.value } : x)) }))} aria-label="Announcement text" />
                <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="Link (optional)" value={m.link} onChange={(e) => patch('announcement', (a) => ({ ...a, messages: a.messages.map((x, n) => (n === i ? { ...x, link: e.target.value } : x)) }))} aria-label="Announcement link" />
                <button className="icon-btn" onClick={() => patch('announcement', (a) => ({ ...a, messages: a.messages.filter((_, n) => n !== i) }))} aria-label="Remove message"><Trash2 size={16} /></button>
              </div>
            ))}
            {an.messages.length < 5 ? <div><button className="btn btn--ghost btn--sm" onClick={() => patch('announcement', (a) => ({ ...a, messages: [...a.messages, { text: '', link: '' }] }))}><Plus size={13} /> Add message</button></div> : null}
          </div>
        </section>
      ) : null}
    </>
  );
}
