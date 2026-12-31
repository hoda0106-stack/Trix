// خلفية تريكس: حقل من المثلثات يضيء حول المؤشر
window.MESH = (() => {
  const live = new Set(); let raf = 0, last = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function rgb(c) { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); }
  function draw(o, t) {
    const { c, x } = o, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
    if (c.width !== w || c.height !== h || !o.pts) { c.width = w; c.height = h; const s = o.s = Math.max(76, w / 15); o.cols = Math.ceil(w / s) + 3; o.rows = Math.ceil(h / (s * .86)) + 3; o.pts = []; for (let r = 0; r < o.rows; r++) for (let q = 0; q < o.cols; q++) { const n = Math.sin(q * 127.1 + r * 311.7) * 43758.5; o.pts.push([(q - 1 + (r % 2) / 2) * s, (r - 1) * s * .86, (n - Math.floor(n)) * 6.28]); } }
    const G = o.g, A = o.a, dark = G[0] * .3 + G[1] * .6 + G[2] * .1 < 128, H = dark ? 255 : 0, T = t / 2600, s = o.s;
    const p = o.pts.map(([a, b, n]) => [a + Math.cos(T + n) * s * .13, b + Math.sin(T * 1.2 + n) * s * .13, Math.sin(T * .8 + n * 2 + a * .004)]);
    const tri = (i, j, k) => {
      const [a, b, d] = [p[i], p[j], p[k]]; if (!a || !b || !d) return; const cx = (a[0] + b[0] + d[0]) / 3, cy = (a[1] + b[1] + d[1]) / 3, z = (a[2] + b[2] + d[2]) / 3;
      const m = Math.max(0, 1 - Math.hypot(cx - o.mx, cy - o.my) / 280), sun = Math.max(0, 1 - Math.hypot(cx - w * .16, cy - h * .12) / (w * .5)), l = .05 + z * .055 + (b[0] - a[0] > 0 ? .03 : 0), f = Math.min(1, sun * sun * .95 + m * m * .7);
      const q = v => G[v] + (H - G[v]) * Math.max(0, l), col = v => Math.round(q(v) + (A[v] - q(v)) * f);
      x.fillStyle = x.strokeStyle = `rgb(${col(0)},${col(1)},${col(2)})`; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(d[0], d[1]); x.closePath(); x.fill(); x.stroke();
    };
    for (let r = 0; r < o.rows - 1; r++) for (let q = 0; q < o.cols - 1; q++) { const i = r * o.cols + q, d = i + o.cols; if (r % 2) { tri(i, i + 1, d + 1); tri(d + 1, d, i); } else { tri(i, i + 1, d); tri(d + 1, d, i + 1); } }
  }
  function loop(t) { raf = 0; if (t - last > 40) { last = t; for (const o of live) if (o.c.isConnected && o.c.offsetParent && getComputedStyle(o.c).visibility !== 'hidden') draw(o, still.matches ? 0 : t); } kick(); }
  function kick() { if (!raf && live.size && !still.matches && !document.hidden) raf = requestAnimationFrame(loop); }
  document.addEventListener('visibilitychange', kick);
  return {
    add(c) { const o = { c, x: c.getContext('2d'), mx: -999, my: -999 }; live.add(o); this.color(o); c.parentElement.addEventListener('mousemove', e => { const r = c.getBoundingClientRect(); o.mx = e.clientX - r.left; o.my = e.clientY - r.top; }); new ResizeObserver(() => draw(o, performance.now())).observe(c); kick(); return () => live.delete(o); },
    color(o) { const s = getComputedStyle(document.documentElement); o.g = rgb(s.getPropertyValue('--g')); o.a = rgb(s.getPropertyValue('--a')); },
    recolor() { for (const o of live) { this.color(o); draw(o, performance.now()); } },
  };
})();
