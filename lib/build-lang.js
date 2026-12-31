// يبني ui/lang.js من ملفات الترجمة. الترتيب مأخوذ من strings.json
const fs = require('fs'), path = require('path'), D = path.join(__dirname, 'lang'), src = JSON.parse(fs.readFileSync(path.join(D, 'strings.json'), 'utf8')), en = {}; let bad = 0;
const parts = fs.readFileSync(path.join(D, 'en.txt'), 'utf8').split(/^## (.+)\n/m).slice(1);
for (let i = 0; i < parts.length; i += 2) { const k = src[parts[i]], v = parts[i + 1].replace(/\n$/, '').split('|').map(x => x.replace(/\\n/g, '\n')); if (k.length !== v.length) { bad++; console.log('عدد غير متطابق', parts[i], k.length, v.length); } k.forEach((a, j) => { if (v[j] && v[j] !== '-') { a = a.replace(/^T:/, ''); if ((a.match(/\{\}/g) || []).length !== (v[j].match(/\{\}/g) || []).length) { bad++; console.log('قالب', a, v[j]); } en[a.trim()] ??= v[j].trim(); } }); }
const core = fs.readFileSync(path.join(D, 'core.txt'), 'utf8').trim().split('\n'), keys = core[0].split('|'), langs = {};
for (const k of keys) if (!en[k]) { bad++; console.log('مفتاح مجهول', k); }
for (const l of core.slice(1)) { const [code, ...r] = l.split('|'); if (r.length !== keys.length) { bad++; console.log('عدد غير متطابق', code, r.length, keys.length); } langs[code] = Object.fromEntries(keys.map((k, i) => [k, r[i]])); }
if (bad) process.exit(1);
const heads = [...new Set(Object.values(src).flat().filter(a => /\s$/.test(a) && a.trim() && !/^T:/.test(a)).map(a => a.trim()))], page = src['preload-page.js'].map(a => a.replace(/^T:/, '').trim()).filter(a => en[a]);
fs.writeFileSync(path.join(__dirname, '../ui/lang.js'), '(function (x) { if (typeof module === "object") module.exports = x; else window.LANGS = x; })(' + JSON.stringify({ en, ...langs, heads, page }) + ');\n'); console.log(Object.keys(en).length, 'نص إنجليزي،', Object.keys(langs).length, 'لغة أخرى،', keys.length, 'نص لكل لغة');
