// Generates illustrated product images (transparent PNG, 1200×1500) into public/catalog-art/.
// These are interim studio-style illustrations, NOT photos — replace them with real product photos in
// Admin → Products. Run: node scripts/generate-product-art.js
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const OUT = path.join(process.cwd(), 'public', 'catalog-art');
const W = 1200;
const H = 1500;
const CX = W / 2;
const GROUND = 1330;
const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ── palettes ────────────────────────────────────────────────────────────────
const METAL = {
  gold: ['#7d5d22', '#f6e3a6', '#b28a3c', '#6f501b'],
  silver: ['#7c7c80', '#f7f7f8', '#a6a6ab', '#6a6a6e'],
  black: ['#0d0d0e', '#5a5a5e', '#1c1c1e', '#050505'],
  rose: ['#7a4a3c', '#f2cbb5', '#b5806a', '#6a3e31'],
  brass: ['#6a4c19', '#e9cf82', '#a67f35', '#5c4114'],
  bronze: ['#4f3a22', '#c9a06a', '#8a6a42', '#3d2c19'],
};
const WOOD = {
  wood: ['#3e2715', '#9a6a40', '#6b4527', '#2e1d10'],
  rosewood: ['#3d140f', '#a1503c', '#6e2a1f', '#2c0e0a'],
  dark: ['#1d140d', '#5b4330', '#33251a', '#120c08'],
};

const metalGrad = (id, m, dir = 'h') => {
  const [a, b, c, d] = METAL[m] || WOOD[m];
  const xy = dir === 'h' ? 'x1="0" y1="0" x2="1" y2="0"' : 'x1="0" y1="0" x2="0" y2="1"';
  return `<linearGradient id="${id}" ${xy}><stop offset="0" stop-color="${a}"/><stop offset="0.32" stop-color="${b}"/><stop offset="0.55" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient>`;
};
const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))));
  return '#' + ch.map((v) => v.toString(16).padStart(2, '0')).join('');
};

const shadow = (rx, cx = CX, y = GROUND) => `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${Math.max(18, rx * 0.09)}" fill="#000" opacity="0.28" filter="url(#blur)"/>`;
const defsBase = `<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>`;

