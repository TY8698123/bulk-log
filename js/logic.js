// Pure calculations. No page access, so everything here is unit-tested.
import { FOODS, COMBOS } from './foods.js';

export const pad = n => String(n).padStart(2, '0');
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
export const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
const near = (n, s) => Math.round(n / s) * s;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

/* ---------- targets ---------- */

// Mifflin-St Jeor resting energy x an activity multiplier + a surplus.
// One kilo of body mass is taken as 7,700 kcal.
export function targets({ weight, height, age, formula, sessions, rate }) {
  const rest = 10 * weight + 6.25 * height - 5 * age + (formula === 'female' ? -161 : 5);
  const activity = sessions >= 6 ? 1.65 : sessions >= 4 ? 1.55 : sessions >= 2 ? 1.5 : 1.4;
  return {
    kcal: near(rest * activity + (rate * 7700) / 7, 100),
    protein: near(weight * 2, 5),
    water: near(weight * 35, 250)
  };
}

/* ---------- foods ---------- */

const BASE = new Map(FOODS.map(f => [f.id, f]));
export const builtIn = id => BASE.get(id);

export function foodIndex(state) {
  const m = new Map();
  for (const f of FOODS) m.set(f.id, f);
  for (const f of state.foods || []) m.set(f.id, f);
  return m;
}

export function comboTotal(items, index) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const [id, n] of items) {
    const f = index.get(id), own = BASE.get(id);
    if (!f) return null;
    // Someone may have changed the serving size. The meal still uses the same weight.
    const q = own?.g && f.g ? n * own.g / f.g : n;
    t.kcal += f.kcal * q; t.p += f.p * q; t.c += f.c * q; t.f += f.f * q;
  }
  return t;
}

/* ---------- recipes ---------- */

// One food or logged entry as a recipe ingredient. The numbers are copied, so a
// recipe survives an ingredient being deleted. Recipes never point at recipes.
export const ingredient = (f, q, ref = f.items ? '' : f.id || '') =>
  ({ ref, name: f.name, serving: f.serving || '', g: f.g || 0, q, u: { kcal: f.kcal, p: f.p, c: f.c, f: f.f }, shake: !!f.shake });

// The ingredients of a built-in meal, as a starting point for your own version.
export function comboItems(id, state) {
  const ix = foodIndex(state);
  return COMBOS.find(c => c.id === id).items.map(([i, n]) => { const f = ix.get(i), own = BASE.get(i); return ingredient(f, own?.g && f.g ? n * own.g / f.g : n); });
}

// Numbers for one serving, using the current details of each ingredient.
export function recount(r, index) {
  const items = r.items.map(i => {
    const f = i.ref && index.get(i.ref);
    return f && !f.items ? ingredient(f, i.g && f.g ? i.q * i.g / f.g : i.q) : i;
  });
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const i of items) for (const k in t) t[k] += i.u[k] * i.q / r.makes;
  return { ...r, ...t, items, shake: items.some(i => i.shake), g: 0, serving: r.makes === 1 ? '1 serving' : `1 of ${Math.round(r.makes * 10) / 10} servings` };
}

// Turns any id (food or built-in combo) into one shape,
// or null when an ingredient is not set up yet.
export function resolve(id, state, index = foodIndex(state)) {
  const food = index.get(id);
  if (food) return { ...food, when: whenOf(food), drink: /drink/.test(food.tags || ''), shake: !!food.shake };
  const combo = COMBOS.find(c => c.id === id);
  if (!combo) return null;
  const t = comboTotal(combo.items, index);
  if (!t) return null;
  return {
    ...combo, ...t, serving: '1 serving', g: 0,
    est: combo.items.some(([i]) => index.get(i).est),
    shake: combo.items.some(([i]) => index.get(i).shake)
  };
}

function whenOf(f) {
  const t = f.tags || '', w = [];
  if (/breakfast/.test(t)) w.push('breakfast');
  if (/snack|drink/.test(t)) w.push('snack');
  if (/meal/.test(t)) w.push('meal');
  return w.length ? w : f.kcal >= 450 ? ['meal'] : ['snack'];
}

