import { Inter, Inter_Tight, Cormorant_Garamond, Jost, Italiana, Bodoni_Moda } from 'next/font/google';
import '../styles/globals.css';
import Providers from '@/components/Providers';
import { getSetting } from '@/lib/settings';

const display = Inter_Tight({ subsets: ['latin'], weight: ['500', '600', '700'], style: ['normal', 'italic'], variable: '--font-display', display: 'swap' });
const text = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-text', display: 'swap' });
// storefront theme: elegant serif display + light clean sans (admin keeps Inter)
const luxSerif = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-lux-serif', display: 'swap' });
const luxSans = Jost({ subsets: ['latin'], weight: ['300', '400', '500'], variable: '--font-lux-sans', display: 'swap' });
const luxDisplay = Italiana({ subsets: ['latin'], weight: ['400'], variable: '--font-lux-display', display: 'swap' });
const luxDidone = Bodoni_Moda({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-lux-didone', display: 'swap' });

export const viewport = { themeColor: '#f3eee8', width: 'device-width', initialScale: 1 };

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export async function generateMetadata() {
  let seo = { title: 'HAWA AMBER | The Fragrance World', description: '' };
  try {
    seo = await getSetting('seo');
  } catch {
    /* database unavailable during build — fall back to defaults */
  }
  return {
    metadataBase: new URL(siteUrl),
    title: { default: seo.title, template: '%s | HAWA AMBER' },
    description: seo.description,
    applicationName: 'HAWA AMBER',
    openGraph: { type: 'website', siteName: 'HAWA AMBER', title: seo.title, description: seo.description, images: [{ url: '/brand/hawa-amber-logo-original.png', width: 1080, height: 1080 }] },
    twitter: { card: 'summary', title: seo.title, description: seo.description },
  };
}

export default function RootLayout({ children }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${text.variable} ${luxSerif.variable} ${luxSans.variable} ${luxDisplay.variable} ${luxDidone.variable}`}>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
