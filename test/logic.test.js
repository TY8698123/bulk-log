import test from 'node:test';
import assert from 'node:assert/strict';
import { FOODS, COMBOS } from '../js/foods.js';
import * as L from '../js/logic.js';

const gainer = { id: 'gainer', name: 'Gainer', serving: '1', g: 100, kcal: 400, p: 25, c: 65, f: 4, place: 'home', fill: 1, rich: false, tags: 'drink shake', shake: true };
const base = () => ({ foods: [], favs: [], days: {}, weights: {}, targets: { kcal: 2700, protein: 130, water: 2250 }, plan: { goal: 70, rate: 0.25 } });
const T = { kcal: 2700, protein: 130 };

test('every food: unique id, calories agree with macros', () => {
  assert.equal(new Set(FOODS.map(f => f.id)).size, FOODS.length);
  for (const f of FOODS) {
    const m = 4 * f.p + 4 * f.c + 9 * f.f;
    assert.ok(Math.abs(m - f.kcal) <= Math.max(15, f.kcal * 0.12), `${f.name}: ${m} vs ${f.kcal}`);
  }
});
test('combos use real foods; gainer ones wait for setup', () => {
  const s = base(), ix = L.foodIndex(s); ix.set('gainer', gainer);
  for (const c of COMBOS) assert.ok(L.comboTotal(c.items, ix), c.id);
  assert.equal(L.resolve('c-gaineregg', s), null);
  s.foods.push(gainer);
  assert.equal(Math.round(L.resolve('c-gaineregg', s).kcal), 556);
  assert.equal(L.resolve('c-gaineregg', s).shake, true);
});
test('targets', () => {
  const t = L.targets({ weight: 80, height: 180, age: 30, formula: 'male', sessions: 3, rate: 0.25 });
  assert.deepEqual(t, { kcal: 2900, protein: 160, water: 2750 });
});
test('dates survive month ends and count whole days', () => {
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(L.daysBetween('2026-12-29', '2027-01-05'), 7);
});
test('pace', () => {
  assert.equal(L.expectedShare(6), 0); assert.equal(L.expectedShare(23.5), 1);
  assert.equal(L.pace(0, 2700, 8).state, 'ok');
  assert.equal(L.pace(500, 2700, 15).state, 'behind');
  assert.equal(L.pace(2700, 2700, 20).state, 'done');
});
test('suggestions fit the time of day', () => {
  const s = base(); s.foods.push(gainer);
  const b = L.suggest(s, null, T, 8); assert.equal(b.slot.kind, 'breakfast'); assert.ok(b.list[0].when.includes('breakfast'));
  const l = L.suggest(s, null, T, 13, { place: 'out' }); assert.ok(l.list[0].when.includes('meal')); assert.ok(l.list.every(r => r.place !== 'home'));
  const n = L.suggest(s, null, T, 16, { light: true }); assert.ok(n.list.slice(0, 3).every(r => r.fill === 1), n.list.slice(0, 3).map(r => r.name).join());
});
test('suggestions at every hour are finite and do not wildly overshoot a finished day', () => {
  const s = base();
  for (let h = 0; h < 24; h += 0.5) { const r = L.suggest(s, null, T, h); assert.ok(r.list.length > 3); assert.ok(r.list.every(x => Number.isFinite(x.score))); }
  const day = { log: [{ kcal: 2500, p: 120, c: 0, f: 0, h: 19 }] };
  assert.ok(L.suggest(s, day, T, 21.5).list[0].kcal <= 450);
});
test('eating lunch moves on to the afternoon snack', () => {
  assert.equal(L.nextSlot(13, [{ h: 12.5, kcal: 700 }]), 3);
  assert.equal(L.nextSlot(13, []), 2);
  assert.equal(L.nextSlot(15.3, [{ h: 15, kcal: 600 }]), 3);
  assert.equal(L.nextSlot(17.5, [{ h: 15, kcal: 600 }]), 4);
  assert.equal(L.nextSlot(1, []), 5);
});
const weigh = (perWeek, n = 21) => Object.fromEntries(Array.from({ length: n }, (_, i) => [L.addDays('2026-12-29', i - n + 1), 60 + perWeek * i / 7 + (i % 2 ? 0.3 : -0.3)]));
const eat = kcal => Object.fromEntries(Array.from({ length: 15 }, (_, i) => [L.addDays('2026-12-29', -i), { log: [{ kcal, p: 100, c: 0, f: 0 }], water: [] }]));
test('coach', () => {
  const s = base(); assert.equal(L.coach(s, '2026-12-29').type, 'wait');
  s.weights = weigh(0); assert.equal(L.coach(s, '2026-12-29').type, 'logmore');
  s.days = eat(2000); assert.equal(L.coach(s, '2026-12-29').type, 'eatfirst');
  s.days = eat(2700); assert.equal(L.coach(s, '2026-12-29').type, 'raise');
  s.plan.changed = '2026-12-20'; assert.equal(L.coach(s, '2026-12-29').type, 'settling'); delete s.plan.changed;
  s.weights = weigh(0.25); assert.equal(L.coach(s, '2026-12-29').type, 'ontrack');
  s.weights = weigh(0.8); assert.equal(L.coach(s, '2026-12-29').type, 'lower');
  s.plan.goal = 59; assert.equal(L.coach(s, '2026-12-29').type, 'reached');
});
test('barcodes', () => {
  assert.ok(L.validBarcode('3017620422003')); assert.ok(L.validBarcode('030000012000')); assert.ok(!L.validBarcode('3017620422004')); assert.ok(!L.validBarcode('12'));
  assert.equal(L.normBarcode('030000012000'), '0030000012000');
});
test('product parsing', () => {
  const p = L.parseProduct({ status: 1, product: { product_name: 'Oats', brands: 'Quaker,X', serving_quantity: '40', nutriments: { energy_100g: 1569, proteins_100g: 12.5 } } }, '1');
  assert.equal(Math.round(p.per100.kcal), 375); assert.equal(p.g, 40); assert.equal(p.brand, 'Quaker'); assert.equal(p.per100.c, null);
  assert.equal(L.parseProduct({ status: 0 }, '1'), null);
});
test('labels', () => {
  assert.equal(Math.round(L.fromLabel({ basis: '100', unit: 'kJ', g: 0, use: 50, kcal: 1674, p: 10, c: 1, f: 1 }).kcal), 200);
  assert.ok(L.looksOff({ kcal: 40, p: 25, c: 60, f: 4 })); assert.ok(!L.looksOff({ kcal: 400, p: 25, c: 65, f: 4 }));
});
test('label serving scaled to what you take; short barcodes', () => {
  assert.equal(L.fromLabel({ basis: 'serving', unit: 'kcal', g: 300, use: 150, kcal: 1200, p: 50, c: 1, f: 1 }).kcal, 600);
  assert.equal(L.fromLabel({ basis: 'serving', unit: 'kcal', g: 0, use: 0, kcal: 210, p: 20 }).kcal, 210);
  assert.equal(L.upceToUpca('04252614'), '042100005264'); assert.ok(L.validBarcode('042100005264'));
});