export function search(q, state) {
  // "2 boiled eggs" should find "Boiled egg": amounts, filler and plurals don't count.
  const typed = q.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const core = typed.filter(w => !/^(\d.*|a|an|the|of|and|with|some|my|x|g|ml)$/.test(w)).map(w => w.length > 3 ? w.replace(/([^s])s$/, '$1') : w);
  const words = core.length ? core : typed;
  const index = foodIndex(state);
  const all = new Set([...(state.foods || []).map(f => f.id), ...COMBOS.map(c => c.id), ...FOODS.map(f => f.id)]);
  const out = [];
  for (const id of all) {
    const r = resolve(id, state, index);
    if (!r) continue;
    const name = r.name.toLowerCase(), hay = `${name} ${r.brand || ''} ${r.tags || ''}`.toLowerCase();
    if (!words.every(w => hay.includes(w))) continue;
    out.push({ r, s: name.startsWith(words[0] || '') ? 0 : words.every(w => name.includes(w)) ? 1 : 2 });
  }
  return out.sort((a, b) => a.s - b.s).map(o => o.r);
}

/* ---------- the day ---------- */

export function totals(day) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, water: 0, shake: false };
  for (const e of day?.log || []) {
    t.kcal += e.kcal; t.p += e.p; t.c += e.c; t.f += e.f;
    if (e.shake) t.shake = true;
  }
  for (const w of day?.water || []) t.water += w;
  return t;
}

// Share of the day's food normally eaten by a given hour.
const CURVE = [[7, 0], [10, 0.2], [12, 0.28], [14.5, 0.55], [18, 0.68], [21, 0.93], [23, 1]];
export function expectedShare(h) {
  if (h <= 7) return 0;
  for (let i = 1; i < CURVE.length; i++) {
    const [h0, s0] = CURVE[i - 1], [h1, s1] = CURVE[i];
    if (h <= h1) return s0 + (s1 - s0) * (h - h0) / (h1 - h0);
  }
  return 1;
}

export function pace(eaten, target, h) {
  const gap = Math.round(target * expectedShare(h) - eaten);
  if (eaten >= target * 0.97) return { state: 'done', gap };
  if (gap > 200) return { state: 'behind', gap: near(gap, 50) };
  return { state: 'ok', gap };
}

const SLOTS = [
  { kind: 'breakfast', from: 5, to: 10.5, w: 0.22, label: 'breakfast' },
  { kind: 'snack', from: 10.5, to: 12, w: 0.1, label: 'morning snack' },
  { kind: 'meal', from: 12, to: 14.5, w: 0.27, label: 'lunch' },
  { kind: 'snack', from: 14.5, to: 18, w: 0.13, label: 'afternoon snack' },
  { kind: 'meal', from: 18, to: 21, w: 0.28, label: 'dinner' },
  { kind: 'snack', from: 21, to: 29, w: 0.13, label: 'evening snack' }
];

export function nextSlot(h, log = []) {
  const hh = h < 5 ? h + 24 : h;
  let i = SLOTS.findIndex(s => hh >= s.from && hh < s.to);
  const s = SLOTS[i];
  const eaten = log.filter(e => e.h >= s.from && e.h < s.to).reduce((n, e) => n + e.kcal, 0);
  // After a snack, keep offering snacks until the next meal is about an hour off.
  const done = s.kind === 'snack' ? eaten >= 150 && s.to - hh <= 1 : eaten >= 300;
  if (done && i < SLOTS.length - 1) i++;
  return i;
}

