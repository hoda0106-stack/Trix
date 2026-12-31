// احتياط: صفحة فُتحت قبل أن تجهز الإضافات
if (!globalThis.__trixOn) browser.runtime.sendMessage({ m: 'late' }).catch(() => {});
