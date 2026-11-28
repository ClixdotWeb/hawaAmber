'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { api } from '@/lib/api-client';

function InstagramIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function FacebookIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

function YoutubeIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
      <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="#f6efe6" />
    </svg>
  );
}

function WhatsAppIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.888 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

export default function Footer({ store, categories = [] }) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle');

  const onSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('loading');
    try {
      await api('/api/newsletter', { method: 'POST', body: { email } });
      setStatus('done');
      setEmail('');
    } catch {
      setStatus('error');
    }
  };

  const phone = store?.phone || store?.whatsapp || '+91 98460 00000';
  // main lines first, then anything else added in the admin
  const ORDER = ['perfume', 'attar', 'body-lotion', 'bakhoor', 'bakhoor-burner', 'car-perfume', 'gift', 'combo'];
  const rank = (c) => (ORDER.includes(c.slug) ? ORDER.indexOf(c.slug) : ORDER.length + (c.sortOrder || 0));
  const shopCats = (categories || []).filter((c) => c.kind !== 'family').sort((a, b) => rank(a) - rank(b)).slice(0, 10);

  return (
    <footer className="footer ftr">
      <div className="container">
        <div className="ftr__grid">
          {/* 1. Emblem on the far left */}
          <div className="ftr__col ftr__col--brand">
            <Link href="/" aria-label={`${store?.name || 'HAWA AMBER'} — home`} className="ftr__emblem-link">
              <img
                src="/brand/hawa-amber-emblem-dark.png"
                alt={store?.name || 'HAWA AMBER'}
                className="ftr__emblem"
                width="64"
                height="64"
              />
            </Link>
          </div>

          {/* 2. Shop column */}
          <div className="ftr__col">
            <div className="ftr__title">SHOP</div>
            <ul className="ftr__list">
              <li><Link href="/products">All Products</Link></li>
              {shopCats.map((c) => (
                <li key={c.id}>
                  <Link href={`/products?category=${c.slug}`}>{c.name}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Explore column */}
          <div className="ftr__col">
            <div className="ftr__title">EXPLORE</div>
            <ul className="ftr__list">
              <li><Link href="/">Home</Link></li>
              <li><Link href="/about">Our Story</Link></li>
              <li><Link href="/products?sort=bestsellers">Best Sellers</Link></li>
              <li><Link href="/track">Track Order</Link></li>
              <li><Link href="/contact">Contact</Link></li>
            </ul>
          </div>

          {/* 4. Connect column */}
          <div className="ftr__col">
            <div className="ftr__title">CONNECT</div>
            {phone ? (
              <div className="ftr__phone">
                <a href={`tel:${phone.replace(/\D/g, '')}`}>{phone}</a>
              </div>
            ) : null}
            <div className="ftr__socials">
              <a
                href={store?.socials?.instagram || 'https://instagram.com'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="ftr__soc-btn"
              >
                <InstagramIcon size={14} />
              </a>
              <a
                href={store?.socials?.facebook || 'https://facebook.com'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="ftr__soc-btn"
              >
                <FacebookIcon size={14} />
              </a>
              <a
                href={store?.socials?.whatsapp ? `https://wa.me/${store.socials.whatsapp.replace(/\D/g, '')}` : 'https://wa.me'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="ftr__soc-btn"
              >
                <WhatsAppIcon size={14} />
              </a>
              <a
                href={store?.socials?.youtube || 'https://youtube.com'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="ftr__soc-btn"
              >
                <YoutubeIcon size={14} />
              </a>
            </div>
          </div>

          {/* 5. Right side: Newsletter pill input + Giant HAWA AMBER Wordmark */}
          <div className="ftr__col ftr__col--right">
            <div className="ftr__newsletter">
              <div className="ftr__nl-title">JOIN OUR CIRCLE</div>
              <form className="ftr__nl-form" onSubmit={onSubscribe}>
                <label htmlFor="ftr-email" className="sr-only">Enter your email</label>
                <input
                  id="ftr-email"
                  type="email"
                  required
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
                <button type="submit" aria-label="Subscribe" disabled={status === 'loading'}>
                  <ArrowRight size={16} />
                </button>
              </form>
              {status === 'done' ? <p className="ftr__nl-msg">Thank you for subscribing!</p> : null}
            </div>

            {/* Giant HAWA AMBER Wordmark */}
            <div className="ftr__giant-wordmark" aria-hidden>
              <span>HAWA</span>
              <span>AMBER</span>
            </div>
          </div>
        </div>

        {/* Bottom row */}
        <div className="ftr__bottom">
          <div className="ftr__bottom-links">
            <span>Made with passion</span>
            <span className="ftr__dot">·</span>
            <span>© {new Date().getFullYear()} {store?.name || 'HAWA AMBER'}</span>
            <span className="ftr__dot">·</span>
            <span className="ftr__credit">Powered by <a href="https://clixdot.com" target="_blank" rel="noopener noreferrer">Clixdot</a></span>
            <span className="ftr__dot">·</span>
            <Link href="/policies/terms">Terms</Link>
            <span className="ftr__dot">·</span>
            <Link href="/policies/privacy">Privacy</Link>
            <span className="ftr__dot">·</span>
            <Link href="/policies/shipping">Shipping &amp; Returns</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
