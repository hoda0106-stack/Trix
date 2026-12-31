// ينسخ تريكس إلى هذا المجلد مع محرك يعمل على ويندوز 7: npm install ثم node build.js
const fs = require('fs'), path = require('path'), D = __dirname, S = path.join(D, '..');
for (const f of ['main.js', 'preload-page.js', 'preload-mini.js', 'lib', 'ui', 'assets', 'src', 'test']) { fs.rmSync(path.join(D, f), { recursive: true, force: true }); fs.cpSync(path.join(S, f), path.join(D, f), { recursive: true }); }
// ألوان color-mix غير معروفة للمحرك القديم: نحسبها في الواجهة عند تغيّر المظهر
let css = fs.readFileSync(path.join(D, 'ui/style.css'), 'utf8'); const seen = [];
css = css.replace(/color-mix\(in srgb,(var\(--\w+\)|#\w+) (\d+)%,(var\(--\w+\)|#\w+|transparent)\)/g, (_, a, p, b) => { const k = [a, +p, b].join(); let i = seen.indexOf(k); if (i < 0) i = seen.push(k) - 1; return `var(--mix${i})`; });
if (/color-mix/.test(css)) throw new Error('color-mix: ' + css.match(/.{20}color-mix.{80}/)[0]);
fs.writeFileSync(path.join(D, 'ui/style.css'), css);
fs.writeFileSync(path.join(D, 'ui/legacy.js'), `(()=>{const M=${JSON.stringify(seen.map(k => k.split(',')))},c=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),R=document.documentElement;let was='';
const rgb=v=>{if(v==='transparent')return null;c.fillStyle='#000';c.fillStyle=v;c.clearRect(0,0,1,1);c.fillRect(0,0,1,1);return[...c.getImageData(0,0,1,1).data]};
const run=()=>{for(let n=0;n<2;n++){const s=getComputedStyle(R),b=document.body&&getComputedStyle(document.body),val=x=>{const m=/^var\\((--\\w+)\\)$/.exec(x);return m?(b&&b.getPropertyValue(m[1])||s.getPropertyValue(m[1])).trim():x};
const out=M.map(([a,p,z])=>{const x=rgb(val(a)),y=rgb(val(z)),k=p/100;return y?'rgb('+[0,1,2].map(i=>Math.round(x[i]*k+y[i]*(1-k))).join()+')':'rgba('+x.slice(0,3).join()+','+k+')'}),t=out.join('|');if(t===was)return;was=t;out.forEach((v,i)=>R.style.setProperty('--mix'+i,v));}};
run();new MutationObserver(run).observe(R,{attributes:true,attributeFilter:['class','style','data-theme'],subtree:false});document.addEventListener('DOMContentLoaded',()=>{run();new MutationObserver(run).observe(document.body,{attributes:true,attributeFilter:['class','style','data-theme']})})})()`);
const f = path.join(D, 'ui/index.html'); let h = fs.readFileSync(f, 'utf8'); if (!/<script/.test(h)) throw new Error('index'); fs.writeFileSync(f, h.replace(/<script/, '<script src="legacy.js"></script><script'));
require('child_process').execFileSync(path.join(S, 'node_modules/.bin/esbuild'), ['src/preload-ui.js', '--bundle', '--platform=node', '--external:electron', '--outfile=preload-ui.js', '--log-level=warning'], { cwd: D, stdio: 'inherit' });
console.log('ok', seen.length, 'mix');
