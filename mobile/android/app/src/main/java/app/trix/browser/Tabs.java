package app.trix.browser;
import android.content.*;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.view.View;
import android.widget.FrameLayout;
import java.util.*;
import org.json.*;
import org.mozilla.geckoview.*;

/** كل التبويبات وأين تظهر على الشاشة */
class Tabs {
  final Main m; final Map<String, Tab> all = new LinkedHashMap<>(), adopt = new HashMap<>(); final List<GeckoView> views = new ArrayList<>(); final List<RectF> ui = new ArrayList<>(); final Map<Integer, Object[]> asks = new HashMap<>(); boolean modal = true; JSONObject last; Tab pip;
  Tabs(Main m) { this.m = m; }
  Tab get(String g) { return all.get(g); }
  Tab of(GeckoSession s) { for (Tab t : all.values()) if (t.s == s) return t; return null; }
  Tab playing() { for (GeckoView v : views) if (v.getVisibility() == View.VISIBLE && v.getSession() != null) { Tab t = of(v.getSession()); if (t != null && t.playing) return t; } return null; }
  GeckoView viewOf(Tab t) { for (GeckoView v : views) if (v.getSession() == t.s) return v; return m.mini.tab == t ? m.mini.page : null; }
  View at(float x, float y) { if (modal) return null; for (RectF r : ui) if (r.contains(x, y)) return null; for (GeckoView v : views) if (v.getVisibility() == View.VISIBLE && x >= v.getLeft() && x < v.getRight() && y >= v.getTop() && y < v.getBottom()) return v; return null; }
  GeckoSession adoptable(Tab from, String url) { Tab t = new Tab(m, from != null && from.priv, null); String k = "a" + ++m.seq; adopt.put(k, t); m.emit("newweb", Main.obj("adopt", k, "url", url, "priv", t.priv, "from", from == null ? "" : from.g)); return t.s; }

