'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Package, Tags, ClipboardList, Boxes, Gift, Home, Ticket, Users, Mail, Star, Settings, ExternalLink, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { AdminContext } from '@/components/admin/ui';

// Icon rail groups (a thin line separates them). Labels show as tooltips on desktop and beside the icon on mobile.
const GROUPS = [
  [['/admin', 'Overview', LayoutDashboard]],
  [
    ['/admin/orders', 'Orders', ClipboardList, 'pending'],
    ['/admin/customers', 'Customers', Users],
    ['/admin/coupons', 'Coupons', Ticket],
  ],
  [
    ['/admin/products', 'Products', Package],
    ['/admin/gift-boxes', 'Gift Boxes', Gift],
    ['/admin/inventory', 'Inventory', Boxes],
    ['/admin/categories', 'Categories', Tags],
  ],
  [
    ['/admin/homepage', 'Homepage', Home],
    ['/admin/messages', 'Messages', Mail, 'unread'],
    ['/admin/reviews', 'Reviews', Star, 'reviews'],
    ['/admin/settings', 'Settings', Settings],
  ],
];

export default function AdminShell({ user, counts, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const isActive = (href) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href));
  const signOut = async () => { await logout(); router.replace('/login'); };

  return (
    <AdminContext.Provider value={{ user, counts, signOut }}>
      <div className="adm">
        {open ? <div className="overlay" onClick={() => setOpen(false)} /> : null}
        <aside className={`adm__side${open ? ' is-open' : ''}`} aria-label="Admin navigation">
          <div className="adm__brand">
            <Link href="/admin" className="adm__logo" aria-label="HAWA AMBER admin — overview"><img src="/brand/hawa-amber-emblem-dark.png" alt="" width="416" height="420" /></Link>
            <img className="adm__brand-full" src="/brand/hawa-amber-name-light.png" alt="HAWA AMBER" width="1006" height="160" />
            <button className="icon-btn adm__close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
          </div>
          <nav className="adm__nav">
            {GROUPS.map((items, g) => (
              <div key={g} style={{ display: 'contents' }}>
                {g ? <span className="adm__sep" aria-hidden /> : null}
                {items.map(([href, label, Icon, countKey]) => (
                  <Link key={href} href={href} className="adm__link" aria-current={isActive(href) ? 'page' : undefined} aria-label={label}>
                    <Icon size={20} strokeWidth={1.7} />
                    <span className="adm__label">{label}</span>
                    {countKey && counts[countKey] ? <span className="badge-count">{counts[countKey]}</span> : null}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
          <div className="adm__foot">
            <Link className="adm__link" href="/" target="_blank" aria-label="View store"><ExternalLink size={20} strokeWidth={1.7} /><span className="adm__label">View store</span></Link>
            <button className="adm__link adm__signout" onClick={signOut} aria-label="Sign out"><LogOut size={20} strokeWidth={1.7} /><span className="adm__label">Sign out</span></button>
          </div>
        </aside>
        <div className="adm__main">
          <header className="adm__top">
            <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open admin menu"><Menu size={20} /></button>
            <img src="/brand/hawa-amber-name-light.png" alt="HAWA AMBER" width="1006" height="160" />
            <Link className="icon-btn adm__top-store" href="/" target="_blank" aria-label="View store"><ExternalLink size={18} /></Link>
          </header>
          <div className="adm__content">{children}</div>
        </div>
      </div>
    </AdminContext.Provider>
  );
}