function svg(defs, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defsBase}${defs}</defs>${body}</svg>`;
}

function fitFont(text, maxW, maxSize, ratio = 0.72) {
  return Math.min(maxSize, Math.floor(maxW / (text.length * ratio)));
}

// ── perfume bottle ──────────────────────────────────────────────────────────
function bodyPath(shape, x, y, w, h) {
  const r = { rect: 42, tall: 34, flat: 30, round: Math.min(w, h) / 2.1, shield: 40, octagon: 0, arch: 0 }[shape] ?? 40;
  if (shape === 'octagon') {
    const c = w * 0.2;
    return `M${x + c},${y} H${x + w - c} L${x + w},${y + c} V${y + h - c} L${x + w - c},${y + h} H${x + c} L${x},${y + h - c} V${y + c} Z`;
  }
  if (shape === 'arch') {
    return `M${x},${y + h} V${y + w / 2} A${w / 2},${w / 2} 0 0 1 ${x + w},${y + w / 2} V${y + h - 30} Q${x + w},${y + h} ${x + w - 30},${y + h} H${x + 30} Q${x},${y + h} ${x},${y + h - 30} Z`;
  }
  if (shape === 'shield') {
    return `M${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h * 0.62} Q${x + w},${y + h} ${x + w / 2},${y + h} Q${x},${y + h} ${x},${y + h * 0.62} V${y + r} Q${x},${y} ${x + r},${y} Z`;
  }
  return `M${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} H${x + r} Q${x},${y + h} ${x},${y + h - r} V${y + r} Q${x},${y} ${x + r},${y} Z`;
}

function cap(style, metal, cx, neckTop) {
  const g = 'url(#capg)';
  if (style === 'sphere') return `<circle cx="${cx}" cy="${neckTop - 95}" r="100" fill="${g}"/><ellipse cx="${cx - 34}" cy="${neckTop - 128}" rx="26" ry="18" fill="#fff" opacity="0.55"/>`;
  if (style === 'cube') return `<rect x="${cx - 105}" y="${neckTop - 205}" width="210" height="205" rx="10" fill="${g}"/><rect x="${cx - 88}" y="${neckTop - 190}" width="18" height="175" rx="9" fill="#fff" opacity="0.35"/>`;
  if (style === 'tall') return `<rect x="${cx - 62}" y="${neckTop - 270}" width="124" height="270" rx="14" fill="${g}"/><rect x="${cx - 48}" y="${neckTop - 255}" width="14" height="240" rx="7" fill="#fff" opacity="0.4"/>`;
  if (style === 'faceted') return `<polygon points="${cx - 120},${neckTop} ${cx - 80},${neckTop - 170} ${cx + 80},${neckTop - 170} ${cx + 120},${neckTop}" fill="${g}"/><polygon points="${cx - 80},${neckTop - 170} ${cx - 20},${neckTop - 170} ${cx - 50},${neckTop}" fill="#fff" opacity="0.18"/>`;
  if (style === 'disc') return `<rect x="${cx - 150}" y="${neckTop - 90}" width="300" height="90" rx="18" fill="${g}"/><rect x="${cx - 132}" y="${neckTop - 78}" width="264" height="12" rx="6" fill="#fff" opacity="0.35"/>`;
  if (style === 'flower') {
    const petals = Array.from({ length: 6 }, (_, k) => {
      const a = (k * Math.PI) / 3;
      return `<ellipse cx="${cx + Math.cos(a) * 62}" cy="${neckTop - 110 + Math.sin(a) * 62}" rx="58" ry="58" fill="${g}"/>`;
    }).join('');
    return `${petals}<circle cx="${cx}" cy="${neckTop - 110}" r="52" fill="url(#capg2)"/>`;
  }
  // cylinder
  return `<rect x="${cx - 95}" y="${neckTop - 190}" width="190" height="190" rx="16" fill="${g}"/><rect x="${cx - 80}" y="${neckTop - 176}" width="16" height="162" rx="8" fill="#fff" opacity="0.38"/>`;
}

function perfume({ name, liquid, shape = 'rect', capStyle = 'cylinder', metal = 'gold', w = 540, h = 640, glassTint = '#ffffff', label = 'light' }) {
  const x = CX - w / 2;
  const y = GROUND - 20 - h;
  const neckTop = y - 46;
  const p = bodyPath(shape, x, y, w, h);
  const inset = 30;
  const pi = bodyPath(shape, x + inset, y + inset + 40, w - inset * 2, h - inset * 2 - 40 + 6);
  const lblW = Math.min(w * 0.68, 380);
  const lblH = 190;
  const lblY = y + h * 0.42;
  const nameSize = fitFont(name, lblW - 40, 52);
  const dark = label === 'dark';
  const defs = `
    <linearGradient id="liq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(liquid, 0.25)}"/><stop offset="0.6" stop-color="${liquid}"/><stop offset="1" stop-color="${shade(liquid, -0.35)}"/></linearGradient>
    <linearGradient id="liqside" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.28"/><stop offset="0.18" stop-color="#000" stop-opacity="0"/><stop offset="0.8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.32"/></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${glassTint}" stop-opacity="0.55"/><stop offset="0.5" stop-color="${glassTint}" stop-opacity="0.18"/><stop offset="1" stop-color="${glassTint}" stop-opacity="0.5"/></linearGradient>
    ${metalGrad('capg', metal)}${metalGrad('capg2', metal, 'v')}${metalGrad('collar', metal)}
    <clipPath id="bodyclip"><path d="${p}"/></clipPath>`;
  const body = `
    ${shadow(w * 0.62)}
    <path d="${p}" fill="url(#glass)" stroke="#000" stroke-opacity="0.16" stroke-width="3"/>
    <path d="${pi}" fill="url(#liq)" opacity="0.94"/>
    <path d="${pi}" fill="url(#liqside)"/>
    <g clip-path="url(#bodyclip)">
      <rect x="${x}" y="${y + h - 46}" width="${w}" height="46" fill="#fff" opacity="0.28"/>
      <rect x="${x + 34}" y="${y + 24}" width="34" height="${h - 70}" rx="17" fill="#fff" opacity="0.5"/>
      <rect x="${x + 84}" y="${y + 40}" width="10" height="${h - 120}" rx="5" fill="#fff" opacity="0.3"/>
      <rect x="${x + w - 58}" y="${y + 40}" width="14" height="${h - 110}" rx="7" fill="#fff" opacity="0.35"/>
    </g>
    <rect x="${CX - 70}" y="${neckTop}" width="140" height="56" rx="8" fill="url(#collar)"/>
    ${cap(capStyle, metal, CX, neckTop + 4)}
    <rect x="${CX - lblW / 2}" y="${lblY}" width="${lblW}" height="${lblH}" rx="6" fill="${dark ? '#151515' : '#fbf8f2'}" opacity="0.93"/>
    <rect x="${CX - lblW / 2 + 10}" y="${lblY + 10}" width="${lblW - 20}" height="${lblH - 20}" rx="3" fill="none" stroke="${dark ? '#c9a45a' : '#b69350'}" stroke-width="2" opacity="0.8"/>
    <text x="${CX}" y="${lblY + 58}" text-anchor="middle" font-family="${FONT}" font-size="20" letter-spacing="7" fill="${dark ? '#d8bd7f' : '#8a6a32'}">HAWA AMBER</text>
    <text x="${CX}" y="${lblY + 58 + nameSize + 18}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${nameSize}" fill="${dark ? '#f4efe6' : '#141414'}">${esc(name)}</text>
    <text x="${CX}" y="${lblY + lblH - 28}" text-anchor="middle" font-family="${FONT}" font-size="17" letter-spacing="5" fill="${dark ? '#bdb5a6' : '#6d655a'}">EAU DE PARFUM</text>`;
  return svg(defs, body);
}

// ── lotion pump bottle ──────────────────────────────────────────────────────
function lotion({ name, color, accent = 'gold', labelDark = false }) {
  const w = 360;
  const h = 700;
  const x = CX - w / 2;
  const y = GROUND - 20 - h;
  const words = name.replace(/ BODY LOTION$/, '').split(' ');
  const line1 = words.join(' ');
  const s1 = fitFont(line1, w - 90, 50);
  const defs = `
    <linearGradient id="bot" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(color, -0.3)}"/><stop offset="0.28" stop-color="${shade(color, 0.22)}"/><stop offset="0.6" stop-color="${color}"/><stop offset="1" stop-color="${shade(color, -0.38)}"/></linearGradient>
    ${metalGrad('pump', accent)}${metalGrad('pumpv', accent, 'v')}`;
  const body = `
    ${shadow(w * 0.7)}
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="78" fill="url(#bot)"/>
    <rect x="${x + 38}" y="${y + 60}" width="26" height="${h - 140}" rx="13" fill="#fff" opacity="0.35"/>
    <rect x="${CX - 78}" y="${y - 70}" width="156" height="84" rx="14" fill="url(#pump)"/>
    <rect x="${CX - 20}" y="${y - 190}" width="40" height="130" rx="8" fill="url(#pump)"/>
    <path d="M${CX - 70},${y - 230} H${CX + 150} Q${CX + 175},${y - 230} ${CX + 175},${y - 210} V${y - 196} H${CX - 70} Q${CX - 92},${y - 196} ${CX - 92},${y - 213} Q${CX - 92},${y - 230} ${CX - 70},${y - 230} Z" fill="url(#pumpv)"/>
    <rect x="${x + 36}" y="${y + h * 0.36}" width="${w - 72}" height="250" rx="10" fill="${labelDark ? '#151515' : '#fffdf8'}" opacity="0.94"/>
    <text x="${CX}" y="${y + h * 0.36 + 56}" text-anchor="middle" font-family="${FONT}" font-size="18" letter-spacing="6" fill="${labelDark ? '#d8bd7f' : '#8a6a32'}">HAWA AMBER</text>
    <text x="${CX}" y="${y + h * 0.36 + 70 + s1}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${s1}" fill="${labelDark ? '#f3eee6' : '#151515'}">${esc(line1)}</text>
    <text x="${CX}" y="${y + h * 0.36 + 210}" text-anchor="middle" font-family="${FONT}" font-size="17" letter-spacing="5" fill="${labelDark ? '#bdb5a6' : '#6d655a'}">BODY LOTION</text>`;
  return svg(defs, body);
}

// ── bakhoor tin & stick box ─────────────────────────────────────────────────
function bakhoorTin({ name, color }) {
  const w = 620;
  const bodyH = 330;
  const ry = 70;
  const x = CX - w / 2;
  const top = GROUND - 30 - bodyH;
  const n = name.replace(/ BAKHOOR$/, '');
  const s = fitFont(n, w - 200, 50);
  const defs = `
    <linearGradient id="tin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(color, -0.45)}"/><stop offset="0.3" stop-color="${shade(color, 0.25)}"/><stop offset="0.65" stop-color="${color}"/><stop offset="1" stop-color="${shade(color, -0.5)}"/></linearGradient>
    ${metalGrad('band', 'gold')}${metalGrad('lid', 'gold')}`;
  const body = `
    ${shadow(w * 0.6)}
    <path d="M${x},${top} V${top + bodyH} A${w / 2},${ry} 0 0 0 ${x + w},${top + bodyH} V${top} Z" fill="url(#tin)"/>
    <path d="M${x},${top + bodyH - 40} A${w / 2},${ry} 0 0 0 ${x + w},${top + bodyH - 40} V${top + bodyH - 18} A${w / 2},${ry} 0 0 1 ${x},${top + bodyH - 18} Z" fill="url(#band)"/>
    <path d="M${x - 14},${top - 70} V${top + 10} A${w / 2 + 14},${ry + 6} 0 0 0 ${x + w + 14},${top + 10} V${top - 70} Z" fill="url(#lid)"/>
    <ellipse cx="${CX}" cy="${top - 70}" rx="${w / 2 + 14}" ry="${ry + 6}" fill="url(#lid)"/>
    <ellipse cx="${CX}" cy="${top - 70}" rx="${w / 2 - 40}" ry="${ry - 20}" fill="none" stroke="#fff3cf" stroke-opacity="0.6" stroke-width="4"/>
    <ellipse cx="${CX}" cy="${top - 70}" rx="${w / 2 - 90}" ry="${ry - 36}" fill="none" stroke="#7d5d22" stroke-opacity="0.5" stroke-width="3"/>
    <rect x="${CX - 210}" y="${top + 70}" width="420" height="190" rx="12" fill="#fbf7ee" opacity="0.95"/>
    <rect x="${CX - 198}" y="${top + 82}" width="396" height="166" rx="6" fill="none" stroke="#b69350" stroke-width="2"/>
    <text x="${CX}" y="${top + 128}" text-anchor="middle" font-family="${FONT}" font-size="18" letter-spacing="6" fill="#8a6a32">HAWA AMBER</text>
    <text x="${CX}" y="${top + 140 + s}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${s}" fill="#151515">${esc(n)}</text>
    <text x="${CX}" y="${top + 232}" text-anchor="middle" font-family="${FONT}" font-size="16" letter-spacing="6" fill="#6d655a">BAKHOOR</text>`;
  return svg(defs, body);
}

function stickBox({ name, color }) {
  const w = 460;
  const h = 560;
  const x = CX - w / 2;
  const y = GROUND - 20 - h;
  const sticks = Array.from({ length: 9 }, (_, k) => {
    const sx = x + 70 + k * 40;
    const sh = 220 + ((k * 37) % 70);
    return `<rect x="${sx}" y="${y - sh + 40}" width="12" height="${sh}" rx="5" fill="${k % 2 ? '#5a3720' : '#6e4428'}"/>`;
  }).join('');
  const s = fitFont('OUD MUATHAR', w - 190, 44);
  const defs = `<linearGradient id="box" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(color, -0.4)}"/><stop offset="0.35" stop-color="${shade(color, 0.18)}"/><stop offset="1" stop-color="${shade(color, -0.45)}"/></linearGradient>${metalGrad('band', 'gold')}`;
  const body = `
    ${shadow(w * 0.65)}
    ${sticks}
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="url(#box)"/>
    <rect x="${x}" y="${y + 30}" width="${w}" height="20" fill="url(#band)"/>
    <rect x="${x}" y="${y + h - 50}" width="${w}" height="20" fill="url(#band)"/>
    <rect x="${CX - 170}" y="${y + 150}" width="340" height="230" rx="8" fill="#fbf7ee" opacity="0.95"/>
    <rect x="${CX - 158}" y="${y + 162}" width="316" height="206" rx="4" fill="none" stroke="#b69350" stroke-width="2"/>
    <text x="${CX}" y="${y + 212}" text-anchor="middle" font-family="${FONT}" font-size="17" letter-spacing="6" fill="#8a6a32">HAWA AMBER</text>
    <text x="${CX}" y="${y + 228 + s}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${s}" fill="#151515">OUD MUATHAR</text>
    <text x="${CX}" y="${y + 345}" text-anchor="middle" font-family="${FONT}" font-size="15" letter-spacing="5" fill="#6d655a">BAKHOOR STICKS</text>`;
  void name;
  return svg(defs, body);
}

