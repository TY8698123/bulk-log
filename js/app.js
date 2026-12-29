import * as L from './logic.js';
import { startCamera, readFile } from './scan.js';
import * as Sheet from './sheet.js';
import { findOnline } from './find.js';
import * as D from './describe.js';
import * as Photos from './photos.js';

const VERSION = '7'; // same as in sw.js
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n0 = v => Math.round(v).toLocaleString('en-US');
const n1 = v => (Math.round(v * 10) / 10).toString();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nice = (k, o = { weekday: 'short', day: 'numeric', month: 'short' }) => L.fromKey(k).toLocaleDateString('en-GB', o);
const hourNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
const today = () => L.dayKey(new Date());
const clock = h => { const m = Math.round(h * 60) % 1440; return `${L.pad(Math.floor(m / 60))}:${L.pad(m % 60)}`; };
const macros = r => `${n0(r.kcal)} kcal, ${n0(r.p)} g protein`;

/* ---------- saved data: stays on this phone ---------- */
const KEY = 'bulklog.v1';
const fresh = () => ({
  v: 1, body: null, targets: null, plan: null, foods: [], barcodes: {}, days: {}, weights: {},
  favs: [{ id: 'gainer', q: 1 }, { id: 'oats', q: 1 }, { id: 'egg', q: 2 }, { id: 'milk', q: 1 }, { id: 'c-yogurtnut', q: 1 }, { id: 'c-oatshake', q: 1 }],
  routine: [{ id: 'r1', label: 'Breakfast', ref: 'c-oategg', q: 1 }, { id: 'r2', label: 'Afternoon snack', ref: 'c-yogurtnut', q: 1 }, { id: 'r3', label: 'Daily shake', ref: 'gainer', q: 1 }],
  light: false, place: '', backup: null
});
function readSaved() {
  const raw = localStorage.getItem(KEY);
  return raw ? { ...fresh(), ...JSON.parse(raw) } : fresh();
}
let S, loadError = false;
try { S = readSaved(); } catch { S = fresh(); loadError = !!localStorage.getItem(KEY); }
function save() {
  if (loadError) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); Sheet.soon(); } catch { toast('Could not save. Your phone may be out of space.'); }
}
const dayOf = k => S.days[k] ||= { log: [], water: [] };

/* ---------- small pieces ---------- */
let tab = 'today', view = today(), seenDay = today(), idea = 0, toastTimer;
const ix1 = id => L.foodIndex(S).get(id);
const item = (id, q = 1) => { const r = L.resolve(id, S); return r && { ...r, q, kcal: r.kcal * q, p: r.p * q, c: r.c * q, f: r.f * q, unit: r }; };
const qty = q => q === 1 ? '' : `${n1(q)} × `;

function toast(text, undo) {
  const t = $('#toast'); t.innerHTML = `<span style="padding:9px 8px 9px 0">${esc(text)}</span>${undo ? '<button>Undo</button>' : ''}`;
  if (undo) t.querySelector('button').onclick = () => { undo(); save(); t.classList.remove('show'); render(); };
  // A modal dialog sits above everything else, so the message has to live in it.
  (($('#sheet').open ? $('#sheet') : document.body)).append(t);
  t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), undo ? 6000 : 3500);
}

function log(r, q = 1, extra = {}) { logAll([{ r, q, extra }]); }
function logAll(list) {
  const key = view, es = list.map(({ r, q, extra }) => {
    const e = { id: uid(), h: Math.round(hourNow() * 60) / 60, ref: r.id || '', name: r.name, serving: r.serving || '', q, u: { kcal: r.kcal, p: r.p, c: r.c, f: r.f }, shake: !!r.shake, ...extra };
    scale(e, q); return e;
  });
  dayOf(key).log.push(...es); save(); idea = 0;
  toast(`Logged ${es.length > 1 ? `${es.length} foods` : qty(es[0].q) + es[0].name}, ${n0(es.reduce((s, e) => s + e.kcal, 0))} kcal`, () => { S.days[key].log = S.days[key].log.filter(x => !es.includes(x)); });
}
function scale(e, q) { e.q = q; for (const k of ['kcal', 'p', 'c', 'f']) e[k] = e.u[k] * q; }

/* ---------- today ---------- */
function drawToday() {
  const isToday = view === today(), day = S.days[view], t = L.totals(day), T = S.targets, mt = L.macroTargets(T), h = hourNow();
  const left = T.kcal - t.kcal, pct = Math.min(100, 100 * t.kcal / T.kcal), pc = L.pace(t.kcal, T.kcal, h), mark = 100 * L.expectedShare(h);
  const pLeft = T.protein - t.p, log = [...(day?.log || [])].sort((a, b) => a.h - b.h);
  return `
  <header class="glass">
    <div class="level" style="height:${pct}%"><svg viewBox="0 0 400 14" preserveAspectRatio="none"><path d="M0 14V7C50 0 90 0 140 6S250 14 300 8 370 2 400 6V14z"/></svg></div>
    ${isToday && pc.state !== 'done' && mark >= 24 && mark <= 85 ? `<div class="mark" style="bottom:${mark}%"><span>${clock(h)} pace</span></div>` : ''}
    <div class="date"><button data-act="day" data-n="-1" aria-label="Previous day">‹</button><b>${isToday ? 'Today' : nice(view)}</b><button data-act="day" data-n="1" aria-label="Next day" ${isToday ? 'disabled' : ''}>›</button></div>
    <div class="big num">${n0(Math.abs(left))}</div>
    <h1>${left > 0 ? 'kcal to go' : 'kcal over target'}</h1>
    <p class="sub num">${n0(t.kcal)} of ${n0(T.kcal)} eaten</p>
    <div class="pbars num">${[['Protein', t.p, T.protein, 'g'], ['Carbs', t.c, mt.carbs, 'g'], ['Fat', t.f, mt.fat, 'g'], ['Water', t.water, T.water, 'ml']].map(([name, v, goal, u]) => `<div class="pbar"><div><b>${name}</b><span>${n0(v)} / ${n0(goal)} ${u}</span></div><div class="bar"><i style="width:${Math.min(100, 100 * v / goal)}%"></i></div></div>`).join('')}</div>
  </header>
  <div id="syncNote">${isToday ? syncNote() : ''}</div>
  ${isToday ? drawNext(day, pc, h) : ''}
  <section><div class="head"><h2>Tap to log</h2><button class="link" data-act="editFavs">Edit</button></div><div class="favs">${S.favs.map((f, i) => favTile(f, i, day)).join('')}
    <button class="fav more" data-act="add" data-mode="fav"><b>Add a favourite</b><small>Any food, amount or shake</small></button></div></section>
  <section id="eaten"><div class="head"><h2>Eaten ${isToday ? 'today' : 'this day'}</h2><button class="link" data-act="copyDay">Copy ${isToday ? 'yesterday' : 'day before'}</button></div>
    ${log.length ? `<ul>${log.map(e => `<li class="li"><button class="item" data-act="entry" data-id="${esc(e.id)}"><span class="grow"><b>${qty(e.q)}${esc(e.name)}</b><small class="num">${n0(e.kcal)} kcal, ${n0(e.p)} g protein, ${clock(e.h)}</small></span><span class="do">Edit</span></button><button class="plus del" data-act="dropEntry" data-id="${esc(e.id)}" aria-label="Delete ${esc(e.name)}">✕</button></li>`).join('')}</ul>
    ${log.length > 1 ? '<button class="link" data-act="saveMeal">Save some of these as one meal</button>' : ''}` : '<p class="soft">Nothing yet. Tap a favourite, or Add food and type what you had.</p>'}</section>
  <section><div class="head"><h2>Water</h2><span class="num">${n0(t.water)} of ${n0(T.water)} ml</span></div>
    <div class="bar wbar"><i style="width:${Math.min(100, 100 * t.water / T.water)}%"></i></div>
    <div class="row" style="margin-top:12px">${[250, 500].map(m => `<button class="grow" data-act="water" data-n="${m}">+ ${m} ml</button>`).join('')}<button data-act="waterMore">${day?.water?.length ? 'Edit' : 'Other'}</button></div></section>
  <section><div class="head"><h2>Breakfast and snack routine</h2></div><ul>${S.routine.map(r => routineRow(r, day)).join('')}</ul>
    <div class="min"><b>Minimum day</b><br><small>For busy or low-appetite days. Hit these two and it still counts.</small>
      <div class="row"><span><i class="tick ${t.shake ? 'y' : ''}">${t.shake ? '✓' : ''}</i>One shake</span><span><i class="tick ${t.p >= T.protein * 0.7 ? 'y' : ''}">${t.p >= T.protein * 0.7 ? '✓' : ''}</i>${n0(T.protein * 0.7)} g protein</span></div></div></section>`;
}

function favTile(f, i, day) {
  const r = item(f.id, f.q);
  if (!r) return f.id === 'gainer' ? '<button class="fav todo" data-act="gainer"><b>Set up your mass gainer</b><small>Scan or type the label once</small></button>' : '';
  const n = (day?.log || []).filter(e => e.ref === f.id).length;
  return `<button class="fav" data-act="fav" data-i="${i}"><b>${qty(f.q)}${esc(r.name)}</b><small class="num">${macros(r)}</small>${n ? `<em aria-label="logged ${n} times">${n}</em>` : ''}</button>`;
}
function routineRow(r, day) {
  const x = item(r.ref, r.q), done = (day?.log || []).some(e => e.slot === r.id);
  return `<li class="li"><button class="item" data-act="${x ? 'routine' : r.ref === 'gainer' ? 'gainer' : 'swap'}" data-id="${esc(r.id)}" ${done ? 'aria-label="Logged. Tap to undo"' : ''}><i class="tick ${done ? 'y' : ''}" style="font-style:normal">${done ? '✓' : ''}</i><span class="grow"><b>${esc(r.label)}</b><small>${x ? `${qty(r.q)}${esc(x.name)}, ${n0(x.kcal)} kcal` : r.ref === 'gainer' ? 'Set up your mass gainer first' : 'Choose something'}</small></span></button><button data-act="swap" data-id="${esc(r.id)}" aria-label="Change ${esc(r.label)}">Swap</button></li>`;
}

function ideas(day, h) { return L.suggest(S, day, S.targets, h, { light: S.light, place: S.place }); }
function drawNext(day, pc, h) {
  const s = ideas(day, h), chips = `<div class="chips"><button data-act="light" class="${S.light ? 'on' : ''}" aria-pressed="${S.light}">Not hungry</button>${[['', 'Anywhere'], ['home', 'Home'], ['out', 'Out']].map(([v, l]) => `<button data-act="place" data-id="${v}" class="${S.place === v ? 'on' : ''}" aria-pressed="${S.place === v}">${l}</button>`).join('')}</div>`;
  if (s.left < 100 && s.pLeft < 10) return `<section><div class="next"><h3>That's your day done</h3><p>You've hit your calories and protein. Anything more is a bonus.</p></div></section>`;
  const r = s.list[idea % s.list.length], bits = [];
  if (!r) return '';
  if (r.p >= 10 && s.pLeft > 5) bits.push(`covers ${n0(Math.min(r.p, s.pLeft))} of the ${n0(s.pLeft)} g protein left`);
  if (S.light && r.drink) bits.push('goes down as a drink'); else if (S.light && r.fill === 1) bits.push('small for its calories');
  else if (r.rich) bits.push('nutrient-dense');
  const why = bits.join(', and is ').replace('is covers', 'covers').replace('is goes', 'goes');
  return `<section>${!day?.log.length && h >= 10.5 ? '<p class="warn">Nothing logged yet today. Add what you\'ve already eaten, or start here.</p>' : pc.state === 'behind' ? `<p class="warn">You're about ${n0(pc.gap)} kcal behind for this time of day. Here's an easy way to catch up.</p>` : ''}
    <div class="next"><small>Next up: ${s.slot.label}</small><h3>${esc(r.name)}</h3><p class="facts num">${r.est ? 'About ' : ''}${macros(r)}</p>${why ? `<small>${why[0].toUpperCase() + why.slice(1)}.</small>` : ''}
    <div class="row"><button class="go grow" data-act="logIdea" data-id="${esc(r.id)}">Log it</button><button class="grow" data-act="idea">Another idea</button></div></div>${chips}</section>`;
}

