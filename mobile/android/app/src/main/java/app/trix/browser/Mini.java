package app.trix.browser;
import android.graphics.*;
import android.view.*;
import android.widget.*;
import org.mozilla.geckoview.*;

/** الشاشة المصغرة: الصفحة نفسها في نافذة تسحبها وتكبّرها وتبقى فوق كل التبويبات */
class Mini extends FrameLayout {
  final Main m; final GeckoView page; final TextView name; final ImageView play; Tab tab; final float d, S = .62f; final int bar; private float dx, dy, w0; private boolean placed;
  Mini(Main m) {
    super(m); this.m = m; d = getResources().getDisplayMetrics().density; bar = (int) (38 * d); setVisibility(GONE); setElevation(14 * d); setBackgroundColor(0xff0d1c21); setClickable(true); setClipToOutline(true); setOutlineProvider(new ViewOutlineProvider() { public void getOutline(View v, Outline o) { o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), 16 * d); } });
    page = new GeckoView(m); page.setViewBackend(GeckoView.BACKEND_TEXTURE_VIEW); page.setAutofillEnabled(false); page.setPivotX(0); page.setPivotY(0); page.setScaleX(S); page.setScaleY(S); addView(page);
    LinearLayout h = new LinearLayout(m); h.setGravity(Gravity.CENTER_VERTICAL); h.setBackgroundColor(0xff0d1c21); name = new TextView(m); name.setTextColor(0xffe9f3f3); name.setTextSize(12); name.setSingleLine(); name.setEllipsize(android.text.TextUtils.TruncateAt.END); name.setPadding((int) (12 * d), 0, (int) (6 * d), 0); h.addView(name, new LinearLayout.LayoutParams(0, -2, 1));
    play = btn(h, R.drawable.pause, "pause"); btn(h, R.drawable.expand, "back"); btn(h, R.drawable.close, "close"); addView(h, new LayoutParams(-1, bar, Gravity.TOP));
    h.setOnTouchListener((v, e) -> { if (e.getAction() == MotionEvent.ACTION_DOWN) { dx = e.getX(); dy = e.getY(); } else if (e.getAction() == MotionEvent.ACTION_MOVE) move(getX() + e.getX() - dx, getY() + e.getY() - dy); return true; });
    ImageView grip = new ImageView(m); grip.setImageResource(R.drawable.grip); int q = (int) (30 * d); grip.setPadding(q / 4, q / 4, q / 6, q / 6); addView(grip, new LayoutParams(q, q, Gravity.BOTTOM | Gravity.RIGHT));
    grip.setOnTouchListener((v, e) -> { if (e.getAction() == MotionEvent.ACTION_DOWN) { dx = e.getX() + v.getX(); w0 = getWidth(); } else if (e.getAction() == MotionEvent.ACTION_MOVE) { float w = Math.max(170 * d, Math.min(m.root.getWidth() - 24 * d, w0 + e.getX() + v.getX() - dx)); size((int) w); } return true; });
  }
  ImageView btn(LinearLayout h, int icon, String act) { ImageView b = new ImageView(m); b.setImageResource(icon); int p = (int) (10 * d); b.setPadding(p, p, p, p); b.setContentDescription(act); b.setOnClickListener(v -> m.emit("mini", Main.obj("a", act))); h.addView(b, new LinearLayout.LayoutParams(bar, bar)); return b; }
  float ratio() { return tab != null && tab.playing ? 9f / 16 : 1.18f; }
  void size(int w) { ViewGroup.LayoutParams p = getLayoutParams(); p.width = w; p.height = bar + (int) (w * ratio()); setLayoutParams(p); post(() -> move(getX(), getY())); }
  @Override protected void onMeasure(int w, int h) { super.onMeasure(w, h); page.measure(MeasureSpec.makeMeasureSpec((int) Math.ceil(getMeasuredWidth() / S), MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec((int) Math.ceil((getMeasuredHeight() - bar) / S), MeasureSpec.EXACTLY)); }
  @Override protected void onLayout(boolean c, int l, int t, int r, int b) { super.onLayout(c, l, t, r, b); page.layout(0, bar, page.getMeasuredWidth(), bar + page.getMeasuredHeight()); }
  void move(float x, float y) { Main.Root r = m.root; setX(Math.max(r.getPaddingLeft() + 6 * d, Math.min(r.getWidth() - r.getPaddingRight() - getWidth() - 6 * d, x))); setY(Math.max(r.getPaddingTop() + 6 * d, Math.min(Math.max(r.getPaddingTop() + 6 * d, r.getHeight() - r.getPaddingBottom() - getHeight() - 6 * d), y))); }
  void open(Tab t, String title) {
    if (t == null) return; for (GeckoView v : m.tabs.views) if (v.getSession() == t.s) { v.releaseSession(); v.setVisibility(GONE); } if (page.getSession() != null) page.releaseSession(); tab = t; name.setText(title); setVisibility(VISIBLE); page.setSession(t.s); t.s.setActive(true); size((int) ((t.playing ? 250 : 200) * d)); state();
    if (!placed) { placed = true; post(() -> move(10 * d, m.root.getHeight() - getHeight() - 90 * d)); }
  }
  void state() { if (tab == null) return; play.setVisibility(tab.media != null ? VISIBLE : GONE); play.setImageResource(tab.playing ? R.drawable.pause : R.drawable.play); }
  void close() { if (tab == null) return; page.releaseSession(); tab.s.setActive(false); tab = null; setVisibility(GONE); }
  void away(boolean on) { if (tab == null) return; if (on) { if (page.getSession() != null) page.releaseSession(); setVisibility(GONE); } else { for (GeckoView v : m.tabs.views) if (v.getSession() == tab.s) { v.releaseSession(); v.setVisibility(GONE); } if (page.getSession() != tab.s) page.setSession(tab.s); tab.s.setActive(true); setVisibility(VISIBLE); } }
}
