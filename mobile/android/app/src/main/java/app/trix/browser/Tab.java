package app.trix.browser;
import android.content.Intent;
import android.net.Uri;
import java.util.*;
import org.json.*;
import org.mozilla.geckoview.*;
import org.mozilla.geckoview.GeckoSession.PermissionDelegate.*;
import org.mozilla.geckoview.GeckoSession.PromptDelegate.*;

/** تبويب واحد: جلسة المحرك وكل ما يصدر عنها */
class Tab implements GeckoSession.NavigationDelegate, GeckoSession.ProgressDelegate, GeckoSession.ContentDelegate, GeckoSession.PermissionDelegate, GeckoSession.PromptDelegate, MediaSession.Delegate {
  final Main m; final GeckoSession s; final boolean priv; String g; int id; boolean playing, muted, wide, full; MediaSession media; String url = "", title = "";
  Tab(Main m, boolean priv, String g) {
    this.m = m; this.priv = priv; this.g = g; s = new GeckoSession(new GeckoSessionSettings.Builder().usePrivateMode(priv).useTrackingProtection(false).suspendMediaWhenInactive(false).build());
    s.setNavigationDelegate(this); s.setProgressDelegate(this); s.setContentDelegate(this); s.setPermissionDelegate(this); s.setPromptDelegate(this); s.setMediaSessionDelegate(this); s.setSelectionActionDelegate(new Select(m, this)); m.exts.attach(this);
  }
  void ev(String e, Object... kv) { JSONObject o = Main.obj(kv); try { o.put("ev", e).put("g", g); } catch (JSONException ignored) {} if (g != null) m.emit("web", o); }
  void open() { if (!s.isOpen()) s.open(m.rt); m.rt.getWebExtensionController().setTabActive(s, true); }