// Ranks what to eat next. Aims for this sitting's fair share of what is left,
// with extra credit for protein, nutrient-dense food and personal favourites.
export function suggest(state, day, target, h, opts = {}) {
  const t = totals(day), left = target.kcal - t.kcal, pLeft = Math.max(0, target.protein - t.p);
  const i = nextSlot(h, day?.log), slot = SLOTS[i];
  const share = slot.w / SLOTS.slice(i).reduce((n, s) => n + s.w, 0);
  const wantK = clamp(left * share, 120, 850), wantP = clamp(pLeft * share, 0, 60);
  const index = foodIndex(state), favs = new Set((state.favs || []).map(f => f.id));
  const today = new Set((day?.log || []).map(e => e.ref));
  const ids = new Set([...(state.foods || []).map(f => f.id), ...COMBOS.map(c => c.id),
    ...FOODS.filter(f => f.kcal >= 140 && (whenOf(f).includes('meal') || /breakfast|snack/.test(f.tags))).map(f => f.id)]);
  const list = [];
  for (const id of ids) {
    const r = resolve(id, state, index);
    if (!r || r.kcal < 40) continue;
    if (opts.place && r.place !== 'any' && r.place !== opts.place) continue;
    let s = 0;
    s -= 45 * Math.min(1.5, Math.abs(r.kcal - wantK) / wantK);
    s += wantP > 3 ? 25 * Math.min(1, r.p / wantP) : 0;
    s += r.when.includes(slot.kind) ? 22 : slot.kind === 'meal' ? (opts.light ? -6 : -28) : r.when.includes('meal') ? -25 : 0;
    s += r.rich ? 16 : 0;
    s -= r.fill === 3 ? 5 : 0;
    s += favs.has(id) ? 6 : 0;
    s -= today.has(id) ? 18 : 0;
    s -= Math.max(0, r.kcal - Math.max(left, 0) - 250) / 10;
    if (opts.light) s += (r.drink ? 16 : 0) - 24 * (r.fill - 1);
    list.push({ ...r, score: s });
  }
  list.sort((a, b) => b.score - a.score);
  return { slot, wantK, wantP, left, pLeft, list: list.slice(0, 12) };
}

/* ---------- weeks and weight ---------- */

export function week(state, end, target, n = 7) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) {
    const key = addDays(end, -i), t = totals(state.days[key]);
    days.push({ key, ...t, logged: (state.days[key]?.log || []).length > 0 });
  }
  const on = days.filter(d => d.logged), avg = k => on.length ? on.reduce((s, d) => s + d[k], 0) / on.length : 0;
  return {
    days, logged: on.length, kcal: avg('kcal'), p: avg('p'), water: avg('water'),
    full: on.filter(d => d.kcal >= target.kcal * 0.9).length,
    minimum: on.filter(d => isMinimum(d, target)).length
  };
}
export const isMinimum = (t, target) => t.shake && t.p >= target.protein * 0.7;

// Straight-line fit through recent weigh-ins, which smooths out daily swings.
export function weightTrend(weights, today, span = 21) {
  const pts = Object.entries(weights || {}).map(([k, kg]) => ({ k, kg, x: daysBetween(today, k) }))
    .filter(p => p.x <= 0).sort((a, b) => a.x - b.x);
  if (!pts.length) return null;
  const recent = pts.filter(p => p.x > -span), use = recent.length ? recent : pts.slice(-1);
  const last7 = pts.filter(p => p.x > -7), now = (last7.length ? last7 : pts.slice(-1));
  const kg = now.reduce((s, p) => s + p.kg, 0) / now.length;
  const range = use[use.length - 1].x - use[0].x;
  let perWeek = null;
  if (use.length >= 5 && range >= 12) {
    const mx = use.reduce((s, p) => s + p.x, 0) / use.length, my = use.reduce((s, p) => s + p.kg, 0) / use.length;
    perWeek = 7 * use.reduce((s, p) => s + (p.x - mx) * (p.kg - my), 0) / use.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  }
  return { kg, perWeek, latest: pts[pts.length - 1], count: use.length, range };
}

// Decides whether the calorie target should move. Never raises a target that
// has not actually been eaten yet.
export function coach(state, today) {
  const { targets: tg, plan } = state, tr = weightTrend(state.weights, today);
  if (!tr || tr.perWeek === null) return { type: 'wait', trend: tr };
  if (plan.changed && daysBetween(plan.changed, today) < 14) return { type: 'settling', trend: tr, days: 14 - daysBetween(plan.changed, today) };
  const w = week(state, addDays(today, -1), tg, 14);
  if (tr.kg >= plan.goal) return { type: 'reached', trend: tr };
  if (tr.perWeek < plan.rate * 0.5) {
    if (w.logged < 8) return { type: 'logmore', trend: tr, logged: w.logged };
    if (w.kcal < tg.kcal * 0.9) return { type: 'eatfirst', trend: tr, avg: w.kcal };
    return { type: 'raise', trend: tr, by: 150 };
  }
  if (tr.perWeek > Math.max(plan.rate * 1.8, 0.45)) return { type: 'lower', trend: tr, by: -150 };
  return { type: 'ontrack', trend: tr };
}

/* ---------- barcodes ---------- */

