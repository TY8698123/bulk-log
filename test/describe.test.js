import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as D from '../js/describe.js';
import * as L from '../js/logic.js';
import { FOODS } from '../js/foods.js';

const rows = JSON.parse(readFileSync(new URL('../data/usda.json', import.meta.url))); D.prepare(rows);
const S = { foods: [{ id: 'gainer', name: 'Mass gainer', serving: '1 serving, 150 g', g: 150, kcal: 600, p: 30, c: 110, f: 5, tags: 'shake', shake: true }] };
const say = t => D.describe(t, S).items.map(i => { const f = D.asFood(i); return `${Math.round(f.q * 100) / 100} ${f.name} (${f.serving})`; });
const kcal = t => Math.round(D.describe(t, S).items.reduce((s, i) => s + D.nutrition(i).kcal, 0));

test('every everyday word points at a food that exists', () => {
  const names = new Set(rows.map(r => r[0])), ids = new Set(FOODS.map(f => f.id));
  for (const [k, v] of Object.entries(D.SAID)) assert.ok(v[0] === '#' ? ids.has(v.slice(1)) : names.has(v), `${k} -> ${v}`);
});
test('the food data is sound', () => {
  assert.ok(rows.length > 5000);
  for (const [n, , k, p, c, f, usual, por] of rows) assert.ok(n && [k, p, c, f].every(v => v >= 0 && v <= 902) && usual > 0 && por.every(([t, g]) => t && g > 0), n);
  const egg = rows.find(r => r[0] === 'Egg, whole, boiled or poached'); assert.deepEqual(egg.slice(2, 6), [143, 12.4, 1, 10]);
});
test('a meal in one sentence', () => {
  assert.deepEqual(say('2 eggs, toast and a latte'), ['2 Boiled egg (1 large)'.replace('(1 large)', '(1 large, 50 g)'), '1 Toast (1 medium slice, 25 g)', '1 Latte (1 small, 360 g)']);
  assert.deepEqual(say('2 eggs toast latte'), say('2 eggs, toast and a latte'));
  assert.deepEqual(say('200g chicken breast with rice and broccoli').length, 3);
  assert.match(say('200g chicken breast')[0], /200 g/); assert.equal(kcal('200g chicken breast'), 330);
  assert.equal(say('ham and cheese sandwich').length, 1); assert.equal(say('burger and fries').length, 2);
});
test('amounts', () => {
  assert.equal(kcal('half an avocado'), 120); assert.equal(kcal('an avocado'), 240); assert.equal(kcal('6 siu mai'), 360); assert.equal(kcal('siu mai'), 240);
  assert.equal(kcal('oats 80g'), 300); assert.equal(kcal('300 ml whole milk'), 186); assert.equal(kcal('two bowls of rice'), 520); assert.equal(kcal('1/2 cup granola'), 231);
  assert.equal(D.describe('2 scoops mass gainer', S).items[0].unsure, true); assert.equal(kcal('mass gainer'), 600);
});
test('typos, brands and things that are not food', () => {
  assert.match(say('spagetti bolognese')[0], /Spaghetti bolognese/); assert.deepEqual(D.describe('starbucks latte', S).items[0].missed, ['starbucks']);
  for (const t of ['my car', 'hello world', 'asdfgh', '', '   ', '123', ', and', '<b>']) assert.equal(D.describe(t, S).items.length, 0, t);
  assert.deepEqual(D.describe('subway footlong and a banana', S).unknown, ['subway footlong']);
});
test('own foods win, and stay linked', () => {
  const s = { foods: [{ id: 'f9', name: 'Latte', serving: '1 cup', g: 0, kcal: 222, p: 9, c: 9, f: 9 }] }, [i] = D.describe('latte', s).items;
  assert.equal(D.nutrition(i).kcal, 222); assert.equal(D.asFood(i).ref, 'f9');
  assert.ok(D.matches('salmon', S).length > 5); assert.equal(D.matches('rice', S, 5, { n: 150, unit: 'g', size: -1 })[0].q, 150);
});
test('a described meal can be saved', () => {
  const [a, b] = D.describe('2 eggs and toast', S).items.map(D.asFood), two = L.mealFood([a, b], 'r1', 'Eggs'); assert.equal(two.items.length, 2); assert.equal(Math.round(two.kcal), 229);
  const one = L.mealFood([b], 'f1', 'x'); assert.equal(one.g, 25); assert.equal(Math.round(one.kcal), 73);
});
test('the week shows every nutrient against its target', () => {
  const e = (kcal, p, c, f) => ({ id: 'x', name: 'x', h: 9, q: 1, kcal, p, c, f }), s = { targets: { kcal: 2000, protein: 100, water: 2000 }, days: { '2026-03-09': { log: [e(1800, 50, 0, 60)], water: [2500] }, '2026-03-10': { log: [e(400, 90, 0, 0)], water: [] } } };
  const g = L.weekGrid(s, '2026-03-10'); assert.deepEqual(g.map(r => r.name), ['Calories', 'Protein', 'Carbs', 'Fat', 'Water']);
  assert.deepEqual(g.map(r => r.hits), [1, 1, 0, 1, 1]); assert.equal(g[0].avg, 1800); assert.equal(g[4].cells[5].share, 1); assert.equal(g[2].avg, null); assert.equal(g[0].cells.length, 7);
});
test('gain per week compares weekly averages', () => {
  const w = { '2026-03-10': 71, '2026-03-05': 70.6, '2026-03-02': 70.4, '2026-02-10': 69 }, g = L.weeklyGain(w, '2026-03-10', 4);
  assert.deepEqual(g.map(x => x.kg === null ? null : Math.round(x.kg * 100) / 100), [null, null, null, 0.4]); assert.equal(g[3].from, '2026-03-04'); assert.deepEqual(L.weeklyGain({}, '2026-03-10', 2).map(x => x.kg), [null, null]);
});
