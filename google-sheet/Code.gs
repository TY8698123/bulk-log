/** @OnlyCurrentDoc */
// Receives daily totals from the Bulk log app and keeps one row per day,
// newest first. It can only touch the spreadsheet it is attached to, and it
// only ever writes numbers and dates. It never sends data back out.

const TAB = 'Bulk log';
const COLUMNS = ['Date', 'Calories', 'Protein g', 'Carbs g', 'Fat g', 'Water ml', 'Weight kg',
  'Calorie target', 'Protein target g', 'Carbs target g', 'Fat target g', 'Water target ml', 'Goal weight kg', 'Start weight kg'];

function doGet() {
  return reply({ ok: true, message: 'Bulk log link is working.' });
}

function doPost(e) {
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

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