export function validBarcode(code) {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const d = [...code].map(Number), check = d.pop();
  const sum = d.reverse().reduce((s, n, i) => s + n * (i % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === check;
}
export const normBarcode = c => c.length === 12 ? '0' + c : c;
// Short UPC-E codes on small packs -> the full UPC-A number databases use.
export function upceToUpca(e) {
  if (!/^[01]\d{7}$/.test(e)) return e;
  const [n, a, b, c, d, x, l, k] = e;
  const body = l <= '2' ? a + b + l + '0000' + c + d + x : l === '3' ? a + b + c + '00000' + d + x
    : l === '4' ? a + b + c + d + '00000' + x : a + b + c + d + x + '0000' + l;
  return n + body + k;
}

const num = v => { const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v); return Number.isFinite(n) && n >= 0 ? n : null; };

const text = v => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 80) : '';

// Open Food Facts product -> our per-100 numbers. Missing values stay null.
export function parseProduct(json, code) {
  const p = json?.product;
  if (!p || json.status === 0) return null;
  const n = p.nutriments || {};
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === null) { const kj = num(n['energy-kj_100g'] ?? n.energy_100g); if (kj !== null) kcal = kj / 4.184; }
  const g = num(p.serving_quantity);
  return {
    code, name: text(p.product_name) || text(p.product_name_en), brand: text(Array.isArray(p.brands) ? p.brands[0] : p.brands).split(',')[0].replace(/^[a-z]{2}:/, '').replace(/-/g, ' '),
    g: g && g <= 2000 ? g : 100,
    per100: { kcal, p: num(n.proteins_100g), c: num(n.carbohydrates_100g), f: num(n.fat_100g) }
  };
}

// "Quaker" + "Quick oats" -> "Quaker Quick oats", without saying the brand twice.
export const fullName = p => (p.brand && !p.name.toLowerCase().includes(p.brand.toLowerCase().split(' ')[0]) ? `${p.brand} ${p.name}` : p.name).slice(0, 80);

// Search results -> products worth offering: named, with energy and protein,
// best word match first, and the same thing listed only once.
export function pickHits(list, q, max = 8) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), seen = new Set();
  return list.filter(p => p && p.name && p.per100.kcal !== null && p.per100.kcal <= 950 && p.per100.p !== null
    && p.per100.p + (p.per100.c || 0) + (p.per100.f || 0) <= 105)
    .map((p, i) => { const n = `${p.brand} ${p.name}`.toLowerCase(); return { p, s: words.filter(w => n.includes(w)).length, i }; })
    .sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.p)
    .filter(p => { const k = `${fullName(p).toLowerCase()} ${Math.round(p.per100.kcal / 5)}`; return !seen.has(k) && seen.add(k); }).slice(0, max);
}

// Label numbers (per serving or per 100) -> the amount actually eaten (use, in g or ml).
export function fromLabel({ basis, unit, g, use, kcal, p, c, f }) {
  const k = basis === '100' ? use / 100 : g && use ? use / g : 1;
  return { kcal: kcal * k / (unit === 'kJ' ? 4.184 : 1), p: p * k, c: (c || 0) * k, f: (f || 0) * k };
}
// True when calories and macros disagree badly, which usually means a typo.
export function looksOff({ kcal, p, c, f }) {
  const m = 4 * p + 4 * c + 9 * f;
  if (kcal <= 0) return m > 20;
  return 4 * p > kcal * 1.25 || (c > 0 && f > 0 && Math.abs(m - kcal) > Math.max(40, kcal * 0.3));
}

/* ---------- a described meal ---------- */

// Foods worked out from a description, as one food that can be saved: a plain food, or a recipe of several.
export function mealFood(items, id, name) {
  const base = { id, place: 'any', rich: false, est: true };
  if (items.length > 1) { const r = recount({ ...base, name, makes: 1, items: items.map(i => ingredient({ ...i, ...i.u }, i.q, '')) }, new Map()); return { ...r, fill: r.kcal < 450 ? 1 : 2, tags: r.kcal >= 450 ? 'breakfast meal' : 'breakfast snack' }; }
  const [i] = items, k = i.u.kcal * i.q, g = Math.round(i.g * i.q);
  return { ...base, name: i.name, serving: i.q === 1 ? i.serving : g ? `${g} ${/\bml\b/.test(i.serving) ? 'ml' : 'g'}` : `${r1(i.q)} × ${i.serving}`, g, kcal: k, p: i.u.p * i.q, c: i.u.c * i.q, f: i.u.f * i.q, shake: false, fill: k < 450 ? 1 : 2, tags: k >= 450 ? 'meal' : k >= 120 ? 'snack' : '' };
}