  void layout(JSONObject a) {
    last = a; if (m.pip) return; modal = a.optBoolean("modal"); m.ui.setElevation(modal ? 20 * m.mini.d : 0); /* القوائم فوق الشاشة المصغرة */ float k = m.ui.getWidth() / (float) Math.max(1, a.optInt("w", 1)); JSONArray show = a.optJSONArray("show"); ui.clear(); JSONArray u = a.optJSONArray("ui"); for (int i = 0; u != null && i < u.length(); i++) ui.add(rect(u.optJSONArray(i), k));
    Map<Tab, RectF> want = new LinkedHashMap<>(); for (int i = 0; show != null && i < show.length(); i++) { JSONObject o = show.optJSONObject(i); Tab t = get(o.optString("g")); if (t != null && t != m.mini.tab && t.s.isOpen()) want.put(t, rect(o.optJSONArray("r"), k)); }
    List<GeckoView> free = new ArrayList<>(); for (GeckoView v : views) { Tab t = v.getSession() == null ? null : of(v.getSession()); if (t == null || !want.containsKey(t)) { if (v.getSession() != null) { v.getSession().setActive(false); v.releaseSession(); } v.setVisibility(View.GONE); free.add(v); } else place(v, want.remove(t)); }
    for (Map.Entry<Tab, RectF> e : want.entrySet()) { GeckoView v = free.isEmpty() ? view() : free.remove(0); place(v, e.getValue()); v.setVisibility(View.VISIBLE); show(v, e.getKey()); }
  }
  void show(GeckoView v, Tab t) { v.coverUntilFirstPaint(0xffffffff); v.setSession(t.s); t.s.setActive(true); }
  static RectF rect(JSONArray r, float k) { float x = (float) r.optDouble(0) * k, y = (float) r.optDouble(1) * k; return new RectF(x, y, x + (float) r.optDouble(2) * k, y + (float) r.optDouble(3) * k); }
  GeckoView view() { GeckoView v = new GeckoView(m); v.setAutofillEnabled(false); views.add(v); m.stage.addView(v); return v; }
  void place(GeckoView v, RectF r) { int w = Math.round(r.width()), h = Math.round(r.height()), x = Math.round(r.left), y = Math.round(r.top); FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) v.getLayoutParams(); if (p.width == w && p.height == h && p.leftMargin == x && p.topMargin == y) return; FrameLayout.LayoutParams n = new FrameLayout.LayoutParams(w, h, android.view.Gravity.TOP | android.view.Gravity.LEFT); n.leftMargin = x; n.topMargin = y; v.setLayoutParams(n); }
  // عند الخروج من التطبيق تبقى الشاشة المصغرة وحدها فوق كل شيء
  void pipMode(boolean on) {
    if (on) { Tab t = pip; if (t == null) return; GeckoView k = null; for (GeckoView v : views) if (v.getSession() == t.s) k = v; for (GeckoView v : views) if (v != k) { v.releaseSession(); v.setVisibility(View.GONE); } if (k == null) { k = views.isEmpty() ? view() : views.get(0); show(k, t); } k.setLayoutParams(new FrameLayout.LayoutParams(-1, -1)); k.setVisibility(View.VISIBLE); }
    else { Tab t = pip; pip = null; if (t != null && t == m.mini.tab) for (GeckoView v : views) if (v.getSession() == t.s) { v.releaseSession(); v.setVisibility(View.GONE); } if (t != null && t != m.mini.tab) m.exts.ask("fill", Main.obj("id", t.id, "on", false), x -> {}); if (last != null) layout(last); }
  }

  void handle(String c, JSONObject a, Main.Reply r) throws JSONException {
    String g = a.optString("g"); Tab t = get(g);
    if (c.equals("new")) { String k = a.optString("adopt"); boolean own = adopt.containsKey(k); t = own ? adopt.remove(k) : new Tab(m, a.optBoolean("priv"), g); t.g = g; all.put(g, t); if (!own) t.open(); String u = a.optString("url"); final Tab n = t; if (!own && !u.isEmpty() && !u.equals("about:blank")) m.exts.whenReady(() -> { if (n.s.isOpen()) n.s.loadUri(u); }); if (last != null) layout(last); r.send(true); return; }
    if (t == null) { r.send(null); return; }
    switch (c) {
      case "load": { String u = a.getString("url"); final Tab n = t; m.exts.whenReady(() -> { boolean was = n.s.isOpen(); n.open(); n.s.loadUri(u); if (!was && last != null) layout(last); }); r.send(true); break; }
      case "do": switch (a.optString("a")) { case "back": t.s.goBack(); break; case "fwd": t.s.goForward(); break; case "reload": if (!t.s.isOpen()) { t.open(); t.s.loadUri(t.url); if (last != null) layout(last); } else t.s.reload(); break; case "hard": t.s.reload(GeckoSession.LOAD_FLAGS_BYPASS_CACHE); break; case "stop": t.s.stop(); break; case "unfull": t.s.exitFullScreen(); break; } r.send(true); break;
      case "mute": t.muted = a.optBoolean("on"); if (t.media != null) t.media.muteAudio(t.muted); r.send(true); break;
      case "find": { SessionFinder f = t.s.getFinder(); if (a.optBoolean("stop")) { f.clear(); r.send(null); break; } f.setDisplayFlags(GeckoSession.FINDER_DISPLAY_HIGHLIGHT_ALL); String s = a.optString("s"); f.find(s.isEmpty() ? null : s, a.optBoolean("back") ? GeckoSession.FINDER_FIND_BACKWARDS : 0).accept(x -> r.send(Main.obj("i", x.current, "n", x.total)), e -> r.send(null)); break; }
      case "active": r.send(true); break;
      case "agent": { GeckoSessionSettings s = t.s.getSettings(); String ua = a.optString("ua"); boolean d = a.optBoolean("desktop"); s.setUserAgentOverride(ua.isEmpty() ? null : ua); s.setUserAgentMode(d ? 1 : 0); s.setViewportMode(d ? 1 : 0); r.send(true); break; }
      case "shot": { GeckoView v = viewOf(t); if (v == null) { r.send(null); break; } (a.optBoolean("full") ? v.captureFullPage() : v.capturePixels()).accept(b -> Main.bg(() -> r.send(picture(b))), e -> r.send(null)); break; }
      case "print": { final Tab n = t; t.s.saveAsPdf().accept(i -> { ((android.print.PrintManager) m.getSystemService(Context.PRINT_SERVICE)).print(n.title.isEmpty() ? "Trix" : n.title, new GeckoViewPrintDocumentAdapter(i, m), null); r.send(true); }, e -> r.send(false)); break; }
      case "pdf": { final Tab n = t; t.s.saveAsPdf().accept(i -> { m.downloads.save(i, (n.title.isEmpty() ? "page" : n.title) + ".pdf", "application/pdf", 0, n.priv ? "" : n.url, null); r.send(true); }, e -> r.send(false)); break; }
      case "close": { all.remove(g); if (m.mini.tab == t) m.mini.close(); for (GeckoView v : views) if (v.getSession() == t.s) { v.releaseSession(); v.setVisibility(View.GONE); } if (t.full) m.fullscreen(false, false); t.g = null; t.s.close(); r.send(true); break; }
      default: r.send(null);
    }
  }
  String picture(Bitmap b) {
    try { ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, "Trix-" + System.currentTimeMillis() + ".png"); v.put(MediaStore.MediaColumns.MIME_TYPE, "image/png"); if (Build.VERSION.SDK_INT >= 29) v.put(MediaStore.MediaColumns.RELATIVE_PATH, "Pictures/Trix"); Uri u = m.getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v); try (java.io.OutputStream o = m.getContentResolver().openOutputStream(u)) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
      m.runOnUiThread(() -> ((ClipboardManager) m.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newUri(m.getContentResolver(), "Trix", u))); return u.toString(); } catch (Exception e) { android.util.Log.e("Trix", "shot", e); return null; }
  }

  /* أذونات المواقع: يُحفظ جوابك لكل موقع، ولا يُحفظ شيء للتبويب الخفي */
  void ask(Tab t, String perm, String url, JSONObject more, String save, Main.Yes y) {
    String o; try { Uri u = Uri.parse(url); o = u.getScheme() + "://" + u.getAuthority(); } catch (Exception e) { y.ok(false); return; } String k = o + "|" + save; if (save != null && !t.priv) try { String v = new JSONObject(m.store.get("perms", "{}")).optString(k); if (!v.isEmpty()) { y.ok(v.equals("allow")); return; } } catch (JSONException ignored) {}
    int id = ++m.seq; asks.put(id, new Object[] { y, save == null || t.priv ? null : k }); JSONObject d = more == null ? new JSONObject() : more; try { d.put("id", id).put("origin", o).put("perm", perm); } catch (JSONException ignored) {} m.emit("perm", d);
  }
  void answer(JSONObject a) { Object[] x = asks.remove(a.optInt("id")); if (x == null) return; boolean ok = a.optBoolean("ok"); if (x[1] != null && !a.optBoolean("once")) try { m.store.put("perms", new JSONObject(m.store.get("perms", "{}")).put((String) x[1], ok ? "allow" : "deny").toString()); } catch (JSONException ignored) {} ((Main.Yes) x[0]).ok(ok); }
  void closeAll() { for (Tab t : all.values()) t.s.close(); all.clear(); }
}
