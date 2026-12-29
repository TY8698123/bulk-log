// Sends daily totals to the person's own Google Sheet. Off until they paste a
// link. The link is kept apart from the log so that backups never contain it.
import { sheetRows, linkProblem } from './logic.js';

const KEY = 'bulklog.link';
let link = null, busy = false, trying = false, again = false, timer, getState = () => null, changed = () => {};
try { link = JSON.parse(localStorage.getItem(KEY)); } catch { /* not linked */ }
const keep = () => { try { link ? localStorage.setItem(KEY, JSON.stringify(link)) : localStorage.removeItem(KEY); } catch { /* sent again next time */ } };

// has: the goal and calorie target the sheet last confirmed, so a mismatch is easy to spot.
export function status() {
  if (!link) return link;
  const r = Object.values(link.sent || {}).map(s => JSON.parse(s)).filter(x => x[12] !== null).sort((a, b) => a[0] < b[0] ? 1 : -1)[0];
  return { last: link.last || null, error: link.error || '', has: r ? { goal: r[12], kcal: r[7] } : null };
}
export function init(stateFn, onChange) {
  getState = stateFn; changed = onChange;
  addEventListener('online', () => send());
  document.addEventListener('visibilitychange', () => { if (link) { clearTimeout(timer); send(); } });
  send();
}
export function soon() { if (link) { clearTimeout(timer); timer = setTimeout(send, 1500); } }

export async function connect(url) {
  const bad = linkProblem(url); if (bad) return bad;
  const before = link; link = { url, sent: {}, last: null }; trying = true;
  const error = await send(); trying = false;
  if (error) link = before;
  keep(); return error;
}
export const address = () => link?.url || '';
export function disconnect() { clearTimeout(timer); link = null; keep(); }

// The browser hides why a request failed, so work it out from what still gets through.
let blocked = false;
addEventListener('securitypolicyviolation', e => { if (/connect-src/.test(e.effectiveDirective)) blocked = true; });
async function explain(url) {
  if (navigator.onLine === false) return "You're offline. It will send when you're back.";
  await new Promise(r => setTimeout(r, 50));
  if (blocked) return 'The app is only half updated. Close it fully, open it again, then retry.';
  try { await fetch(url, { mode: 'no-cors', credentials: 'omit' }); } catch { return "This phone couldn't get through to Google's script service. A VPN, content blocker or weak signal can cause that."; }
  return "Google answered, but didn't let the app in. Usually Who has access isn't set to Anyone, or the script wasn't authorized.";
}

// One question to the script, such as an AI estimate. Never throws.
export async function ask(payload, ms = 60000) {
  if (!link) return { error: 'none' };
  const url = link.url, ab = new AbortController(), limit = setTimeout(() => ab.abort(), ms);
  try {
    const r = await fetch(url, { method: 'POST', body: JSON.stringify({ v: 1, ...payload }), credentials: 'omit', signal: ab.signal });
    try { return { out: JSON.parse(await r.text()) }; } catch { return { error: ab.signal.aborted ? 'That took too long. Try again.' : 'Google answered, but not with the script. Check its deployment.' }; }
  } catch { return { error: ab.signal.aborted ? 'That took too long. Try again.' : await explain(url) }; }
  finally { clearTimeout(limit); }
}

// Only days that differ from what the sheet last confirmed are sent, so a
// failed or repeated send is harmless. all: send today again even if unchanged.
export async function send(all) {
  const state = getState();
  if (!link || !state?.targets) return '';
  if (busy) { again = true; return ''; }
  const mine = link, now = new Date(), day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (all === true) delete mine.sent[day];
  const rows = sheetRows(state, day).map(r => {
    // An untouched day says nothing about food, so another copy of the app that
    // was only opened can't wipe what was logged here. Undoing the last entry can.
    const before = mine.sent[r[0]], empty = a => a.slice(1, 6).every(v => !v);
    return empty(r) && (!before || empty(JSON.parse(before))) ? r.map((v, i) => i > 0 && i < 6 ? null : v) : r;
  }).filter(r => mine.sent[r[0]] !== JSON.stringify(r));
  if (!rows.length) return '';
  busy = true; let error = '';
  // Without a limit, one stalled request would hold up every later change.
  const ab = new AbortController(), limit = setTimeout(() => ab.abort(), 30000);
  try {
    const body = JSON.stringify({ v: 1, rows });
    // Plain text keeps this a simple request, which Google's script service needs.
    // keepalive only while the app is closing: Safari is unreliable at following
    // Google's redirect with it, and a lost reply just means sending again later.
    const closing = document.visibilityState === 'hidden' && body.length < 60000;
    const r = await fetch(mine.url, { method: 'POST', body, credentials: 'omit', signal: ab.signal, ...(closing ? { keepalive: true } : {}) });
    const text = await r.text(); let out = null;
    try { out = JSON.parse(text); } catch { /* a Google page, not our script */ }
    if (!out) error = 'Google answered, but not with the script. In Apps Script, check that all of the code is pasted and saved, then make a new deployment and use its link.';
    else if (out.ok !== true) error = `The script reported: ${String(out.message || 'unknown problem').slice(0, 200)}`;
  } catch { error = await explain(mine.url); }
  clearTimeout(limit); busy = false;
  if (link === mine) {
    if (!error) { for (const r of rows) mine.sent[r[0]] = JSON.stringify(r); mine.last = Date.now(); }
    mine.error = error;
    // A first attempt is only kept, and only shown as connected, once it works.
    if (!trying) { keep(); changed(); }
  }
  if (again) { again = false; if (!error) soon(); }
  return error;
}
