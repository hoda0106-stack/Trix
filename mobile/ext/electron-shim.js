// يسمح لملف إضافات الصفحة نفسه (preload-page.js) أن يعمل داخل محرك الجوال دون تغيير
const ask = (m, d) => browser.runtime.sendMessage({ m, d });
const boot = globalThis.__trixBoot || null, css = new Map(); let n = 0;
exports.ipcRenderer = {
  sendSync: c => c === 'page:boot' ? boot : null,
  send: (m, d) => { ask(m, d).catch(() => {}); }, invoke: (m, d) => ask(m, d),
  on: (c, f) => browser.runtime.onMessage.addListener(x => { if (x && x.c === c) f(null, x.d); }),
};
exports.webFrame = {
  // تنسيق بأولوية المستخدم عن طريق المحرك، فلا تستطيع المواقع تغييره
  insertCSS: code => { const k = ++n; css.set(k, code); ask('css', { code, on: true }).catch(() => {}); return k; },
  removeInsertedCSS: k => { const code = css.get(k); css.delete(k); ask('css', { code, on: false }).catch(() => {}); },
  // تشغيل في عالم الموقع: سكربت مباشر، وإن منعته سياسة الموقع فمن رابط داخلي
  executeJavaScript: async code => {
    const flag = 'tx' + Math.random().toString(36).slice(2), run = `try{document.documentElement.dataset.${flag}=1}catch(e){};${code}`, root = () => document.head || document.documentElement;
    const s = document.createElement('script'); s.textContent = run; root().append(s); s.remove(); const ok = document.documentElement.dataset[flag]; delete document.documentElement.dataset[flag]; if (ok) return;
    const u = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), b = document.createElement('script'); b.async = false; b.src = u; b.onload = b.onerror = () => { b.remove(); URL.revokeObjectURL(u); }; root().append(b);
  },
};