/* ---------- the drawn figure ---------- */

// Half a body outline, [x from the middle, y], leaner then more muscular, in a 100 x 200 box.
const HALF = [[5, 31, 6.6, 30.5], [6, 36.5, 8.6, 35.5], [12.5, 40, 15.5, 38.8], [19, 43.5, 24.5, 42.5], [23, 52, 31.5, 52], [24, 66, 33.5, 66], [24.6, 79, 32, 80], [27.4, 90, 36, 91], [28, 104, 34.4, 105], [29.4, 112, 35.6, 113], [27.4, 118, 33, 119], [25, 113, 30, 114], [25, 104, 29.8, 105], [22.4, 91, 27.4, 92], [20.6, 80, 25, 81], [18.6, 67, 23.2, 68], [17, 57, 21.6, 58], [16.6, 66, 21.4, 67], [14.2, 84, 16.4, 84], [15.8, 100, 17.4, 100], [18.4, 116, 22.4, 118], [15.4, 145, 17.2, 145], [15.8, 159, 19, 158], [11.6, 184, 12, 184], [14.6, 192, 15, 192], [11, 195, 11.4, 195], [6.4, 192, 6.4, 192], [6.6, 184, 6.4, 184], [6, 160, 5, 159], [5.6, 146, 5.2, 146], [2.4, 118, 1.6, 120]];
// t: 0 at the starting weight, 1 at the goal. One closed line as [cmd, x, y, ...] with x and y from 0 to 1.
export function figure(t) {
  const k = Math.max(0, Math.min(1, t)), half = HALF.map(([a, b, c, d]) => [a + (c - a) * k, b + (d - b) * k]);
  const pts = [...half.map(([x, y]) => [50 + x, y]), [50, 108], ...half.map(([x, y]) => [50 - x, y]).reverse()], n = pts.length, at = i => pts[(i + n) % n], r = v => Math.round(v * 1e4) / 1e4;
  const out = [['M', r(pts[0][0] / 100), r(pts[0][1] / 200)]];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], s = 6.5;
    out.push(['C', r((b[0] + (c[0] - a[0]) / s) / 100), r((b[1] + (c[1] - a[1]) / s) / 200), r((c[0] - (d[0] - b[0]) / s) / 100), r((c[1] - (d[1] - b[1]) / s) / 200), r(c[0] / 100), r(c[1] / 200)]);
  }
  return [...out, ['Z']];
}

/* ---------- google sheet ---------- */

const r1 = v => Math.round(v * 10) / 10;

// A simple guide for carbs and fat: 25% of calories from fat, carbs take the rest.
export function macroTargets({ kcal, protein }) {
  const fat = Math.round(kcal * 0.25 / 9);
  return { fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) };
}

// One row per day, in the column order of google-sheet/Code.gs. Totals only,
// never the foods. null means "leave what the sheet has". Targets go on today.
export function sheetRows(state, today) {
  const T = state.targets, m = macroTargets(T), keys = new Set([today, ...Object.keys(state.weights)]);
  for (const [k, d] of Object.entries(state.days)) if (d.log.length || d.water.length) keys.add(k);
  return [...keys].sort().map(k => {
    const t = totals(state.days[k]);
    return [k, Math.round(t.kcal), r1(t.p), r1(t.c), r1(t.f), Math.round(t.water), state.weights[k] ?? null,
      ...(k === today ? [T.kcal, T.protein, m.carbs, m.fat, T.water, state.plan.goal, state.plan.start] : Array(7).fill(null))];
  });
}

// Says what is wrong with a pasted link, or '' when it looks right.
export function linkProblem(url) {
  if (/^https:\/\/script\.google\.com\/(a\/)?macros\/([\w.-]+\/)?s\/[\w-]{20,}\/exec$/.test(url)) return '';
  if (/docs\.google\.com\/spreadsheets/.test(url)) return "That's the address of the sheet itself. You need the Web app URL from Deploy, which ends in /exec.";
  if (/\/dev$/.test(url)) return "That's the test link. Use the Web app URL from Deploy, which ends in /exec.";
  return 'Paste the whole Web app URL. It starts with https://script.google.com and ends in /exec.';
}
