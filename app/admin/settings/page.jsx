'use client';

import { useState } from 'react';
import { PageHead, Switch, Notice } from '@/components/admin/ui';
import { useSettings } from '@/components/admin/useSettings';

function Panel({ title, onSave, children }) {
  return (
    <section className="panel">
      <div className="panel__title"><h2>{title}</h2><button className="btn btn--sm" onClick={onSave}>Save</button></div>
      {children}
    </section>
  );
}

export default function SettingsAdmin() {
  const { settings: s, integrations, error, save, patch } = useSettings();
  const [msg, setMsg] = useState(null);
  if (error) return <div className="notice notice--error">{error}</div>;
  if (!s) return <p className="muted">Loading settings…</p>;

  const doSave = async (key) => {
    setMsg(null);
    try { await save(key, s[key]); setMsg({ type: 'success', text: 'Settings saved.' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    catch (e) { setMsg({ type: 'error', text: e.message }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };
  const field = (key, k, label, props = {}) => (
    <div className={`field ${props.span || 'span-6'}`}>
      <label htmlFor={`${key}-${k}`}>{label}</label>
      {props.textarea ? (
        <textarea id={`${key}-${k}`} className="textarea" rows={props.rows || 4} value={s[key][k]} onChange={(e) => patch(key, (v) => ({ ...v, [k]: e.target.value }))} />
      ) : (
        <input id={`${key}-${k}`} className="input" value={s[key][k]} inputMode={props.numeric ? 'numeric' : undefined} placeholder={props.placeholder}
          onChange={(e) => patch(key, (v) => ({ ...v, [k]: props.numeric ? e.target.value.replace(/\D/g, '') : e.target.value }))} />
      )}
      {props.hint ? <span className="hint">{props.hint}</span> : null}
    </div>
  );
  const social = (k, label) => (
    <div className="field span-6" key={k}>
      <label htmlFor={`soc-${k}`}>{label}</label>
      <input id={`soc-${k}`} className="input" placeholder="https://" value={s.store.socials[k]} onChange={(e) => patch('store', (v) => ({ ...v, socials: { ...v.socials, [k]: e.target.value } }))} />
    </div>
  );

  return (
    <>
      <PageHead title="Store settings" sub="Business details, shipping, payments and policies. Empty fields are hidden on the storefront." />
      <Notice msg={msg} />

      <Panel title="Business details" onSave={() => doSave('store')}>
        <div className="grid-form">
          {field('store', 'name', 'Store name')}
          {field('store', 'tagline', 'Tagline')}
          {field('store', 'email', 'Contact e-mail')}
          {field('store', 'phone', 'Phone')}
          {field('store', 'whatsapp', 'WhatsApp number', { placeholder: '91XXXXXXXXXX', hint: 'With country code, digits only.' })}
          {field('store', 'hours', 'Opening hours')}
          {field('store', 'address', 'Address', { textarea: true, rows: 3, span: 'span-12' })}
          {social('instagram', 'Instagram URL')}{social('facebook', 'Facebook URL')}{social('youtube', 'YouTube URL')}{social('whatsapp', 'WhatsApp link (optional)')}
        </div>
      </Panel>

      <Panel title="Shipping" onSave={() => doSave('shipping')}>
        <div className="grid-form">
          {field('shipping', 'flatRate', 'Shipping charge (₹ per order)', { numeric: true, span: 'span-4', hint: '0 = free shipping on every order.' })}
          {field('shipping', 'freeShippingThreshold', 'Free shipping from (₹)', { numeric: true, span: 'span-4', hint: '0 = no free-shipping threshold.' })}
          {field('shipping', 'note', 'Shipping note', { span: 'span-4', placeholder: 'e.g. Delivered in 3–7 working days' })}
          {field('shipping', 'deliveryDaysMin', 'Delivery takes at least (days)', { numeric: true, span: 'span-4', hint: 'Used for the “get it by” date on product pages.' })}
          {field('shipping', 'deliveryDaysMax', 'Delivery takes at most (days)', { numeric: true, span: 'span-4', hint: '0 = don’t show a delivery date.' })}
        </div>
      </Panel>

      <Panel title="Payments" onSave={() => doSave('payments')}>
        <div className="stack">
          <Switch checked={s.payments.codEnabled} onChange={(v) => patch('payments', (p) => ({ ...p, codEnabled: v }))} label="Cash on Delivery" />
          <Switch checked={s.payments.onlineEnabled} onChange={(v) => patch('payments', (p) => ({ ...p, onlineEnabled: v }))} label="Online payment (Razorpay)" />
          <div className="hint">
            Razorpay keys: <strong>{integrations.razorpay ? 'configured' : 'not configured'}</strong> · Webhook secret: <strong>{integrations.webhook ? 'configured' : 'not configured'}</strong> · E-mail (SMTP): <strong>{integrations.email ? 'configured' : 'not configured'}</strong>.
            {!integrations.razorpay ? ' Online payment stays hidden at checkout until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set on the server.' : ''}
          </div>
        </div>
      </Panel>

      <Panel title="20 ml perfume rule" onSave={() => doSave('orderRules')}>
        <div className="grid-form">
          {field('orderRules', 'min20ml', 'Minimum pieces', { numeric: true, span: 'span-4', hint: 'A bag with only 20 ml perfumes needs this many to check out. Any other size or product in the bag lifts the rule. 0 = no minimum.' })}
        </div>
      </Panel>

      <Panel title="Offer: cheapest item free" onSave={() => doSave('offer')}>
        <div className="stack">
          <Switch checked={s.offer.enabled} onChange={(v) => patch('offer', (p) => ({ ...p, enabled: v }))} label="Offer is on" />
          <div className="grid-form">
            {field('offer', 'minItems', 'Items needed in the bag', { numeric: true, span: 'span-4', hint: '3 = three items or more. Quantities count. The price of one cheapest item is taken off, once per order.' })}
          </div>
        </div>
      </Panel>

      <Panel title="Policies" onSave={() => doSave('policies')}>
        <div className="grid-form">
          {field('policies', 'shipping', 'Shipping information', { textarea: true, rows: 6, span: 'span-12' })}
          {field('policies', 'returns', 'Returns & refund policy', { textarea: true, rows: 6, span: 'span-12' })}
          {field('policies', 'privacy', 'Privacy policy', { textarea: true, rows: 6, span: 'span-12' })}
          {field('policies', 'terms', 'Terms & conditions', { textarea: true, rows: 6, span: 'span-12' })}
        </div>
      </Panel>

      <Panel title="Search engine (SEO)" onSave={() => doSave('seo')}>
        <div className="grid-form">
          {field('seo', 'title', 'Site title', { span: 'span-12' })}
          {field('seo', 'description', 'Site description', { textarea: true, rows: 2, span: 'span-12' })}
        </div>
      </Panel>
    </>
  );
}
