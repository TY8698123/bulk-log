// Barcode reading. iPhone Safari has no built-in barcode reader, so this uses
// the bundled zxing-wasm. It is only loaded the first time you scan.
import { validBarcode, normBarcode, upceToUpca } from './logic.js';

let engine;
function load() {
  return engine ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'vendor/zxing-reader.js';
    s.onload = () => {
      const Z = window.ZXingWASM;
      const base = new URL('vendor/', document.baseURI).href;
      Z.prepareZXingModule({ overrides: { locateFile: f => base + f } });
      ok(Z);
    };
    s.onerror = () => { engine = null; no(new Error('reader')); };
    document.head.append(s);
  });
}

async function read(input) {
  const Z = await load();
  const found = await Z.readBarcodes(input, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 4 });
  for (const r of found) {
    const raw = r.text.replace(/\D/g, ''), code = /UPC-?E/i.test(r.format) && raw.length === 8 ? upceToUpca(raw) : raw;
    if (validBarcode(code)) return normBarcode(code);
  }
  return null;
}

export const readFile = file => read(file);

// Runs the camera into <video> until a barcode is found. Returns a stop function.
export function startCamera(video, onCode, onError) {
  let live = true, stream;
  const stop = () => { live = false; stream?.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  (async () => {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('camera'), { name: 'NotFoundError' });
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
    if (!live) return stop();
    video.srcObject = stream;
    await video.play();
    const canvas = document.createElement('canvas'), cx = canvas.getContext('2d', { willReadFrequently: true });
    await load();
    while (live) {
      const w = video.videoWidth, h = video.videoHeight;
      if (w && h) {
        canvas.width = w; canvas.height = Math.round(h * 0.7);
        cx.drawImage(video, 0, h * 0.15, w, h * 0.7, 0, 0, canvas.width, canvas.height);
        const code = await read(cx.getImageData(0, 0, canvas.width, canvas.height));
        if (code && live) { stop(); onCode(code); return; }
      }
      await new Promise(r => setTimeout(r, 120));
    }
  })().catch(e => { const was = live; stop(); if (was) onError(e); });
  return stop;
}