// ── bakhoor burners (mabkhara) ──────────────────────────────────────────────
const smoke = (cx, y) => `<g fill="none" stroke="#9a9a9a" stroke-linecap="round" opacity="0.35" filter="url(#soft)">
  <path d="M${cx},${y} C${cx - 60},${y - 90} ${cx + 70},${y - 160} ${cx},${y - 250} S${cx - 50},${y - 380} ${cx + 30},${y - 460}" stroke-width="10"/>
  <path d="M${cx + 30},${y - 10} C${cx + 90},${y - 110} ${cx - 10},${y - 190} ${cx + 60},${y - 290}" stroke-width="7"/></g>`;

function burner({ style, wood = 'wood', metal = 'brass' }) {
  const defs = `${metalGrad('w', wood)}${metalGrad('m', metal)}${metalGrad('mv', metal, 'v')}`;
  const base = (w, h, y) => `<path d="M${CX - w / 2},${y} H${CX + w / 2} L${CX + w / 2 - 20},${y - h} H${CX - w / 2 + 20} Z" fill="url(#w)"/>`;
  const bowl = (w, y) => `<path d="M${CX - w / 2},${y} Q${CX},${y + w * 0.36} ${CX + w / 2},${y} Z" fill="url(#m)"/><ellipse cx="${CX}" cy="${y}" rx="${w / 2}" ry="${w * 0.09}" fill="url(#mv)"/><ellipse cx="${CX}" cy="${y}" rx="${w / 2 - 22}" ry="${w * 0.06}" fill="#2a2016"/><ellipse cx="${CX - 30}" cy="${y - 2}" rx="40" ry="8" fill="#e2622a" opacity="0.8"/>`;
  const trim = (y, w) => `<rect x="${CX - w / 2}" y="${y}" width="${w}" height="16" rx="3" fill="url(#m)"/>`;
  const studs = (y, w, n = 5) => Array.from({ length: n }, (_, k) => `<circle cx="${CX - w / 2 + (k + 0.5) * (w / n)}" cy="${y}" r="9" fill="url(#mv)"/>`).join('');
  let parts = '';
  let top;
  const G = GROUND - 20;
  switch (style) {
    case 'arabian': {
      parts = `${base(520, 70, G)}${trim(G - 86, 480)}
        <path d="M${CX - 180},${G - 86} L${CX - 130},${G - 520} H${CX + 130} L${CX + 180},${G - 86} Z" fill="url(#w)"/>
        ${studs(G - 200, 300)}${studs(G - 420, 240)}
        <path d="M${CX - 70},${G - 300} Q${CX},${G - 380} ${CX + 70},${G - 300} V${G - 220} H${CX - 70} Z" fill="url(#m)"/>
        ${trim(G - 536, 300)}<path d="M${CX - 210},${G - 536} L${CX - 150},${G - 600} H${CX + 150} L${CX + 210},${G - 536} Z" fill="url(#w)"/>`;
      top = G - 600; parts += bowl(380, top); break;
    }
    case 'crescent': {
      parts = `${base(460, 60, G)}<rect x="${CX - 120}" y="${G - 420}" width="240" height="360" rx="14" fill="url(#w)"/>${trim(G - 120, 260)}${trim(G - 400, 260)}
        <path d="M${CX - 30},${G - 330} a70,70 0 1,0 60,-110 a55,55 0 1,1 -60,110 Z" fill="url(#m)"/>
        <path d="M${CX - 170},${G - 420} H${CX + 170} L${CX + 120},${G - 470} H${CX - 120} Z" fill="url(#w)"/>`;
      top = G - 470; parts += bowl(340, top); break;
    }
    case 'antique': {
      parts = `<ellipse cx="${CX}" cy="${G - 20}" rx="190" ry="30" fill="url(#m)"/><path d="M${CX - 70},${G - 30} Q${CX - 80},${G - 120} ${CX - 40},${G - 160} H${CX + 40} Q${CX + 80},${G - 120} ${CX + 70},${G - 30} Z" fill="url(#m)"/>
        <path d="M${CX - 40},${G - 160} Q${CX - 260},${G - 260} ${CX - 200},${G - 440} H${CX + 200} Q${CX + 260},${G - 260} ${CX + 40},${G - 160} Z" fill="url(#m)"/>
        <path d="M${CX - 200},${G - 300} Q${CX},${G - 250} ${CX + 200},${G - 300}" stroke="#4a3517" stroke-width="5" fill="none" opacity="0.5"/>
        <path d="M${CX - 215},${G - 360} q-70,10 -60,90" stroke="url(#m)" stroke-width="18" fill="none"/><path d="M${CX + 215},${G - 360} q70,10 60,90" stroke="url(#m)" stroke-width="18" fill="none"/>`;
      top = G - 440; parts += bowl(420, top); break;
    }
    case 'oval': {
      parts = `<ellipse cx="${CX}" cy="${G - 20}" rx="150" ry="26" fill="url(#w)"/><rect x="${CX - 60}" y="${G - 120}" width="120" height="100" fill="url(#w)"/>
        <path d="M${CX - 300},${G - 220} Q${CX - 290},${G - 90} ${CX},${G - 100} Q${CX + 290},${G - 90} ${CX + 300},${G - 220} Z" fill="url(#w)"/>${studs(G - 160, 420, 7)}`;
      top = G - 220; parts += `<ellipse cx="${CX}" cy="${top}" rx="300" ry="60" fill="url(#w)"/>` + bowl(360, top - 4); break;
    }
    case 'traditional': {
      parts = `${base(440, 60, G)}${trim(G - 76, 400)}<path d="M${CX - 120},${G - 76} V${G - 420} H${CX + 120} V${G - 76} Z" fill="url(#w)"/>
        <rect x="${CX - 80}" y="${G - 360}" width="160" height="220" rx="80" fill="url(#m)" opacity="0.9"/><rect x="${CX - 56}" y="${G - 336}" width="112" height="172" rx="56" fill="url(#w)"/>
        ${trim(G - 436, 300)}<path d="M${CX - 120},${G - 436} L${CX - 230},${G - 520} H${CX + 230} L${CX + 120},${G - 436} Z" fill="url(#w)"/>`;
      top = G - 520; parts += bowl(420, top); break;
    }
    case 'tower': {
      parts = `${base(360, 60, G)}<rect x="${CX - 100}" y="${G - 640}" width="200" height="580" rx="10" fill="url(#w)"/>
        ${[0, 1, 2, 3].map((k) => trim(G - 160 - k * 130, 220)).join('')}
        ${[0, 1, 2].map((k) => `<rect x="${CX - 26}" y="${G - 270 - k * 130}" width="52" height="80" rx="26" fill="#1a120b"/>`).join('')}
        <path d="M${CX - 100},${G - 640} L${CX - 170},${G - 700} H${CX + 170} L${CX + 100},${G - 640} Z" fill="url(#w)"/>`;
      top = G - 700; parts += bowl(320, top); break;
    }
    case 'palm': {
      parts = `${base(480, 70, G)}<path d="M${CX - 150},${G - 70} L${CX - 110},${G - 470} H${CX + 110} L${CX + 150},${G - 70} Z" fill="url(#w)"/>
        <g fill="url(#m)"><rect x="${CX - 10}" y="${G - 330}" width="20" height="200" rx="8"/>
        ${[-60, -25, 15, 50, 90].map((a, k) => `<path d="M${CX},${G - 330} q${Math.cos((a * Math.PI) / 180) * 90 * (k % 2 ? 1 : -1)},-60 ${Math.cos((a * Math.PI) / 180) * 150 * (k % 2 ? 1 : -1)},${10 + k * 6} q-${Math.cos((a * Math.PI) / 180) * 60 * (k % 2 ? 1 : -1)},-40 -${Math.cos((a * Math.PI) / 180) * 150 * (k % 2 ? 1 : -1)},-${10 + k * 6} Z"/>`).join('')}</g>
        ${trim(G - 486, 300)}<path d="M${CX - 110},${G - 486} L${CX - 200},${G - 560} H${CX + 200} L${CX + 110},${G - 486} Z" fill="url(#w)"/>`;
      top = G - 560; parts += bowl(400, top); break;
    }
    case 'pillar': {
      parts = `<rect x="${CX - 190}" y="${G - 60}" width="380" height="60" rx="8" fill="url(#w)"/><rect x="${CX - 110}" y="${G - 500}" width="220" height="440" rx="20" fill="url(#w)"/>
        ${[0, 1, 2, 3, 4].map((k) => `<rect x="${CX - 92 + k * 40}" y="${G - 470}" width="16" height="380" rx="8" fill="#000" opacity="0.18"/>`).join('')}
        ${trim(G - 90, 240)}${trim(G - 500, 260)}<rect x="${CX - 170}" y="${G - 540}" width="340" height="40" rx="8" fill="url(#w)"/>`;
      top = G - 540; parts += bowl(340, top); break;
    }
    default:
      top = G - 400;
  }
  return svg(defs, `${shadow(260)}${smoke(CX - 10, top - 20)}${parts}`);
}

