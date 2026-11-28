// Forgiving search: common misspellings and alternative spellings map to the words the catalogue uses.
// searchTerms('bakhur') → ['bakhur', 'bakhoor']; searchTerms('atars') → ['atars', 'atar', 'attar'].

const SPELLINGS = {
  attar: ['atar', 'attr', 'athar', 'atter', 'itar', 'ittar', 'itr', 'ittr', 'itter', 'aattar', 'attars'],
  bakhoor: ['bakhur', 'bakhour', 'bukhoor', 'bukhur', 'bakhor', 'bakoor', 'bakur', 'bakhoo', 'bakhoorr', 'bukhour', 'bakhur'],
  oud: ['oudh', 'oodh', 'aoud', 'ud', 'oudd', 'agar', 'agarwood', 'oodu'],
  perfume: ['perfum', 'perfium', 'parfum', 'parfume', 'perfumes', 'perfme', 'pefume', 'prefume', 'perfuem', 'scent', 'fragrance'],
  lotion: ['loshan', 'loshion', 'lotian', 'losion', 'lotions'],
  burner: ['burnar', 'burnr', 'berner', 'burners', 'incense burner'],
  musk: ['mush', 'musc', 'muskk', 'misk'],
  amber: ['ambar', 'ambr', 'anbar'],
  rose: ['roze', 'ros', 'roses'],
  gift: ['gifts', 'giftset', 'gift set', 'gft'],
  combo: ['combos', 'kombo', 'combo pack'],
  'car perfume': ['carperfume', 'car perfum', 'car freshener', 'car scent'],
  sandal: ['sandalwood', 'chandan', 'sandel'],
};

const LOOKUP = Object.fromEntries(Object.entries(SPELLINGS).flatMap(([right, wrongs]) => wrongs.map((w) => [w, right])));

export function searchTerms(raw) {
  const q = String(raw || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!q) return [];
  const out = new Set([q]);
  if (LOOKUP[q]) out.add(LOOKUP[q]);
  // word by word: "oudh atar" → "oud attar"
  const words = q.split(' ');
  const fixed = words.map((w) => LOOKUP[w] || w).join(' ');
  if (fixed !== q) out.add(fixed);
  // plural: "attars" → "attar"
  if (q.length > 3 && q.endsWith('s')) {
    const single = q.slice(0, -1);
    out.add(single);
    if (LOOKUP[single]) out.add(LOOKUP[single]);
  }
  return [...out].slice(0, 6);
}

/** Separate words of a multi-word search ("oud 50 ml"), each with its spellings. */
export function searchWords(raw) {
  const words = String(raw || '').toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
  return words.length > 1 ? words.slice(0, 5).map(searchTerms) : [];
}
