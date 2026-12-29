/** @OnlyCurrentDoc */
// Receives daily totals from the Bulk log app and keeps one row per day,
// newest first. It can only touch the spreadsheet it is attached to, and it
// only ever writes numbers and dates. It never sends the sheet's data out.
//
// Optional: with a CLAUDE_KEY script property it also answers "what is in this
// food?" by asking Claude. Only the words typed into the app are sent.

const TAB = 'Bulk log';
const COLUMNS = ['Date', 'Calories', 'Protein g', 'Carbs g', 'Fat g', 'Water ml', 'Weight kg',
  'Calorie target', 'Protein target g', 'Carbs target g', 'Fat target g', 'Water target ml', 'Goal weight kg', 'Start weight kg'];

const MODEL = 'claude-opus-5-6';
const ASKS_A_DAY = 40; // a ceiling on cost, in case the link ever leaks

function doGet() {
  return reply({ ok: true, message: 'Bulk log link is working.' });
}

function doPost(e) {
  let ask = null;
  try { ask = JSON.parse(e.postData.contents).ask; } catch (error) { /* reported below */ }
  if (typeof ask === 'string') {
    try { return reply(estimate(ask)); } catch (error) { return reply({ ok: false, message: String(error && error.message || error).slice(0, 200) }); }
  }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const rows = clean(JSON.parse(e.postData.contents));
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(TAB) || book.insertSheet(TAB, 0);
    const days = {};
    const last = sheet.getLastRow();
    if (last > 1) {
      sheet.getRange(2, 1, last - 1, COLUMNS.length).getValues().forEach(r => {
        if (/^\d{4}-\d\d-\d\d$/.test(r[0])) days[r[0]] = r;
      });
    }
    // An empty value means "not known today", so what the sheet has stays.
    rows.forEach(r => {
      const old = days[r[0]];
      days[r[0]] = r.map((v, i) => v === null ? (old ? old[i] : '') : v);
    });
    const all = Object.keys(days).sort().reverse().map(k => days[k]);
    sheet.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]).setFontWeight('bold');
    if (all.length) {
      sheet.getRange(2, 1, all.length, 1).setNumberFormat('@');
      sheet.getRange(2, 1, all.length, COLUMNS.length).setValues(all);
    }
    sheet.setFrozenRows(1);
    return reply({ ok: true, saved: rows.length });
  } catch (error) {
    return reply({ ok: false, message: String(error && error.message || error).slice(0, 200) });
  } finally {
    lock.releaseLock();
  }
}

function clean(data) {
  if (!data || data.v !== 1 || !Array.isArray(data.rows) || data.rows.length > 4000) throw new Error('Unexpected data');
  return data.rows.map(r => {
    if (!Array.isArray(r) || r.length !== COLUMNS.length || !/^\d{4}-\d\d-\d\d$/.test(r[0])) throw new Error('Unexpected row');
    return r.map((v, i) => {
      if (i === 0 || v === null) return v;
      if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > 100000) throw new Error('Unexpected number');
      return v;
    });
  });
}

/* ---------- AI food lookup ---------- */

const RULES = `You estimate nutrition for a personal food log. The message is what someone ate or is about to eat, in their own words and possibly in any language.
- Make one item per separate food. A dish served as one thing, such as beef noodle soup, is one item.
- Use the amounts they give. Otherwise assume one typical serving as it is usually sold or cooked where that dish comes from.
- kcal, protein, carbs and fat are totals for the whole amount eaten, not per 100 g. amount is its weight in g, or its volume in ml for a drink.
- Count what is easily missed: cooking oil, sauces, dressing, sugar and milk in drinks.
- For a named product or chain, use its published numbers if you know them. If you don't, use a typical product of that kind and say so in the note.
- Calories should agree with 4 kcal per g of protein and carbs and 9 per g of fat, except for alcohol.
- name: short, in their language, without the amount. portion: a few words, such as "1 large bowl".
- note: one short sentence naming the assumption that would change the numbers most, so they can correct it. Leave it empty if there is none.
- If it isn't food or drink, return no items and say so briefly in the note.`;

const NUMBER = { type: 'number' }, WORDS = { type: 'string' };
const SHAPE = {
  type: 'object', additionalProperties: false, required: ['items', 'note'],
  properties: {
    items: { type: 'array', items: {
      type: 'object', additionalProperties: false,
      required: ['name', 'portion', 'amount', 'unit', 'kcal', 'protein', 'carbs', 'fat'],
      properties: { name: WORDS, portion: WORDS, amount: NUMBER, unit: { type: 'string', enum: ['g', 'ml'] }, kcal: NUMBER, protein: NUMBER, carbs: NUMBER, fat: NUMBER }
    } },
    note: WORDS
  }
};

function estimate(words) {
  const food = words.trim().slice(0, 300);
  if (!food) throw new Error('Type a food first.');
  const key = (PropertiesService.getScriptProperties().getProperty('CLAUDE_KEY') || '').trim();
  if (!key) throw new Error('No AI key');
  countAsk();
  const r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
    payload: JSON.stringify({
      model: MODEL, max_tokens: 6000, system: RULES,
      ...(/haiku/.test(MODEL) ? {} : { fallbacks: 'default' }), // Haiku doesn't take this setting
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SHAPE } },
      messages: [{ role: 'user', content: food }]
    })
  });
  const code = r.getResponseCode();
  let out = {};
  try { out = JSON.parse(r.getContentText()); } catch (error) { /* handled by the code below */ }
  if (code !== 200) {
    const why = String(out.error && out.error.message || '');
    throw new Error(code === 401 || code === 403 ? 'Claude did not accept the AI key. Check CLAUDE_KEY in the script settings.'
      : /credit|billing/i.test(why) ? 'Your Claude API credit has run out. Add more in the Claude Console.'
      : code === 429 || code >= 500 ? 'The AI is busy right now. Try again in a moment.'
      : 'The AI could not answer (' + code + '). ' + why);
  }
  const text = (out.content || []).filter(b => b.type === 'text').pop();
  if (out.stop_reason !== 'end_turn' || !text) throw new Error('The AI could not finish that one. Try describing it more simply.');
  const got = JSON.parse(text.text);
  return { ok: true, items: got.items, note: got.note };
}

function countAsk() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const props = PropertiesService.getScriptProperties(), today = new Date().toISOString().slice(0, 10);
    const was = String(props.getProperty('ASKS') || '').split(' '), n = was[0] === today ? Number(was[1]) || 0 : 0;
    if (n >= ASKS_A_DAY) throw new Error('That is ' + ASKS_A_DAY + ' AI lookups today, the daily limit. It resets tomorrow.');
    props.setProperty('ASKS', today + ' ' + (n + 1));
  } finally { lock.releaseLock(); }
}

// Choose this in the editor and press Run once. Google then asks for permission
// to contact Claude, and the log shows whether the key works.
function testAI() {
  console.log(JSON.stringify(estimate('2 boiled eggs and a glass of whole milk'), null, 2));
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