test('recipes: per serving, follow ingredient changes, survive deletion', () => {
  const s = base(), ix = L.foodIndex(s), r = { id: 'r1', name: 'Oats', makes: 2, items: [L.ingredient(ix.get('oats'), 2), L.ingredient(ix.get('milk'), 1)] };
  const a = L.recount(r, ix);
  assert.equal(a.kcal, (300 + 155) / 2); assert.equal(a.serving, '1 of 2 servings');
  // The same oats with a bigger serving size: the recipe still holds 80 g.
  s.foods.push({ ...ix.get('oats'), g: 80, kcal: 300, p: 10, c: 54, f: 6 });
  const b = L.recount(a, L.foodIndex(s));
  assert.equal(b.kcal, a.kcal); assert.equal(b.items[0].q, 1);
  assert.equal(L.recount(b, new Map()).kcal, a.kcal);
  // Built-in meals keep their weight too, and search lists the food once.
  assert.equal(L.resolve('c-oategg', s).kcal, L.resolve('c-oategg', base()).kcal);
  assert.equal(L.search('quaker', s).filter(f => f.id === 'oats').length, 1);
});
test('a built-in meal turned into a recipe has the same numbers', () => {
  const s = base(); s.foods.push(gainer);
  for (const c of COMBOS) assert.ok(Math.abs(L.recount({ makes: 1, items: L.comboItems(c.id, s) }, new Map()).kcal - L.resolve(c.id, s).kcal) < 1e-6, c.id);
});
test('online hits: incomplete ones dropped, best match first, no repeats', () => {
  const h = (brand, name, kcal, p = 10) => ({ brand, name, per100: { kcal, p, c: 1, f: 1 } });
  const out = L.pickHits([h('Other', 'Oats', 300), h('Quaker', 'Quick Oats', 375), h('Quaker', 'Quick oats', 376), h('Quaker', 'Mystery', null), h('X', 'Typo', 9000), h('Quaker', 'Quick oats XL', 760, 120), null], 'quaker quick oats');
  assert.deepEqual(out.map(L.fullName), ['Quaker Quick Oats', 'Other Oats']);
  assert.equal(L.parseProduct({ product: { product_name: 'A', brands: ['xx:star-nutrition', 'C'] } }, '1').brand, 'star nutrition');
});
