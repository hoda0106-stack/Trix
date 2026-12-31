package app.trix.browser;
import android.app.DownloadManager;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.webkit.*;
import java.io.*;
import java.util.*;
import org.json.*;
import org.mozilla.geckoview.*;

/** التنزيلات: تُحفظ في مجلد التنزيلات العام */
class Downloads {
  static class Job { volatile boolean pause, stop; JSONObject d; } final Main m; JSONArray all; final Map<String, Job> live = new HashMap<>();
  Downloads(Main m) { this.m = m; try { all = new JSONArray(m.store.get("downloads", "[]")); for (int i = 0; i < all.length(); i++) if (all.getJSONObject(i).optString("state").matches("progressing|paused")) all.getJSONObject(i).put("state", "interrupted"); } catch (JSONException e) { all = new JSONArray(); } }
  void clear() { all = new JSONArray(); m.store.put("downloads", "[]"); }
  static String head(WebResponse r, String n) { for (Map.Entry<String, String> e : r.headers.entrySet()) if (e.getKey().equalsIgnoreCase(n)) return e.getValue(); return null; }
  void save(WebResponse r, boolean priv) {
    if (r.body == null) return; String mime = head(r, "content-type"), cd = head(r, "content-disposition"), len = head(r, "content-length"); if (mime != null) mime = mime.split(";")[0].trim(); String name = null; if (cd != null) { java.util.regex.Matcher x = java.util.regex.Pattern.compile("filename\\*\\s*=\\s*UTF-8''([^;]+)", 2).matcher(cd); if (x.find()) try { name = java.net.URLDecoder.decode(x.group(1).replace("+", "%2B"), "UTF-8"); } catch (Exception ignored) {} } if (name == null) name = URLUtil.guessFileName(r.uri, cd, mime);
    long n = 0; try { n = Long.parseLong(len); } catch (Exception ignored) {} save(r.body, name, mime, n, priv ? "" : r.uri, null);
  }
  void save(InputStream in, String name, String mime, long total, String url, Main.Yes done) {
    name = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim(); if (name.isEmpty() || name.startsWith(".")) name = "download" + name; if (name.length() > 120) name = name.substring(0, 80) + name.substring(name.length() - 40); if (mime == null || mime.equals("application/octet-stream")) { String x = MimeTypeMap.getSingleton().getMimeTypeFromExtension(MimeTypeMap.getFileExtensionFromUrl(Uri.encode(name))); mime = x == null ? "application/octet-stream" : x; }
    Job j = new Job(); JSONObject d = j.d = Main.obj("id", System.currentTimeMillis() + "-" + ++m.seq, "name", name, "url", url.length() > 2000 ? "" : url, "total", total, "got", 0, "state", "progressing", "at", System.currentTimeMillis(), "speed", 0, "mime", mime); live.put(d.optString("id"), j); push(d); final String fname = name, type = mime;
    new Thread(() -> { Uri u = null; ContentResolver c = m.getContentResolver(); String state = "interrupted"; long got = 0; try {
      File f = null; if (Build.VERSION.SDK_INT >= 29) { ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, fname); v.put(MediaStore.MediaColumns.MIME_TYPE, type); v.put(MediaStore.MediaColumns.IS_PENDING, 1); u = c.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); } else { File dir = m.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS); f = new File(dir, fname); for (int i = 1; f.exists(); i++) f = new File(dir, i + "-" + fname); u = androidx.core.content.FileProvider.getUriForFile(m, m.getPackageName() + ".files", f); }
      long last = 0, at = SystemClock.elapsedRealtime(); try (OutputStream o = f == null ? c.openOutputStream(u) : new FileOutputStream(f); InputStream i = in) { byte[] b = new byte[131072]; int n; while (!j.stop && (n = i.read(b)) > 0) { o.write(b, 0, n); got += n; while (j.pause && !j.stop) Thread.sleep(150); long now = SystemClock.elapsedRealtime(); if (now - at > 600) { long sp = (got - last) * 1000 / (now - at); last = got; at = now; set(d, "progressing", got, sp); } } }
      state = j.stop ? "cancelled" : total > 0 && got < total && head0(got, total) ? "interrupted" : "completed"; if (Build.VERSION.SDK_INT >= 29) { if (state.equals("completed")) { ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); c.update(u, v, null, null); } else c.delete(u, null, null); } else if (!state.equals("completed")) f.delete();
    } catch (Exception e) { android.util.Log.w("Trix", "download", e); if (j.stop) state = "cancelled"; try { if (u != null) c.delete(u, null, null); } catch (Exception ignored) {} } final String st = state; final long n = got; final Uri at = u; m.runOnUiThread(() -> { try { d.put("path", st.equals("completed") && at != null ? at.toString() : ""); } catch (JSONException ignored) {} live.remove(d.optString("id")); set(d, st, n, 0); if (done != null) done.ok(st.equals("completed")); }); }, "dl").start();
  }
  // الحجم المعلن قد يكون حجم النسخة المضغوطة
  static boolean head0(long got, long total) { return got < total * 9 / 10; }
  void set(JSONObject d, String st, long got, long sp) { m.runOnUiThread(() -> { try { Job j = live.get(d.optString("id")); d.put("state", j != null && j.pause && st.equals("progressing") ? "paused" : st).put("got", got).put("speed", sp); } catch (JSONException ignored) {} push(d); }); }
  void push(JSONObject d) { String id = d.optString("id"); JSONArray n = new JSONArray(); n.put(d); for (int i = 0; i < all.length() && n.length() < 200; i++) if (!all.optJSONObject(i).optString("id").equals(id)) n.put(all.opt(i)); all = n; m.store.put("downloads", all.toString()); m.emit("dl", d); }
  void handle(JSONObject a, Main.Reply r) {
    String act = a.optString("act"), id = a.optString("id"); Job j = live.get(id); JSONObject d = null; for (int i = 0; i < all.length(); i++) if (all.optJSONObject(i).optString("id").equals(id)) d = all.optJSONObject(i);
    switch (act) {
      case "url": { Tab t = m.tabs.get(a.optString("g")); boolean priv = t != null && t.priv; WebRequest.Builder b = new WebRequest.Builder(a.optString("url")); if (t != null && t.url.startsWith("http")) b.referrer(t.url); new GeckoWebExecutor(m.rt).fetch(b.build(), priv ? GeckoWebExecutor.FETCH_FLAGS_PRIVATE : 0).accept(x -> { if (x.statusCode >= 400) r.send(false); else { save(x, priv); r.send(true); } }, e -> r.send(false)); return; }
      case "pause": if (j != null) { j.pause = true; set(j.d, "progressing", j.d.optLong("got"), 0); } break; case "resume": if (j != null) { j.pause = false; set(j.d, "progressing", j.d.optLong("got"), 0); } break; case "cancel": if (j != null) j.stop = true; break; case "clear": { JSONArray n = new JSONArray(); for (int i = 0; i < all.length(); i++) if (live.containsKey(all.optJSONObject(i).optString("id"))) n.put(all.opt(i)); all = n; m.store.put("downloads", all.toString()); break; }
      case "open": if (d != null) try { m.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(d.optString("path")), d.optString("mime")).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); r.send(""); } catch (Exception e) { r.send("no"); } else r.send("no"); return;
      case "show": try { m.startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS)); } catch (Exception ignored) {} break;
    } r.send(null);
  }
}
