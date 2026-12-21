import { Suspense } from 'react';
import '@/styles/lux.css';
import Header from '@/components/store/Header';
import Footer from '@/components/store/Footer';
import CartDrawer from '@/components/store/CartDrawer';
import ScrollAnimations from '@/components/store/ScrollAnimations';
import AnnouncementBar from '@/components/store/AnnouncementBar';
import WhatsAppFab from '@/components/store/WhatsAppFab';
import RulesSync from '@/components/store/RulesSync';
import MobileTabBar from '@/components/store/MobileTabBar';
import SiteLoader from '@/components/store/SiteLoader';
import { storeWhatsApp } from '@/lib/whatsapp';
import { getSettings, shippingFor } from '@/lib/settings';
import { getVisibleCategories } from '@/lib/catalog';
import { prisma } from '@/lib/prisma';

// Storefront pages read live data on every request, so admin changes appear immediately.
export const dynamic = 'force-dynamic';

export default async function StoreLayout({ children }) {
  const [{ store, announcement, payments, orderRules, shipping }, categories, giftBoxCount] = await Promise.all([getSettings(['store', 'announcement', 'payments', 'orderRules', 'shipping']), getVisibleCategories(), prisma.giftBox.count({ where: { isActive: true, deletedAt: null } })]);
  const nav = categories.map(({ id, name, slug, kind, image }) => ({ id, name, slug, kind, image }));
  return (
    <div className="lux">
      <RulesSync min20ml={orderRules?.min20ml} shipping={shippingFor(shipping)} />
      <SiteLoader />
      {announcement.enabled ? <AnnouncementBar messages={announcement.messages} /> : null}
      <Suspense fallback={<div style={{ height: 'var(--header-h)' }} />}>
        <Header categories={nav} storeName={store.name} hasGiftBoxes={giftBoxCount > 0} />
      </Suspense>
      <main id="main">{children}</main>
      <Footer store={store} categories={nav} hasGiftBoxes={giftBoxCount > 0} />
      <CartDrawer cod={payments.codEnabled} />
      <WhatsAppFab number={storeWhatsApp(store)} />
      <MobileTabBar />
      <ScrollAnimations />
    </div>
  );
}
