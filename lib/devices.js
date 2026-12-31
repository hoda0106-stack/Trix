// الأجهزة التي يستطيع تريكس التنكّر بها
const cv = process.versions.chrome || '140.0.0.0', major = cv.split('.')[0];
const chrome = (os, mobile) => `Mozilla/5.0 (${os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 ${mobile ? 'Mobile ' : ''}Safari/537.36`;
const meta = (platform, platformVersion, model, mobile) => ({
  brands: [{ brand: 'Chromium', version: major }, { brand: 'Google Chrome', version: major }, { brand: 'Not_A Brand', version: '24' }],
  fullVersion: cv, platform, platformVersion, architecture: mobile ? '' : 'x86', model, mobile,
});
const ios = d => `Mozilla/5.0 (${d}; CPU ${d === 'iPad' ? '' : 'iPhone '}OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1`;

const devices = [
  { id: 'iphone', name: 'آيفون', kind: 'phone', w: 393, h: 852, dpr: 3, touch: true, ua: ios('iPhone'), platform: 'iPhone' },
  { id: 'iphone-max', name: 'آيفون برو ماكس', kind: 'phone', w: 440, h: 956, dpr: 3, touch: true, ua: ios('iPhone'), platform: 'iPhone' },
  { id: 'pixel', name: 'بيكسل (أندرويد)', kind: 'phone', w: 412, h: 915, dpr: 2.625, touch: true, ua: chrome('Linux; Android 10; K', true), platform: 'Linux armv81', meta: meta('Android', '15.0.0', 'Pixel 9', true) },
  { id: 'galaxy', name: 'سامسونج جالكسي', kind: 'phone', w: 384, h: 832, dpr: 3, touch: true, ua: chrome('Linux; Android 10; K', true), platform: 'Linux armv81', meta: meta('Android', '15.0.0', 'SM-S938B', true) },
  { id: 'small', name: 'جوال صغير', kind: 'phone', w: 360, h: 640, dpr: 2, touch: true, ua: chrome('Linux; Android 10; K', true), platform: 'Linux armv81', meta: meta('Android', '12.0.0', 'SM-A135F', true) },
  { id: 'ipad', name: 'آيباد', kind: 'tablet', w: 820, h: 1180, dpr: 2, touch: true, ua: ios('iPad'), platform: 'iPad' },
  { id: 'tab', name: 'تابلت أندرويد', kind: 'tablet', w: 800, h: 1280, dpr: 2, touch: true, ua: chrome('Linux; Android 10; K', false), platform: 'Linux armv81', meta: meta('Android', '15.0.0', 'SM-X710', false) },
  { id: 'mac', name: 'كمبيوتر ماك', kind: 'desktop', ua: chrome('Macintosh; Intel Mac OS X 10_15_7', false), platform: 'MacIntel', meta: meta('macOS', '15.5.0', '', false) },
  { id: 'windows', name: 'كمبيوتر ويندوز', kind: 'desktop', ua: chrome('Windows NT 10.0; Win64; x64', false), platform: 'Win32', meta: meta('Windows', '15.0.0', '', false) },
  { id: 'linux', name: 'كمبيوتر لينكس', kind: 'desktop', ua: chrome('X11; Linux x86_64', false), platform: 'Linux x86_64', meta: meta('Linux', '6.8.0', '', false) },
];
const host = process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'windows' : 'linux';
module.exports = { devices, defaultDevice: devices.find(d => d.id === host) };
