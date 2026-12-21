import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const BRAIN_DIR = 'C:\\Users\\KANFAS\\.gemini\\antigravity\\brain\\8ffcb7bd-d3fb-4e13-9ebb-1d602877bbe6';
const PROD_DIR = path.join(process.cwd(), 'public', 'products');
const MEDIA_DIR = path.join(process.cwd(), 'public', 'media');

const PRODUCT_MAP = {
  // Perfumes
  'aqua_kiss': 'aqua-kiss',
  'black_cod': 'black-cod',
  'my_way': 'my-way',
  'aqua_digio': 'aqua-digio',
  'auram': 'auram',
  'blue': 'blue',
  'tempest': 'tempest',
  'gucci_flora': 'gucci-flora',
  'spice_bomb': 'spice-bomb',
  // Lotions
  'musk_sapphire_body_lotion': 'musk-sapphire-body-lotion',
  'cool_water_body_lotion': 'cool-water-body-lotion',
  'musk_tahara_body_lotion': 'musk-tahara-body-lotion',
  'purple_berry_body_lotion': 'purple-berry-body-lotion',
  'pink_berry_body_lotion': 'pink-berry-body-lotion',
  'blue_berry_body_lotion': 'blue-berry-body-lotion',
  'mad_berry_body_lotion': 'mad-berry-body-lotion',
  'white_oud_body_lotion': 'white-oud-body-lotion',
  // Burners
  'arabian_bakhoor_burner': 'arabian-bakhoor-burner',
  'cresent_bakhoor_burner': 'cresent-bakhoor-burner',
  'antique_bakhoor_burner': 'antique-bakhoor-burner',
  'wooden_oval_burner': 'wooden-oval-burner',
  'traditional_bakhoor_burner': 'traditional-bakhoor-burner',
  'rose_wood_bakhoor_burner': 'rose-wood-bakhoor-burner',
  'wooden_tower_burner': 'wooden-tower-burner',
  'palm_tree_bakhoor_burner': 'palm-tree-bakhoor-burner',
  'wooden_pillar_bakhoor_burner': 'wooden-pillar-bakhoor-burner',
  // Bakhoor
  'oud_muathar_bakhoor_stick': 'oud-muathar-bakhoor-stick',
  'badi_al_oud_bakhoor': 'badi-al-oud-bakhoor',
  'ameer_al_oud_bakhoor': 'ameer-al-oud-bakhoor',
  'shai_al_oud_bakhoor': 'shai-al-oud-bakhoor',
  'solid_oud_bakhoor': 'solid-oud-bakhoor',
};

async function sync() {
  const files = fs.readdirSync(BRAIN_DIR);
  let updatedCount = 0;

  // Handle promo banner
  const promoFile = files.find((f) => f.startsWith('promo_golden_attar') && f.endsWith('.jpg'));
  if (promoFile) {
    const src = path.join(BRAIN_DIR, promoFile);
    const dest = path.join(MEDIA_DIR, 'promo-golden.jpg');
    fs.copyFileSync(src, dest);
    console.log(`[PROMO] Copied ${promoFile} -> public/media/promo-golden.jpg`);
  }

  for (const [key, slug] of Object.entries(PRODUCT_MAP)) {
    // Find newest matching file for this key
    const matching = files
      .filter((f) => f.startsWith(key) && f.endsWith('.jpg'))
      .sort((a, b) => fs.statSync(path.join(BRAIN_DIR, b)).mtimeMs - fs.statSync(path.join(BRAIN_DIR, a)).mtimeMs);

    if (matching.length === 0) continue;

    const matchedFile = matching[0];
    const srcPath = path.join(BRAIN_DIR, matchedFile);
    const destPath = path.join(PROD_DIR, `${slug}.jpg`);

    fs.copyFileSync(srcPath, destPath);

    // Update in database
    const product = await prisma.product.findUnique({
      where: { slug },
      include: { images: true }
    });

    if (!product) {
      console.warn(`Product not found in DB: ${slug}`);
      continue;
    }

    const newUrl = `/products/${slug}.jpg`;
    // If product has no image or only old illustration, update or create
    const existing = product.images.find(img => img.url === newUrl);
    if (!existing) {
      // Remove placeholder / illustration image or set as primary
      await prisma.productImage.deleteMany({ where: { productId: product.id } });
      await prisma.productImage.create({
        data: {
          productId: product.id,
          url: newUrl,
          alt: product.name,
          sortOrder: 0
        }
      });
      console.log(`[PRODUCT] Updated ${product.name} (${slug}) -> ${newUrl}`);
      updatedCount++;
    } else {
      console.log(`[PRODUCT] Already synced: ${slug}`);
    }
  }

  console.log(`Sync completed. Total products updated: ${updatedCount}`);
}

sync().catch(console.error).finally(() => prisma.$disconnect());

