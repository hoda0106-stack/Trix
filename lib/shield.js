// الدرع: مانع الإعلانات والمتتبعات والنوافذ المزعجة + سياسات الشبكة
const fs = require('fs'), path = require('path');
const { FiltersEngine, Request } = require('@ghostery/adblocker');
const { parse } = require('tldts');

const TRACK = /^(utm_\w+|fbclid|gclid|gclsrc|dclid|gbraid|wbraid|msclkid|yclid|twclid|ttclid|igshid|igsh|mc_eid|mc_cid|_hsenc|_hsmi|mkt_tok|oly_enc_id|oly_anon_id|vero_id|s_cid|rb_clickid|wickedid|_openstat|si_source|ref_src|ref_url)$/i;
// صفحات تسجيل الدخول: لا نحجب فيها ولا نعدّل عليها شيئاً
const AUTH = /(^|\.)(accounts\.google\.com|accounts\.youtube\.com|appleid\.apple\.com|idmsa\.apple\.com|login\.microsoftonline\.com|login\.live\.com|login\.yahoo\.com|auth0\.com|okta\.com|challenges\.cloudflare\.com|hcaptcha\.com|recaptcha\.net|arkoselabs\.com|funcaptcha\.com)$/;
const isAuth = u => { try { const x = new URL(u); return AUTH.test(x.hostname) || (/(^|\.)(facebook|github|discord|twitter|x|linkedin|tiktok|spotify|twitch|steamcommunity)\.(com|tv)$/.test(x.hostname) && /oauth|openid|\/dialog\/|\/login|authorize/i.test(x.pathname)); } catch { return false; } };
const site = u => { try { const p = parse(u); return p.domain || p.hostname || ''; } catch { return ''; } };
const hostOf = u => { try { return new URL(u).hostname; } catch { return ''; } };

function cleanUrl(url) {
  try {
    const u = new URL(url); let hit = false;
    for (const k of [...u.searchParams.keys()]) if (TRACK.test(k)) { u.searchParams.delete(k); hit = true; }
    return hit ? u.href : url;
  } catch { return url; }
}
const isLocal = h => h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || !h.includes('.') || /^(\d+\.){3}\d+$/.test(h) || h.startsWith('[');