// ── catalogue → art mapping (names exactly as in the price list) ────────────
const PERFUME_ART = {
  'AQUA KISS': { liquid: '#45bfd3', shape: 'tall', capStyle: 'cylinder', metal: 'silver', w: 460, h: 700 },
  'BLACK COD': { liquid: '#26262a', shape: 'rect', capStyle: 'cube', metal: 'gold', label: 'dark' },
  'MY WAY': { liquid: '#f39470', shape: 'round', capStyle: 'sphere', metal: 'rose', w: 580, h: 600 },
  'AQUA DIGIO': { liquid: '#2f86cf', shape: 'flat', capStyle: 'disc', metal: 'black', w: 600, h: 560 },
  AURAM: { liquid: '#e7a531', shape: 'octagon', capStyle: 'faceted', metal: 'gold', w: 560, h: 640 },
  BLUE: { liquid: '#2b49b3', shape: 'shield', capStyle: 'tall', metal: 'silver', w: 520, h: 640 },
  TEMPEST: { liquid: '#7a4a28', shape: 'rect', capStyle: 'faceted', metal: 'black', w: 520, h: 680, label: 'dark' },
  'GUCCI FLORA': { liquid: '#f2a1c0', shape: 'arch', capStyle: 'flower', metal: 'rose', w: 520, h: 640 },
  'SPICE BOMB': { liquid: '#b52d25', shape: 'round', capStyle: 'cube', metal: 'black', w: 560, h: 620, label: 'dark' },
};
const LOTION_ART = {
  'MUSK SAPPHIRE BODY LOTION': { color: '#24479f', accent: 'silver' },
  'COOL WATER BODY LOTION': { color: '#3fb0c8', accent: 'silver' },
  'MUSK TAHARA BODY LOTION': { color: '#ece4d6', accent: 'gold' },
  'PURPLE BERRY BODY LOTION': { color: '#77489f', accent: 'gold' },
  'PINK BERRY BODY LOTION': { color: '#e982ab', accent: 'rose' },
  'BLUE BERRY BODY LOTION': { color: '#4458b1', accent: 'silver' },
  'MAD BERRY BODY LOTION': { color: '#b42c58', accent: 'gold' },
  'WHITE OUD BODY LOTION': { color: '#e6d6b9', accent: 'gold', labelDark: true },
};
const BAKHOOR_ART = {
  'OUD MUATHAR BAKHOOR STICK': { stick: true, color: '#74262f' },
  'BADI AL OUD BAKHOOR': { color: '#1d6a50' },
  'AMEER AL OUD BAKHOOR': { color: '#4a2a6c' },
  'SHAI AL OUD BAKHOOR': { color: '#1e3558' },
  'SOLID OUD BAKHOOR': { color: '#262422' },
};
const BURNER_ART = {
  'ARABIAN BAKHOOR BURNER': { style: 'arabian', wood: 'dark', metal: 'gold' },
  'CRESENT BAKHOOR BURNER': { style: 'crescent', wood: 'wood', metal: 'silver' },
  'ANTIQUE BAKHOOR BURNER': { style: 'antique', metal: 'bronze' },
  'WOODEN OVAL BURNER': { style: 'oval', wood: 'wood', metal: 'brass' },
  'TRADITIONAL BAKHOOR BURNER': { style: 'traditional', wood: 'wood', metal: 'brass' },
  'ROSE WOOD BAKHOOR BURNER': { style: 'traditional', wood: 'rosewood', metal: 'gold' },
  'WOODEN TOWER BURNER': { style: 'tower', wood: 'wood', metal: 'brass' },
  'PALM TREE BAKHOOR BURNER': { style: 'palm', wood: 'dark', metal: 'gold' },
  'WOODEN PILLAR BAKHOOR BURNER': { style: 'pillar', wood: 'wood', metal: 'brass' },
};

