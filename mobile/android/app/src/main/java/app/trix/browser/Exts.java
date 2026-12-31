package app.trix.browser;
import android.graphics.Bitmap;
import android.util.Log;
import android.view.*;
import android.widget.FrameLayout;
import java.util.*;
import org.json.*;
import org.mozilla.geckoview.*;

/** الإضافة المدمجة (الدرع وأدوات الصفحات) وإضافات المتجر */
class Exts implements WebExtensionController.PromptDelegate {
  final Main m; WebExtension core; WebExtension.Port port; final Map<Integer, Main.Reply> wait = new HashMap<>(); final Map<Integer, JSONObject> sent = new LinkedHashMap<>(); final List<Runnable> loads = new ArrayList<>(); final Map<String, WebExtension> mine = new LinkedHashMap<>(); final Map<String, String> icons = new HashMap<>(); final Map<String, WebExtension.Action> acts = new HashMap<>(); final Map<String, WebExtension.Action> tabActs = new HashMap<>(); boolean ready; GeckoView pop; GeckoSession popS;
  Exts(Main m) { this.m = m; }
  WebExtensionController ctl() { return m.rt.getWebExtensionController(); }
  void start() {
    ctl().setPromptDelegate(this); m.root.postDelayed(this::go, 9000);
    ctl().ensureBuiltIn("resource://android/assets/ext/", "core@trix.app").accept(e -> { core = e; e.setMessageDelegate(new WebExtension.MessageDelegate() { @Override public void onConnect(WebExtension.Port p) { connected(p); } }, "trix"); for (Tab t : m.tabs.all.values()) attach(t); if (!e.metaData.allowedInPrivateBrowsing) ctl().setAllowedInPrivateBrowsing(e, true).accept(x -> { core = x; x.setMessageDelegate(new WebExtension.MessageDelegate() { @Override public void onConnect(WebExtension.Port p) { connected(p); } }, "trix"); for (Tab t : m.tabs.all.values()) attach(t); }, x -> {}); }, e -> { Log.e("Trix", "core", e); go(); });
    reload(null);
  }
  void go() { if (ready) return; ready = true; List<Runnable> l = new ArrayList<>(loads); loads.clear(); for (Runnable r : l) r.run(); }
  void whenReady(Runnable r) { if (ready) r.run(); else loads.add(r); }
  void connected(WebExtension.Port p) {
    if (m.isDestroyed()) { p.disconnect(); return; } port = p; p.setDelegate(new WebExtension.PortDelegate() {
      @Override public void onPortMessage(Object o, WebExtension.Port x) { try { got((JSONObject) o); } catch (Exception e) { Log.e("Trix", "port", e); } }
      @Override public void onDisconnect(WebExtension.Port x) { if (port == x) port = null; }
    }); for (JSONObject o : new ArrayList<>(sent.values())) p.postMessage(o); // المحرك قد يعيد تشغيل الإضافة، فنعيد كل طلب لم يصل جوابه
  }
  void ask(String c, Object d, Main.Reply r) { int q = ++m.seq; wait.put(q, x -> { r.send(x); if (c.equals("settings")) go(); }); JSONObject o = Main.obj("q", q, "m", c, "d", d); sent.put(q, o); if (port != null) port.postMessage(o); }
  void got(JSONObject o) throws JSONException {
    if (o.has("r")) { Main.Reply r = wait.remove(o.getInt("r")); sent.remove(o.getInt("r")); if (!o.isNull("e")) Log.w("Trix", "ext: " + o.opt("e")); if (r != null) r.send(o.opt("d")); return; }
    if (o.has("ev")) { String e = o.getString("ev"); if (!e.equals("ready")) m.emit(e, o.opt("d")); return; }
    port.postMessage(Main.obj("r", o.getInt("q"), "d", m.logins.page(o.getString("m"), o.getJSONObject("d"))));
  }
  void attach(Tab t) {
    WebExtension.SessionController c = t.s.getWebExtensionController();
    if (core != null) c.setMessageDelegate(core, new WebExtension.MessageDelegate() { @Override public GeckoResult<Object> onMessage(String n, Object o, WebExtension.MessageSender s) { if (o instanceof JSONObject && s.isTopLevel()) { int id = ((JSONObject) o).optInt("tab"); if (id > 0) { t.id = id; t.ev("tab", "id", id); } } return null; } }, "trix");
    for (WebExtension e : mine.values()) attach(t, e);
  }
  void attach(Tab t, WebExtension e) {
    WebExtension.SessionController c = t.s.getWebExtensionController(); c.setActionDelegate(e, actions(t));
    c.setTabDelegate(e, new WebExtension.SessionTabDelegate() { @Override public GeckoResult<AllowOrDeny> onCloseTab(WebExtension x, GeckoSession s) { t.ev("close"); return GeckoResult.allow(); } @Override public GeckoResult<AllowOrDeny> onUpdateTab(WebExtension x, GeckoSession s, WebExtension.UpdateTabDetails d) { if (Boolean.TRUE.equals(d.active)) t.ev("front"); return GeckoResult.allow(); } });
  }
  WebExtension.ActionDelegate actions(Tab t) { return new WebExtension.ActionDelegate() {
    @Override public void onBrowserAction(WebExtension e, GeckoSession s, WebExtension.Action a) { if (s == null) acts.put(e.id, a); else if (t != null) tabActs.put(e.id + t.g, a); }
    @Override public void onPageAction(WebExtension e, GeckoSession s, WebExtension.Action a) { if (!acts.containsKey(e.id) && s == null) acts.put(e.id, a); }
    @Override public GeckoResult<GeckoSession> onTogglePopup(WebExtension e, WebExtension.Action a) { return GeckoResult.fromValue(popup()); }
    @Override public GeckoResult<GeckoSession> onOpenPopup(WebExtension e, WebExtension.Action a) { return GeckoResult.fromValue(popup()); }
  }; }
  void reload(Main.Reply r) { ctl().list().accept(l -> { mine.clear(); for (WebExtension e : l) if (!e.isBuiltIn) add(e); m.emit("exts", list()); if (r != null) r.send(true); }, e -> { if (r != null) r.send(false); }); }
  void add(WebExtension e) {
    mine.put(e.id, e); e.setActionDelegate(actions(null)); e.setTabDelegate(new WebExtension.TabDelegate() { @Override public GeckoResult<GeckoSession> onNewTab(WebExtension x, WebExtension.CreateTabDetails d) { return GeckoResult.fromValue(m.tabs.adoptable(null, d.url == null ? "" : d.url)); } @Override public void onOpenOptionsPage(WebExtension x) { options(x); } }); for (Tab t : m.tabs.all.values()) attach(t, e);
    if (e.metaData.icon != null && !icons.containsKey(e.id)) e.metaData.icon.getBitmap(96).accept(b -> { if (b != null) { icons.put(e.id, Main.data(b, true, 100)); m.emit("exts", list()); } }, x -> {});
  }
  JSONArray list() { JSONArray o = new JSONArray(); for (WebExtension e : mine.values()) o.put(json(e)); return o; }
  JSONObject json(WebExtension e) { return Main.obj("id", e.id, "name", e.metaData.name, "desc", e.metaData.description == null ? "" : e.metaData.description, "version", e.metaData.version, "icon", icons.get(e.id), "options", e.metaData.optionsPageUrl != null); }
  void options(WebExtension e) { if (e != null && e.metaData.optionsPageUrl != null) m.emit("open", Main.obj("url", e.metaData.optionsPageUrl)); }
  void handle(String c, JSONObject a, String id, Main.Reply r) {
    switch (c) {
      case "install": ctl().install(id, WebExtensionController.INSTALLATION_METHOD_MANAGER).accept(e -> { add(e); r.send(json(e)); }, x -> { int k = x instanceof WebExtension.InstallException ? ((WebExtension.InstallException) x).code : 0; Log.w("Trix", "install " + k, x); r.send(Main.obj("error", k == WebExtension.InstallException.ErrorCodes.ERROR_USER_CANCELED ? "no" : "fail")); }); break;
      case "remove": { WebExtension e = mine.remove(id); if (e == null) { r.send(false); break; } ctl().uninstall(e).accept(x -> r.send(true), x -> r.send(false)); break; }
      case "options": options(mine.get(id)); r.send(null); break;
      case "click": { String i = a.optString("id"); WebExtension.Action x = acts.get(i), y = tabActs.get(i + a.optString("g")); if (y != null) x = x == null ? y : y.withDefault(x); if (x != null) { x.click(); r.send(true); } else { options(mine.get(i)); r.send(mine.get(i) != null && mine.get(i).metaData.optionsPageUrl != null); } break; }
      default: r.send(null);
    }
  }
  GeckoSession popup() {
    closePopup(); popS = new GeckoSession(new GeckoSessionSettings.Builder().usePrivateMode(false).build()); popS.setPromptDelegate(new Tab(m, false, null)); popS.setContentDelegate(new GeckoSession.ContentDelegate() { @Override public void onCloseRequest(GeckoSession s) { closePopup(); } });
    popS.setNavigationDelegate(new GeckoSession.NavigationDelegate() { @Override public GeckoResult<GeckoSession> onNewSession(GeckoSession s, String u) { closePopup(); return GeckoResult.fromValue(m.tabs.adoptable(null, u)); } }); popS.open(m.rt); pop = new GeckoView(m); pop.setViewBackend(GeckoView.BACKEND_TEXTURE_VIEW); m.popup.removeAllViews(); View out = new View(m); out.setOnClickListener(v -> closePopup()); m.popup.addView(out, new FrameLayout.LayoutParams(-1, -1)); FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(-1, (int) (m.root.getHeight() * .68), Gravity.BOTTOM); m.popup.addView(pop, p); m.popup.setVisibility(View.VISIBLE); pop.setSession(popS); popS.setActive(true); return popS;
  }
  void closePopup() { m.popup.setVisibility(View.GONE); if (pop != null) { pop.releaseSession(); m.popup.removeAllViews(); pop = null; } if (popS != null) { popS.close(); popS = null; } }

