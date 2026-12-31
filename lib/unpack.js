// يفك ملف الإضافة أو ينسخ مجلدها خارج العملية الرئيسية، حتى لا تتجمد النافذة
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), fs = require('fs'), path = require('path');
const MAX = 400 * 1048576, COUNT = 20000, BAD = 'لا يوجد ملف تعريف داخل هذه الإضافة', BIG = 'الملف أكبر من أن يكون إضافة';
function work({ src, dest }) {
  if (fs.statSync(src).isDirectory()) {
    let root = src; if (!fs.existsSync(path.join(src, 'manifest.json'))) { const s = fs.readdirSync(src, { withFileTypes: true }).find(d => d.isDirectory() && fs.existsSync(path.join(src, d.name, 'manifest.json'))); if (!s) throw new Error(BAD); root = path.join(src, s.name); }
    let size = 0, n = 0; const walk = (a, b) => { fs.mkdirSync(b, { recursive: true }); for (const d of fs.readdirSync(a, { withFileTypes: true })) { const f = path.join(a, d.name), t = path.join(b, d.name); if (d.isDirectory()) { if (!/^(\.git|node_modules)$/.test(d.name)) walk(f, t); } else if (d.isFile()) { size += fs.statSync(f).size; if (size > MAX || ++n > COUNT) throw new Error(BIG); fs.copyFileSync(f, t); } } };
    walk(root, dest); return dest;
  }
  if (fs.statSync(src).size > MAX) throw new Error(BIG);
  const Zip = require('adm-zip'); let b = fs.readFileSync(src), z;
  if (b.toString('latin1', 0, 4) === 'Cr24') b = b.subarray(b.readUInt32LE(4) === 3 ? 12 + b.readUInt32LE(8) : 16 + b.readUInt32LE(8) + b.readUInt32LE(12));
  try { z = new Zip(b); } catch { throw new Error('هذا الملف ليس إضافة كروم'); }
  const l = z.getEntries(), m = l.map(e => e.entryName.replace(/\\/g, '/')).find(n => /^([^/]+\/)?manifest\.json$/.test(n)); if (!m) throw new Error(BAD);
  if (l.length > COUNT || l.reduce((a, e) => a + e.header.size, 0) > MAX) throw new Error(BIG);
  z.extractAllTo(dest, true); return path.join(dest, path.dirname(m));
}
if (!isMainThread && workerData && workerData.unpack) { try { parentPort.postMessage({ ok: work(workerData.unpack) }); } catch (e) { parentPort.postMessage({ no: e.message }); } }
module.exports = (src, dest) => new Promise((ok, no) => {
  const w = new Worker(__filename, { workerData: { unpack: { src, dest } } }), t = setTimeout(() => { w.terminate(); no(new Error('استغرق فك الملف وقتاً طويلاً')); }, 90000);
  w.once('message', m => { clearTimeout(t); 'ok' in m ? ok(m.ok) : no(new Error(m.no)); }); w.once('error', e => { clearTimeout(t); no(e); }); w.once('exit', () => { clearTimeout(t); no(new Error(BAD)); });
});
