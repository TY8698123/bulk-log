import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as L from '../js/logic.js';

// Just enough of Google's spreadsheet service to run Code.gs for real.
export function fakeGoogle() {
  const tabs = {};
  const tab = () => { const g = []; return { g, getLastRow: () => g.length, setFrozenRows() {}, getRange: (r, c, h, w) => {
    const range = { getValues: () => g.slice(r - 1, r - 1 + h).map(x => Array.from({ length: w }, (_, i) => x[c - 1 + i] ?? '')), setValues(v) { assert.equal(v.length, h); v.forEach((x, i) => { assert.equal(x.length, w); g[r - 1 + i] = [...x]; }); return range; }, setNumberFormat: () => range, setFontWeight: () => range };
    return range; } }; };
  const cx = vm.createContext({ SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => tabs[n] || null, insertSheet: n => tabs[n] = tab() }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ t, setMimeType() { return this; } }) } });
  vm.runInContext(fs.readFileSync(new URL('../google-sheet/Code.gs', import.meta.url), 'utf8'), cx);
  return { post: body => JSON.parse(cx.doPost({ postData: { contents: body } }).t), rows: () => tabs['Bulk log']?.g };
}
const E = (kcal, p) => ({ kcal, p, c: 10.04, f: 5, name: 'Secret snack' });
const state = () => ({ targets: { kcal: 2900, protein: 140, water: 2500 }, plan: { goal: 76, start: 70, rate: 0.25 }, weights: { '2026-12-27': 70.2 }, days: { '2026-12-28': { log: [E(500, 30)], water: [250] }, '2026-12-20': { log: [], water: [] } } });

test('rows hold totals only, and fit the script columns', () => {
  const rows = L.sheetRows(state(), '2026-12-29');
  assert.deepEqual(rows.map(r => r[0]), ['2026-12-27', '2026-12-28', '2026-12-29']);
  assert.ok(rows.every(r => r.length === 14)); assert.ok(!JSON.stringify(rows).includes('Secret'));
  assert.deepEqual(rows[2].slice(7), [2900, 140, 403, 81, 2500, 76, 70]);
});
test('script: newest first, updates in place, blanks keep old values', () => {
  const g = fakeGoogle(), s = state();
  assert.equal(g.post(JSON.stringify({ v: 1, rows: L.sheetRows(s, '2026-12-29') })).ok, true);
  assert.deepEqual(g.rows().map(r => r[0]), ['Date', '2026-12-29', '2026-12-28', '2026-12-27']);
  s.days['2026-12-29'] = { log: [E(800, 40)], water: [500] };
  g.post(JSON.stringify({ v: 1, rows: L.sheetRows(s, '2026-12-30') }));
  assert.equal(g.rows().length, 5); const r = g.rows()[2];
  assert.equal(r[0], '2026-12-29'); assert.equal(r[1], 800); assert.equal(r[7], 2900); assert.equal(g.rows()[4][6], 70.2);
});
test('script refuses formulas and odd data, and leaves the sheet alone', () => {
  const g = fakeGoogle(), row = L.sheetRows(state(), '2026-12-29')[0];
  for (const bad of ['x', '{}', JSON.stringify({ v: 1, rows: [[row[0], '=IMPORTDATA("x")', ...row.slice(2)]] }), JSON.stringify({ v: 1, rows: [['=1', ...row.slice(1)]] }), JSON.stringify({ v: 1, rows: [row.slice(1)] })]) assert.equal(g.post(bad).ok, false);
  assert.equal(g.rows(), undefined);
});
test('link check', () => {
  assert.equal(L.linkProblem('https://script.google.com/macros/s/AKfycbx1234567890abcdefXYZ_-/exec'), '');
  assert.match(L.linkProblem('https://docs.google.com/spreadsheets/d/abc/edit'), /sheet itself/); assert.match(L.linkProblem('https://script.google.com/macros/s/AKfycbx1234567890abcdef/dev'), /test link/);
  assert.ok(L.linkProblem('https://evil.example/macros/s/AKfycbx1234567890abcdef/exec'));
});
test('app and offline copy have the same version', () => {
  const v = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8').match(/VERSION = '(\d+)'/)[1];
  assert.equal(v('../sw.js'), v('../js/app.js'));
});
