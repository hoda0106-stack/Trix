// نقطة البداية في كل صفحة: تعرّف التبويب، ثم شغّل إضافات تريكس
if (!globalThis.__trixOn && globalThis.__trixBoot) {
  globalThis.__trixOn = true; require('../../preload-page.js');
  browser.runtime.sendMessage({ m: 'hello' }).then(tab => browser.runtime.sendNativeMessage('trix', { tab })).catch(() => {});
  const icon = () => { const l = [...document.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"]')].filter(x => /^https?:/.test(x.href)), b = l.find(x => /apple|96|128|192/.test(x.rel + x.sizes)) || l[0]; browser.runtime.sendMessage({ m: 'icon', d: b ? b.href : /^https?:/.test(location.protocol) ? location.origin + '/favicon.ico' : '' }).catch(() => {}); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', icon, { once: true }) : icon();
}
