import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const pages = ['', '/products', '/gift-boxes', '/about', '/contact', '/track', '/policies/shipping', '/policies/returns', '/policies/privacy', '/policies/terms']
    .map((p) => ({ url: `${base}${p}`, changeFrequency: p === '' || p === '/products' ? 'daily' : 'monthly', priority: p === '' ? 1 : 0.6 }));
  try {
    const [products, categories, giftBoxes] = await Promise.all([
      prisma.product.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
      prisma.category.findMany({ where: { isVisible: true }, select: { slug: true, updatedAt: true } }),
      prisma.giftBox.findMany({ where: { isActive: true, deletedAt: null }, select: { slug: true, updatedAt: true } }),
    ]);
    return [
      ...pages,
      ...categories.map((c) => ({ url: `${base}/products?category=${c.slug}`, lastModified: c.updatedAt, changeFrequency: 'weekly', priority: 0.7 })),
      ...giftBoxes.map((g) => ({ url: `${base}/gift-boxes/${g.slug}`, lastModified: g.updatedAt, changeFrequency: 'weekly', priority: 0.7 })),
      ...products.map((p) => ({ url: `${base}/product/${p.slug}`, lastModified: p.updatedAt, changeFrequency: 'weekly', priority: 0.8 })),
    ];
  } catch {
    return pages;
  }
}
