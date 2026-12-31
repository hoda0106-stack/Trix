// مكتبات تحتاج تجميعاً: رمز QR وقارئ CSV
window.QR = t => require('qrcode').toDataURL(String(t), { margin: 1, width: 440, color: { dark: '#0d2b34', light: '#ffffff' } }).catch(() => null);
window.CSV = require('../../lib/csv');