  GeckoResult<Boolean> confirm(WebExtension e, String[] p, String[] o, boolean opt) { GeckoResult<Boolean> r = new GeckoResult<>(); JSONArray l = new JSONArray(); for (String x : p) l.put(x); JSONArray h = new JSONArray(); for (String x : o) h.put(x); m.ask(Main.obj("kind", "install", "name", e.metaData.name, "perms", l, "hosts", h, "more", opt), a -> r.complete(a.optBoolean("ok"))); return r; }
  @Override public GeckoResult<WebExtension.PermissionPromptResponse> onInstallPromptRequest(WebExtension e, String[] p, String[] o, String[] d) { return confirm(e, p, o, false).map(y -> new WebExtension.PermissionPromptResponse(y, false, false)); }
  @Override public GeckoResult<AllowOrDeny> onUpdatePrompt(WebExtension e, String[] p, String[] o, String[] d) { return confirm(e, p, o, true).map(y -> y ? AllowOrDeny.ALLOW : AllowOrDeny.DENY); }
  @Override public GeckoResult<AllowOrDeny> onOptionalPrompt(WebExtension e, String[] p, String[] o, String[] d) { return confirm(e, p, o, true).map(y -> y ? AllowOrDeny.ALLOW : AllowOrDeny.DENY); }
}
