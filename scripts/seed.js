// Seeds the initial catalogue. Safe to run repeatedly: existing categories/products are left untouched,
// so prices or details edited in the admin are never overwritten.
// Stock starts at 0 (the catalogue PDF lists no quantities) — set real stock in Admin → Inventory.
import fs from 'fs';
import path from 'path';
import { loadEnv } from './_env.js';
import { PrismaClient } from '@prisma/client';
import { photosFor } from './product-photos.js';
import { CATEGORIES, PERFUMES, PERFUME_VARIANTS, BODY_LOTIONS, LOTION_VARIANTS, BAKHOOR_BURNERS, BAKHOOR } from './catalogue-data.js';

loadEnv();
const prisma = new PrismaClient();

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const skuBase = (name) => 'HA-' + name.toUpperCase().replace(/[^A-Z0-9]+/g, '');

async function ensureCategories() {
  const ids = {};
  for (const c of CATEGORIES) {
    const existing = await prisma.category.findUnique({ where: { slug: c.slug } });
    const row = existing || (await prisma.category.create({ data: { variantType: '', ...c } }));
    if (!existing) console.log(`  + category ${c.name}`);
    ids[c.slug] = row.id;
  }
  return ids;
}

async function ensureProduct({ name, productType, categorySlugs, variants, sortOrder }, cat) {
  const slug = slugify(name);
  if (await prisma.product.findUnique({ where: { slug } })) return false;
  await prisma.product.create({
    data: {
      name,
      slug,
      productType,
      sortOrder,
      categories: { connect: categorySlugs.map((s) => ({ id: cat[s] })) },
      variants: { create: variants.map((v, i) => ({ ...v, sortOrder: i, stock: 0 })) },
    },
  });
  console.log(`  + ${name} (${variants.length} variant${variants.length > 1 ? 's' : ''})`);
  return true;
}

// Product images (public/products or public/catalog-art) for products that have no image yet.
// A product that already has images — e.g. real photos uploaded in the admin — is never touched.
async function attachIllustrations() {
  const products = await prisma.product.findMany({ where: { images: { none: {} } }, select: { id: true, slug: true, name: true, productType: true } });
  let n = 0;
  for (const p of products) {
    const photos = photosFor(p);
    if (photos.length) {
      await prisma.productImage.createMany({ data: photos.map((ph, i) => ({ productId: p.id, url: ph.url, alt: ph.alt, sortOrder: i })) });
      n++;
    } else if (fs.existsSync(path.join(process.cwd(), 'public', 'catalog-art', `${p.slug}.png`))) {
      await prisma.productImage.create({ data: { productId: p.id, url: `/catalog-art/${p.slug}.png`, alt: `${p.name} (illustration)`, sortOrder: 0 } });
      n++;
    }
  }
  if (n) console.log(`  + illustrations/photos attached to ${n} product(s)`);
}

// Starter homepage banners and category images — added ONCE (later admin edits/deletions are kept).
async function seedDefaultContentOnce() {
  const FLAG = 'defaults_seeded_v1';
  if (await prisma.setting.findUnique({ where: { key: FLAG } })) return;
  if ((await prisma.banner.count()) === 0) {
    await prisma.banner.createMany({
      data: [
        { placement: 'HERO', sortOrder: 1, eyebrow: 'HAWA AMBER', title: 'The Fragrance World', description: 'Perfumes · Attar · Body Lotion · Bakhoor', ctaText: 'Shop the collection', ctaLink: '/products', image: '/media/hero-amber-3x1.jpg', mobileImage: '/media/hero-amber-16x9.jpg' },
        { placement: 'HERO', sortOrder: 2, eyebrow: 'Oud & Bakhoor', title: 'The art of bakhoor', description: 'Bakhoor and traditional burners', ctaText: 'Shop bakhoor', ctaLink: '/products?category=bakhoor', image: '/media/hero-smoke-3x1.jpg', mobileImage: '/media/hero-smoke-16x9.jpg' },
        { placement: 'HERO', sortOrder: 3, eyebrow: 'Fragrance families', title: 'Find your signature', description: 'Fresh · Floral · Fruity · Spicy · Woody', ctaText: 'Explore perfumes', ctaLink: '/products?category=perfume', image: '/media/hero-petals-3x1.jpg', mobileImage: '/media/hero-petals-16x9.jpg' },
        { placement: 'PROMO', sortOrder: 1, eyebrow: 'Attar', title: 'Every fragrance, also as attar', description: 'Available in 6 ml and 12 ml', ctaText: 'Shop attar', ctaLink: '/products?category=attar', image: '/media/promo-golden.jpg' },
      ],
    });
    console.log('  + starter homepage banners');
  }
  const tiles = {
    fresh: '/media/tile-fresh.jpg', floral: '/media/tile-floral.jpg', fruity: '/media/tile-fruity.jpg', spicy: '/media/tile-spicy.jpg',
    woody: '/media/tile-woody.jpg', bakhoor: '/media/tile-bakhoor.jpg', 'bakhoor-burner': '/catalog-art/tile-bakhoor-burner.jpg', 'car-perfume': '/catalog-art/tile-car-perfume.jpg',
  };
  for (const [slug, image] of Object.entries(tiles)) {
    await prisma.category.updateMany({ where: { slug, image: '' }, data: { image } });
  }
  await prisma.setting.create({ data: { key: FLAG, value: { at: new Date().toISOString() } } });
}

