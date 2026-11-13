import { Suspense } from 'react';
import '@/styles/lux.css';
import Header from '@/components/store/Header';
import Footer from '@/components/store/Footer';
import CartDrawer from '@/components/store/CartDrawer';
import ScrollAnimations from '@/components/store/ScrollAnimations';
import AnnouncementBar from '@/components/store/AnnouncementBar';
import { getSettings } from '@/lib/settings';
import { getVisibleCategories } from '@/lib/catalog';

// Storefront pages read live data on every request, so admin changes appear immediately.
export const dynamic = 'force-dynamic';

export default async function StoreLayout({ children }) {
  const [{ store, announcement }, categories] = await Promise.all([getSettings(['store', 'announcement']), getVisibleCategories()]);
  const nav = categories.map(({ id, name, slug, kind, image }) => ({ id, name, slug, kind, image }));
  return (
    <div className="lux">
      {announcement.enabled ? <AnnouncementBar messages={announcement.messages} /> : null}
      <Suspense fallback={<div style={{ height: 'var(--header-h)' }} />}>
        <Header categories={nav} storeName={store.name} />
      </Suspense>
      <main id="main">{children}</main>
      <Footer store={store} categories={nav} />
      <CartDrawer />
      <ScrollAnimations />
    </div>
  );
}
