// الترحيب: يظهر مرة واحدة فقط عند أول تشغيل
function welcome() {
  if (S.set.welcomed) return; S.set.welcomed = true; saveSet();
  const m = h('canvas.mesh'), c = h('canvas'), word = h('h1', 'تريكس'), line = h('p', 'أهلاً بك في متصفحك الجديد'), box = h('div.wset'), skip = h('button.wskip', { onclick: () => done() }, 'تخطي'), root = h('div', m, c, h('div.wtext', word, line), box, h('p.wby', 'تطوير أحمد شاكر عياش'), skip); root.id = 'welcome'; document.body.append(root); const off = MESH.add(m);
  const x = c.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let raf, t0, dead, set = false;
  const poly = [[.5, 0], [1, 1], [.62, 1], [.5, .72], [.38, 1], [0, 1]], inside = (a, b) => { let k = false; for (let i = 0, j = 5; i < 6; j = i++) { const [p, q] = poly[i], [r, s] = poly[j]; if ((q > b) !== (s > b) && a < (r - p) * (b - q) / (s - q) + p) k = !k; } return k; };
  const bits = [], n = 21; for (let r = 0; r < n; r++) for (let q = -1; q < n * 2; q++) { const a = (q + 1) / (n * 2), b = (r + .5) / n; if (inside(a, b)) { const an = Math.random() * 6.28, d = 1 + Math.random() * .9; bits.push({ a, b, up: (q + r) % 2, sx: Math.cos(an) * d, sy: Math.sin(an) * d, rot: Math.random() * 12 - 6, wait: Math.random() * .55 + (1 - b) * .25, sh: Math.random() * .3 - .12 }); } }
  const ease = v => v < 0 ? 0 : v > 1 ? 1 : 1 - (1 - v) ** 4;
  function frame(now) {
    if (dead) return; t0 = t0 || now; const t = still ? 9 : (now - t0) / 1000, w = root.clientWidth, H = root.clientHeight, R = Math.min(w, H) * .4; if (c.width !== w || c.height !== H) { c.width = w; c.height = H; }
    x.clearRect(0, 0, w, H); const sharp = Math.max(0, Math.min(1, (t - 1.7) / .35)); const lift = ease((t - 2.1) / .9), size = R * (1 - lift * .62), cx = w / 2, cy = H / 2 - lift * H * .24, st = getComputedStyle(document.documentElement), acc = st.getPropertyValue('--a').trim(), z = size / n;
    x.save(); const path = () => { x.beginPath(); poly.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](cx + (a - .5) * size * 1.1, cy + (b - .5) * size)); x.closePath(); };
    if (sharp) { path(); x.globalAlpha = sharp; x.fillStyle = acc; x.fill(); if (sharp === 1) x.clip(); }
    for (const p of bits) { const k = ease((t - p.wait) / 1.25), X = cx + (p.a - .5) * size * 1.1 + p.sx * w * .62 * (1 - k), Y = cy + (p.b - .5) * size + p.sy * H * .62 * (1 - k); x.save(); x.translate(X, Y); x.rotate(p.rot * (1 - k)); x.globalAlpha = Math.min(1, .15 + k); const g = z * .62 * (1 + (1 - k) * 1.6), f = p.up ? 1 : -1; x.fillStyle = acc; x.beginPath(); x.moveTo(0, -g * f); x.lineTo(g, g * f); x.lineTo(-g, g * f); x.closePath(); x.fill(); const glow = Math.max(0, 1 - Math.abs(t - 1.75 - (p.a + p.b) * .22) * 5); x.fillStyle = p.sh > 0 ? '#fff' : '#000'; x.globalAlpha = Math.abs(p.sh) * .55; x.fill(); if (glow) { x.fillStyle = '#fff'; x.globalAlpha = glow * .75; x.fill(); } x.restore(); }
    x.restore();
    if (t > 2.3) root.classList.add('named'); if (t > 3.4 && !set) { set = true; setup(); } raf = t < 4.2 || !still ? requestAnimationFrame(frame) : 0;
  }
  function setup() {
    const th = h('div.themes'), dt = () => th.replaceChildren(THEMES.slice(0, 8).map(t => h('button', { 'aria-pressed': String((S.set.theme || 'coral') === t.id), style: `--tg:${t.g};--ta:${t.a}`, title: t.name, 'aria-label': t.name, onclick: () => { S.set.theme = t.id; delete S.set.ground; delete S.set.color; theme(); saveSet(); dt(); } }, h('i')))); dt();
    const go = h('button.main', { onclick: () => done() }, 'ابدأ التصفح');
    box.append(h('div.row.wlang', ico('language', 18), langSel()), h('h2', 'اختر لونك'), th, h('h2', 'محرك البحث'), h('div.wen', ['google', 'duck', 'bing'].map(k => h('button', { 'aria-pressed': String((S.set.engine || 'google') === k), onclick: e => { S.set.engine = k; saveSet(); for (const b of e.currentTarget.parentElement.children) b.setAttribute('aria-pressed', b === e.currentTarget); } }, logo(ENGINES[k][1], 18, { name: ENGINES[k][0] }), ENGINES[k][0]))), h('div.row.wgo', go, h('button.wimp', { onclick: importer }, ico('download', 16), 'النقل من متصفح آخر')));
    root.classList.add('ready'); go.focus();
  }
  function done() { if (dead) return; root.classList.add('bye'); setTimeout(() => { dead = true; cancelAnimationFrame(raf); off(); root.remove(); const t = cur(); if (t && t.page === 'start') { t.pane && t.pane.remove(); t.pane = null; activate(t.id); } }, still ? 0 : 480); removeEventListener('keydown', esc); }
  const esc = e => { if (e.key === 'Escape') done(); }; addEventListener('keydown', esc); raf = requestAnimationFrame(frame);
}
