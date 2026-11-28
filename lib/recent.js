// "Recently viewed" product ids, kept in this browser only (most recent first).
const KEY = 'ha_recent_v1';
const MAX = 12;

export function getRecent() {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function pushRecent(id) {
  if (!id) return;
  try {
    const ids = [id, ...getRecent().filter((x) => x !== id)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* storage unavailable */
  }
}
