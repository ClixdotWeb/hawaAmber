import { redirect } from 'next/navigation';
import '@/styles/admin.css';
import AdminShell from '@/components/admin/AdminShell';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin', robots: { index: false, follow: false } };

// Server-side guard: the admin UI is never rendered for anyone who is not an administrator.
// Every admin API route checks the role again independently.
export default async function AdminLayout({ children }) {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/admin');
  if (user.role !== 'admin') redirect('/account');
  const [pending, unread, reviews] = await Promise.all([
    prisma.order.count({ where: { status: { in: ['PENDING', 'CONFIRMED', 'PAYMENT_REVIEW'] } } }),
    prisma.contactMessage.count({ where: { status: 'unread' } }),
    prisma.review.count({ where: { status: 'PENDING' } }),
  ]);
  return <AdminShell user={{ name: user.name, email: user.email }} counts={{ pending, unread, reviews }}>{children}</AdminShell>;
}
