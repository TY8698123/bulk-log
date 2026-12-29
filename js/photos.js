// Progress photos and the goal picture. They stay in this phone's own storage:
// nothing here sends anything, and they are not part of a backup.
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('bulklog-photos', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function run(mode, f) {
  const db = await open();
  try { return await new Promise((ok, no) => { const t = db.transaction('photos', mode), r = f(t.objectStore('photos')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); }
  finally { db.close(); }
}
// Redrawn smaller, which also drops the hidden place and camera details.
async function shrink(file) {
  const img = new Image(), url = URL.createObjectURL(file);
  try {
    img.src = url; await img.decode();
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.86)); if (!b) throw new Error('empty'); return b.arrayBuffer();
  } finally { URL.revokeObjectURL(url); }
}
// kind: 'me' or 'goal'. There is only ever one goal picture.
export async function add(file, kind, day, kg) {
  const p = { id: kind === 'goal' ? 'goal' : `me-${day}-${Date.now()}`, kind, day, kg, data: await shrink(file) };
  await run('readwrite', s => s.put(p)); navigator.storage?.persist?.().catch(() => {}); return p;
}
export const remove = id => run('readwrite', s => s.delete(id));
export const put = p => run('readwrite', s => s.put(p));
export const list = async () => (await run('readonly', s => s.getAll())).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.id < b.id ? -1 : 1);
