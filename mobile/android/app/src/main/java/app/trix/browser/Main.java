package app.trix.browser;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.content.res.Configuration;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import org.json.*;
import org.mozilla.geckoview.*;

/** النافذة الوحيدة: واجهة تريكس شفافة فوق محرك التصفح */
public class Main extends Activity {
  static final String UI = "https://ui.trix.invalid/";
  Root root; WebView ui; FrameLayout stage, popup; Mini mini; GeckoRuntime rt; Tabs tabs; Exts exts; Store store; Downloads downloads; Logins logins;
  final SparseArray<Got> waiting = new SparseArray<>(); final SparseArray<Yes> granting = new SparseArray<>(); final Map<Integer, Yes2> prompts = new HashMap<>();
  int seq = 100; JSONObject flags = new JSONObject(); boolean uiReady, pip, full; String startUrl; long lastTouch; android.speech.tts.TextToSpeech tts;
  static GeckoRuntime shared; private long cpuAt, cpuTicks;

  interface Got { void got(int code, Intent d); } interface Yes { void ok(boolean y); } interface Yes2 { void ok(JSONObject a); } interface Reply { void send(Object o); }

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); store = new Store(this); float den = getResources().getDisplayMetrics().density;
    if (shared == null) {
      GeckoRuntimeSettings.Builder s = new GeckoRuntimeSettings.Builder().consoleOutput(BuildConfig.DEBUG).remoteDebuggingEnabled(BuildConfig.DEBUG).aboutConfigEnabled(false).extensionsWebAPIEnabled(true).loginAutofillEnabled(false).translationsOfferPopup(false).preferredColorScheme(GeckoRuntimeSettings.COLOR_SCHEME_SYSTEM)
        .contentBlocking(new ContentBlocking.Settings.Builder().antiTracking(ContentBlocking.AntiTracking.NONE).cookieBehavior(ContentBlocking.CookieBehavior.ACCEPT_FIRST_PARTY_AND_ISOLATE_OTHERS).safeBrowsing(ContentBlocking.SafeBrowsing.DEFAULT).build());
      shared = GeckoRuntime.create(getApplicationContext(), s.build());
    }
    rt = shared; logins = new Logins(this); downloads = new Downloads(this); tabs = new Tabs(this); exts = new Exts(this);
    root = new Root(this); stage = new FrameLayout(this); popup = new FrameLayout(this); popup.setVisibility(View.GONE); popup.setBackgroundColor(0x99000000);
    ui = new WebView(this); ui.setBackgroundColor(0); ui.setOverScrollMode(View.OVER_SCROLL_NEVER); mini = new Mini(this);
    root.addView(stage); root.addView(ui); root.addView(popup); root.addView(mini, new FrameLayout.LayoutParams((int) (230 * den), (int) (170 * den))); setContentView(root); setupUi(); ground("#0f2f39");
    if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false); else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    if (Build.VERSION.SDK_INT >= 28) { WindowManager.LayoutParams a = getWindow().getAttributes(); a.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; getWindow().setAttributes(a); }
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
    startUrl = urlOf(getIntent());
    rt.setWebNotificationDelegate(new Notify(this)); rt.setServiceWorkerDelegate(u -> { emit("open", obj("url", u)); return GeckoResult.fromValue(null); });
    rt.setActivityDelegate(i -> { GeckoResult<Intent> r = new GeckoResult<>(); try { int q = ++seq; waiting.put(q, (c, d) -> { if (c == RESULT_OK) r.complete(d); else r.completeExceptionally(new RuntimeException("cancelled")); }); startIntentSenderForResult(i.getIntentSender(), q, null, 0, 0, 0); } catch (Exception e) { r.completeExceptionally(e); } return r; });
    if (store.flag("clearexit")) { store.put("history", "[]"); store.put("tabs", "null"); rt.getStorageController().clearData(StorageController.ClearFlags.ALL); }
    exts.start(); ui.loadUrl(UI + "index.html");
  }
  void setupUi() {
    WebSettings s = ui.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMediaPlaybackRequiresUserGesture(false); s.setTextZoom(100); s.setGeolocationEnabled(false); WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG); if (BuildConfig.DEBUG && Build.HARDWARE.contains("ranchu")) ui.setLayerType(View.LAYER_TYPE_SOFTWARE, null); // المحاكي بلا كرت شاشة
    ui.addJavascriptInterface(new Object() { @JavascriptInterface public void send(String m) { runOnUiThread(() -> { try { JSONObject o = new JSONObject(m); int id = o.getInt("id"); handle(o.getString("m"), o.opt("a"), r -> reply(id, r)); } catch (Exception e) { Log.e("Trix", "call", e); } }); } }, "TrixNative");
    ui.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        String u = r.getUrl().toString(); if (!u.startsWith(UI)) return null; String p = r.getUrl().getPath().substring(1); if (p.contains("..")) return new WebResourceResponse("text/plain", "utf-8", 404, "no", null, new ByteArrayInputStream(new byte[0]));
        try { String t = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : p.endsWith(".woff2") ? "font/woff2" : "application/octet-stream"; return new WebResourceResponse(t, "utf-8", getAssets().open("ui/" + p)); } catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "no", null, new ByteArrayInputStream(new byte[0])); }
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    ui.setWebChromeClient(new WebChromeClient() { @Override public boolean onConsoleMessage(ConsoleMessage m) { if (BuildConfig.DEBUG || m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) Log.i("TrixUI", m.message() + " @" + m.sourceId() + ":" + m.lineNumber()); return true; } });
  }
  void reply(int id, Object r) { runOnUiThread(() -> ui.evaluateJavascript("__n(" + id + "," + js(r) + ")", null)); }
  void emit(String ev, Object d) { runOnUiThread(() -> { if (uiReady) ui.evaluateJavascript("__e(" + JSONObject.quote(ev) + "," + js(d) + ")", null); }); }
  static String js(Object o) { if (o == null || o == JSONObject.NULL) return "null"; if (o instanceof String) return JSONObject.quote((String) o); return o.toString().replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"); }
  static JSONObject obj(Object... kv) { JSONObject o = new JSONObject(); try { for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1] == null ? JSONObject.NULL : kv[i + 1]); } catch (JSONException e) { throw new RuntimeException(e); } return o; }
  boolean flag(String k) { return flags.optBoolean(k); }
  String t(String k, String d) { JSONObject o = flags.optJSONObject("t"); return o == null ? d : o.optString(k, d); }

  /* ---------- أوامر الواجهة ---------- */
  void handle(String m, Object arg, Reply r) throws Exception {
    JSONObject a = arg instanceof JSONObject ? (JSONObject) arg : new JSONObject(); String s = arg instanceof String ? (String) arg : "";
    if (m.startsWith("web.")) { tabs.handle(m.substring(4), a, r); return; } if (m.startsWith("ext.")) { exts.handle(m.substring(4), a, s, r); return; } if (m.startsWith("login.")) { logins.handle(m.substring(6), a, arg, r); return; }
    switch (m) {
      case "init": { uiReady = true; ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo(); ((ActivityManager) getSystemService(ACTIVITY_SERVICE)).getMemoryInfo(mi); String v = GeckoSession.getDefaultUserAgent().replaceAll(".*Firefox/(\\d+).*", "$1");
        r.send(obj("data", store.all(), "crx", exts.list(), "start", startUrl, "mem", mi.totalMem >> 20, "engine", v, "versions", obj("app", BuildConfig.VERSION_NAME, "engine", v))); startUrl = null; break; }
      case "save": store.put(a.getString("key"), a.getString("value")); r.send(true); break;
      case "bg": exts.ask(a.getString("m"), a.opt("d"), r); break;
      case "layout": tabs.layout(a); r.send(null); break;
      case "flags": flags = a; store.put("flags", a.toString()); ground(a.optString("ground")); settings(); r.send(null); break;
      case "mini.open": { Tab t = tabs.get(a.getString("g")); mini.open(t, a.optString("title")); r.send(t != null); break; }
      case "mini.close": mini.close(); r.send(null); break;
      case "metrics": r.send(metrics()); break;
      case "dl": downloads.handle(a, r); break;
      case "openfile": view(Uri.parse(s), "image/png"); r.send(null); break;
      case "clear": { long f = 0; if (a.optBoolean("cookies")) f |= StorageController.ClearFlags.COOKIES | StorageController.ClearFlags.DOM_STORAGES | StorageController.ClearFlags.AUTH_SESSIONS; if (a.optBoolean("cache")) f |= StorageController.ClearFlags.ALL_CACHES; if (a.optBoolean("history")) { store.put("history", "[]"); downloads.clear(); }
        if (f == 0) r.send(true); else rt.getStorageController().clearData(f).accept(x -> r.send(true), e -> r.send(false)); break; }
      case "perm": tabs.answer(a); r.send(null); break;
      case "prompt": { Yes2 p = prompts.remove(a.getInt("id")); if (p != null) p.ok(a); r.send(null); break; }
      case "copy": ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Trix", s)); r.send(true); break;
      case "share": startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, a.optString("title")).putExtra(Intent.EXTRA_TEXT, a.optString("url")), null)); r.send(null); break;
      case "default": beDefault(); r.send(null); break;
      case "leave": moveTaskToBack(true); r.send(null); break;
      case "pick": pick(new String[] { a.optString("type", "*/*") }, false, 0, u -> { if (u == null) { r.send(null); return; } bg(() -> { try (InputStream i = getContentResolver().openInputStream(u[0])) { r.send(new String(read(i, 30 << 20), "UTF-8").replaceFirst("^\uFEFF", "")); } catch (Exception e) { r.send(null); } }); }); break;
      case "wallpaper": pick(new String[] { "image/*" }, false, 0, u -> { if (u == null) { r.send(null); return; } bg(() -> { try { r.send(picture(u[0])); } catch (Exception e) { r.send(null); } }); }); break;
      case "speak": speak(a, r); break;
      default: r.send(null);
    }
  }
  void settings() {
    GeckoRuntimeSettings s = rt.getSettings(); String d = flags.optString("dns"); String u = d.equals("cloudflare") ? "https://mozilla.cloudflare-dns.com/dns-query" : d.equals("google") ? "https://dns.google/dns-query" : d.equals("quad9") ? "https://dns.quad9.net/dns-query" : d.equals("adguard") ? "https://dns.adguard-dns.com/dns-query" : "";
    if (!u.isEmpty()) s.setTrustedRecursiveResolverUri(u); s.setTrustedRecursiveResolverMode(u.isEmpty() ? GeckoRuntimeSettings.TRR_MODE_OFF : GeckoRuntimeSettings.TRR_MODE_FIRST); s.setGlobalPrivacyControl(flag("gpc"));
    String l = flags.optString("lang", "ar"); try { s.setLocales(l.equals("en") ? new String[] { "en-US" } : new String[] { l, "en-US" }); } catch (Exception e) { Log.w("Trix", e); }
  }
  void ground(String c) { try { int k = Color.parseColor(c); root.setBackgroundColor(k); boolean light = Color.luminance(k) > .4; if (Build.VERSION.SDK_INT >= 30) { WindowInsetsController w = getWindow().getInsetsController(); int f = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS; if (w != null) w.setSystemBarsAppearance(light ? f : 0, f); } getWindow().setStatusBarColor(0); getWindow().setNavigationBarColor(0); } catch (Exception ignored) {} }
  void ask(JSONObject p, Yes2 f) { int id = ++seq; try { p.put("id", id); } catch (JSONException ignored) {} prompts.put(id, f); emit("prompt", p); }
  static void bg(Runnable r) { AsyncTask.THREAD_POOL_EXECUTOR.execute(r); }
  static byte[] read(InputStream i, int max) throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; while ((n = i.read(b)) > 0) { o.write(b, 0, n); if (o.size() > max) throw new IOException("big"); } return o.toByteArray(); }
  static String data(Bitmap b, boolean png, int q) { ByteArrayOutputStream o = new ByteArrayOutputStream(); b.compress(png ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, q, o); return "data:image/" + (png ? "png" : "jpeg") + ";base64," + android.util.Base64.encodeToString(o.toByteArray(), android.util.Base64.NO_WRAP); }
  String picture(Uri u) throws IOException {
    BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true; try (InputStream i = getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(i, null, o); } int k = 1; while (Math.max(o.outWidth, o.outHeight) / (k * 2) >= 1600) k *= 2; o = new BitmapFactory.Options(); o.inSampleSize = k; Bitmap b; try (InputStream i = getContentResolver().openInputStream(u)) { b = BitmapFactory.decodeStream(i, null, o); } if (b == null) return null;
    int rot = 0; try (InputStream i = getContentResolver().openInputStream(u)) { int e = new android.media.ExifInterface(i).getAttributeInt("Orientation", 1); rot = e == 6 ? 90 : e == 3 ? 180 : e == 8 ? 270 : 0; } catch (Exception ignored) {} if (rot != 0) { Matrix m = new Matrix(); m.postRotate(rot); b = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true); } return data(b, false, 85);
  }
  JSONObject metrics() {
    long kb = 0, ticks = 0; int[] ids; List<Integer> l = new ArrayList<>(); File[] ps = new File("/proc").listFiles((d, n) -> n.matches("\\d+")); if (ps != null) for (File p : ps) try (BufferedReader r = new BufferedReader(new FileReader(new File(p, "stat")))) { String x = r.readLine(); String[] f = x.substring(x.lastIndexOf(')') + 2).split(" "); ticks += Long.parseLong(f[11]) + Long.parseLong(f[12]); l.add(Integer.parseInt(p.getName())); kb += Long.parseLong(f[21]) * 4; } catch (Exception ignored) {}
    ids = new int[l.size()]; for (int i = 0; i < ids.length; i++) ids[i] = l.get(i); long total = 0; try { for (Debug.MemoryInfo m : ((ActivityManager) getSystemService(ACTIVITY_SERVICE)).getProcessMemoryInfo(ids)) total += m.getTotalPss(); } catch (Exception ignored) {} if (total == 0) total = kb;
    long now = SystemClock.elapsedRealtime(); double cpu = cpuAt == 0 ? 0 : (ticks - cpuTicks) * 1000.0 / Math.max(1, now - cpuAt) / Runtime.getRuntime().availableProcessors(); cpuAt = now; cpuTicks = ticks; return obj("total", total >> 10, "cpu", Math.round(Math.max(0, Math.min(100, cpu))));
  }
  void speak(JSONObject a, Reply r) {
    if (a.optBoolean("stop")) { if (tts != null) tts.stop(); r.send(null); return; } String x = a.optString("text"), l = a.optString("lang", "ar"); Runnable say = () -> { int k = tts.setLanguage(Locale.forLanguageTag(l)); if (k < 0) { r.send("lang"); return; } tts.speak(x, a.optBoolean("add") ? 1 : 0, null, "t" + ++seq); r.send("ok"); };
    if (tts != null) say.run(); else tts = new android.speech.tts.TextToSpeech(this, st -> runOnUiThread(() -> { if (st != 0) { tts = null; r.send("none"); return; } tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() { public void onStart(String i) {} public void onDone(String i) { emit("spoke", !tts.isSpeaking()); } public void onError(String i) { emit("spoke", true); } }); say.run(); }));
  }

  /* ---------- النظام ---------- */
  void beDefault() { try { if (Build.VERSION.SDK_INT >= 29) { android.app.role.RoleManager m = getSystemService(android.app.role.RoleManager.class); if (m.isRoleAvailable("android.app.role.BROWSER") && !m.isRoleHeld("android.app.role.BROWSER")) { startActivityForResult(m.createRequestRoleIntent("android.app.role.BROWSER"), ++seq); return; } } startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS)); } catch (Exception e) { Log.w("Trix", e); } }
  void view(Uri u, String type) { try { startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); } catch (Exception e) { emit("dlist", obj("fail", true)); } }
  interface Files { void got(Uri[] u); }
  void pick(String[] types, boolean many, int capture, Files f) {
    boolean image = types.length > 0 && types[0].startsWith("image"); if (capture != 0 && image) { Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, new ContentValues()); if (u != null) { grant(new String[] { "android.permission.CAMERA" }, ok -> { if (!ok) { f.got(null); return; } int q = ++seq; waiting.put(q, (c, d) -> f.got(c == RESULT_OK ? new Uri[] { u } : null)); try { startActivityForResult(new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u), q); } catch (Exception e) { waiting.remove(q); f.got(null); } }); return; } }
    Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(types.length == 1 && types[0].contains("/") ? types[0] : "*/*"); List<String> ok = new ArrayList<>(); for (String x : types) { if (x.startsWith(".")) x = MimeTypeMap.getSingleton().getMimeTypeFromExtension(x.substring(1)); if (x != null && x.contains("/")) ok.add(x); } if (ok.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, ok.toArray(new String[0])); if (many) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
    int q = ++seq; waiting.put(q, (c, d) -> { if (c != RESULT_OK || d == null) { f.got(null); return; } ClipData cd = d.getClipData(); if (cd != null && many) { Uri[] l = new Uri[cd.getItemCount()]; for (int k = 0; k < l.length; k++) l[k] = cd.getItemAt(k).getUri(); f.got(l); } else f.got(d.getData() == null ? null : new Uri[] { d.getData() }); });
    try { startActivityForResult(i, q); } catch (Exception e) { waiting.remove(q); f.got(null); }
  }
  void grant(String[] p, Yes y) { List<String> need = new ArrayList<>(); for (String x : p) if (checkSelfPermission(x) != PackageManager.PERMISSION_GRANTED) need.add(x); if (need.isEmpty()) { y.ok(true); return; } int q = ++seq; granting.put(q, y); requestPermissions(need.toArray(new String[0]), q); }
  @Override public void onRequestPermissionsResult(int q, String[] p, int[] g) { Yes y = granting.get(q); granting.remove(q); if (y == null) return; boolean ok = g.length > 0; for (int i = 0; i < g.length; i++) if (g[i] != 0 && !p[i].endsWith("FINE_LOCATION")) ok = false; y.ok(ok); }
  @Override protected void onActivityResult(int q, int c, Intent d) { Got w = waiting.get(q); waiting.remove(q); if (w != null) w.got(c, d); }
  String urlOf(Intent i) { if (i == null) return null; if (Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null && String.valueOf(i.getData().getScheme()).matches("https?")) return i.getDataString(); if (Intent.ACTION_SEND.equals(i.getAction())) { String t = i.getStringExtra(Intent.EXTRA_TEXT); if (t != null) { java.util.regex.Matcher m = java.util.regex.Pattern.compile("https?://\\S+").matcher(t); if (m.find()) return m.group(); } } if (Intent.ACTION_WEB_SEARCH.equals(i.getAction())) { String t = i.getStringExtra(SearchManager.QUERY); if (t != null) return t; } return null; }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); String u = urlOf(i); if (u != null) emit("open", obj("url", u)); }
  boolean hid;
  void back() { if (popup.getVisibility() == View.VISIBLE) exts.closePopup(); else emit("back", null); }
  @Override public void onBackPressed() { back(); }
  // نافذة نختار منها ملفاً أو نفتح القفل ليست خروجاً من التطبيق، فلا تصغّر الصفحة
  @Override public void startActivityForResult(Intent i, int q, Bundle b) { if (q >= 0 || Intent.ACTION_CHOOSER.equals(i.getAction())) i.addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION); super.startActivityForResult(i, q, b); }
  @Override public void onUserLeaveHint() {
    Tab t = mini.tab != null ? mini.tab : tabs.playing(); if (t == null || Build.VERSION.SDK_INT < 26 || !getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)) return;
    try { if (t.playing) exts.ask("fill", obj("id", t.id, "on", true), x -> {}); tabs.pip = t; enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio(new Rational(16, t.playing ? 9 : 14)).build()); } catch (Exception e) { tabs.pip = null; }
  }
  @Override public void onPictureInPictureModeChanged(boolean on, Configuration c) { super.onPictureInPictureModeChanged(on, c); pip = on; ui.setVisibility(on ? View.GONE : View.VISIBLE); if (on) mini.away(true); tabs.pipMode(on); if (!on) mini.away(false); root.requestApplyInsets(); }
  void fullscreen(boolean on, boolean wide) { full = on; setRequestedOrientation(on && wide ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED); View d = getWindow().getDecorView();
    if (Build.VERSION.SDK_INT >= 30) { WindowInsetsController w = getWindow().getInsetsController(); if (w != null) { w.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); if (on) w.hide(WindowInsets.Type.systemBars()); else w.show(WindowInsets.Type.systemBars()); } } else { int f = View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY; d.setSystemUiVisibility(on ? d.getSystemUiVisibility() | f : d.getSystemUiVisibility() & ~f); }
    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); root.requestApplyInsets(); }
  @Override protected void onStop() { super.onStop(); store.flush(); if (!pip) { hid = true; mini.away(true); } }
  /** سطح النافذة المصغرة يضيع أثناء الغياب، فنوصل صفحتها من جديد عند العودة */
  @Override protected void onStart() { super.onStart(); if (hid) { hid = false; if (!pip) mini.away(false); } }
  @Override protected void onDestroy() { super.onDestroy(); if (tts != null) tts.shutdown(); tabs.closeAll(); if (exts.port != null) exts.port.disconnect(); }
  static void toast(Context c, String s) { Toast.makeText(c, s, Toast.LENGTH_SHORT).show(); }

  /** يقرر لمن تذهب اللمسة: الواجهة أم الصفحة */
  static class Root extends FrameLayout {
    final Main m; View target; int pl, pt, pr, pb; boolean kb;
    Root(Main m) { super(m); this.m = m; setMotionEventSplittingEnabled(false); }
    @Override public WindowInsets onApplyWindowInsets(WindowInsets w) {
      int l, t, r, b, k = 0; if (Build.VERSION.SDK_INT >= 30) { Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()); l = i.left; t = i.top; r = i.right; b = i.bottom; k = w.getInsets(WindowInsets.Type.ime()).bottom; } else { l = w.getSystemWindowInsetLeft(); t = w.getSystemWindowInsetTop(); r = w.getSystemWindowInsetRight(); b = w.getSystemWindowInsetBottom(); int s = Build.VERSION.SDK_INT >= 23 ? w.getStableInsetBottom() : 0; if (b > s + 200) k = b; }
      if (m.full || m.pip) l = t = r = b = 0; b = Math.max(b, k); boolean up = k > 0; if (up != kb) { kb = up; m.emit("kb", up); } setPadding(l, t, r, b); return w;
    }
    @Override public boolean dispatchTouchEvent(MotionEvent e) {
      int a = e.getActionMasked(); if (a == MotionEvent.ACTION_DOWN) target = pick(e.getX(), e.getY()); if (target == null) return true; if (target.getRootView() != getRootView()) { target = null; return true; }
      MotionEvent c = MotionEvent.obtain(e); if (target == m.mini) c.offsetLocation(-m.mini.getX(), -m.mini.getY()); else { float x = 0, y = 0; for (View v = target; v != this && v != null; v = (View) v.getParent()) { x += v.getX(); y += v.getY(); } c.offsetLocation(-x, -y); }
      if (target != m.ui && target != m.mini && target != m.popup) m.lastTouch = SystemClock.elapsedRealtime(); target.dispatchTouchEvent(c); c.recycle(); if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) target = null; return true;
    }
    View pick(float x, float y) { if (m.tabs.modal) return m.ui; if (m.popup.getVisibility() == VISIBLE) return m.popup; Mini n = m.mini; if (n.getVisibility() == VISIBLE && x >= n.getX() && x < n.getX() + n.getWidth() && y >= n.getY() && y < n.getY() + n.getHeight()) return n; float px = x - getPaddingLeft(), py = y - getPaddingTop(); View g = m.tabs.at(px, py); return g == null ? m.ui : g; }
  }
}