  @Override public void onLocationChange(GeckoSession x, String u, List<ContentPermission> p, Boolean gesture) { if (u == null || u.equals("about:blank")) return; url = u; ev("loc", "url", u); }
  @Override public void onCanGoBack(GeckoSession x, boolean b) { ev("nav", "b", b); }
  @Override public void onCanGoForward(GeckoSession x, boolean f) { ev("nav", "f", f); }
  @Override public GeckoResult<AllowOrDeny> onLoadRequest(GeckoSession x, LoadRequest r) {
    String u = r.uri, c = u.contains(":") ? u.substring(0, u.indexOf(':')).toLowerCase(Locale.ROOT) : ""; if (Arrays.asList("http", "https", "about", "data", "blob", "file", "resource", "moz-extension", "javascript", "view-source", "ws", "wss").contains(c)) return GeckoResult.allow(); external(u, r.hasUserGesture || r.isDirectNavigation); return GeckoResult.deny();
  }
  // رابط يفتح تطبيقاً آخر: لا يُفتح إلا بموافقتك
  void external(String u, boolean gesture) {
    Intent i; String back = null; try { i = Intent.parseUri(u, Intent.URI_INTENT_SCHEME); back = i.getStringExtra("browser_fallback_url"); i.addCategory(Intent.CATEGORY_BROWSABLE); i.setComponent(null); i.setSelector(null); i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK); i.removeExtra("browser_fallback_url"); } catch (Exception e) { return; }
    final Intent go = i; final String fb = back != null && back.matches("https?://.*") ? back : null;
    m.tabs.ask(this, "openExternal", url, Main.obj("external", i.getPackage() != null ? i.getPackage() : u), null, ok -> { if (ok) try { m.startActivity(go); return; } catch (Exception e) { if (fb == null && go.getPackage() != null) try { m.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + go.getPackage()))); return; } catch (Exception ignored) {} } if (fb != null) s.loadUri(fb); });
  }
  @Override public GeckoResult<GeckoSession> onNewSession(GeckoSession x, String u) { return GeckoResult.fromValue(m.tabs.adoptable(this, u)); }
  @Override public GeckoResult<String> onLoadError(GeckoSession x, String u, WebRequestError e) {
    int c = e.code == WebRequestError.ERROR_OFFLINE ? -106 : e.code == WebRequestError.ERROR_UNKNOWN_HOST ? -105 : e.category == WebRequestError.ERROR_CATEGORY_SECURITY ? -200 : -2; ev("err", "code", c, "url", u, "text", ""); return GeckoResult.fromValue(null);
  }

  @Override public void onPageStart(GeckoSession x, String u) { if (!"about:blank".equals(u)) ev("start", "url", u); }
  @Override public void onPageStop(GeckoSession x, boolean ok) { ev("stop"); }
  @Override public void onTitleChange(GeckoSession x, String t) { if (m.mini.tab == this && t != null && !t.isEmpty()) m.mini.name.setText(t); title = t == null ? "" : t; ev("title", "t", t); }
  @Override public void onCloseRequest(GeckoSession x) { ev("close"); }
  @Override public void onFullScreen(GeckoSession x, boolean on) { full = on; m.fullscreen(on, wide); ev("full", "on", on); }
  @Override public void onContextMenu(GeckoSession x, int sx, int sy, ContextElement e) { if (e.linkUri == null && e.srcUri == null) return; m.emit("ctx", Main.obj("link", e.linkUri == null ? "" : e.linkUri, "src", e.srcUri == null ? "" : e.srcUri, "type", e.type)); }
  @Override public void onExternalResponse(GeckoSession x, WebResponse r) { m.downloads.save(r, priv); }
  @Override public void onCrash(GeckoSession x) { playing = false; ev("crash"); }
  @Override public void onKill(GeckoSession x) { playing = false; ev("crash"); }

  @Override public void onActivated(GeckoSession x, MediaSession ms) { media = ms; if (muted) ms.muteAudio(true); }
  @Override public void onDeactivated(GeckoSession x, MediaSession ms) { media = null; if (playing) { playing = false; ev("media", "on", false); } }
  @Override public void onPlay(GeckoSession x, MediaSession ms) { media = ms; playing = true; ev("media", "on", true); m.mini.state(); }
  @Override public void onPause(GeckoSession x, MediaSession ms) { playing = false; ev("media", "on", false); m.mini.state(); }
  @Override public void onStop(GeckoSession x, MediaSession ms) { onPause(x, ms); }
  @Override public void onFullscreen(GeckoSession x, MediaSession ms, boolean on, MediaSession.ElementMetadata d) { wide = on && d != null && d.width > d.height; if (full || !on) m.fullscreen(full && on, wide); }

  @Override public void onAndroidPermissionsRequest(GeckoSession x, String[] p, GeckoSession.PermissionDelegate.Callback c) { m.grant(p, ok -> { if (ok) c.grant(); else c.reject(); }); }
  @Override public GeckoResult<Integer> onContentPermissionRequest(GeckoSession x, ContentPermission p) {
    int no = ContentPermission.VALUE_DENY, yes = ContentPermission.VALUE_ALLOW; String k;
    switch (p.permission) {
      case PERMISSION_GEOLOCATION: if (m.flag("nolocation")) return GeckoResult.fromValue(no); k = "geolocation"; break;
      case PERMISSION_DESKTOP_NOTIFICATION: if (m.flag("nonotify") || priv) return GeckoResult.fromValue(no); k = "notifications"; break;
      case PERMISSION_AUTOPLAY_AUDIBLE: case PERMISSION_AUTOPLAY_INAUDIBLE: return GeckoResult.fromValue(m.flag("noautoplay") ? no : yes);
      case PERMISSION_MEDIA_KEY_SYSTEM_ACCESS: case PERMISSION_STORAGE_ACCESS: case PERMISSION_PERSISTENT_STORAGE: return GeckoResult.fromValue(yes);
      default: return GeckoResult.fromValue(no);
    }
    GeckoResult<Integer> r = new GeckoResult<>(); m.tabs.ask(this, k, p.uri, null, k, ok -> { if (!ok) { r.complete(no); return; } String[] need = k.equals("geolocation") ? new String[] { "android.permission.ACCESS_COARSE_LOCATION", "android.permission.ACCESS_FINE_LOCATION" } : android.os.Build.VERSION.SDK_INT >= 33 ? new String[] { "android.permission.POST_NOTIFICATIONS" } : new String[0]; m.grant(need, y -> r.complete(y ? yes : no)); }); return r;
  }
  @Override public void onMediaPermissionRequest(GeckoSession x, String u, MediaSource[] v, MediaSource[] a, MediaCallback c) {
    boolean cam = v != null && v.length > 0, mic = a != null && a.length > 0; JSONArray k = new JSONArray(); if (cam) k.put("video"); if (mic) k.put("audio"); List<String> need = new ArrayList<>(); if (cam) need.add("android.permission.CAMERA"); if (mic) need.add("android.permission.RECORD_AUDIO");
    MediaSource f = null; if (cam) { f = v[0]; for (MediaSource q : v) if (q.name != null && q.name.toLowerCase(Locale.ROOT).contains("front")) f = q; } final MediaSource vid = f;
    m.tabs.ask(this, "media", u, Main.obj("media", k), cam ? "camera" : "microphone", ok -> { if (!ok) { c.reject(); return; } m.grant(need.toArray(new String[0]), y -> { if (y) c.grant(vid, mic ? a[0] : null); else c.reject(); }); });
  }

  /* نوافذ المواقع: تُعرض بتصميم تريكس */
  interface Done { PromptResponse of(JSONObject a); }
  GeckoResult<PromptResponse> ask(BasePrompt p, JSONObject o, Done d) { GeckoResult<PromptResponse> r = new GeckoResult<>(); try { o.put("title", p.title == null ? "" : p.title).put("g", g); } catch (JSONException ignored) {} m.ask(o, a -> { if (p.isComplete()) return; r.complete(a.optBoolean("ok") ? d.of(a) : p.dismiss()); }); return r; }
  @Override public GeckoResult<PromptResponse> onAlertPrompt(GeckoSession x, AlertPrompt p) { return ask(p, Main.obj("kind", "alert", "msg", p.message), a -> p.dismiss()); }
  @Override public GeckoResult<PromptResponse> onButtonPrompt(GeckoSession x, ButtonPrompt p) { GeckoResult<PromptResponse> r = new GeckoResult<>(); m.ask(Main.obj("kind", "confirm", "title", p.title, "msg", p.message, "g", g), a -> { if (!p.isComplete()) r.complete(p.confirm(a.optBoolean("ok") ? ButtonPrompt.Type.POSITIVE : ButtonPrompt.Type.NEGATIVE)); }); return r; }
  @Override public GeckoResult<PromptResponse> onTextPrompt(GeckoSession x, TextPrompt p) { return ask(p, Main.obj("kind", "text", "msg", p.message, "value", p.defaultValue), a -> p.confirm(a.optString("v"))); }
  @Override public GeckoResult<PromptResponse> onAuthPrompt(GeckoSession x, AuthPrompt p) { boolean only = (p.authOptions.flags & AuthPrompt.AuthOptions.Flags.ONLY_PASSWORD) != 0; return ask(p, Main.obj("kind", "auth", "msg", p.authOptions.uri == null ? p.message : p.authOptions.uri, "only", only, "value", p.authOptions.username), a -> only ? p.confirm(a.optString("v2")) : p.confirm(a.optString("v"), a.optString("v2"))); }
  @Override public GeckoResult<PromptResponse> onColorPrompt(GeckoSession x, ColorPrompt p) { return ask(p, Main.obj("kind", "input", "type", "color", "value", p.defaultValue), a -> p.confirm(a.optString("v"))); }
  @Override public GeckoResult<PromptResponse> onDateTimePrompt(GeckoSession x, DateTimePrompt p) { return ask(p, Main.obj("kind", "input", "type", new String[] { "", "date", "month", "week", "time", "datetime-local" }[p.type], "value", p.defaultValue, "min", p.minValue, "max", p.maxValue, "step", p.stepValue), a -> p.confirm(a.optString("v"))); }
  @Override public GeckoResult<PromptResponse> onBeforeUnloadPrompt(GeckoSession x, BeforeUnloadPrompt p) { return ask(p, Main.obj("kind", "leave"), a -> p.confirm(AllowOrDeny.ALLOW)); }
  @Override public GeckoResult<PromptResponse> onRepostConfirmPrompt(GeckoSession x, RepostConfirmPrompt p) { return ask(p, Main.obj("kind", "repost"), a -> p.confirm(AllowOrDeny.ALLOW)); }
  void flat(ChoicePrompt.Choice[] l, JSONArray o, String group) { for (ChoicePrompt.Choice c : l) { if (c.items != null) { flat(c.items, o, c.label); continue; } o.put(Main.obj("id", c.id, "n", c.label, "on", c.selected, "off", c.disabled || c.separator, "group", group)); } }
  @Override public GeckoResult<PromptResponse> onChoicePrompt(GeckoSession x, ChoicePrompt p) { JSONArray l = new JSONArray(); flat(p.choices, l, ""); return ask(p, Main.obj("kind", "choice", "many", p.type == ChoicePrompt.Type.MULTIPLE, "items", l), a -> { JSONArray v = a.optJSONArray("ids"); String[] ids = new String[v == null ? 0 : v.length()]; for (int i = 0; i < ids.length; i++) ids[i] = v.optString(i); return p.type == ChoicePrompt.Type.MULTIPLE ? p.confirm(ids) : ids.length == 0 ? p.dismiss() : p.confirm(ids[0]); }); }
  @Override public GeckoResult<PromptResponse> onFilePrompt(GeckoSession x, FilePrompt p) { GeckoResult<PromptResponse> r = new GeckoResult<>(); m.pick(p.mimeTypes == null ? new String[0] : p.mimeTypes, p.type == FilePrompt.Type.MULTIPLE, p.capture, u -> r.complete(u == null || u.length == 0 ? p.dismiss() : u.length == 1 ? p.confirm(m, u[0]) : p.confirm(m, u))); return r; }
  @Override public GeckoResult<PromptResponse> onPopupPrompt(GeckoSession x, PopupPrompt p) { boolean stop = m.flag("popups"); if (stop) m.emit("blocked", Main.obj("kind", "popup", "url", p.targetUri == null ? "" : p.targetUri, "id", id)); return GeckoResult.fromValue(p.confirm(stop ? AllowOrDeny.DENY : AllowOrDeny.ALLOW)); }
  @Override public GeckoResult<PromptResponse> onSharePrompt(GeckoSession x, SharePrompt p) { try { m.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, ((p.text == null ? "" : p.text + "\n") + (p.uri == null ? "" : p.uri)).trim()), null)); return GeckoResult.fromValue(p.confirm(SharePrompt.Result.SUCCESS)); } catch (Exception e) { return GeckoResult.fromValue(p.confirm(SharePrompt.Result.FAILURE)); } }

  /** قائمة تحديد النص: أوامر النظام ومعها أوامر تريكس */
  static class Select extends BasicSelectionActionDelegate {
    static final String[] MINE = { "search", "translate", "speak", "note" }; final Main m; final Tab t;
    Select(Main m, Tab t) { super(m); this.m = m; this.t = t; enableExternalActions(false); }
    boolean text() { GeckoSession.SelectionActionDelegate.Selection s = getSelection(); return m.flag("select") && s != null && (s.flags & FLAG_IS_EDITABLE) == 0 && s.text != null && !s.text.trim().isEmpty(); }
    @Override protected String[] getAllActions() { List<String> l = new ArrayList<>(Arrays.asList(super.getAllActions())); l.addAll(Arrays.asList(MINE)); return l.toArray(new String[0]); }
    @Override protected boolean isActionAvailable(String a) { return Arrays.asList(MINE).contains(a) ? text() : super.isActionAvailable(a); }
    @Override protected void prepareAction(String a, android.view.MenuItem i) { if (Arrays.asList(MINE).contains(a)) i.setTitle(m.t(a, a)); else super.prepareAction(a, i); }
    @Override protected boolean performAction(String a, android.view.MenuItem i) { if (!Arrays.asList(MINE).contains(a)) return super.performAction(a, i); m.emit("page", Main.obj("type", a, "data", getSelection().text)); clearSelection(); return true; }
  }
}
