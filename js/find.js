// Looks a food up by brand and name. Only the typed words are sent.
import { parseProduct, pickHits } from './logic.js';

const FIELDS = 'code,product_name,product_name_en,brands,quantity,serving_quantity,nutriments';
async function get(url, ms) {
  const ab = new AbortController(), t = setTimeout(() => ab.abort(), ms);
  try { const r = await fetch(url, { signal: ab.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(String(r.status)); return await r.json(); }
  finally { clearTimeout(t); }
}
const off = p => { const x = parseProduct({ product: p }, String(p.code || '')); return x && { ...x, size: typeof p.quantity === 'string' ? p.quantity.slice(0, 30) : '', from: 'Open Food Facts' }; };

const SOURCES = [
  // Fast and dependable, but it can miss things.
  async q => (await get(`https://search.openfoodfacts.org/search?page_size=24&fields=${FIELDS}&q=${encodeURIComponent(q)}`, 8000)).hits,
  // Slower and often turns visitors away, so only asked when the first finds little.
  async q => (await get(`https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=24&fields=${FIELDS}&search_terms=${encodeURIComponent(q)}`, 12000)).products
];

export async function findOnline(q) {
  let all = [], hits = [], ok = false;
  for (const ask of SOURCES) {
    try { all = all.concat((await ask(q) || []).map(off)); ok = true; } catch { /* try the next one */ }
    hits = pickHits(all, q);
    if (hits.length >= 3) break;
  }
  return { hits, error: ok ? '' : navigator.onLine === false ? "You're offline. Fill in the label below instead." : 'The food database is busy right now. Try again in a moment, or fill in the label below.' };
}
