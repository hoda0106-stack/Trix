package app.trix.browser;
import android.app.KeyguardManager;
import android.content.Intent;
import android.security.keystore.*;
import android.util.Base64;
import java.net.URI;
import java.security.KeyStore;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

/** كلمات السر: مشفّرة بمفتاح داخل شريحة الجهاز، ولا تُسلَّم إلا للموقع الذي حُفظت منه */
class Logins {
  final Main m; JSONArray all; final Map<Integer, JSONObject> pending = new HashMap<>(); long unlocked;
  Logins(Main m) { this.m = m; try { all = new JSONArray(m.store.get("logins", "[]")); } catch (JSONException e) { all = new JSONArray(); } }
  SecretKey key() throws Exception { KeyStore k = KeyStore.getInstance("AndroidKeyStore"); k.load(null); if (!k.containsAlias("trix")) { KeyGenerator g = KeyGenerator.getInstance("AES", "AndroidKeyStore"); g.init(new KeyGenParameterSpec.Builder("trix", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes("GCM").setEncryptionPaddings("NoPadding").setKeySize(256).build()); g.generateKey(); } return (SecretKey) k.getKey("trix", null); }
  String enc(String s) throws Exception { Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, key()); byte[] b = c.doFinal(s.getBytes("UTF-8")), iv = c.getIV(), o = new byte[b.length + 12]; System.arraycopy(iv, 0, o, 0, 12); System.arraycopy(b, 0, o, 12, b.length); return Base64.encodeToString(o, Base64.NO_WRAP); }
  String dec(JSONObject l) { try { byte[] b = Base64.decode(l.getString("pass"), Base64.NO_WRAP); Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, b, 0, 12)); return new String(c.doFinal(b, 12, b.length - 12), "UTF-8"); } catch (Exception e) { return null; } }
  static boolean web(String o) { try { URI u = new URI(o); return ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) && u.getHost() != null && (u.getPath() == null || u.getPath().isEmpty()); } catch (Exception e) { return false; } }
  JSONObject find(String o, String user) { for (int i = 0; i < all.length(); i++) { JSONObject l = all.optJSONObject(i); if (l.optString("origin").equals(o) && l.optString("user").equals(user)) return l; } return null; }
  JSONObject byId(String id) { for (int i = 0; i < all.length(); i++) if (all.optJSONObject(i).optString("id").equals(id)) return all.optJSONObject(i); return null; }
  boolean save(String o, String user, String pass, boolean write) { if (!web(o) || pass.isEmpty()) return false; try { JSONObject l = find(o, user); if (l == null) { l = Main.obj("id", UUID.randomUUID().toString(), "origin", o, "user", user); all.put(l); } l.put("pass", enc(pass)); l.put("at", System.currentTimeMillis()); if (write) m.store.put("logins", all.toString()); return true; } catch (Exception e) { android.util.Log.e("Trix", "save", e); return false; } }
  /* من الصفحات عبر الإضافة المدمجة */
  Object page(String what, JSONObject d) throws JSONException {
    String o = d.optString("origin"); if (!m.flag("passwords") || !web(o)) return JSONObject.NULL;
    if (what.equals("cred")) { String user = d.optString("user"), pass = d.optString("pass"); if (new JSONArray(m.store.get("nologin", "[]")).toString().contains("\"" + o.replace("/", "\\/") + "\"")) return null; JSONObject l = find(o, user); if (l != null && pass.equals(dec(l))) return null; int id = ++m.seq; for (Iterator<JSONObject> i = pending.values().iterator(); i.hasNext();) if (i.next().optString("origin").equals(o)) i.remove(); pending.put(id, d); m.emit("cred", Main.obj("id", id, "origin", o, "user", user, "update", l != null)); return null; }
    if (what.equals("logins")) { JSONArray r = new JSONArray(); for (int i = 0; i < all.length(); i++) { JSONObject l = all.getJSONObject(i); if (l.optString("origin").equals(o)) r.put(Main.obj("id", l.optString("id"), "user", l.optString("user"))); } return r; }
    if (android.os.SystemClock.elapsedRealtime() - m.lastTouch > 3000) return JSONObject.NULL; JSONObject l = byId(d.optString("id")); return l == null || !l.optString("origin").equals(o) ? JSONObject.NULL : Main.obj("user", l.optString("user"), "pass", dec(l));
  }
  void handle(String c, JSONObject a, Object arg, Main.Reply r) throws JSONException {
    switch (c) {
      case "list": { JSONArray o = new JSONArray(); for (int i = all.length() - 1; i >= 0; i--) { JSONObject l = all.getJSONObject(i); o.put(Main.obj("id", l.opt("id"), "origin", l.opt("origin"), "user", l.opt("user"), "at", l.opt("at"))); } r.send(Main.obj("ready", true, "list", o)); break; }
      case "answer": { JSONObject d = pending.remove(a.optInt("id")); if (d == null) { r.send(false); break; } String act = a.optString("act"); if (act.equals("save")) r.send(save(d.optString("origin"), d.optString("user"), d.optString("pass"), true)); else { if (act.equals("never")) m.store.put("nologin", new JSONArray(m.store.get("nologin", "[]")).put(d.optString("origin")).toString()); r.send(null); } break; }
      case "reveal": { JSONObject l = byId(String.valueOf(arg)); if (l == null) { r.send(null); break; } unlock(ok -> r.send(ok ? dec(l) : null)); break; }
      case "remove": { JSONArray n = new JSONArray(); for (int i = 0; i < all.length(); i++) if (!all.getJSONObject(i).optString("id").equals(String.valueOf(arg))) n.put(all.get(i)); all = n; m.store.put("logins", all.toString()); r.send(true); break; }
      case "import": { JSONArray l = (JSONArray) arg; Main.bg(() -> { int n = 0; synchronized (this) { for (int i = 0; i < l.length(); i++) { JSONObject x = l.optJSONObject(i); if (save(x.optString("origin"), x.optString("user"), x.optString("pass"), false)) n++; } } m.store.put("logins", all.toString()); r.send(n); }); break; }
      default: r.send(null);
    }
  }
  // إظهار كلمة محفوظة يحتاج قفل الشاشة إن كان مفعّلاً
  void unlock(Main.Yes y) { KeyguardManager k = m.getSystemService(KeyguardManager.class); long now = android.os.SystemClock.elapsedRealtime(); if (!k.isDeviceSecure() || (unlocked > 0 && now - unlocked < 60000)) { y.ok(true); return; } Intent i = k.createConfirmDeviceCredentialIntent("Trix", null); if (i == null) { y.ok(true); return; } int q = ++m.seq; m.waiting.put(q, (c, d) -> { if (c == -1) unlocked = android.os.SystemClock.elapsedRealtime(); y.ok(c == -1); }); m.startActivityForResult(i, q); }
}