// Two sample gift boxes so the feature can be tried straight away. Created once, only when the store has none yet
// (including deleted ones), so the admin's edits and deletes are never undone.
async function ensureSampleGiftBoxes() {
  if (await prisma.giftBox.count()) return 0;
  const pick = async (where, label) => {
    const p = await prisma.product.findFirst({
      where: { isActive: true, ...where },
      orderBy: [{ sortOrder: 'asc' }],
      include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 }, variants: { where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { price: 'desc' }] } },
    });
    if (!p || !p.variants.length) return null;
    const v = (label && p.variants.find((x) => x.label.replace(/\s+/g, '').toLowerCase() === label)) || p.variants[0];
    return { p, v };
  };
  const [a, b, c] = await Promise.all([
    pick({ productType: 'PERFUME' }, '50ml'),
    pick({ productType: 'PERFUME', sortOrder: { gt: 0 } }, '50ml'),
    pick({ productType: 'BAKHOOR' }),
  ]);
  const burner = await pick({ productType: 'BAKHOOR_BURNER' });
  const options = {
    box: [{ label: 'Classic black box', price: 0 }, { label: 'Red velvet box', price: 150 }],
    ribbon: [{ label: 'Gold ribbon', price: 50 }, { label: 'Silver ribbon', price: 50 }],
    card: { enabled: true, label: 'Gift message card', price: 30 },
  };
  const make = async (name, slug, description, rows, order) => {
    const found = rows.filter(Boolean);
    if (!found.length) return 0;
    const sum = found.reduce((t, r) => t + r.v.price, 0);
    await prisma.giftBox.create({
      data: {
        name, slug, description, options, stock: 25, isFeatured: true, sortOrder: order,
        price: Math.max(1, Math.round((sum * 0.9) / 10) * 10), compareAtPrice: sum,
        images: found[0].p.images[0] ? [{ url: found[0].p.images[0].url, alt: name }] : [],
        items: { create: found.map((r, n) => ({ productId: r.p.id, variantId: r.v.id, quantity: 1, sortOrder: n })) },
      },
    });
    return 1;
  };
  let n = 0;
  n += await make('Signature Perfume Gift Box', 'signature-perfume-gift-box', 'Two of our favourite perfumes, wrapped together and ready to give. Choose your box and ribbon, and add a handwritten-style message card.', [a, b], 1);
  n += await make('Bakhoor & Burner Gift Set', 'bakhoor-burner-gift-set', 'A bakhoor with a burner — everything needed to fill a home with warm, lasting fragrance.', [c, burner], 2);
  return n;
}

async function main() {
  console.log('Seeding HAWA AMBER catalogue…');
  const cat = await ensureCategories();
  let created = 0;
  let order = 0;

  for (const [name, ...rest] of PERFUMES) {
    const family = rest[7];
    const prices = rest.slice(0, 7);
    created += await ensureProduct({
      name, productType: 'PERFUME', sortOrder: order++, categorySlugs: ['perfume', family],
      variants: PERFUME_VARIANTS.map((v, i) => ({ label: v.label, type: v.type, sizeMl: v.sizeMl, price: prices[i], sku: `${skuBase(name)}-${v.code}` })),
    }, cat);
  }
  for (const [name, ...prices] of BODY_LOTIONS) {
    created += await ensureProduct({
      name, productType: 'BODY_LOTION', sortOrder: order++, categorySlugs: ['body-lotion'],
      variants: LOTION_VARIANTS.map((v, i) => ({ label: v.label, type: 'LOTION', sizeMl: v.sizeMl, price: prices[i], sku: `${skuBase(name)}-${v.code}` })),
    }, cat);
  }
  for (const [name, price] of BAKHOOR_BURNERS) {
    created += await ensureProduct({
      name, productType: 'BAKHOOR_BURNER', sortOrder: order++, categorySlugs: ['bakhoor-burner'],
      variants: [{ label: 'Standard', type: 'STANDARD', price, sku: skuBase(name) }],
    }, cat);
  }
  for (const [name, price] of BAKHOOR) {
    created += await ensureProduct({
      name, productType: 'BAKHOOR', sortOrder: order++, categorySlugs: ['bakhoor'],
      variants: [{ label: 'Standard', type: 'STANDARD', price, sku: skuBase(name) }],
    }, cat);
  }

  await attachIllustrations();
  await seedDefaultContentOnce();
  // Car Perfume tile: the illustration is replaced by the client's real photo — only while the tile still shows the
  // original illustration, so an image chosen in the admin is kept.
  await prisma.category.updateMany({
    where: { slug: 'car-perfume', image: '/catalog-art/tile-car-perfume.jpg' },
    data: { image: '/catalog-art/tile-car-perfume-photo.jpg' },
  });

  const boxes = await ensureSampleGiftBoxes();
  if (boxes) console.log(`Created ${boxes} sample gift box(es).`);

  const [p, v] = await Promise.all([prisma.product.count(), prisma.productVariant.count()]);
  console.log(`Done. ${created} new product(s). Database now has ${p} products and ${v} variants.`);
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
