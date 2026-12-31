const { Readability } = require('@mozilla/readability');
globalThis.__trixRead = (() => { try {
  const a = new Readability(document.cloneNode(true)).parse(); if (!a) return null; const d = new DOMParser().parseFromString(a.content, 'text/html'), out = [];
  for (const n of d.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,pre,img')) { if (n.tagName !== 'IMG' && n.parentElement.closest('p,li,blockquote,pre')) continue; if (n.tagName === 'IMG') { if (/^https?:/.test(n.src)) out.push({ t: 'IMG', x: n.src }); continue; } const x = n.textContent.trim(); if (x) out.push({ t: n.tagName, x }); }
  return { title: a.title || document.title, by: a.byline || '', site: a.siteName || location.hostname, dir: a.dir || document.documentElement.dir || getComputedStyle(document.body).direction, blocks: out };
} catch { return null; } })();