/* ---------- progress ---------- */
function drawProgress() {
  const k = today(), P = S.plan, tr = L.weightTrend(S.weights, k), now = tr?.kg ?? P.start, w = L.week(S, k, S.targets);
  const pct = P.goal === P.start ? 100 : Math.max(0, Math.min(100, 100 * (now - P.start) / (P.goal - P.start)));
  const c = L.coach(S, k), real = tr?.perWeek >= P.rate * 0.4, rate = real ? tr.perWeek : P.rate, weeks = Math.ceil((P.goal - now) / rate);
  const done = P.goal <= now, bf = w.days.filter(d => (S.days[d.key]?.log || []).some(e => e.slot === 'r1' || (e.h >= 5 && e.h < 10.5 && e.kcal >= 250))).length;
  const msg = {
    wait: ['Weigh in about 3 mornings a week', 'After two weeks I can tell whether your calories are high enough.'],
    settling: ['Giving your new target time', `Check again in ${c.days} days. Weight needs about two weeks to respond.`],
    reached: ['You reached your goal weight', 'Set a new goal in Settings, or hold here.'],
    logmore: ['Weight is moving slowly', `Only ${c.logged} of the last 14 days have food logged. Log a few more so the advice is based on real numbers.`],
    eatfirst: ['Hit your current target first', `You've averaged ${n0(c.avg || 0)} of ${n0(S.targets.kcal)} kcal. Closing that gap will do more than a higher target.`],
    raise: ['Time to eat a little more', `You're eating to target but gaining slower than planned. Try ${n0(S.targets.kcal + 150)} kcal.`],
    lower: ['Gaining faster than planned', `Quicker gain usually means more fat. Try ${n0(S.targets.kcal - 150)} kcal.`],
    ontrack: ['On track', 'Your weight is rising at a good pace. Keep the same calories.']
  }[c.type];
  return `
  <div id="hero">${drawHero()}</div>
  <header class="goal"><h1>Weight goal</h1><div class="kg num">${n1(now)} <small>kg now</small></div>
    <div class="bar" style="margin-top:16px"><i style="width:${pct}%"></i></div><div class="ends num"><span>Started ${n1(P.start)} kg</span><b>Goal ${n1(P.goal)} kg</b></div>
    <p style="margin-top:12px">${done ? 'Goal reached.' : `${n1(P.goal - now)} kg to go. ${real ? 'At your current pace' : 'At your planned pace'}, about ${weeks < 104 ? nice(L.addDays(k, weeks * 7), { month: 'long', year: 'numeric' }) : 'two years or more'}.`}</p></header>
  <section><div class="head"><h2>${S.weights[k] ? "Today's weigh-in" : 'Weigh in'}</h2></div><div class="step" style="margin:0"><button data-act="kg" data-n="-0.1" aria-label="0.1 kg less">−</button><input id="kg" inputmode="decimal" aria-label="Weight in kg" value="${n1(S.weights[k] ?? tr?.latest.kg ?? P.start)}"><button data-act="kg" data-n="0.1" aria-label="0.1 kg more">+</button><button class="go" style="width:auto;font-size:17px;padding:0 20px" data-act="saveKg">Save</button></div>
    <div class="note"><h3>${msg[0]}</h3><p class="soft">${msg[1]}</p>${c.by ? `<button class="go" style="margin-top:12px" data-act="adjust" data-n="${c.by}">Change target to ${n0(S.targets.kcal + c.by)}</button>` : ''}</div></section>
  <section><h2>Your week</h2><small>Each box fills up toward that day's target. A tick means you got there.</small>${drawGrid(k)}
    <div class="stats num" style="margin-top:18px"><div><b>${w.full} of 7</b><small>days on your calorie target</small></div><div><b>${bf} of 7</b><small>mornings with a real breakfast</small></div></div></section>
  <section><h2>Weight gained each week</h2><div class="chart" data-chart="gain"></div></section>
  <section><h2>Weight</h2><div class="chart" data-chart="weight"></div></section>
  <section id="journey"><h2>Progress photos</h2><div id="shots" style="margin-top:12px"></div><input type="file" id="shotFile" accept="image/*" aria-label="Choose a photo" tabindex="-1">
    <p class="soft" style="margin-top:10px">Photos stay in this app on this phone. They are never sent anywhere and aren't in backups, so keep the originals in Photos.</p></section>
  <section><h2>Last 14 days</h2><div class="chips" style="margin-bottom:12px">${Object.entries(CH).map(([id, c]) => `<button data-act="chart" data-id="${id}" class="${id === chart ? 'on' : ''}" aria-pressed="${id === chart}">${c[3]}</button>`).join('')}</div><div class="chart" data-chart="${chart}"></div>
    <details><summary>Show the numbers</summary><p class="soft">Protein, carbs and fat in g, water in ml.</p><table class="num"><tr><th>Day</th><th>kcal</th><th>Protein</th><th>Carbs</th><th>Fat</th><th>Water</th><th>kg</th></tr>${L.week(S, k, S.targets, 14).days.reverse().map(d => `<tr><td>${nice(d.key, { day: 'numeric', month: 'short' })}</td><td>${d.logged ? n0(d.kcal) : '–'}</td><td>${d.logged ? n0(d.p) : '–'}</td><td>${d.logged ? n0(d.c) : '–'}</td><td>${d.logged ? n0(d.f) : '–'}</td><td>${d.water ? n0(d.water) : '–'}</td><td>${S.weights[d.key] ?? '–'}</td></tr>`).join('')}</table></details></section>`;
}

