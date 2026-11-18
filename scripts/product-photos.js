// Real product photos supplied by the client (public/assets) → optimised JPGs in public/products,
// matched to products by type / size. Run:  node ./scripts/product-photos.js
//
// Photos are per packaging, not per fragrance: every perfume uses the same bottles, every lotion the same vials.
// Each image's alt ends with " — <variant label>" so the product page can show the photo of the selected size.
// Products whose images were uploaded through the admin (/api/images/...) are never touched.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PERFUMES, BODY_LOTIONS } from './catalogue-data.js';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'public', 'assets');
const OUT = path.join(ROOT, 'public', 'products');

// source file in public/assets → published file in public/products
// Not used on purpose: "30ml.png" (bottle reads "Hewa amber" — brand misspelt), "50ml2.png" (different scene
// from the rest of the set), "Antique bhakoor burner.png" (gold version; the antique burner is the bronze one).
export const PHOTO_FILES = {
  '100ml.png': 'perfume-100ml.jpg',
  '50ml.png': 'perfume-50ml.jpg',
  '20 ml.png': 'perfume-20ml.jpg',
  'Car perfume 12 ml.png': 'car-perfume-12ml-yellow.jpg',
  'Car perfume 12 ml (2).png': 'car-perfume-12ml-purple.jpg',
  'Car perfume 12 ml (3).png': 'car-perfume-12ml-black.jpg',
  '12ml attar.png': 'attar-12ml.jpg',
  '6ml attar.png': 'attar-6ml.jpg',
  'Body lotion 12 ml.png': 'body-lotion-12ml.jpg',
  'Body lotion 6ml.png': 'body-lotion-6ml.jpg',
  'Bakhoor 25gm.png': 'bakhoor-25g.jpg',
  'Arabian bhakoor.png': 'burner-arabian.jpg',
  'Cresent bhakoor burner.png': 'burner-cresent.jpg',
  'Antique bhakoor burner (2).png': 'burner-antique.jpg',
  'Wooden ovel burner.png': 'burner-wooden-oval.jpg',
  'Rose wood bhakoor burner.png': 'burner-rose-wood.jpg',
  'Wooden tower burner.png': 'burner-wooden-tower.jpg',
  'Palm tree bakhoor burner.png': 'burner-palm-tree.jpg',
};

const BY_TYPE = {
  PERFUME: [['perfume-100ml.jpg', '100 ml'], ['perfume-50ml.jpg', '50 ml'], ['perfume-20ml.jpg', '20 ml'], ['attar-12ml.jpg', '12 ml Attar'], ['attar-6ml.jpg', '6 ml Attar']],
  BODY_LOTION: [['body-lotion-12ml.jpg', '12 ml'], ['body-lotion-6ml.jpg', '6 ml']],
};
// Car perfume: three hanging-bottle colours, one per perfume (by catalogue position). Always last in the gallery,
// so a bottle photo still leads the card.
const CAR_PERFUME = ['car-perfume-12ml-yellow.jpg', 'car-perfume-12ml-purple.jpg', 'car-perfume-12ml-black.jpg'];
const BY_SLUG = {
  'badi-al-oud-bakhoor': 'bakhoor-25g.jpg',
  'ameer-al-oud-bakhoor': 'bakhoor-25g.jpg',
  'shai-al-oud-bakhoor': 'bakhoor-25g.jpg',
  'solid-oud-bakhoor': 'bakhoor-25g.jpg',
  'arabian-bakhoor-burner': 'burner-arabian.jpg',
  'cresent-bakhoor-burner': 'burner-cresent.jpg',
  'antique-bakhoor-burner': 'burner-antique.jpg',
  'wooden-oval-burner': 'burner-wooden-oval.jpg',
  'rose-wood-bakhoor-burner': 'burner-rose-wood.jpg',
  'wooden-tower-burner': 'burner-wooden-tower.jpg',
  'palm-tree-bakhoor-burner': 'burner-palm-tree.jpg',
};

// Every perfume / lotion shares the same bottle photos, so the shop grid would show one identical photo per card.
// Each product leads with a different bottle instead (rotating by its position in the catalogue), so neighbouring
// cards differ. The product page opens on the size that matches the lead photo.
const ORDER = { PERFUME: PERFUMES.map((r) => r[0]), BODY_LOTION: BODY_LOTIONS.map((r) => r[0]) };
// Shifted by one each row of 4 (the desktop grid), so the card below also differs (lotions: a checkerboard).
const positionOf = (type, name) => {
  const i = Math.max(0, ORDER[type]?.indexOf(String(name).toUpperCase()) ?? 0);
  return i + Math.floor(i / 4);
};
const rotate = (arr, n) => arr.map((_, i) => arr[(i + n) % arr.length]);

const exists = (file) => fs.existsSync(path.join(OUT, file));

/** Photos for a product, in gallery order: [{ url, alt }]. Empty when there is no matching photo. */
export function photosFor({ productType, slug, name }) {
  let list = BY_TYPE[productType]
    ? rotate(BY_TYPE[productType], positionOf(productType, name)).map(([file, label]) => ({ file, alt: `${name} — ${label}` }))
    : BY_SLUG[slug] ? [{ file: BY_SLUG[slug], alt: name }] : [];
  if (productType === 'PERFUME') {
    const i = Math.max(0, ORDER.PERFUME.indexOf(String(name).toUpperCase()));
    list = [...list, { file: CAR_PERFUME[i % CAR_PERFUME.length], alt: `${name} — 12 ml Car Perfume` }];
  }
  return list.filter((x) => exists(x.file)).map((x) => ({ url: `/products/${x.file}`, alt: x.alt }));
}

async function buildFiles() {
  const sharp = (await import('sharp')).default;
  let n = 0;
  for (const [src, out] of Object.entries(PHOTO_FILES)) {
    const from = path.join(SRC, src);
    if (!fs.existsSync(from)) { console.warn(`  ! missing public/assets/${src}`); continue; }
    await sharp(from).resize({ width: 1200, withoutEnlargement: true }).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(OUT, out));
    n++;
  }
  console.log(`  ${n} photo(s) written to public/products`);
}

async function applyToDb() {
  const { loadEnv } = await import('./_env.js');
  loadEnv();
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  try {
    const products = await prisma.product.findMany({ select: { id: true, slug: true, name: true, productType: true, images: { select: { url: true } } } });
    let updated = 0;
    for (const p of products) {
      const photos = photosFor(p);
      if (!photos.length) { console.log(`  - ${p.name}: no matching photo, left as is`); continue; }
      if (p.images.some((i) => i.url.startsWith('/api/images/') || i.url.startsWith('https://res.cloudinary.com/'))) { console.log(`  - ${p.name}: has admin uploads, left as is`); continue; }
      await prisma.$transaction([
        prisma.productImage.deleteMany({ where: { productId: p.id } }),
        prisma.productImage.createMany({ data: photos.map((ph, i) => ({ productId: p.id, url: ph.url, alt: ph.alt, sortOrder: i })) }),
      ]);
      updated++;
    }
    console.log(`  ${updated} product(s) updated`);
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log('Product photos…');
  buildFiles().then(applyToDb).catch((e) => { console.error(e); process.exitCode = 1; });
}