class Shield {
  constructor(dirs, env) { this.dirs = dirs; this.env = env; this.engines = {}; this.total = 0; this.httpOnly = new Set(); this.load(); }
  load() {
    for (const n of ['ads', 'trackers', 'annoyances']) for (const d of this.dirs) {
      try { this.engines[n] = FiltersEngine.deserialize(new Uint8Array(fs.readFileSync(path.join(d, n + '.bin')))); break; }
      catch (e) { if (e.code !== 'ENOENT') console.error('filters', n, d, e.message); }
    }
  }
  // env: ext(id) → مفعّلة؟  |  paused(host) → الدرع متوقف لهذا الموقع؟
  active() {
    const e = this.env, out = [];
    if (e.ext('trackers')) out.push(['trackers', this.engines.trackers]);
    if (e.ext('adblock')) out.push(['ads', this.engines.ads]);
    if (e.ext('cookiebanners')) out.push(['annoyances', this.engines.annoyances]);
    return out.filter(x => x[1]);
  }
  check(url, type, source) {
    if (!/^(https?|wss?):/.test(url) || this.env.paused(hostOf(source))) return null;
    const list = this.active(); if (!list.length) return null;
    const req = Request.fromRawDetails({ url, type, sourceUrl: source || url });
    for (const [name, eng] of list) {
      const { redirect, match, exception } = eng.match(req);
      if (redirect) return { name, redirect: redirect.dataUrl };
      if (exception) return null;
      if (match) return { name };
    }
    return null;
  }
  cosmetics(url, dom) {
    const p = parse(url), out = { styles: '', scripts: [] };
    if (!/^https?:/.test(url) || this.env.paused(p.hostname || '') || isAuth(url)) return out;
    for (const [, eng] of this.active()) {
      const r = eng.getCosmeticsFilters({
        url, hostname: p.hostname || '', domain: p.domain || '', ...dom,
        getBaseRules: !dom, getInjectionRules: !dom, getExtendedRules: false, getRulesFromHostname: !dom, getRulesFromDOM: !!dom,
      });
      if (r.active) { out.styles += r.styles + '\n'; out.scripts.push(...r.scripts); }
    }
    return out;
  }
  attach(ses, onBlock) {
    const T = { mainFrame: 'main_frame', subFrame: 'sub_frame', stylesheet: 'stylesheet', script: 'script', image: 'image', font: 'font', object: 'object', xhr: 'xhr', ping: 'ping', media: 'media', webSocket: 'websocket', cspReport: 'csp_report', other: 'other' };
    ses.webRequest.onBeforeRequest((d, cb) => {
      try {
        const e = this.env, main = d.resourceType === 'mainFrame', h = hostOf(d.url);
        if (main) {
          let url = d.url;
          if (e.ext('focus') && e.focusBlocked(h)) { onBlock(d.webContentsId, 'focus', d.url); return cb({ cancel: true }); }
          if (e.ext('cleanlinks')) url = cleanUrl(url);
          if (e.ext('https') && url.startsWith('http://') && d.method === 'GET' && !isLocal(h) && !this.httpOnly.has(h)) url = 'https://' + url.slice(7);
          return cb(url !== d.url ? { redirectURL: url } : {});
        }
        if (e.ext('noimages') && d.resourceType === 'image') return cb({ cancel: true });
        const top = e.topUrl(d.webContentsId) || d.referrer || '';
        if (AUTH.test(hostOf(top)) || (AUTH.test(h) && !/^(www|apis)\./.test(h))) return cb({});
        if (e.ext('nobeacon') && d.resourceType === 'ping') return cb({ cancel: true });
        if (e.ext('social') && /(^|\.)(connect\.facebook\.net|platform\.(twitter|x|linkedin|instagram)\.com|assets\.pinterest\.com)$/.test(h)) return cb({ cancel: true });
        const hit = this.check(d.url, T[d.resourceType] || 'other', top);
        if (!hit) return cb({});
        this.total++; onBlock(d.webContentsId, hit.name, d.url);
        cb(hit.redirect ? { redirectURL: hit.redirect } : { cancel: true });
      } catch (err) { console.error('shield', err.message); cb({}); }
    });
    const third = d => { const t = this.env.topUrl(d.webContentsId); return d.resourceType !== 'mainFrame' && t && !AUTH.test(hostOf(d.url)) && !isAuth(t) && /^https?:/.test(t) && site(t) !== site(d.url); };
    ses.webRequest.onBeforeSendHeaders((d, cb) => {
      const h = d.requestHeaders, e = this.env;
      if (e.realUA && hostOf(d.url) === 'accounts.google.com') { h['User-Agent'] = e.realUA; for (const k in h) if (/^sec-ch-ua/i.test(k)) delete h[k]; }
      if (e.ext('gpc')) { h['DNT'] = '1'; h['Sec-GPC'] = '1'; }
      if (e.ext('thirdcookies') && !e.paused(hostOf(e.topUrl(d.webContentsId) || '')) && third(d)) { delete h.Cookie; delete h.cookie; }
      if (e.ext('noreferrer') && !isAuth(d.url)) for (const k of ['Referer', 'referer']) if (h[k] && site(h[k]) !== site(d.url)) delete h[k];
      if (e.ext('nocache')) { h['Cache-Control'] = 'no-cache'; h.Pragma = 'no-cache'; }
      cb({ requestHeaders: h });
    });
    ses.webRequest.onHeadersReceived((d, cb) => {
      const e = this.env;
      if (e.ext('nojs') && /Frame$/.test(d.resourceType) && /^https?:/.test(d.url)) return cb({ responseHeaders: { ...d.responseHeaders, 'Content-Security-Policy': [...(d.responseHeaders['Content-Security-Policy'] || d.responseHeaders['content-security-policy'] || []), "script-src 'none'"] } });
      if (e.ext('thirdcookies') && !e.paused(hostOf(e.topUrl(d.webContentsId) || '')) && third(d)) {
        const h = {}; for (const k in d.responseHeaders) if (k.toLowerCase() !== 'set-cookie') h[k] = d.responseHeaders[k];
        return cb({ responseHeaders: h });
      }
      cb({});
    });
  }
}
module.exports = { Shield, cleanUrl, hostOf, isAuth };
