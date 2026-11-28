import { getSetting } from '@/lib/settings';
import ContactForm from './ContactForm';

export const metadata = { title: 'Contact', alternates: { canonical: '/contact' } };

export default async function ContactPage() {
  const store = await getSetting('store');
  const wa = store.whatsapp ? `https://wa.me/${store.whatsapp.replace(/\D/g, '')}` : '';
  return (
    <div className="container" style={{ paddingBottom: 'clamp(56px,8vw,112px)' }}>
      <header className="page-head"><span className="eyebrow">We are here to help</span><h1>Contact us</h1></header>
      <div className="form-grid form-grid--2" style={{ gap: 'clamp(24px,5vw,72px)', alignItems: 'start' }}>
        <div className="stack">
          {store.address ? <div><div className="label">Visit</div><p className="prose mb-0">{store.address}</p></div> : null}
          {store.phone ? <div><div className="label">Call</div><a className="serif" style={{ fontSize: '1.5rem' }} href={`tel:${store.phone.replace(/\s/g, '')}`}>{store.phone}</a></div> : null}
          {store.email ? <div><div className="label">E-mail</div><a className="serif" style={{ fontSize: '1.5rem' }} href={`mailto:${store.email}`}>{store.email}</a></div> : null}
          {wa ? <div><div className="label">WhatsApp</div><a className="link" href={wa} target="_blank" rel="noopener noreferrer">Chat with us</a></div> : null}
          {store.hours ? <div><div className="label">Hours</div><p className="mb-0">{store.hours}</p></div> : null}
          {!store.address && !store.phone && !store.email ? <p className="muted">Send us a message using the form and we will reply by e-mail.</p> : null}
        </div>
        <ContactForm />
      </div>
    </div>
  );
}
