// Bulk perfume import from a spreadsheet (CSV): one row per fragrance, one price column per size.
// New fragrances are created; existing ones (same name) get their prices updated and missing sizes added.
// Nothing is ever deleted, and stock of sizes that already exist is left alone.
import { prisma } from './prisma';
import { ApiError } from './http';
import { assignSkus, parseProductBody, refreshStorefront, withTypeCategory } from './admin';
import { GENDERS } from './format';
import { slugify } from './validate';

export const MAX_ROWS = 1000;

// spreadsheet columns → size labels used in the store (column names are matched without spaces or case)
export const SIZE_COLUMNS = [
  ['100 ml', ['100ml', '100']],
  ['50 ml', ['50ml', '50']],
  ['30 ml', ['30ml', '30']],
  ['20 ml', ['20ml', '20']],
  ['12 ml Attar', ['12mlattar', 'attar12ml', 'attar12']],
  ['6 ml Attar', ['6mlattar', 'attar6ml', 'attar6']],
  ['12 ml Car Perfume', ['12mlcarperfume', 'carperfume12ml', 'carperfume', 'car12ml', 'car']],
];
const OTHER_COLUMNS = {
  name: ['name', 'productname', 'product', 'fragrance', 'perfume'],
  family: ['family', 'fragrancefamily', 'category', 'scent', 'scenttype'],
  gender: ['gender', 'for'],
  stock: ['stock', 'qty', 'quantity'],
  description: ['description', 'notes', 'details'],
};
export const TEMPLATE_HEADER = ['Name', 'Family', 'Gender', ...SIZE_COLUMNS.map(([label]) => label), 'Stock', 'Description'];

// store photos per size, the same ones the original catalogue uses (alt " — <size>" ties a photo to its size)
const PHOTOS = {
  '100 ml': '/products/perfume-100ml.jpg',
  '50 ml': '/products/perfume-50ml.jpg',
  '20 ml': '/products/perfume-20ml.jpg',
  '12 ml Attar': '/products/attar-12ml.jpg',
  '6 ml Attar': '/products/attar-6ml.jpg',
};
const CAR_PHOTOS = ['/products/car-perfume-12ml-yellow.jpg', '/products/car-perfume-12ml-purple.jpg', '/products/car-perfume-12ml-black.jpg'];
const GENDER_WORDS = { him: 'him', men: 'him', man: 'him', male: 'him', her: 'her', women: 'her', woman: 'her', female: 'her', unisex: 'unisex', both: 'unisex', all: 'unisex' };

const key = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** CSV / tab / semicolon separated text → rows of cells. Quoted cells may hold commas, quotes ("") and line breaks. */
export function parseTable(text) {
  const src = String(text || '').replace(/^﻿/, '');
  const first = src.split(/\r?\n/, 1)[0] || '';
  const count = (ch) => first.split(ch).length - 1;
  const sep = count('\t') > 0 ? '\t' : count(';') > count(',') ? ';' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c));
}

const money = (s) => {
  const digits = String(s || '').replace(/\.\d{1,2}$/, '').replace(/[^0-9]/g, '');
  const n = digits ? Number(digits) : 0;
  return Number.isSafeInteger(n) && n > 0 && n <= 10_000_000 ? n : 0;
};

/** Reads the sheet and works out, row by row, what an import would do. Writes nothing. */
export async function planImport(text) {
  const table = parseTable(text);
  if (table.length < 2) throw new ApiError('The file has no rows. Keep the heading row and add one fragrance per row.', 400);
  if (table.length - 1 > MAX_ROWS) throw new ApiError(`Up to ${MAX_ROWS} rows at a time, please split the file.`, 400);

  const head = table[0].map(key);
  const col = (aliases) => head.findIndex((h) => aliases.includes(h));
  const cols = Object.fromEntries(Object.entries(OTHER_COLUMNS).map(([k, a]) => [k, col(a)]));
  const sizeCols = SIZE_COLUMNS.map(([label, aliases]) => [label, col(aliases)]).filter(([, i]) => i >= 0);
  if (cols.name < 0) throw new ApiError('Add a "Name" column (the fragrance name).', 400);
  if (!sizeCols.length) throw new ApiError(`Add at least one price column: ${SIZE_COLUMNS.map(([l]) => l).join(', ')}.`, 400);

  const families = await prisma.category.findMany({ where: { kind: 'family' }, select: { id: true, name: true, slug: true } });
  const existing = await prisma.product.findMany({ select: { id: true, slug: true, name: true, productType: true, variants: { select: { id: true, label: true, price: true } }, categories: { select: { id: true } } } });
  const bySlug = new Map(existing.map((p) => [p.slug, p]));
  const seen = new Set();

  const rows = table.slice(1).map((cells, i) => {
    const get = (c) => (c >= 0 ? cells[c] || '' : '');
    const line = i + 2;
    const name = get(cols.name).replace(/\s+/g, ' ').slice(0, 120);
    const sizes = sizeCols.map(([label, c]) => ({ label, price: money(get(c)) })).filter((x) => x.price);
    const out = { line, name, sizes, action: 'new', notes: [] };
    if (name.length < 2) return { ...out, action: 'skip', notes: ['No name'] };
    const slug = slugify(name);
    if (!slug) return { ...out, action: 'skip', notes: ['Write the name in English letters'] };
    if (seen.has(slug)) return { ...out, action: 'skip', notes: ['Same name appears again higher up'] };
    seen.add(slug);
    if (!sizes.length) return { ...out, action: 'skip', notes: ['No price in any size column'] };

    const famText = key(get(cols.family));
    const family = famText ? families.find((f) => key(f.name) === famText || key(f.slug) === famText) : null;
    if (famText && !family) out.notes.push(`Family "${get(cols.family)}" not found, left empty`);
    const gender = GENDER_WORDS[key(get(cols.gender))] || '';
    if (get(cols.gender) && !gender) out.notes.push(`Gender "${get(cols.gender)}" not understood, left empty`);
    const stockText = get(cols.stock);
    const stock = stockText ? Math.min(1_000_000, Number(stockText.replace(/[^0-9]/g, '')) || 0) : 0;
    Object.assign(out, { slug, familyId: family?.id || '', familyName: family?.name || '', gender: GENDERS[gender] ? gender : '', stock, description: get(cols.description).slice(0, 5000) });

    const found = bySlug.get(slug);
    if (found) {
      if (found.productType !== 'PERFUME') return { ...out, action: 'skip', notes: [`"${found.name}" already exists as another product type`] };
      out.action = 'update';
      out.productId = found.id;
      out.sizes = sizes.map((x) => {
        const v = found.variants.find((y) => y.label.toLowerCase() === x.label.toLowerCase());
        return v ? { ...x, variantId: v.id, change: v.price === x.price ? 'same' : `₹${v.price} → ₹${x.price}` } : { ...x, change: 'new size' };
      });
      if (found.categories.some((c) => c.id === out.familyId)) out.familyId = ''; // already in that family
      if (out.sizes.every((x) => x.change === 'same') && !out.familyId) out.action = 'same';
    }
    return out;
  });
  const count = (a) => rows.filter((r) => r.action === a).length;
  return { rows, summary: { total: rows.length, new: count('new'), update: count('update'), same: count('same'), skip: count('skip') } };
}

