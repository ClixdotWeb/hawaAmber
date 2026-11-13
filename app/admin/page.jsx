import Link from 'next/link';
import { Plus, ChevronRight, PackageCheck, AlertTriangle, CreditCard, Mail, Boxes, ShieldAlert, CheckCircle2, ShoppingBag } from 'lucide-react';
import { getDashboardStats } from '@/lib/stats';
import { onlinePaymentsConfigured } from '@/lib/settings';
import { isMailConfigured } from '@/lib/mailer';
import { formatINR, formatDateTime, PAYMENT_METHOD } from '@/lib/format';
import { PageHead, StatusPill, PayPill } from '@/components/admin/ui';

// Last 14 days (IST) as [{ day, revenue, orders }], oldest first.
function last14(daily, dailyOrders) {
  const out = [];
  for (let i = 13; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    out.push({ day, revenue: daily.find((x) => x.day === day)?.revenue || 0, orders: dailyOrders.find((x) => x.day === day)?.orders || 0 });
  }
  return out;
}

/** Tiny trend line (like Shopify's analytics bar). */
function Spark({ values }) {
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${28 - (v / max) * 24}`).join(' ');
  return (
    <svg className="stat__spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default async function AdminOverview() {
  const s = await getDashboardStats();
  const days = last14(s.daily, s.dailyOrders);
  const sales14 = days.reduce((a, d) => a + d.revenue, 0);
  const orders14 = days.reduce((a, d) => a + d.orders, 0);
  const maxRev = Math.max(1, ...days.map((d) => d.revenue));

  const stats = [
    { label: 'Total sales', value: formatINR(sales14), sub: `Paid · last 14 days`, spark: days.map((d) => d.revenue), href: '/admin/orders' },
    { label: 'Orders', value: orders14, sub: 'Last 14 days', spark: days.map((d) => d.orders), href: '/admin/orders' },
    { label: 'To fulfil', value: s.pendingOrders, sub: 'Pending · confirmed · processing', href: '/admin/orders' },
    { label: 'Customers', value: s.totalCustomers, sub: 'Ordered or registered', href: '/admin/customers' },
  ];

  // Shopify-style "things to do": each row says what needs doing and opens the right page.
  const todo = [
    s.pendingOrders > 0 && { Icon: PackageCheck, title: `${s.pendingOrders} order${s.pendingOrders === 1 ? '' : 's'} to fulfil`, text: 'Confirm, pack and ship.', href: '/admin/orders', tone: 'accent' },
    s.reviewOrders > 0 && { Icon: ShieldAlert, title: `${s.reviewOrders} payment${s.reviewOrders === 1 ? '' : 's'} to review`, text: 'The payment amount did not match the order.', href: '/admin/orders?status=PAYMENT_REVIEW', tone: 'red' },
    s.unreadMessages > 0 && { Icon: Mail, title: `${s.unreadMessages} unread message${s.unreadMessages === 1 ? '' : 's'}`, text: 'From the contact form.', href: '/admin/messages' },
    s.outOfStock > 0 && { Icon: Boxes, title: `${s.outOfStock} size${s.outOfStock === 1 ? ' is' : 's are'} out of stock`, text: 'Customers cannot buy a size with 0 stock.', href: '/admin/inventory?filter=out', tone: 'amber' },
    !onlinePaymentsConfigured() && { Icon: CreditCard, title: 'Online payments are off', text: 'Add Razorpay keys to accept UPI and cards. Cash on Delivery works now.', href: '/admin/settings' },
    !isMailConfigured() && { Icon: AlertTriangle, title: 'Order e-mails are off', text: 'Set up SMTP so customers get order e-mails.', href: '/admin/settings' },
  ].filter(Boolean);

  return (
    <>
      <PageHead title="Home" sub={`Here’s what’s happening with your store · ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })}`}>
        <Link className="btn btn--ghost" href="/admin/orders">View orders</Link>
        <Link className="btn" href="/admin/products/new"><Plus size={16} /> Add product</Link>
      </PageHead>

      <section className="panel panel--flush stats" aria-label="Store summary">
        {stats.map((st) => (
          <Link key={st.label} href={st.href} className="stat">
            <span className="stat__label">{st.label}</span>
            <span className="stat__value">{st.value}</span>
            {st.spark ? <Spark values={st.spark} /> : <span className="stat__spark stat__spark--none" />}
            <span className="stat__sub">{st.sub}</span>
          </Link>
        ))}
      </section>

      <div className="cols-2" style={{ marginTop: 16 }}>
        <div className="stack">
          <section className="panel">
            <div className="panel__title"><h2>Things to do</h2>{todo.length ? <span className="hint">{todo.length} item{todo.length === 1 ? '' : 's'}</span> : null}</div>
            {todo.length ? (
              <ul className="todo">
                {todo.map((t) => (
                  <li key={t.title}>
                    <Link href={t.href} className="todo__row">
                      <span className={`todo__dot${t.tone ? ` todo__dot--${t.tone}` : ''}`}><t.Icon size={16} strokeWidth={1.9} /></span>
                      <span className="todo__text"><strong>{t.title}</strong><span>{t.text}</span></span>
                      <ChevronRight size={18} className="todo__go" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty-sm"><CheckCircle2 size={26} strokeWidth={1.5} style={{ display: 'block', margin: '0 auto 8px', color: 'var(--a-ok)' }} />All caught up. Nothing needs your attention.</div>
            )}
          </section>

          <section className="panel">
            <div className="panel__title"><h2>Recent orders</h2><Link className="link" href="/admin/orders">View all <ChevronRight size={14} /></Link></div>
            {s.recentOrders.length ? (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead><tr><th>Order</th><th className="hide-sm">Date</th><th>Customer</th><th>Payment</th><th>Status</th><th className="num">Total</th></tr></thead>
                  <tbody>
                    {s.recentOrders.map((o) => (
                      <tr key={o.id}>
                        <td><Link className="rowlink" href={`/admin/orders/${o.id}`}>#{o.orderNumber}</Link></td>
                        <td className="hint hide-sm" style={{ fontSize: '0.8125rem', whiteSpace: 'nowrap' }}>{formatDateTime(o.createdAt)}</td>
                        <td>{o.customerName}<div className="hint">{PAYMENT_METHOD[o.paymentMethod]}</div></td>
                        <td><PayPill status={o.paymentStatus} /></td>
                        <td><StatusPill status={o.status} /></td>
                        <td className="num">{formatINR(o.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-sm"><ShoppingBag size={22} strokeWidth={1.5} style={{ display: 'block', margin: '0 auto 8px' }} />No orders yet. New orders appear here.</div>
            )}
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <div className="panel__title"><h2>Sales</h2><span className="hint">Paid · last 14 days</span></div>
            <div className="big-num">{formatINR(sales14)}</div>
            <div className="bars" role="img" aria-label="Daily paid sales for the last 14 days" data-empty={sales14 ? undefined : 'No paid sales in the last 14 days'}>
              {days.map((d) => <div key={d.day} className={`bars__bar${d.revenue ? ' is-on' : ''}`} title={`${shortDate(d.day)}: ${formatINR(d.revenue)}`} style={{ height: `${Math.max(3, (d.revenue / maxRev) * 100)}%` }} />)}
            </div>
            <div className="bars__axis"><span>{shortDate(days[0].day)}</span><span>Today</span></div>
            <p className="hint" style={{ margin: '12px 0 0' }}>Cash on Delivery orders count once you mark them paid. All-time paid sales: <strong style={{ color: 'var(--a-text)' }}>{formatINR(s.revenue)}</strong></p>
          </section>

          <section className="panel">
            <div className="panel__title"><h2>Top products</h2><Link className="link" href="/admin/products">Products <ChevronRight size={14} /></Link></div>
            {s.bestSellers.length ? (
              <ol className="rank">
                {s.bestSellers.map((b, i) => (
                  <li key={`${b.productId}${b.name}`}>
                    <span className="rank__n">{i + 1}</span>
                    <span className="rank__name">{b.productId ? <Link href={`/admin/products/${b.productId}`}>{b.name}</Link> : b.name}<span>{b.units} sold</span></span>
                    <span className="rank__val">{formatINR(b.sales)}</span>
                  </li>
                ))}
              </ol>
            ) : <div className="empty-sm">Your top products appear here after the first sales.</div>}
          </section>

          <section className="panel">
            <div className="panel__title"><h2>Catalogue</h2><Link className="link" href="/admin/inventory">Inventory <ChevronRight size={14} /></Link></div>
            <dl className="dl dl--split">
              <dt>Products live</dt><dd>{s.activeProducts} of {s.totalProducts}</dd>
              <dt>Sizes out of stock</dt><dd className={s.outOfStock ? 'is-warn' : ''}>{s.outOfStock}</dd>
              <dt>Delivered orders</dt><dd>{s.completedOrders}</dd>
              <dt>Cancelled orders</dt><dd>{s.cancelledOrders}</dd>
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}