export function artFor(name) {
  if (PERFUME_ART[name]) return perfume({ name, ...PERFUME_ART[name] });
  if (LOTION_ART[name]) return lotion({ name, ...LOTION_ART[name] });
  if (BAKHOOR_ART[name]) return BAKHOOR_ART[name].stick ? stickBox({ name, ...BAKHOOR_ART[name] }) : bakhoorTin({ name, ...BAKHOOR_ART[name] });
  if (BURNER_ART[name]) return burner(BURNER_ART[name]);
  return null;
}

// Category tiles that have no fitting stock photo: car perfume and bakhoor burner (opaque, coloured backdrop)
function carDiffuserTile() {
  const w = 1200;
  const h = 1080;
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defsBase}
    <radialGradient id="bg" cx="0.5" cy="0.35" r="0.8"><stop offset="0" stop-color="#e7eef3"/><stop offset="1" stop-color="#bccbd6"/></radialGradient>
    <linearGradient id="liq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2c36b"/><stop offset="1" stop-color="#c47f22"/></linearGradient>
    ${metalGrad('wd', 'wood')}</defs>
    <rect width="100%" height="100%" fill="url(#bg)"/>
    <path d="M600,0 V300" stroke="#3a2a1c" stroke-width="6"/><path d="M600,300 L540,380 M600,300 L660,380" stroke="#3a2a1c" stroke-width="5"/>
    <rect x="540" y="370" width="120" height="130" rx="18" fill="url(#wd)"/>
    <rect x="455" y="500" width="290" height="330" rx="40" fill="#fff" fill-opacity="0.35" stroke="#000" stroke-opacity="0.12" stroke-width="3"/>
    <rect x="477" y="560" width="246" height="248" rx="30" fill="url(#liq)"/>
    <rect x="482" y="520" width="26" height="280" rx="13" fill="#fff" opacity="0.5"/>
    <text x="600" y="690" text-anchor="middle" font-family="${FONT}" font-size="22" letter-spacing="7" fill="#3c2a12">HAWA AMBER</text>
    <ellipse cx="600" cy="930" rx="230" ry="22" fill="#000" opacity="0.18" filter="url(#blur)"/></svg>`;
  return { svg: s, w, h };
}

// Trim empty space and re-centre so every product fills the 4:5 frame consistently.
async function framed(svgBuf, out) {
  const raw = await sharp(svgBuf).png().toBuffer();
  const trimmed = await sharp(raw).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = trimmed.info;
  const scale = Math.min((W * 0.78) / w, (H * 0.8) / h);
  const nw = Math.round(w * scale);
  const nh = Math.round(h * scale);
  const img = await sharp(trimmed.data).resize(nw, nh).toBuffer();
  const left = Math.round((W - nw) / 2);
  const top = Math.round((H - nh) / 2 + H * 0.02);
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: img, left, top }]).png({ compressionLevel: 9 }).toFile(out);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { PERFUMES, BODY_LOTIONS, BAKHOOR_BURNERS, BAKHOOR } = await import('./catalogue-data.js');
  const names = [...PERFUMES, ...BODY_LOTIONS, ...BAKHOOR_BURNERS, ...BAKHOOR].map((r) => r[0]);
  let n = 0;
  for (const name of names) {
    const s = artFor(name);
    if (!s) continue;
    await framed(Buffer.from(s), path.join(OUT, `${slugify(name)}.png`));
    n++;
  }
  const car = carDiffuserTile();
  await sharp(Buffer.from(car.svg)).jpeg({ quality: 86 }).toFile(path.join(OUT, 'tile-car-perfume.jpg'));
  const burnerSvg = artFor('ARABIAN BAKHOOR BURNER');
  const burnerPng = await sharp(Buffer.from(burnerSvg)).png().toBuffer();
  const flat = await sharp({ create: { width: 1200, height: 1500, channels: 3, background: '#e9ddc9' } })
    .composite([{ input: burnerPng }]).png().toBuffer();
  await sharp(flat).extract({ left: 0, top: 380, width: 1200, height: 1080 })
    .jpeg({ quality: 86 }).toFile(path.join(OUT, 'tile-bakhoor-burner.jpg'));
  console.log(`Generated ${n} product illustrations + 2 category tiles in public/catalog-art/`);
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/').replace(/^([A-Za-z]:)/, '/$1')}` || process.argv[1]?.endsWith('generate-product-art.js')) {
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