const CH = { kcal: ['--kcal', 'kcal', 'kcal', 'Calories'], p: ['--prot', 'g', 'protein', 'Protein'], c: ['--kcal', 'g', 'carbs', 'Carbs'], f: ['--kcal', 'g', 'fat', 'Fat'], water: ['--water', 'ml', 'water', 'Water'] };
// Every nutrient that matters, one row each: 7 days as boxes that fill up.
function drawGrid(k) {
  const rows = L.weekGrid(S, k);
  return `<div class="grid num"><div><span></span>${rows[0].cells.map((c, i) => `<b class="${i === 6 ? 'now' : ''}">${nice(c.day, { weekday: 'narrow' })}</b>`).join('')}</div>${rows.map(r => `<div><span><b>${r.name}</b><small>${r.avg === null ? 'goal' : 'avg'} ${r.unit === 'ml' ? `${n1((r.avg ?? r.goal) / 1000)} L` : `${n0(r.avg ?? r.goal)}${r.unit === 'g' ? ' g' : ''}`}</small></span>${r.cells.map(c => `<button class="cell ${c.hit ? 'hit' : ''}" data-act="goDay" data-day="${c.day}" aria-label="${nice(c.day)}, ${r.name} ${n0(c.v)} of ${n0(r.goal)} ${r.unit}"><i style="height:${c.v > 0 ? Math.max(8, 100 * c.share) : 0}%"></i>${c.hit ? '<em>✓</em>' : ''}</button>`).join('')}</div>`).join('')}</div>`;
}
let chart = 'kcal'; // which nutrient the 14-day chart shows
function drawCharts() {
  document.querySelectorAll('[data-chart]').forEach(el => el.dataset.chart === 'weight' ? weightChart(el) : el.dataset.chart === 'gain' ? gainChart(el) : barChart(el, el.dataset.chart));
}
function barChart(el, k) {
  const [col, unit, word] = CH[k], target = { ...L.macroTargets(S.targets), ...S.targets }[word], days = L.week(S, today(), S.targets, 14).days, W = el.clientWidth, H = 150, B = 22, top = 20;
  if (!days.some(d => d[k])) { el.innerHTML = `<p class="soft">Your ${word === 'kcal' ? 'calories' : word} will show here once you start logging.</p>`; return; }
  const max = Math.max(target * 1.1, ...days.map(d => d[k])), y = v => H - B - (H - B - top) * v / max, bw = W / days.length;
  const rest = `Target ${n0(target)} ${unit}. Tap a bar for its day.`;
  el.innerHTML = `<div class="read num">${rest}</div><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${word} for the last 14 days">
    ${days.map((d, i) => { const x = i * bw + 2, h = H - B - y(d[k]), w = Math.min(24, bw - 4), x0 = x + (bw - 4 - w) / 2, r = Math.min(4, h); return `${h > 0 ? `<path d="M${x0} ${H - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z" fill="var(${col})"/>` : ''}<text x="${i * bw + bw / 2}" y="${H - 5}" text-anchor="middle">${nice(d.key, { weekday: 'narrow' })}</text>`; }).join('')}
    <line x1="0" x2="${W}" y1="${y(target)}" y2="${y(target)}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 4"/><line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" stroke="var(--line)"/></svg>`;
  hover(el, rest, x => { const d = days[Math.max(0, Math.min(13, Math.floor(x / bw)))]; return `${nice(d.key)}: ${d[k] ? `${n0(d[k])} ${unit}` : 'nothing logged'}`; });
}
// Up is good here, so a week that lost weight hangs below the line.
function gainChart(el) {
  const weeks = L.weeklyGain(S.weights, today()), rate = S.plan.rate, W = el.clientWidth, H = 170, B = 24, got = weeks.filter(w => w.kg !== null);
  if (!got.length) { el.innerHTML = `<p class="soft">Weigh in this week and next, and each week's gain shows here against your plan of ${showQ(rate)} kg a week.</p>`; return; }
  const hi = Math.max(rate * 1.5, ...got.map(w => w.kg)) * 1.1, lo = Math.min(0, ...got.map(w => w.kg)) * 1.25, Y = v => 18 + (H - B - 18 - (lo < 0 ? 18 : 0)) * (hi - v) / (hi - lo), bw = W / weeks.length, sign = v => `${v > 0.004 ? '+' : v < -0.004 ? '−' : ''}${showQ(Math.abs(v))}`;
  const rest = `Dashed line: your plan, ${showQ(rate)} kg a week.`;
  el.innerHTML = `<div class="read num">${rest}</div><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Weight gained in each of the last ${weeks.length} weeks">
    ${weeks.map((w, i) => { const x = i * bw + bw / 2; if (w.kg === null) return `<text x="${x}" y="${H - 5}" text-anchor="middle">${nice(w.to, { day: 'numeric', month: 'short' })}</text>`; const y = Math.min(Y(0), Y(w.kg)), h = Math.max(2, Math.abs(Y(0) - Y(w.kg))); return `<rect x="${x - 14}" y="${y}" width="28" height="${h}" rx="4" fill="var(--kcal)" ${w.kg < 0 ? 'opacity=".5"' : ''}/><text class="val" x="${x}" y="${w.kg < 0 ? y + h + 14 : y - 5}" text-anchor="middle">${sign(w.kg)}</text><text x="${x}" y="${H - 5}" text-anchor="middle">${i === weeks.length - 1 ? 'Now' : nice(w.to, { day: 'numeric', month: 'short' })}</text>`; }).join('')}
    <line x1="0" x2="${W}" y1="${Y(rate)}" y2="${Y(rate)}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 4"/><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)"/></svg>`;
  hover(el, rest, x => { const w = weeks[Math.max(0, Math.min(weeks.length - 1, Math.floor(x / bw)))]; return `${nice(w.from, { day: 'numeric', month: 'short' })} to ${nice(w.to, { day: 'numeric', month: 'short' })}: ${w.kg === null ? 'not enough weigh-ins' : sign(w.kg) + ' kg'}`; });
}
function weightChart(el) {
  const k = today(), all = Object.entries(S.weights).map(([d, kg]) => ({ d, kg, x: L.daysBetween(k, d) })).filter(p => p.x <= 0 && p.x > -90).sort((a, b) => a.x - b.x);
  if (all.length < 2) { el.innerHTML = '<p class="soft">Two or more weigh-ins will draw your trend here.</p>'; return; }
  // Trend = average of the 7 days up to each weigh-in.
  for (const p of all) { const a = all.filter(q => q.x <= p.x && q.x > p.x - 7); p.t = a.reduce((s, q) => s + q.kg, 0) / a.length; }
  const W = el.clientWidth, H = 200, B = 24, R = 34, x0 = all[0].x, vals = all.map(p => p.kg);
  let lo = Math.min(...vals), hi = Math.max(...vals); const showGoal = S.plan.goal - hi < 3 && S.plan.goal > lo; if (showGoal) hi = Math.max(hi, S.plan.goal);
  lo = Math.floor(lo - 0.3); hi = Math.ceil(hi + 0.3);
  const X = v => 6 + (W - R - 12) * (v - x0) / (-x0 || 1), Y = v => H - B - (H - B - 12) * (v - lo) / (hi - lo), step = Math.max(1, Math.ceil((hi - lo) / 4));
  const grid = []; for (let v = lo; v <= hi; v += step) grid.push(v);
  const rest = 'Dots are weigh-ins, the line is your 7-day average.';
  el.innerHTML = `<div class="read num">${rest}</div><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Weight over time">
    ${grid.map(v => `<line x1="0" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${W}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    ${showGoal ? `<line x1="0" x2="${W - R}" y1="${Y(S.plan.goal)}" y2="${Y(S.plan.goal)}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 4"/><text x="4" y="${Y(S.plan.goal) - 5}">Goal</text>` : ''}
    ${all.map(p => `<circle cx="${X(p.x)}" cy="${Y(p.kg)}" r="4" fill="var(--soft)" opacity=".5"/>`).join('')}
    <polyline points="${all.map(p => `${X(p.x)},${Y(p.t)}`).join(' ')}" fill="none" stroke="var(--kcal)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="0" y="${H - 4}">${nice(all[0].d, { day: 'numeric', month: 'short' })}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">Today</text></svg>`;
  hover(el, rest, x => { const p = all.reduce((a, b) => Math.abs(X(b.x) - x) < Math.abs(X(a.x) - x) ? b : a); return `${nice(p.d)}: ${n1(p.kg)} kg, average ${n1(p.t)}`; });
}
function hover(el, rest, text) {
  const svg = el.querySelector('svg'), out = el.querySelector('.read');
  const at = e => { out.textContent = text(e.clientX - svg.getBoundingClientRect().left); };
  svg.onpointermove = at; svg.onpointerdown = at; svg.onpointerleave = e => { if (e.pointerType === 'mouse') out.textContent = rest; };
}

/* ---------- settings ---------- */
function drawSettings() {
  const T = S.targets, g = L.resolve('gainer', S);
  return `<section class="top"><h1>Settings</h1></section>
  <section><h2>Daily targets</h2><div class="two"><label>Calories<input id="tk" inputmode="numeric" value="${T.kcal}"></label><label>Protein, g<input id="tp" inputmode="numeric" value="${T.protein}"></label><label>Water, ml<input id="tw" inputmode="numeric" value="${T.water}"></label><label>Goal weight, kg<input id="tg" inputmode="decimal" value="${n1(S.plan.goal)}"></label></div><button class="go wide" style="margin-top:14px" data-act="saveTargets">Save targets</button>
    <button class="link" data-act="editBody">Recalculate from my body and goal weight</button></section>
  <section><h2>Mass gainer</h2>${g ? `<button class="item" data-act="editFood" data-id="gainer"><span class="grow"><b>${esc(g.name)}</b><small>${esc(g.serving)}, ${macros(g)}</small></span><span class="soft">Edit</span></button>` : '<p class="soft" style="margin:6px 0 12px">Add it once and it becomes a one-tap shake.</p><button class="go" data-act="gainer">Set up mass gainer</button>'}</section>
  <section><div class="head"><h2>My foods</h2></div><div class="row" style="margin-bottom:6px"><button class="grow" data-act="newFood">New food</button><button class="grow" data-act="newRecipe">New recipe</button></div>${S.foods.filter(f => f.id !== 'gainer').length ? `<ul>${S.foods.filter(f => f.id !== 'gainer').map(f => `<li><button class="item" data-act="editFood" data-id="${esc(f.id)}"><span class="grow"><b>${esc(f.name)}</b><small>${esc(f.serving)}, ${macros(f)}</small></span><span class="soft">Edit</span></button></li>`).join('')}</ul>` : '<p class="soft">Foods you scan or look up, recipes and saved meals appear here.</p>'}</section>
  <section id="sheetLink">${drawSheet()}</section>
  <section><h2>Backup</h2><p class="soft" style="margin:6px 0 12px">Your full log lives only on this phone. Save a backup to Files or iCloud Drive now and then. ${S.backup ? `Last backup: ${nice(S.backup)}.` : 'No backup yet.'}</p>
    <div class="row"><button class="go grow" data-act="backup">Save a backup</button><label class="grow" style="margin:0"><input type="file" id="restore" accept=".json,application/json"><button class="wide" data-act="restore">Restore</button></label></div></section>
  <section><h2>About the numbers</h2><p class="soft" style="margin-top:6px">Restaurant and home foods are typical estimates. Targets come from a standard formula and are a starting point, so trust your weight trend over them. Barcode data comes from <a href="https://world.openfoodfacts.org" style="color:inherit">Open Food Facts</a> under the Open Database License. A scan sends them the barcode and a brand search sends the words you typed. Your weight, targets and log are never included. Foods you describe are worked out on this phone from USDA survey data (FNDDS 2019–2020), and nothing is sent.</p><p class="soft" style="margin-top:10px">Version ${VERSION}</p></section>`;
}

// Safari, the Home Screen app and a computer each keep their own log and their
// own connection, which is easy to miss, so Today says when this one isn't linked.
const HIDE = 'bulklog.nosheet', copyName = () => standalone() ? 'the Home Screen app' : /iPhone|iPad/.test(navigator.userAgent) ? 'Safari on your phone, not the Home Screen app' : "this computer's browser, not your phone";
function syncNote() {
  const s = Sheet.status(); let hid = false; try { hid = !!localStorage.getItem(HIDE); } catch { /* show it */ }
  if (s ? !s.error : hid) return '';
  return `<section><div class="note" style="margin:0"><h3>${s ? "Your widget isn't up to date" : "This copy isn't linked to your widget"}</h3><p style="margin-top:4px">${s ? esc(s.error) : 'What you log here stays here until you connect your Google Sheet.'}</p>
    <div class="row" style="margin-top:10px"><button class="go grow" data-act="${s ? 'sheetSend' : 'goSheet'}">${s ? 'Send again' : 'Connect'}</button>${s ? '' : '<button class="grow" data-act="hideSheet">I don\'t use it</button>'}</div></div></section>`;
}

function drawSheet() {
  const s = Sheet.status();
  if (!s) return `<h2>Google Sheet</h2><p class="soft" style="margin:6px 0 0">Optional. Sends your daily totals, targets and weigh-ins to a sheet in your own Google account. Foods stay on this phone.</p><p class="note"><b>Not connected here.</b> You're in ${copyName()}. Each copy of the app keeps its own log, so connect the one you log in.</p><p class="soft" style="margin-top:10px"><a href="https://github.com/TY8698123/bulk-log/tree/main/google-sheet" style="color:inherit">How to set it up</a></p>
    <label>Web app link<input id="sl" type="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://script.google.com/…/exec"></label><p class="err" id="slErr" role="alert"></p><button class="go wide" data-act="sheetConnect">Connect</button>`;
  const when = s.last ? new Date(s.last).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'not yet';
  return `<h2>Google Sheet</h2><p class="soft" style="margin:6px 0 12px">Connected in ${copyName()}. Last sent: ${when}.${s.has ? ` It has your goal as <b>${n1(s.has.goal)} kg</b> and <b>${n0(s.has.kcal)} kcal</b> a day, and the widget catches up within about an hour.` : ''}</p>${s.error ? `<p class="err" style="margin:0 0 12px">${esc(s.error)}</p>` : ''}<div class="row"><button class="grow" data-act="sheetSend">Send now</button><button class="grow" data-act="sheetOff">Disconnect</button></div><button class="wide" style="margin-top:10px" data-act="sheetCopy">Copy the link for another copy of the app</button>`;
}

/* ---------- first run and body form ---------- */
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function bodyForm(first) {
  const b = S.body || {}, P = S.plan || {};
  return `${first ? '' : '<div class="head"><h2>Body and goal</h2><button class="x" data-act="close" aria-label="Close">✕</button></div>'}
  <div class="two"><label>Weight now, kg<input id="bw" inputmode="decimal" value="${esc(first ? '' : n1(L.weightTrend(S.weights, today())?.kg ?? b.weight ?? ''))}"></label><label>Goal weight, kg<input id="bg" inputmode="decimal" value="${esc(P.goal ?? '')}"></label>
  <label>Height, cm<input id="bh" inputmode="decimal" value="${esc(b.height ?? '')}"></label><label>Age<input id="ba" inputmode="numeric" value="${esc(b.age ?? '')}"></label>
  <label>Formula<select id="bf"><option value="male">Male</option><option value="female" ${b.formula === 'female' ? 'selected' : ''}>Female</option></select></label><label>Workouts a week<select id="bs">${[0, 1, 2, 3, 4, 5, 6, 7].map(n => `<option ${n === (b.sessions ?? 4) ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
  <label>Speed of gain<select id="br">${[[0.15, 'Slow and lean, 0.15 kg a week'], [0.25, 'Steady, 0.25 kg a week'], [0.4, 'Faster, 0.4 kg a week']].map(([v, l]) => `<option value="${v}" ${v === (P.rate ?? 0.25) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <div id="calc"></div><p class="err" id="err" role="alert"></p><button class="go wide" data-act="saveBody" data-id="${first ? 'first' : ''}">${first ? 'Start logging' : 'Use these targets'}</button>`;
}
const num = id => { const v = parseFloat(String($(id)?.value ?? '').replace(',', '.')); return Number.isFinite(v) ? v : NaN; };
function readBody() {
  const b = { weight: num('#bw'), height: num('#bh'), age: num('#ba'), formula: $('#bf').value, sessions: +$('#bs').value, rate: +$('#br').value }, goal = num('#bg');
  const bad = !(b.weight >= 35 && b.weight <= 250) ? 'Enter your weight in kg.' : !(goal >= 35 && goal <= 250) ? 'Enter a goal weight in kg.' : goal < b.weight ? 'This app is built for gaining, so the goal should be above your weight now.'
    : !(b.height >= 120 && b.height <= 230) ? 'Enter your height in cm.' : !(b.age >= 18 && b.age <= 100) ? 'Enter your age. The formula is for adults, 18 and over.' : '';
  return { b, goal, bad };
}
function showCalc() {
  if (!$('#calc')) return;
  const { b, bad } = readBody(), t = !bad && L.targets(b);
  $('#calc').innerHTML = t ? `<div class="sum num"><small>Your starting targets</small><b>${n0(t.kcal)} kcal</b>${t.protein} g protein and ${n0(t.water)} ml water a day</div>` : '';
}
const drawSetup = () => `<header class="glass" style="min-height:230px"><div class="level" style="height:38%"><svg viewBox="0 0 400 14" preserveAspectRatio="none"><path d="M0 14V7C50 0 90 0 140 6S250 14 300 8 370 2 400 6V14z"/></svg></div><h1 style="font-size:38px;margin-top:auto">Fill the glass,<br>gain the weight</h1><p class="sub">Two minutes to set up.</p></header>
  ${standalone() ? '' : `<section><div class="note" style="margin:0"><h3>On iPhone, do this first</h3><p>In Safari, tap Share, then Add to Home Screen, and open the app from there. The home screen app keeps its own separate log.</p></div></section>`}
  <section><h2>About you</h2><small>Stays on this phone.</small>${bodyForm(true)}</section>`;

/* ---------- sheets ---------- */
let stopCam = null, ctx = {};
function sheet(html, focus) {
  stopCam?.(); stopCam = null;
  $('#sheetBody').innerHTML = html;
  const d = $('#sheet'); if (!d.open) d.showModal(); d.scrollTop = 0;
  if (focus) $(focus)?.focus();
}
const closeSheet = () => $('#sheet').close();
const head = t => `<div class="head"><h2>${esc(t)}</h2><button class="x" data-act="close" aria-label="Close">✕</button></div>`;

// mode: log | fav | swap
function addSheet(mode = 'log', slot) {
  ctx = { mode, slot };
  sheet(`${head(mode === 'fav' ? 'Choose a favourite' : mode === 'ing' ? 'Add an ingredient' : mode === 'swap' ? 'Swap ' + S.routine.find(r => r.id === slot).label.toLowerCase() : 'Add food')}
    <input id="q" type="search" placeholder="What did you eat?" aria-label="Type a food or a whole meal" enterkeyhint="search" autocomplete="off" style="margin:0"><div id="meal" style="margin-top:12px"></div>
    <div class="tools"><button data-act="scan" data-keep="1">Scan</button><button data-act="newFood" data-keep="1">New food</button>${mode === 'ing' ? '<button data-act="recBack">Back to recipe</button>' : '<button data-act="newRecipe" data-keep="1">New recipe</button>'}${mode === 'log' ? '<button data-act="quick">Quick add</button>' : ''}</div><ul id="hits"></ul>`);
  showHits();
}
function showHits() {
  const q = $('#q').value.trim(); let list;
  if (q) list = L.search(q, S).slice(0, 30);
  else if (ctx.mode === 'swap') { const kind = ctx.slot === 'r1' ? 'breakfast' : 'snack'; list = L.search('', S).filter(r => r.when.includes(kind) && r.kcal >= 200).sort((a, b) => (b.combo ? 1 : 0) - (a.combo ? 1 : 0)); }
  else {
    const n = {}; for (let i = 0; i < 30; i++) for (const e of S.days[L.addDays(today(), -i)]?.log || []) if (e.ref) n[e.ref] = (n[e.ref] || 0) + 1;
    const used = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 12).map(id => L.resolve(id, S)).filter(Boolean), have = new Set(used.map(r => r.id));
    list = [...used, ...L.search('', S).filter(r => !have.has(r.id))].slice(0, 60);
  }
  // A recipe is made of plain foods, so built-in meals and other recipes are left out.
  if (ctx.mode === 'ing') list = list.filter(r => !r.items);
  const d = q ? D.describe(q, S) : { items: [], unknown: [] }, many = d.items.length > 1, t = total(d.items);
  $('#meal').innerHTML = !q ? `<p class="soft">Type it the way you'd say it, such as “2 eggs, toast and a latte”.</p>` : !d.items.length ? '' : `<button class="go wide" data-act="meal">${many ? `Check ${d.items.length} foods` : `${esc(qty(d.items[0].q === 1 || d.items[0].m[d.items[0].at].gram ? 1 : d.items[0].q))}${esc(d.items[0].name)}`}, about ${n0(t.kcal)} kcal</button>`;
  // One food: the person's own first, then everything else it could be. A whole meal: what was understood.
  const own = many ? [] : list.slice(0, q ? 8 : 60), have = new Set(own.map(r => r.id)); ctx.found = many ? d.items : q ? D.matches(q, S, 25).filter(i => !have.has(i.ref)) : [];
  $('#hits').innerHTML = own.map(r => `<li class="li"><button class="item" data-act="pick" data-id="${esc(r.id)}"><span class="grow"><b>${esc(r.name)}</b><small>${esc(r.serving)}, ${r.est ? 'about ' : ''}${macros(r)}</small></span></button>${ctx.mode === 'log' ? `<button class="plus" data-act="quickLog" data-id="${esc(r.id)}" aria-label="Log one ${esc(r.name)}">+</button>` : ''}</li>`).join('')
    + ctx.found.map((i, n) => foundRow(i, many ? 'meal' : 'take', n)).join('') + (q ? `<li style="padding:12px 0">${own.length + ctx.found.length ? '' : `<p class="soft" style="margin-bottom:10px">${D.ready() ? 'No match yet. Try simpler words.' : 'Still loading the food list.'}</p>`}<button class="wide" data-act="online">Search packaged foods by brand</button></li>` : '');
}

function portion(id, opts = {}) {
  const r = L.resolve(id, S); if (!r) return;
  const e = opts.entry, mode = opts.mode || 'log', q = opts.q ?? e?.q ?? 1, base = e ? { ...r, ...e.u, name: e.name, serving: e.serving, g: e.serving === r.serving ? r.g : 0 } : r;
  ctx = { ...ctx, mode, r: base, id, entry: e, favI: opts.favI };
  sheet(portionBody(base, q, mode, e)); showSum();
}
function portionBody(r, q, mode, e) {
  return `${head(r.name)}<p class="soft">${r.serving ? `1 serving is ${esc(r.serving)}` : ''}</p>
    <div class="step"><button data-act="q" data-n="-0.5" aria-label="Less">−</button><input id="pq" inputmode="decimal" aria-label="Servings" value="${n1(q)}"><button data-act="q" data-n="0.5" aria-label="More">+</button></div>
    ${r.g ? `<label>Or by weight, g or ml<input id="pg" inputmode="decimal" value="${n1(r.g * q)}"></label>` : ''}${e ? `<label>Time<input id="pt" type="time" value="${clock(e.h)}"></label>` : ''}
    <div class="sum num" id="sum"></div>
    ${e ? '<div class="row"><button class="grow" data-act="delEntry">Delete</button><button class="go grow" data-act="saveEntry">Save</button></div>' : `<button class="go wide" data-act="${mode === 'fav' ? 'saveFav' : mode === 'ing' ? 'recPut' : mode === 'swap' ? 'saveSwap' : 'logPortion'}">${mode === 'fav' ? 'Save favourite' : mode === 'ing' ? 'Add to recipe' : mode === 'swap' ? 'Use this' : 'Log it'}</button>`}
    ${mode === 'log' && ctx.id ? '<button class="wide" style="margin-top:10px" data-act="toFav">Save as favourite</button>' : ''}${mode === 'swap' ? '' : `<button class="wide" style="margin-top:10px" data-act="editDetails">${r.items ? 'Edit ingredients' : 'Edit name and nutrition'}</button>`}`;
}
function showSum() { const q = num('#pq'), r = ctx.r, ok = q > 0; if ($('#sum')) $('#sum').innerHTML = ok ? `<b>${n0(r.kcal * q)} kcal</b>${n0(r.p * q)} g protein, ${n0(r.c * q)} g carbs, ${n0(r.f * q)} g fat` : 'Enter an amount.'; return ok ? q : null; }

// o: food (editing), entry (a logged item being corrected), back (return to the amount), code, name, per100, g, note, gainer
function foodForm(o = {}) {
  const f = o.food, v = x => esc(x === null || x === undefined || x === '' ? '' : n1(x)), p = o.per100, isG = o.gainer || f?.id === 'gainer';
  const nums = `<label>Protein, g<input id="fp" inputmode="decimal" value="${v(f?.p ?? p?.p)}"></label><label>Carbs, g<input id="fc" inputmode="decimal" value="${v(f?.c ?? p?.c)}"></label><label>Fat, g<input id="ff" inputmode="decimal" value="${v(f?.f ?? p?.f)}"></label>`;
  ctx = { ...ctx, form: o, hits: [] };
  sheet(`${head(f ? 'Edit food' : isG ? 'Your mass gainer' : 'New food')}${o.note ? `<p class="note" style="margin:0 0 4px">${esc(o.note)}</p>` : ''}
    ${isG && !f && !o.code ? '<button class="wide" data-act="scan" data-keep="gainer">Scan the barcode instead</button>' : ''}
    <label>Brand and name<input id="fn" autocomplete="off" placeholder="Quaker quick oats" value="${esc(f?.name || o.name || (isG ? 'Mass gainer shake' : ''))}"></label>
    <div class="row" style="margin-top:10px"><button class="grow" data-act="fillIn">Fill in for me</button><button class="grow" data-act="find">Search brands</button></div><div id="net" aria-live="polite"></div>
    ${f ? `<p class="soft" style="margin-top:16px">Numbers for one serving${f.g ? '' : f.serving ? ` (${esc(f.serving)})` : ''}.</p><div class="two"><label>Serving size, g or ml<input id="fg" inputmode="decimal" placeholder="Optional" value="${v(f.g || '')}"></label><label>Energy, kcal<input id="fk" inputmode="decimal" value="${v(f.kcal)}"></label>${nums}</div><button class="wide" id="fscale" style="margin-top:12px" data-act="scaleFood" hidden></button>`
    : `<div class="two"><label>Label numbers are<select id="fb"><option value="serving">Per serving</option><option value="100" ${p ? 'selected' : ''}>Per 100 g or ml</option></select></label><label>Energy in<select id="fu"><option>kcal</option><option>kJ</option></select></label>
    <label id="fgl">Serving on label, g<input id="fg" inputmode="decimal"></label><label>${isG ? 'You take, g' : 'You eat, g'}<input id="fa" inputmode="decimal" value="${v(p ? o.g : '')}"></label>
    <label>Energy<input id="fk" inputmode="decimal" value="${v(p?.kcal)}"></label>${nums}</div>`}
    <div class="sum num" id="fsum" hidden></div><p class="err" id="err" role="alert"></p>
    <button class="go wide" data-act="saveFood">${f || isG || ctx.mode === 'none' ? 'Save' : 'Save and choose amount'}</button>
    ${o.entry ? `<p class="soft" style="margin-top:10px">${f.id ? 'Changes this entry and what you log from now on. Other past entries stay as they are.' : 'Changes this entry only.'}</p>` : f && S.foods.some(x => x.id === f.id) ? `<button class="wide" style="margin-top:10px" data-act="delFood">${L.builtIn(f.id) ? 'Go back to the original numbers' : 'Delete this food'}</button>` : ''}`);
  ctx.baseG = f?.g || 0; formSum();
}
function readForm() {
  const edit = !$('#fb'), basis = edit ? 'serving' : $('#fb').value, g = num('#fg') || 0, use = edit ? g : num('#fa') || 0, raw = { basis, unit: edit ? 'kcal' : $('#fu').value, g, use, kcal: num('#fk'), p: num('#fp'), c: num('#fc') || 0, f: num('#ff') || 0 };
  const name = $('#fn').value.trim().slice(0, 80);
  let bad = !name ? 'Give it a name.' : !(raw.kcal >= 0) ? 'Enter the energy from the label.' : !(raw.p >= 0) ? 'Enter the protein from the label (0 is fine).' : basis === '100' && !(use > 0) ? 'Enter how much you have, in g or ml.' : basis === 'serving' && use > 0 && !(g > 0) ? 'Enter the serving size on the label too, or leave both blank.' : [raw.kcal, raw.p, raw.c, raw.f, g, use].some(x => x < 0 || x > 20000) ? 'One of these numbers looks too big or is negative.' : '';
  const out = bad ? null : L.fromLabel(raw), grams = basis === '100' ? use : use || g;
  return { bad, name, out, grams };
}
function formSum() {
  if (!$('#fsum')) return; const r = readForm(), el = $('#fsum'); if ($('#fgl')) $('#fgl').style.visibility = $('#fb').value === '100' ? 'hidden' : '';
  // A new serving size can mean "the label was wrong" or "I eat more", so offer to scale rather than guess.
  const sc = $('#fscale'), g = num('#fg'); if (sc) { sc.hidden = !(ctx.baseG && g > 0 && g !== ctx.baseG); sc.textContent = `Scale the numbers from ${n1(ctx.baseG)} to ${n1(g || 0)}`; }
  el.hidden = !r.out; if (r.out) el.innerHTML = `<b>${n0(r.out.kcal)} kcal</b>${n0(r.out.p)} g protein ${r.grams ? `in ${n1(r.grams)} g` : 'per serving'}${L.looksOff(r.out) ? '<br><small>These numbers do not quite add up. Check the label, and whether it is kcal or kJ.</small>' : ''}`;
}

/* ---------- finding a food online ---------- */
async function find() {
  const q = $('#fn').value.trim(), box = $('#net'), turn = ++asking; if (!q) return void (box.innerHTML = '<p class="err">Type the brand and name first.</p>');
  $('#fn').blur(); box.innerHTML = '<p class="soft" style="margin-top:12px">Searching. This can take a few seconds.</p>';
  const { hits, error } = await findOnline(q);
  if (turn !== asking || !box.isConnected) return;
  ctx.hits = hits;
  box.innerHTML = hits.length ? `<p class="soft" style="margin-top:12px">Tap the closest one, then change anything you like. Numbers are per 100 g or ml.</p><ul>${hits.map((h, i) => `<li><button class="item" data-act="useHit" data-i="${i}"><span class="grow"><b>${esc(L.fullName(h))}</b><small>${h.size ? esc(h.size) + ', ' : ''}${n0(h.per100.kcal)} kcal, ${n1(h.per100.p)} g protein</small></span></button></li>`).join('')}</ul>`
    : `<p class="${error ? 'err' : 'soft'}" style="margin-top:12px">${esc(error || 'No match with full nutrition. Try fewer words, such as just the brand and product, or fill in the label below.')}</p>`;
}
function useHit(h) {
  const put = (id, v) => { $(id).value = v === null || v === undefined ? '' : n1(v); }, edit = !$('#fb');
  if (edit) { if (!(num('#fg') > 0)) put('#fg', h.g); ctx.baseG = num('#fg'); } else { $('#fb').value = '100'; $('#fu').value = 'kcal'; if (!(num('#fa') > 0)) put('#fa', h.g); $('#fn').value = L.fullName(h); }
  const k = edit ? num('#fg') / 100 : 1;
  for (const [id, key] of [['#fk', 'kcal'], ['#fp', 'p'], ['#fc', 'c'], ['#ff', 'f']]) put(id, h.per100[key] === null ? null : h.per100[key] * k);
  ctx.form.found = h.code;
  $('#net').innerHTML = `<p class="note">Filled in from “${esc(L.fullName(h))}” (${esc(h.from)}). ${h.code ? 'Check it against the pack and change' : 'Change'} anything that's off.</p>`;
  formSum();
}

/* ---------- a meal in plain words ---------- */
let guess = null; // the foods worked out from what was typed, while they are being checked
const total = items => items.reduce((t, i) => { const n = D.nutrition(i); for (const k in t) t[k] += n[k]; return t; }, { kcal: 0, p: 0, c: 0, f: 0 });
const showQ = v => (Math.round(v * 100) / 100).toString();
const howMany = i => i.m[i.at].gram ? `${n0(i.q)} ${i.m[i.at].label}` : `${qty(i.q)}${i.m[i.at].label}`;
function readMeal(q) {
  if (!q) return; const { items, unknown } = D.describe(q, S); guess = { q, items, unknown }; ctx = { mode: ctx.mode, slot: ctx.slot };
  if (items.length) return guessSheet();
  sheet(`${head("I don't know that one")}<p>Try other words, or search packaged foods by brand.</p><label>What did you eat?<input id="aq" autocomplete="off" enterkeyhint="search" value="${esc(q)}"></label><button class="go wide" style="margin-top:12px" data-act="mealAgain">Try again</button>
    <div class="row" style="margin-top:10px"><button class="grow" data-act="mealBrand">Search brands</button><button class="grow" data-act="mealForm">Type it in</button></div>`);
}
function guessSheet() {
  const m = ctx.mode, opt = (x, i, at) => `<option value="${i}" ${i === at ? 'selected' : ''}>${x.gram ? (x.label === 'g' ? 'grams' : 'ml') : esc(x.label) + (x.g && !/\d ?(g|ml)\b/.test(x.label) ? `, ${n0(x.g)} g` : '')}</option>`;
  sheet(`${head('Check your meal')}<label style="margin-top:0">What you had<input id="aq" autocomplete="off" enterkeyhint="search" value="${esc(guess.q)}"></label><button class="wide" id="aagain" style="margin-top:10px" data-act="mealAgain" hidden>Update</button>
    <ul style="margin-top:8px">${guess.items.map((i, n) => `<li class="got"><div class="li"><button class="item" data-act="mealSwap" data-i="${n}"><span class="grow"><b>${esc(i.name)}</b><small id="ak${n}" class="num"></small></span><span class="do">Change</span></button><button class="plus del" data-act="mealDel" data-i="${n}" aria-label="Remove ${esc(i.name)}">✕</button></div>
      <div class="how"><input data-mq="${n}" inputmode="decimal" aria-label="Amount of ${esc(i.name)}" value="${showQ(i.q)}"><select data-mm="${n}" aria-label="Measure for ${esc(i.name)}">${i.m.map((x, k) => opt(x, k, i.at)).join('')}</select></div>
      ${i.missed.length || i.unsure ? `<p class="flag">${i.missed.length ? `I don't know “${esc(i.missed.join(' '))}”, so this is the plain version.` : 'Check the amount. I had to guess the size.'}</p>` : ''}</li>`).join('')}</ul>
    ${guess.unknown.length ? `<p class="note">I left out ${guess.unknown.map(u => `“${esc(u)}”`).join(' and ')} because I don't know it. Reword it above, or add it separately.</p>` : ''}<div class="sum num" id="asum"></div>
    ${m === 'log' ? '<label class="check" style="margin:0 0 14px"><input type="checkbox" id="akeep">Save as a favourite too</label>' : ''}<p class="err" id="err" role="alert"></p>
    <button class="go wide" data-act="mealDone">${m === 'fav' ? 'Save favourite' : m === 'ing' ? 'Add to recipe' : m === 'swap' ? 'Use this' : 'Log it'}</button><p class="soft" style="margin-top:10px">Typical values, not a label. Change any amount that looks wrong.</p>`);
  guessSum();
}
function guessSum() {
  guess.items.forEach((i, n) => { $('#ak' + n).textContent = `${macros(D.nutrition(i))}${i.from && i.from.toLowerCase() !== i.name.toLowerCase() ? `. ${i.from}` : ''}`; });
  const t = total(guess.items); $('#asum').innerHTML = `<b>${n0(t.kcal)} kcal</b>${n0(t.p)} g protein, ${n0(t.c)} g carbs, ${n0(t.f)} g fat`;
}
function swapSheet(n) {
  const i = guess.items[n]; ctx = { ...ctx, swapN: n };
  sheet(`${head('Change this food')}<input id="sq" type="search" aria-label="Search foods" enterkeyhint="search" autocomplete="off" style="margin:0" value="${esc(i.typed)}"><ul id="shits" style="margin-top:8px"></ul><button class="wide" style="margin-top:12px" data-act="mealBack">Keep ${esc(i.name)}</button>`); showSwap();
}
const foundRow = (i, act, n) => `<li><button class="item" data-act="${act}" data-i="${n}"><span class="grow"><b>${esc(i.name)}</b><small>${esc(howMany(i))}, about ${macros(D.nutrition(i))}</small></span></button></li>`;
function showSwap() { ctx.found = D.matches($('#sq').value, S, 30, guess.items[ctx.swapN].asked); $('#shits').innerHTML = ctx.found.map((i, n) => foundRow(i, 'mealTake', n)).join('') || '<li><p class="soft">No match. Try fewer or simpler words.</p></li>'; }
// The food form takes one food, so several are added together.
function fillIn() {
  const q = $('#fn').value.trim(), box = $('#net'); asking++; if (!q) return void (box.innerHTML = '<p class="err">Type the food first.</p>');
  const it = D.describe(q, S).items.map(D.asFood); $('#fn').blur();
  if (!it.length) return void (box.innerHTML = '<p class="soft" style="margin-top:12px">I don\'t know that one. Try Search brands, or fill in the label below.</p>');
  const f = L.mealFood(it, '', q), g = f.g || it.reduce((s, i) => s + i.g * i.q, 0) || 100;
  useHit({ name: q, brand: '', from: `typical ${it.map(i => i.name).join(', ')}`, code: '', g, per100: { kcal: f.kcal * 100 / g, p: f.p * 100 / g, c: f.c * 100 / g, f: f.f * 100 / g } });
}

/* ---------- the goal photo and progress photos ---------- */
// The goal photo turns from grey to colour, from the feet up, as the weight goes up. The photo itself is never changed.
function drawHero() {
  const P = S.plan, now = L.weightTrend(S.weights, today())?.kg ?? P.start, goal = shots.find(p => p.kind === 'goal'), span = P.goal - P.start, gained = Math.max(0, now - P.start), pct = span > 0 ? Math.min(100, 100 * gained / span) : 100;
  if (!goal) return `<section class="nohero"><button data-act="addShot" data-kind="goal"><span>+</span><b>Add your goal photo</b><small>It goes large up here and fills with colour as you gain</small></button></section>`;
  return `<button class="hero" data-act="shot" data-id="goal" aria-label="Your goal photo, ${Math.round(pct)}% in colour"><img class="grey" src="${srcOf(goal)}" alt=""><img src="${srcOf(goal)}" alt="" style="clip-path:inset(${100 - pct}% 0 0 0)">${pct > 0 && pct < 100 ? `<i style="bottom:${pct}%"></i>` : ''}
    <span class="cap num"><b>${n1(gained)} of ${n1(Math.max(0, span))} kg gained</b><small>${pct >= 100 ? 'Full colour. You did it.' : 'The colour rises as you gain'}</small></span></button>`;
}
let shots = [], noShots = false, urls = new Map();
const srcOf = p => { if (!urls.has(p.id + p.day)) urls.set(p.id + p.day, URL.createObjectURL(new Blob([p.data], { type: 'image/jpeg' }))); return urls.get(p.id + p.day); };
const caption = p => p.kind === 'goal' ? 'Goal picture' : `${nice(p.day, { day: 'numeric', month: 'short', year: 'numeric' })}${p.kg ? `, ${n1(p.kg)} kg` : ''}`;
const shot = (p, label) => `<button class="shot" data-act="shot" data-id="${esc(p.id)}"><img src="${srcOf(p)}" alt="${esc(label)}"><b>${label}</b><small class="num">${p.kind === 'goal' ? `${n1(S.plan.goal)} kg` : caption(p)}</small></button>`;
const empty = (label, kind, more) => `<button class="shot new" data-act="addShot" data-kind="${kind}"><span>+</span><b>${label}</b><small>${more}</small></button>`;
function drawShots() {
  const top = $('#hero'), box = $('#shots'); if (top) top.innerHTML = drawHero();
  if (!box) return; const me = shots.filter(p => p.kind === 'me');
  box.innerHTML = noShots ? '<p class="soft">Photos can\'t be stored in this browser.</p>' : `<div class="shots two">${me.length ? shot(me[0], 'Start') : empty('Start', 'me', 'Add a photo of today')}${me.length > 1 ? shot(me.at(-1), 'Latest') : empty('Latest', 'me', me.length ? 'Add the next one' : 'Add this one later')}</div>
    ${me.length > 1 ? `<div class="row" style="margin-top:10px"><button class="go grow" data-act="addShot" data-kind="me">Add a photo</button><button class="grow" data-act="allShots">See all ${me.length}</button></div>` : ''}`;
}
async function loadShots() { try { shots = await Photos.list(); noShots = false; } catch { noShots = true; } drawShots(); }

/* ---------- recipes ---------- */
let draft = null; // kept while an ingredient is being chosen, and if the sheet is closed by accident
function recipeSheet() {
  ctx = { ...draft.ctx };
  const unit = i => i.g ? (/\bml\b/.test(i.serving) ? 'ml' : 'g') : '×';
  sheet(`${head(draft.id ? 'Edit recipe' : 'New recipe')}
    <label>Name<input id="rn" autocomplete="off" placeholder="Overnight oats" value="${esc(draft.name)}"></label>
    <h3 style="margin-top:20px">Ingredients</h3>${draft.items.length ? `<ul>${draft.items.map((i, n) => `<li class="li"><span class="item"><span class="grow"><b>${esc(i.name)}</b><small id="rk${n}"></small></span></span><input class="amt" data-ri="${n}" inputmode="decimal" aria-label="Amount of ${esc(i.name)}" value="${n1(i.g ? i.g * i.q : i.q)}"><span class="unit">${unit(i)}</span><button class="plus" data-act="recDel" data-i="${n}" aria-label="Remove ${esc(i.name)}">✕</button></li>`).join('')}</ul>` : '<p class="soft" style="margin-top:4px">Add each food that goes in. The app does the maths.</p>'}
    <button class="wide" style="margin-top:10px" data-act="recAdd">Add ingredient</button>
    <label>How many servings does it make?<input id="rm" inputmode="decimal" value="${esc(draft.makes)}"></label>
    <div class="sum num" id="rsum"></div><p class="err" id="err" role="alert"></p>
    <button class="go wide" data-act="recSave">${draft.entry || draft.id || ctx.mode === 'none' ? 'Save recipe' : 'Save and choose amount'}</button>
    ${draft.id ? '<button class="wide" style="margin-top:10px" data-act="recDrop">Delete this recipe</button>' : '<button class="link" data-act="recClear">Start over</button>'}`);
  recipeSum();
}
function recipeSum() {
  const makes = num('#rm'), ok = makes > 0 && makes <= 100, r = L.recount({ ...draft, makes: ok ? makes : 1 }, new Map());
  draft.items.forEach((i, n) => { $('#rk' + n).textContent = macros({ kcal: i.u.kcal * i.q, p: i.u.p * i.q }); });
  $('#rsum').hidden = !draft.items.length;
  $('#rsum').innerHTML = `<b>${n0(r.kcal)} kcal</b>${n0(r.p)} g protein, ${n0(r.c)} g carbs, ${n0(r.f)} g fat${ok && makes !== 1 ? ' per serving' : ''}`;
  return ok ? r : null;
}
function openRecipe(d, c) { draft = { id: '', name: '', makes: 1, ...d, items: (d.items || []).map(i => ({ ...i })), ctx: { mode: 'log', ...c } }; recipeSheet(); }

// Saves a food or recipe, then refreshes any recipe that uses it.
function keepFood(food) {
  S.foods = [...S.foods.filter(f => f.id !== food.id), food]; recountAll(food.id);
}
function recountAll(but) { const ix = L.foodIndex(S); S.foods = S.foods.map(f => f.items && f.id !== but ? L.recount(f, ix) : f); }
function fixEntry(e, food) { Object.assign(e, { name: food.name, serving: food.serving, ref: food.id || '', shake: !!food.shake, u: { kcal: food.kcal, p: food.p, c: food.c, f: food.f } }); scale(e, e.q); }

function scanSheet(keep) {
  if (!keep) ctx = { mode: 'log' }; ctx.gainer = keep === 'gainer';
  sheet(`${head('Scan a barcode')}<div class="cam" id="cam"><video playsinline muted autoplay></video></div><p class="soft" id="camMsg">Hold the barcode inside the frame.</p>
    <label class="row" style="flex-wrap:nowrap"><input id="code" inputmode="numeric" placeholder="Or type the number" aria-label="Barcode number" style="margin:0"><button data-act="typeCode">Look up</button></label>
    <label style="position:relative"><input type="file" id="photo" accept="image/*"><button class="wide" data-act="photo">Use a photo of the barcode</button></label><p class="err" id="err" role="alert"></p>`);
  stopCam = startCamera($('#cam video'), lookup, e => {
    if (!$('#cam')) return; $('#cam').hidden = true;
    $('#camMsg').textContent = e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site in your iPhone settings, or use a photo or the number below.' : 'The live camera is not available here. Use a photo or type the number.';
  });
}
let asking = 0;
async function lookup(code) {
  const mine = S.barcodes[code], keep = { ...ctx };
  if (mine && L.resolve(mine, S) && !ctx.gainer) return choose(mine);
  const turn = ++asking; sheet(`${head('Looking it up')}<p class="soft">Barcode ${esc(code)}</p>`);
  const ab = new AbortController(), timer = setTimeout(() => ab.abort(), 12000); let p = null, note;
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,brands,serving_quantity,nutriments`, { signal: ab.signal });
    if (r.ok || r.status === 404) p = L.parseProduct(await r.json().catch(() => null), code); else note = 'The food database is busy right now. Type the label in once and this barcode will be remembered.';
  } catch { note = "Couldn't reach the food database. Type the label in once and this barcode will be remembered."; }
  clearTimeout(timer);
  if (turn !== asking || !$('#sheet').open) return;
  ctx = keep;
  const got = p && p.per100.kcal !== null && p.per100.p !== null;
  foodForm({ code, gainer: ctx.gainer, name: p?.name ? L.fullName(p) : '', g: p?.g, per100: got || (p && p.per100.kcal !== null) ? p.per100 : null,
    note: note || (got ? 'Found it. Check it against the pack, then set how much you have.' : p ? 'Found the product, but some numbers are missing. Fill them in from the label.' : "This barcode isn't in the database. Type the label in once and it will be remembered.") });
}
function choose(id) { ['fav', 'swap', 'ing'].includes(ctx.mode) ? portion(id, { mode: ctx.mode }) : portion(id); }

/* ---------- actions ---------- */
const act = {
  chart(d) { chart = d.id; const y = scrollY; render(); scrollTo(0, y); }, goDay(d) { tab = 'today'; view = d.day; render(); scrollTo(0, 0); },
  tab(d) { tab = d.id; view = today(); render(); scrollTo(0, 0); },
  close: closeSheet,
  day(d) { const k = L.addDays(view, +d.n); if (k <= today()) { view = k; render(); } },
  add(d) { addSheet(d.mode); }, scan(d) { scanSheet(d.keep); }, light() { S.light = !S.light; idea = 0; save(); render(); }, place(d) { S.place = d.id; idea = 0; save(); render(); },
  idea() { idea++; render(); }, logIdea(d) { log(L.resolve(d.id, S)); render(); },
  fav(d) { const f = S.favs[+d.i]; log(L.resolve(f.id, S), f.q); render(); },
  routine(d) { const r = S.routine.find(x => x.id === d.id), day = dayOf(view), had = day.log.filter(e => e.slot === r.id); if (had.length) { const old = day.log; day.log = old.filter(e => e.slot !== r.id); save(); toast(`Removed ${r.label.toLowerCase()}`, () => { day.log = old; }); } else log(L.resolve(r.ref, S), r.q, { slot: r.id }); render(); },
  swap(d) { addSheet('swap', d.id); }, saveSwap() { const q = showSum(); if (!q) return; Object.assign(S.routine.find(r => r.id === ctx.slot), { ref: ctx.id, q }); save(); closeSheet(); render(); },
  water(d) { addWater(+d.n); },
  waterMore() { const w = S.days[view]?.water || []; sheet(`${head('Water')}<label>Amount, ml<input id="wm" inputmode="numeric" value="330"></label><button class="go wide" style="margin-top:14px" data-act="waterSave">Add</button>${w.length ? `<h3 style="margin-top:20px">Logged ${view === today() ? 'today' : 'this day'}</h3><ul>${w.map((m, i) => `<li class="li"><span class="item"><b class="num">${n0(m)} ml</b></span><button class="plus del" data-act="waterDel" data-i="${i}" aria-label="Delete ${n0(m)} ml">✕</button></li>`).join('')}</ul>` : ''}<p class="soft" style="margin-top:14px">Small appetite? Drink between meals rather than right before them, so water doesn't take up the room.</p>`); },
  waterSave() { const m = Math.round(num('#wm')); if (m > 0 && m <= 3000) { closeSheet(); addWater(m); } }, waterDel(d) { dayOf(view).water.splice(+d.i, 1); save(); render(); act.waterMore(); },
  pick(d) { choose(d.id); }, quickLog(d) { log(L.resolve(d.id, S)); render(); },
  q(d) { const q = Math.max(0.5, (num('#pq') || 0) + +d.n); $('#pq').value = n1(q); if ($('#pg')) $('#pg').value = n1(q * ctx.r.g); showSum(); },
  logPortion() { const q = showSum(); if (!q) return; closeSheet(); log(ctx.r, q); render(); },
  toFav() { portion(ctx.id, { mode: 'fav', q: showSum() || 1 }); },
  saveFav() { const q = showSum(); if (!q) return; const f = { id: ctx.id, q }; if (ctx.favI !== undefined) S.favs[ctx.favI] = f; else if (!S.favs.some(x => x.id === f.id && x.q === f.q)) S.favs.push(f); save(); closeSheet(); render(); toast('Saved to your favourites'); },
  editFavs() { sheet(`${head('Favourites')}<ul>${S.favs.map((f, i) => { const r = item(f.id, f.q); return `<li class="li"><button class="item" data-act="${r ? 'favQty' : 'gainer'}" data-i="${i}"><span class="grow"><b>${r ? qty(f.q) + esc(r.name) : 'Mass gainer, not set up'}</b><small>${r ? macros(r) : 'Tap to set up'}</small></span></button><button class="plus" data-act="favUp" data-i="${i}" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button><button class="plus" data-act="favDel" data-i="${i}" aria-label="Remove">✕</button></li>`; }).join('')}</ul><button class="go wide" style="margin-top:12px" data-act="add" data-mode="fav">Add a favourite</button>`); },
  favQty(d) { const f = S.favs[+d.i]; portion(f.id, { mode: 'fav', q: f.q, favI: +d.i }); }, favUp(d) { const i = +d.i, [f] = S.favs.splice(i, 1); S.favs.splice(i - 1, 0, f); save(); render(); act.editFavs(); }, favDel(d) { S.favs.splice(+d.i, 1); save(); render(); act.editFavs(); },
  entry(d) { const e = S.days[view].log.find(x => x.id === d.id); ctx = { mode: 'log' }; if (L.resolve(e.ref, S)) portion(e.ref, { entry: e }); else { ctx = { mode: 'log', r: { name: e.name, serving: e.serving, g: e.g || 0, ...e.u }, entry: e }; sheet(portionBody(ctx.r, e.q, 'log', e)); showSum(); } },
  saveEntry() { const q = showSum(); if (!q) return; const e = ctx.entry, [h, m] = ($('#pt').value || clock(e.h)).split(':').map(Number); scale(e, q); e.h = h + m / 60; save(); closeSheet(); render(); },
  delEntry() { closeSheet(); act.dropEntry({ id: ctx.entry.id }); },
  dropEntry(d) { const day = S.days[view], old = day.log, e = old.find(x => x.id === d.id); day.log = old.filter(x => x !== e); save(); toast(`Deleted ${e.name}`, () => { day.log = old; }); render(); },
  quick() { sheet(`${head('Quick calories')}<p class="soft">For when you just want a rough number in.</p><label>What was it?<input id="qn" autocomplete="off" placeholder="Optional"></label><div class="two"><label>Calories<input id="qk" inputmode="numeric"></label><label>Protein, g<input id="qp" inputmode="numeric" placeholder="0"></label></div><p class="err" id="err" role="alert"></p><button class="go wide" data-act="quickSave">Log it</button>`, '#qn'); },
  quickSave() { const k = num('#qk'), p = num('#qp') || 0; if (!(k > 0 && k <= 10000 && p >= 0 && p <= 1000)) return void ($('#err').textContent = 'Enter the calories as a number.'); const name = $('#qn').value.trim().slice(0, 80) || 'Quick calories'; closeSheet(); log({ name, kcal: k, p, c: 0, f: 0 }); render(); },
  copyDay() { const k = L.addDays(view, -1), l = S.days[k]?.log || []; sheet(`${head(nice(k))}${l.length ? `<ul>${l.map(e => `<li class="li"><span class="item"><span class="grow"><b>${qty(e.q)}${esc(e.name)}</b><small>${macros(e)}</small></span></span><button class="plus" data-act="copyOne" data-id="${esc(e.id)}" aria-label="Copy ${esc(e.name)}">+</button></li>`).join('')}</ul><button class="go wide" style="margin-top:12px" data-act="copyAll">Copy everything, ${n0(L.totals(S.days[k]).kcal)} kcal</button>` : '<p class="soft">Nothing was logged that day.</p>'}`); },
  copyOne(d) { const e = S.days[L.addDays(view, -1)].log.find(x => x.id === d.id); dayOf(view).log.push({ ...e, u: { ...e.u }, id: uid() }); save(); toast(`Copied ${e.name}`); render(); },
  copyAll() { const day = dayOf(view), old = day.log; day.log = [...old, ...S.days[L.addDays(view, -1)].log.map(e => ({ ...e, u: { ...e.u }, id: uid() }))]; save(); closeSheet(); toast('Copied the whole day', () => { day.log = old; }); render(); },
  saveMeal() { sheet(`${head('Save as one meal')}<label>Name<input id="mn" autocomplete="off" placeholder="My usual breakfast"></label>${S.days[view].log.map(e => `<label class="check"><input type="checkbox" value="${esc(e.id)}">${qty(e.q)}${esc(e.name)}, ${n0(e.kcal)} kcal</label>`).join('')}<p class="err" id="err" role="alert"></p><button class="go wide" data-act="mealSave">Save to favourites</button>`); },
  mealSave() { const ids = [...document.querySelectorAll('#sheet .check input:checked')].map(x => x.value), es = S.days[view].log.filter(e => ids.includes(e.id)), name = $('#mn').value.trim().slice(0, 80); if (!name || !es.length) return void ($('#err').textContent = 'Give it a name and tick at least one food.'); const t = L.totals({ log: es }), id = 'm' + uid(); const ix = L.foodIndex(S), items = es.map(e => { const f = ix.get(e.ref); return L.ingredient({ ...e, ...e.u, g: f && f.serving === e.serving ? f.g : 0 }, e.q, f && !f.items ? e.ref : ''); });
    S.foods.push(L.recount({ id, name, makes: 1, items, place: 'any', fill: 2, rich: false, tags: t.kcal >= 450 ? 'breakfast meal' : 'breakfast snack' }, new Map())); S.favs.push({ id, q: 1 }); save(); closeSheet(); render(); toast('Saved to your favourites'); },
  gainer() { ctx = { mode: 'log', gainer: true }; foodForm({ gainer: true }); }, newFood(d) { if (!d.keep) ctx = { mode: 'none' }; foodForm(); }, editFood(d) { const f = S.foods.find(x => x.id === d.id); ctx = { mode: 'none' }; f.items ? openRecipe(f, ctx) : foodForm({ food: f }); },
  editDetails() {
    const e = ctx.entry, r = ctx.r, id = ctx.id, own = S.foods.find(f => f.id === id), back = { ...ctx, entry: undefined, r: undefined };
    if (r.items) { // a built-in meal becomes your own version
      const c = own || { name: r.name, items: L.comboItems(id, S) }; return openRecipe({ ...c, entry: e }, back);
    }
    const f = id ? ix1(id) : null;
    foodForm({ food: e ? { ...(f || {}), ...e.u, id: f ? id : '', name: e.name, serving: e.serving, g: !f ? e.g || 0 : e.serving === f.serving ? f.g : 0 } : f, entry: e, back: !e });
  },
  meal() { readMeal($('#q').value.trim()); }, mealAgain() { readMeal($('#aq').value.trim()); }, fillIn, mealBack() { guessSheet(); },
  mealBrand() { foodForm({ name: guess.q }); find(); }, mealForm() { foodForm({ name: guess.q }); },
  mealDel(d) { guess.items.splice(+d.i, 1); guess.items.length ? guessSheet() : addSheet(ctx.mode, ctx.slot); },
  mealSwap(d) { swapSheet(+d.i); }, mealTake(d) { guess.items[ctx.swapN] = { ...ctx.found[+d.i], typed: guess.items[ctx.swapN].typed }; guessSheet(); },
  // One food picked from the list under the search box.
  take(d) { const i = ctx.found[+d.i]; guess = { q: i.name, items: [i], unknown: [] }; guessSheet(); },
  mealDone() {
    const m = ctx.mode; if (guess.items.some(i => !(i.q > 0))) return void ($('#err').textContent = 'Every food needs an amount.');
    const it = guess.items.map(D.asFood), keep = m === 'fav' || m === 'swap' || $('#akeep')?.checked;
    if (m === 'ing') { draft.items.push(...it.map(i => L.ingredient({ ...i, ...i.u }, i.q, ''))); return recipeSheet(); }
    let one = it.length === 1 && it[0].ref && { id: it[0].ref, q: it[0].q };
    if (keep && !one) { const f = L.mealFood(it, (it.length > 1 ? 'r' : 'f') + uid(), (guess.q[0].toUpperCase() + guess.q.slice(1)).slice(0, 80)); keepFood(f); one = { id: f.id, q: 1 }; }
    if (m === 'swap') Object.assign(S.routine.find(r => r.id === ctx.slot), { ref: one.id, q: one.q });
    else if (keep) { const had = S.favs.find(f => f.id === one.id); had ? had.q = one.q : S.favs.push(one); }
    closeSheet();
    if (m !== 'log') { save(); toast(m === 'swap' ? 'Routine updated' : 'Saved to your favourites'); }
    else if (keep) log(L.resolve(one.id, S), one.q);
    else logAll(it.map(i => ({ r: { id: i.ref, name: i.name, serving: i.serving, ...i.u, shake: i.ref && ix1(i.ref)?.shake }, q: i.q, extra: i.g ? { g: i.g } : {} })));
    render();
  },
  addShot(d) { ctx = { ...ctx, kind: d.kind }; $('#shotFile').click(); },
  shot(d) { const p = shots.find(x => x.id === d.id); if (!p) return; ctx = { shot: p }; sheet(`${head(caption(p))}<img class="full" src="${srcOf(p)}" alt="${esc(caption(p))}">${p.kind === 'goal' ? '<button class="wide" data-act="addShot" data-kind="goal">Choose another picture</button>' : ''}<button class="wide" style="margin-top:10px" data-act="delShot">Delete</button>`); },
  allShots() { const me = shots.filter(p => p.kind === 'me'); sheet(`${head('Your photos')}<div class="shots">${me.map(p => shot(p, `${n1(p.kg || 0)} kg`)).join('')}</div>`); },
  async delShot() {
    const p = ctx.shot; closeSheet(); try { await Photos.remove(p.id); } catch { return toast('Could not delete it. Try again.'); }
    toast('Photo deleted', async () => { await Photos.put(p); loadShots(); }); loadShots();
  },
  find, useHit(d) { useHit(ctx.hits[+d.i]); }, online() { const name = $('#q').value.trim(); foodForm({ name }); find(); },
  scaleFood() { const g = num('#fg'), k = g / ctx.baseG; for (const id of ['#fk', '#fp', '#fc', '#ff']) if (num(id) >= 0) $(id).value = n1(num(id) * k); ctx.baseG = g; formSum(); },
  newRecipe(d) { const c = { mode: d.keep ? ctx.mode : 'none', slot: ctx.slot }; draft && !draft.id && !draft.entry && (draft.items.length || draft.name) ? (draft.ctx = c, recipeSheet()) : openRecipe({}, c); },
  recAdd() { addSheet('ing'); }, recBack() { recipeSheet(); }, recClear() { openRecipe({ entry: draft.entry }, draft.ctx); }, recDel(d) { draft.items.splice(+d.i, 1); recipeSheet(); },
  recPut() { const q = showSum(); if (!q) return; draft.items.push(L.ingredient(ctx.r, q)); recipeSheet(); },
  recSave() {
    const r = recipeSum(), e = draft.entry; if (!draft.name.trim() || !draft.items.length || !r || draft.items.some(i => !(i.q > 0))) return void ($('#err').textContent = !draft.name.trim() ? 'Give it a name.' : !draft.items.length ? 'Add at least one ingredient.' : !r ? 'Enter how many servings it makes, such as 1 or 4.' : 'Every ingredient needs an amount.');
    const { ctx: c, entry, ...rest } = r, id = draft.id || 'r' + uid(), isNew = !draft.id;
    const food = L.recount({ place: 'any', rich: false, ...rest, id, name: draft.name.trim().slice(0, 80), makes: num('#rm'), fill: r.kcal < 450 ? 1 : 2, tags: r.kcal >= 450 ? 'breakfast meal' : 'breakfast snack' }, L.foodIndex(S));
    keepFood(food); if (e) fixEntry(e, food); draft = null; save(); render(); ctx = c;
    if (e || !isNew || c.mode === 'none') { closeSheet(); toast('Recipe saved'); } else portion(id, { mode: c.mode, favI: c.favI });
  },
  recDrop() { ctx.form = { food: S.foods.find(f => f.id === draft.id) }; draft = null; act.delFood(); },
  saveFood() {
    const r = readForm(), o = ctx.form; if (r.bad) return void ($('#err').textContent = r.bad);
    const isG = o.gainer || o.food?.id === 'gainer', id = isG ? 'gainer' : o.food?.id || 'f' + uid(), k = r.out, e = o.entry;
    if (e && !o.food.id) { fixEntry(e, { ...k, name: r.name, serving: r.grams && r.grams !== e.g ? `${n1(r.grams)} g` : e.serving, shake: e.shake }); e.g = r.grams || 0; save(); closeSheet(); toast('Entry updated'); return render(); }
    const food = { place: isG ? 'home' : 'any', fill: k.kcal < 450 ? 1 : 2, rich: false, tags: isG ? 'breakfast snack drink shake gainer' : k.kcal >= 120 ? 'snack' : '', ...o.food, est: false, id, name: r.name, serving: o.food && r.grams === (o.food.g || 0) ? o.food.serving : r.grams ? `${n1(r.grams)} g` : '1 serving', g: r.grams || 0, kcal: k.kcal, p: k.p, c: k.c, f: k.f, shake: isG || !!o.food?.shake };
    if (isG) food.fill = 1;
    keepFood(food); if (e) fixEntry(e, food);
    const code = o.code || (o.found && L.validBarcode(o.found) ? L.normBarcode(o.found) : ''); if (code && (o.code || !S.barcodes[code])) S.barcodes[code] = id;
    if (isG && !S.favs.some(f => f.id === 'gainer')) S.favs.unshift({ id: 'gainer', q: 1 });
    save(); render();
    if (o.back) portion(id, { mode: ctx.mode, favI: ctx.favI }); else if (o.food || isG || ctx.mode === 'none') { closeSheet(); toast(isG ? 'Mass gainer saved. It is one tap from now on.' : 'Food saved'); } else choose(id);
  },
  delFood() { const old = S.foods, id = ctx.form.food.id, favs = S.favs, codes = S.barcodes, rt = S.routine.map(r => ({ ...r })); S.foods = old.filter(f => f.id !== id); if (id !== 'gainer' && !L.builtIn(id)) { S.favs = favs.filter(f => f.id !== id); S.routine.forEach(r => { if (r.ref === id) Object.assign(r, { ref: 'c-oatshake', q: 1 }); }); } S.barcodes = Object.fromEntries(Object.entries(codes).filter(([, v]) => v !== id)); recountAll(); save(); closeSheet(); toast(L.builtIn(id) ? 'Back to the original numbers' : 'Deleted. Past days keep their numbers.', () => { S.foods = old; S.favs = favs; S.barcodes = codes; S.routine = rt; }); render(); },
  typeCode() { const c = $('#code').value.replace(/\D/g, ''); if (!L.validBarcode(c)) return void ($('#err').textContent = "That doesn't look like a full barcode. Check the digits under the bars."); lookup(L.normBarcode(c)); },
  photo() { $('#photo').click(); }, restore() { $('#restore').click(); },
  kg(d) { $('#kg').value = n1((num('#kg') || 0) + +d.n); },
  saveKg() { const kg = num('#kg'); if (!(kg >= 35 && kg <= 250)) return toast('Enter your weight in kg.'); S.weights[today()] = Math.round(kg * 10) / 10; save(); render(); toast(`Saved ${n1(kg)} kg`); },
  adjust(d) { S.targets.kcal += +d.n; S.plan.changed = today(); save(); render(); toast(`New target: ${n0(S.targets.kcal)} kcal`); },
  saveTargets() { const k = num('#tk'), p = num('#tp'), w = num('#tw'), g = num('#tg'); if (!(k >= 1200 && k <= 8000 && p >= 30 && p <= 400 && w >= 500 && w <= 8000 && g >= 35 && g <= 250)) return toast('One of those targets is outside a sensible range.'); S.plan.goal = Math.round(g * 10) / 10; if (k !== S.targets.kcal) S.plan.changed = today(); S.targets = { kcal: Math.round(k), protein: Math.round(p), water: Math.round(w) }; save(); toast('Targets saved'); },
  editBody() { sheet(bodyForm(false)); showCalc(); },
  saveBody(d) { const { b, goal, bad } = readBody(); if (bad) return void ($('#err').textContent = bad); const first = d.id === 'first', k = today(), t = L.targets(b); if (!first && t.kcal !== S.targets.kcal) S.plan.changed = k; S.plan = { ...S.plan, goal, rate: b.rate, start: first ? b.weight : S.plan.start, from: first ? k : S.plan.from }; S.body = b; S.targets = t; if (first) S.weights[k] = b.weight; save(); navigator.storage?.persist?.(); if ($('#sheet').open) closeSheet(); render(); scrollTo(0, 0); if (first && !L.resolve('gainer', S)) act.gainer(); },
  async sheetConnect(d, b) {
    b.disabled = true; b.textContent = 'Connecting'; const url = $('#sl').value.trim(), error = await Sheet.connect(url);
    if (error) { b.disabled = false; b.textContent = 'Connect'; if ($('#slErr')) $('#slErr').innerHTML = `${esc(error)}${/^https:\/\/script\.google\.com\//.test(url) ? `<br><a href="${esc(url)}" target="_blank" rel="noopener noreferrer" style="color:inherit">Open the link to check it</a>` : ''}`; } else { refreshSheet(); toast('Connected. Your totals are in the sheet.'); }
  },
  async sheetSend() { const error = await Sheet.send(true); refreshSheet(); toast(error || 'The sheet is up to date'); },
  goSheet() { if ($('#sheet').open) closeSheet(); act.tab({ id: 'settings' }); $('#sheetLink').scrollIntoView(); }, hideSheet() { try { localStorage.setItem(HIDE, '1'); } catch { /* shown again next time */ } refreshSheet(); },
  async sheetCopy() { try { await navigator.clipboard.writeText(Sheet.address()); toast('Link copied. Keep it to yourself.'); } catch { toast('Could not copy. You can find it in Apps Script, under Manage deployments.'); } },
  sheetOff() { Sheet.disconnect(); refreshSheet(); toast('Disconnected. The sheet keeps what it has.'); },
  async backup() {
    const data = JSON.stringify({ ...S, backup: today() }), file = new File([data], `bulk-log-${today()}.json`, { type: 'application/json' });
    try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } S.backup = today(); save(); render(); } catch (e) { if (e.name !== 'AbortError') toast('Could not save the backup. Try again.'); }
  },
  restoreYes() { S = ctx.data; loadError = false; save(); closeSheet(); view = today(); render(); toast('Backup restored'); }
};
const refreshSheet = () => { if ($('#sheetLink')) $('#sheetLink').innerHTML = drawSheet(); if ($('#syncNote')) $('#syncNote').innerHTML = view === today() ? syncNote() : ''; };
function addWater(m) { const w = dayOf(view).water; w.push(m); save(); toast(`Added ${m} ml of water`, () => { w.pop(); }); render(); }

// A backup is a file anyone could have edited, so every value is checked.
function checkBackup(x) {
  const N = v => typeof v === 'number' && Number.isFinite(v), O = v => v && typeof v === 'object' && !Array.isArray(v), str = v => typeof v === 'string', K = k => /^\d{4}-\d\d-\d\d$/.test(k), m = e => ['kcal', 'p', 'c', 'f'].every(k => N(e[k])), all = (a, f) => Array.isArray(a) && a.every(v => O(v) && f(v));
  return O(x) && x.v === 1 && O(x.targets) && ['kcal', 'protein', 'water'].every(k => N(x.targets[k]) && x.targets[k] > 0) && O(x.plan) && ['goal', 'rate', 'start'].every(k => N(x.plan[k])) && O(x.body) && ['weight', 'height', 'age', 'sessions'].every(k => N(x.body[k]))
    && all(x.foods, f => str(f.id) && str(f.name) && m(f) && (f.items === undefined || (N(f.makes) && f.makes > 0 && all(f.items, i => str(i.ref) && str(i.name) && str(i.serving) && N(i.g) && N(i.q) && O(i.u) && m(i.u))))) && all(x.favs, f => str(f.id) && N(f.q)) && all(x.routine, r => str(r.id) && str(r.label) && str(r.ref) && N(r.q)) && ['r1', 'r2', 'r3'].every(i => x.routine.some(r => r.id === i))
    && O(x.weights) && Object.entries(x.weights).every(([k, v]) => K(k) && N(v)) && O(x.barcodes) && O(x.days) && Object.entries(x.days).every(([k, d]) => K(k) && O(d) && all(d.log, e => str(e.id) && str(e.name) && N(e.h) && N(e.q) && (e.g === undefined || N(e.g)) && O(e.u) && m(e) && m(e.u)) && Array.isArray(d.water) && d.water.every(N));
}

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act[b.dataset.act]?.(b.dataset, b); else if (e.target.id === 'sheet') closeSheet(); });
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; if (e.target.id === 'q' || e.target.id === 'aq') { e.preventDefault(); readMeal(e.target.value.trim()); } });
document.addEventListener('input', e => {
  const id = e.target.id;
  if (e.target.dataset.mq) { const v = parseFloat(e.target.value.replace(',', '.')); guess.items[+e.target.dataset.mq].q = v > 0 && v < 20000 ? v : 0; guessSum(); }
  else if (id === 'sq') showSwap();
  else if (id === 'aq') { if ($('#aagain')) $('#aagain').hidden = !e.target.value.trim() || e.target.value.trim() === guess.q; }
  else if (e.target.dataset.ri) { const i = draft.items[+e.target.dataset.ri], v = parseFloat(e.target.value.replace(',', '.')); i.q = v > 0 ? (i.g ? v / i.g : v) : 0; recipeSum(); }
  else if (id === 'rn') draft.name = e.target.value; else if (id === 'rm') { draft.makes = e.target.value; recipeSum(); }
  else if (id === 'q') showHits(); else if (id === 'pq') { if ($('#pg')) $('#pg').value = n1((num('#pq') || 0) * ctx.r.g); showSum(); }
  else if (id === 'pg') { $('#pq').value = Math.round(1000 * (num('#pg') || 0) / ctx.r.g) / 1000; showSum(); } else if (/^f[abcfgknpu]$/.test(id)) formSum(); else if (/^b[wghafsr]$/.test(id)) showCalc();
});
document.addEventListener('change', async e => {
  if (e.target.dataset.mm) { // keep the same weight when moving to grams, otherwise start from one
    const i = guess.items[+e.target.dataset.mm], was = i.m[i.at], x = i.m[+e.target.value]; i.q = x.gram ? Math.round(i.q * was.g) || 100 : was.gram ? 1 : i.q || 1; i.at = +e.target.value; i.unsure = false;
    $(`[data-mq="${e.target.dataset.mm}"]`).value = showQ(i.q); return guessSum();
  }
  const file = e.target.files?.[0]; if (!file) return;
  if (e.target.id === 'shotFile') {
    const kind = ctx.kind; e.target.value = ''; closeSheet();
    try { const p = await Photos.add(file, kind, today(), kind === 'me' ? L.weightTrend(S.weights, today())?.kg ?? S.plan.start : null); for (const [k, u] of urls) if (k.startsWith(p.id)) { URL.revokeObjectURL(u); urls.delete(k); } toast(kind === 'goal' ? 'Goal picture saved' : 'Photo saved'); }
    catch { toast("That photo couldn't be saved. Try another one."); }
    return loadShots();
  }
  if (e.target.id === 'photo') { let code = null; $('#err').textContent = 'Reading the photo.'; try { code = await readFile(file); } catch { /* handled below */ } if (code) lookup(code); else if ($('#err')) $('#err').textContent = "Couldn't find a barcode in that photo. Try closer, flat and well lit."; }
  if (e.target.id === 'restore') { let x; try { x = JSON.parse(await file.text()); } catch { /* handled below */ } e.target.value = ''; if (!checkBackup(x)) return toast("That file isn't a Bulk log backup."); ctx = { data: { ...fresh(), ...x } }; sheet(`${head('Restore this backup?')}<p>It has ${Object.keys(x.days).length} days and ${Object.keys(x.weights).length} weigh-ins. It replaces everything in the app now.</p><button class="go wide" style="margin-top:16px" data-act="restoreYes">Replace with the backup</button>`); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('#sheet input:not([type=checkbox])')) { e.target.blur(); if (e.target.id === 'code') act.typeCode(); if (e.target.id === 'fn') find(); } });
