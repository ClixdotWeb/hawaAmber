import localFont from 'next/font/local';
import '../styles/globals.css';
import Providers from '@/components/Providers';
import { getSetting } from '@/lib/settings';

// Fonts are self-hosted from app/fonts (Google Fonts' variable woff2 files, latin subset), so builds never depend on
// fetching fonts.googleapis.com — that fetch failed on Vercel ("An error occurred in next/font").
const display = localFont({
  src: [
    { path: './fonts/inter-tight.woff2', weight: '100 900', style: 'normal' },
    { path: './fonts/inter-tight-italic.woff2', weight: '100 900', style: 'italic' },
  ],
  variable: '--font-display', display: 'swap',
});
const text = localFont({ src: './fonts/inter.woff2', weight: '100 900', variable: '--font-text', display: 'swap' });
// storefront theme: elegant serif display + light clean sans (admin keeps Inter)
const luxSerif = localFont({ src: './fonts/cormorant-garamond.woff2', weight: '300 700', variable: '--font-lux-serif', display: 'swap' });
const luxSans = localFont({ src: './fonts/jost.woff2', weight: '100 900', variable: '--font-lux-sans', display: 'swap' });
const luxDisplay = localFont({ src: './fonts/italiana.woff2', weight: '400', variable: '--font-lux-display', display: 'swap' });
const luxDidone = localFont({ src: './fonts/bodoni-moda.woff2', weight: '400 900', variable: '--font-lux-didone', display: 'swap' });

export const viewport = { themeColor: '#f3eee8', width: 'device-width', initialScale: 1 };

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export async function generateMetadata() {
  let seo = { title: 'HAWA AMBER | The Fragrance World', description: '' };
  try {
    // Static pages (e.g. 404) are prerendered at build time, where Vercel may not expose DATABASE_URL — skip the query then.
    if (process.env.DATABASE_URL) seo = await getSetting('seo');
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
