// Sends daily totals to the person's own Google Sheet. Off until they paste a
// link. The link is kept apart from the log so that backups never contain it.
import { sheetRows, linkProblem } from './logic.js';

const KEY = 'bulklog.link';
let link = null, busy = false, trying = false, again = false, timer, getState = () => null, changed = () => {};
try { link = JSON.parse(localStorage.getItem(KEY)); } catch { /* not linked */ }
const keep = () => { try { link ? localStorage.setItem(KEY, JSON.stringify(link)) : localStorage.removeItem(KEY); } catch { /* sent again next time */ } };

export const status = () => link && { last: link.last || null, error: link.error || '' };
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
export function disconnect() { clearTimeout(timer); link = null; keep(); }

// Only days that differ from what the sheet last confirmed are sent, so a
// failed or repeated send is harmless.
export async function send() {
  const state = getState();
  if (!link || !state?.targets) return '';
  if (busy) { again = true; return ''; }
  const mine = link, now = new Date(), day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const rows = sheetRows(state, day).filter(r => mine.sent[r[0]] !== JSON.stringify(r));
  if (!rows.length) return '';
  busy = true; let error = '';
  try {
    const body = JSON.stringify({ v: 1, rows });
    // Plain text keeps this a simple request, which Google's script service needs.
    const r = await fetch(mine.url, { method: 'POST', body, keepalive: body.length < 60000, credentials: 'omit', referrerPolicy: 'no-referrer' });
    const out = await r.json();
    if (out?.ok !== true) error = 'The sheet script reported a problem. Check that you pasted all of the script.';
  } catch { error = navigator.onLine === false ? "You're offline. It will send when you're back." : "Couldn't reach the sheet. Check that access is set to Anyone, then try again."; }
  busy = false;
  if (link === mine) {
    if (!error) { for (const r of rows) mine.sent[r[0]] = JSON.stringify(r); mine.last = Date.now(); }
    mine.error = error;
    // A first attempt is only kept, and only shown as connected, once it works.
    if (!trying) { keep(); changed(); }
  }
  if (again) { again = false; if (!error) soon(); }
  return error;
}