/** Runs the plan: one transaction per fragrance, so one bad row never undoes the others. */
export async function runImport(text, actor) {
  const plan = await planImport(text);
  const done = { created: 0, updated: 0, failed: [] };
  const work = plan.rows.filter((r) => r.action === 'new' || r.action === 'update');
  for (const [n, r] of work.entries()) {
    try {
      if (r.action === 'new') {
        const parsed = parseProductBody({
          name: r.name, slug: r.slug, productType: 'PERFUME', gender: r.gender, description: r.description,
          categoryIds: r.familyId ? [r.familyId] : [],
          variants: r.sizes.map((x) => ({ label: x.label, price: x.price, stock: r.stock })),
        });
        await assignSkus(parsed.variants);
        const categoryIds = await withTypeCategory(parsed.categoryIds, 'PERFUME');
        // store photos for the sizes it has, led by a different bottle on each row so the shop grid does not repeat
        const bottle = (x) => ({ url: PHOTOS[x.label], alt: `${r.name} — ${x.label}` });
        // spray bottles lead (rotated per row), then the attar bottles, then the car perfume
        const sprays = r.sizes.filter((x) => PHOTOS[x.label] && !/attar/i.test(x.label)).map(bottle);
        const attars = r.sizes.filter((x) => PHOTOS[x.label] && /attar/i.test(x.label)).map(bottle);
        const shift = sprays.length ? n % sprays.length : 0;
        const car = r.sizes.some((x) => x.label === '12 ml Car Perfume') ? [{ url: CAR_PHOTOS[n % CAR_PHOTOS.length], alt: `${r.name} — 12 ml Car Perfume` }] : [];
        const images = [...sprays.slice(shift), ...sprays.slice(0, shift), ...attars, ...car];
        await prisma.$transaction(async (tx) => {
          const created = await tx.product.create({
            data: {
              ...parsed.data,
              categories: { connect: categoryIds.map((id) => ({ id })) },
              variants: { create: parsed.variants.map(({ id, originalStock, ...v }) => v) },
              images: { create: images.map((im, i) => ({ ...im, sortOrder: i })) },
            },
            include: { variants: true },
          });
          for (const v of created.variants.filter((x) => x.stock > 0)) {
            await tx.stockMovement.create({ data: { variantId: v.id, change: v.stock, resultingStock: v.stock, reason: 'ADMIN_SET', note: 'Spreadsheet import', actor } });
          }
        });
        done.created += 1;
      } else {
        const fresh = r.sizes.filter((x) => !x.variantId);
        const parsed = fresh.length ? parseProductBody({ name: r.name, slug: r.slug, productType: 'PERFUME', variants: fresh.map((x) => ({ label: x.label, price: x.price, stock: r.stock })) }) : { variants: [] };
        await assignSkus(parsed.variants, r.productId);
        const count = await prisma.productVariant.count({ where: { productId: r.productId } });
        await prisma.$transaction(async (tx) => {
          for (const x of r.sizes.filter((s) => s.variantId && s.change !== 'same')) await tx.productVariant.update({ where: { id: x.variantId }, data: { price: x.price } });
          for (const [i, v] of parsed.variants.entries()) {
            const { id, originalStock, ...fields } = v;
            const made = await tx.productVariant.create({ data: { ...fields, sortOrder: count + i, productId: r.productId } });
            if (made.stock > 0) await tx.stockMovement.create({ data: { variantId: made.id, change: made.stock, resultingStock: made.stock, reason: 'ADMIN_SET', note: 'Spreadsheet import', actor } });
          }
          if (r.familyId) await tx.product.update({ where: { id: r.productId }, data: { categories: { connect: [{ id: r.familyId }] } } });
        });
        done.updated += 1;
      }
    } catch (err) {
      done.failed.push({ line: r.line, name: r.name, message: err instanceof ApiError ? err.message : 'Could not be saved' });
      if (!(err instanceof ApiError)) console.error('[import] row', r.line, err);
    }
  }
  refreshStorefront();
  return { ...done, skipped: plan.summary.skip, unchanged: plan.summary.same };
}
