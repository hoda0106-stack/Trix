const $ = i => document.getElementById(i);
for (const k of ['pin', 'back', 'close']) $(k).onclick = () => mini.do(k);
mini.on('title', t => { $('t').textContent = document.title = t || 'Trix'; });
mini.on('pin', on => $('pin').classList.toggle('on', on));
mini.on('text', d => { document.documentElement.dir = d.dir; for (const k of ['pin', 'back', 'close']) { $(k).title = d[k]; $(k).setAttribute('aria-label', d[k]); } });