$('#sheet').addEventListener('close', () => { stopCam?.(); stopCam = null; asking++; $('#sheetBody').innerHTML = ''; document.body.append($('#toast')); });

function render() {
  const ready = !!S.targets; $('#tabs').hidden = !ready;
  if (loadError) { $('#view').innerHTML = '<section class="top"><h1>Your saved log could not be read</h1><p style="margin:12px 0">Nothing has been deleted. Restore a backup to carry on.</p><input type="file" id="restore" accept=".json,application/json"><button class="go" data-act="restore">Restore a backup</button></section>'; return; }
  $('#view').innerHTML = !ready ? drawSetup() : tab === 'today' ? drawToday() : tab === 'progress' ? drawProgress() : drawSettings();
  document.querySelectorAll('nav [data-act=tab]').forEach(b => { const on = b.dataset.id === tab; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  if (ready && tab === 'progress') { drawCharts(); drawShots(); }
}
// Coming back to the app: pick up a new day and keep the pace line honest.
const wake = () => {
  if (document.hidden || $('#sheet').open) return;
  const t = today(); if (t !== seenDay) { if (view === seenDay) view = t; seenDay = t; idea = 0; } if (tab === 'today' && S.targets) render();
};
document.addEventListener('visibilitychange', wake); setInterval(wake, 60000);
addEventListener('resize', () => tab === 'progress' && S.targets && drawCharts());
render(); loadShots();
fetch('data/usda.json').then(r => r.ok ? r.json() : Promise.reject()).then(rows => { D.prepare(rows); if ($('#q')) showHits(); }).catch(() => { /* the built-in foods still work */ });
Sheet.init(() => loadError ? null : S, refreshSheet);
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => {});
