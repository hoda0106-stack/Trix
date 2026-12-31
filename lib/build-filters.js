// يبني محركات الحجب الثلاثة من القوائم الرسمية ويحفظها داخل assets/filters
const fs = require('fs'), path = require('path');
const { FiltersEngine, adsLists, adsAndTrackingLists, fullLists, fetchResources } = require('@ghostery/adblocker');

const groups = {
  ads: adsLists,
  trackers: adsAndTrackingLists.filter(u => !adsLists.includes(u)),
  annoyances: fullLists.filter(u => !adsAndTrackingLists.includes(u)),
};

async function get(fetchFn, url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetchFn(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.text();
    } catch (e) { if (i >= 3) throw e; await new Promise(r => setTimeout(r, 800 * (i + 1))); }
  }
}

async function build(outDir, fetchFn = fetch) {
  fs.mkdirSync(outDir, { recursive: true });
  const resources = await fetchResources(fetchFn);
  const out = {};
  for (const [name, urls] of Object.entries(groups)) {
    const lists = await Promise.all(urls.map(u => get(fetchFn, u)));
    const engine = FiltersEngine.parse(lists.join('\n'), { enableCompression: false });
    engine.updateResources(resources, String(resources.length));
    out[name] = Buffer.from(engine.serialize());
  }
  for (const [name, buf] of Object.entries(out)) {
    fs.writeFileSync(path.join(outDir, name + '.bin.tmp'), buf);
    fs.renameSync(path.join(outDir, name + '.bin.tmp'), path.join(outDir, name + '.bin'));
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length]));
}

module.exports = { build };
if (require.main === module) build(path.join(__dirname, '../assets/filters')).then(console.log, e => { console.error(e); process.exit(1); });
