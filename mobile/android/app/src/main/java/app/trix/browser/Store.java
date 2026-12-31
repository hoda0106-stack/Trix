package app.trix.browser;
import android.content.Context;
import java.io.*;
import java.nio.file.Files;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** بيانات تريكس: ملفات خاصة بالتطبيق لا يقرؤها غيره */
class Store {
  static final Set<String> SHOWN = new HashSet<>(Arrays.asList("settings", "tabs", "history", "bookmarks", "notes", "todos", "userscripts", "dials", "wallpaper", "downloads"));
  final File dir; final ExecutorService q = Executors.newSingleThreadExecutor(); final Map<String, String> mem = new ConcurrentHashMap<>();
  Store(Context c) { dir = new File(c.getFilesDir(), "data"); dir.mkdirs(); File[] l = dir.listFiles((d, n) -> n.endsWith(".json")); if (l != null) for (File f : l) try { mem.put(f.getName().replace(".json", ""), new String(Files.readAllBytes(f.toPath()), "UTF-8")); } catch (IOException ignored) {} }
  void put(String k, String v) { if (!k.matches("[a-z]+")) return; mem.put(k, v); q.execute(() -> { File t = new File(dir, k + ".tmp"); try (FileOutputStream o = new FileOutputStream(t)) { o.write(v.getBytes("UTF-8")); o.getFD().sync(); } catch (IOException e) { return; } t.renameTo(new File(dir, k + ".json")); }); }
  String get(String k, String d) { String v = mem.get(k); return v == null ? d : v; }
  boolean flag(String k) { try { return new JSONObject(get("flags", "{}")).optBoolean(k); } catch (JSONException e) { return false; } }
  JSONObject all() { JSONObject o = new JSONObject(); for (Map.Entry<String, String> e : mem.entrySet()) if (SHOWN.contains(e.getKey())) try { o.put(e.getKey(), new JSONTokener(e.getValue()).nextValue()); } catch (JSONException ignored) {} return o; }
  void flush() { try { q.submit(() -> {}).get(2, TimeUnit.SECONDS); } catch (Exception ignored) {} }
}
