package app.trix.browser;
import android.app.*;
import android.content.*;
import android.os.Build;
import java.util.*;
import org.mozilla.geckoview.*;

/** إشعارات المواقع */
class Notify implements WebNotificationDelegate {
  static final Map<String, WebNotification> live = new HashMap<>(); final Context c; final NotificationManager n;
  Notify(Main m) { c = m.getApplicationContext(); n = c.getSystemService(NotificationManager.class); n.createNotificationChannel(new NotificationChannel("web", "Trix", NotificationManager.IMPORTANCE_DEFAULT)); }
  @Override public void onShowNotification(WebNotification w) {
    live.put(w.tag, w); PendingIntent p = PendingIntent.getActivity(c, w.tag.hashCode(), new Intent(c, Main.class).putExtra("note", w.tag).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    Notification.Builder b = new Notification.Builder(c, "web").setSmallIcon(R.drawable.mark).setContentTitle(w.title).setContentText(w.text).setStyle(new Notification.BigTextStyle().bigText(w.text)).setSubText(w.source).setAutoCancel(true).setContentIntent(p); if (Build.VERSION.SDK_INT < 33 || c.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == 0) n.notify(w.tag, 1, b.build()); w.show();
  }
  @Override public void onCloseNotification(WebNotification w) { live.remove(w.tag); n.cancel(w.tag, 1); }
}
