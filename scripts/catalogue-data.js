// Initial HAWA AMBER catalogue — transcribed from HAWA_AMBER_MENU_PRINT.pdf. Prices in INR.
// Only used by the seed script; the storefront always reads from the database.

export const CATEGORIES = [
  // sortOrder follows the homepage "Shop by Category" order in the brief
  // fragrance families ("Explore Perfume")
  { name: 'Fresh', slug: 'fresh', kind: 'family', sortOrder: 1, showOnHome: true },
  { name: 'Floral', slug: 'floral', kind: 'family', sortOrder: 2, showOnHome: true },
  { name: 'Fruity', slug: 'fruity', kind: 'family', sortOrder: 3, showOnHome: true },
  { name: 'Spicy', slug: 'spicy', kind: 'family', sortOrder: 4, showOnHome: true },
  { name: 'Woody', slug: 'woody', kind: 'family', sortOrder: 5, showOnHome: true },
  // product lines
  { name: 'Bakhoor', slug: 'bakhoor', kind: 'type', sortOrder: 6, showOnHome: true },
  { name: 'Bakhoor Burner', slug: 'bakhoor-burner', kind: 'type', sortOrder: 7, showOnHome: true },
  // added at the client's request (2026-11-18); products are added in the admin (no prices in the catalogue PDF)
  { name: 'Gift', slug: 'gift', kind: 'type', sortOrder: 9, showOnHome: true, image: '/media/tile-gift.jpg' },
  { name: 'Combo', slug: 'combo', kind: 'type', sortOrder: 10, showOnHome: true, image: '/media/tile-combo.jpg' },
  { name: 'Perfumes', slug: 'perfume', kind: 'type', sortOrder: 20, showOnHome: false },
  { name: 'Body Lotion', slug: 'body-lotion', kind: 'type', sortOrder: 21, showOnHome: false },
  // formats — list products that have a variant of this type
  { name: 'Car Perfume', slug: 'car-perfume', kind: 'format', variantType: 'CAR_PERFUME', sortOrder: 8, showOnHome: true },
  { name: 'Attar', slug: 'attar', kind: 'format', variantType: 'ATTAR', sortOrder: 22, showOnHome: false },
];

// columns: 100 ml, 50 ml, 30 ml, 20 ml, 12 ml Attar, 6 ml Attar, 12 ml Car Perfume, family
export const PERFUMES = [
  ['AQUA KISS', 1499, 799, 499, 349, 340, 180, 340, 'fresh'],
  ['BLACK COD', 1799, 949, 599, 429, 560, 290, 560, 'woody'],
  ['MY WAY', 1799, 949, 599, 429, 560, 290, 560, 'fruity'],
  ['AQUA DIGIO', 1499, 799, 499, 349, 340, 180, 340, 'fresh'],
  ['AURAM', 2499, 1299, 799, 549, 790, 410, 790, 'fruity'],
  ['BLUE', 1799, 949, 599, 429, 560, 290, 560, 'fresh'],
  ['TEMPEST', 2499, 1299, 799, 549, 790, 410, 790, 'woody'],
  ['GUCCI FLORA', 1499, 799, 499, 349, 340, 180, 340, 'floral'],
  ['SPICE BOMB', 1799, 949, 599, 429, 560, 290, 560, 'spicy'],
];

export const PERFUME_VARIANTS = [
  { label: '100 ml', type: 'SPRAY', sizeMl: 100, code: '100' },
  { label: '50 ml', type: 'SPRAY', sizeMl: 50, code: '50' },
  { label: '30 ml', type: 'SPRAY', sizeMl: 30, code: '30' },
  { label: '20 ml', type: 'SPRAY', sizeMl: 20, code: '20' },
  { label: '12 ml Attar', type: 'ATTAR', sizeMl: 12, code: 'AT12' },
  { label: '6 ml Attar', type: 'ATTAR', sizeMl: 6, code: 'AT6' },
  { label: '12 ml Car Perfume', type: 'CAR_PERFUME', sizeMl: 12, code: 'CAR12' },
];

// columns: 12 ml, 6 ml, 3 ml
export const BODY_LOTIONS = [
  ['MUSK SAPPHIRE BODY LOTION', 650, 330, 170],
  ['COOL WATER BODY LOTION', 580, 300, 160],
  ['MUSK TAHARA BODY LOTION', 480, 250, 130],
  ['PURPLE BERRY BODY LOTION', 380, 200, 110],
  ['PINK BERRY BODY LOTION', 380, 200, 110],
  ['BLUE BERRY BODY LOTION', 380, 200, 110],
  ['MAD BERRY BODY LOTION', 380, 200, 110],
  ['WHITE OUD BODY LOTION', 580, 300, 160],
];

export const LOTION_VARIANTS = [
  { label: '12 ml', sizeMl: 12, code: '12' },
  { label: '6 ml', sizeMl: 6, code: '6' },
  { label: '3 ml', sizeMl: 3, code: '3' },
];

export const BAKHOOR_BURNERS = [
  ['ARABIAN BAKHOOR BURNER', 1850],
  ['CRESENT BAKHOOR BURNER', 1250],
  ['ANTIQUE BAKHOOR BURNER', 850],
  ['WOODEN OVAL BURNER', 480],
  ['TRADITIONAL BAKHOOR BURNER', 1450],
  ['ROSE WOOD BAKHOOR BURNER', 1650],
  ['WOODEN TOWER BURNER', 550],
  ['PALM TREE BAKHOOR BURNER', 1450],
  ['WOODEN PILLAR BAKHOOR BURNER', 950],
];

export const BAKHOOR = [
  ['OUD MUATHAR BAKHOOR STICK', 500],
  ['BADI AL OUD BAKHOOR', 350],
  ['AMEER AL OUD BAKHOOR', 380],
  ['SHAI AL OUD BAKHOOR', 390],
  ['SOLID OUD BAKHOOR', 350],
];
