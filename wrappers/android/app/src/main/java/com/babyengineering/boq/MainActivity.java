// B.A.B.Y BOQ for Android: a window that shows the page inside the program (or a newer signed one) from a fixed inner address.
// The page asks the program eight words through one opening (BabyAndroid.ask); the same words exist in the Windows program.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.os.SystemClock;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity {
    static final int REQ_FILE = 11, REQ_STORAGE = 12, BRIDGE = 1;
    static final long AGAIN_MS = 6 * 3600_000L, RETRY_MS = 600_000L;

    // one of each for the whole program, also when Android builds this window a second time
    private static Pages pages; private static Copies copies; private static Net net; private static Store store; private static String broken;
    private static final ExecutorService files = Executors.newSingleThreadExecutor(), line = Executors.newCachedThreadPool();     // files: one after the other, pieces of a copy come in order

    private final Handler ui = new Handler(Looper.getMainLooper()); private final Watch watch = new Watch(BuildConfig.START_MS);
    private SharedPreferences prefs; private FrameLayout box; private WebView web; private Bridge bridge; private Notice notice; private String inject = "";
    private volatile int gen; private boolean here, gone, picking;                      // gen: which loading of the page; gone: its process ended while nobody looked; picking: a page is being chosen
    private final List<Long> falls = new ArrayList<>(); private long looked, wrote, wait = BuildConfig.LOOK_MS;
    private ValueCallback<Uri[]> fileCb; private Uri cameraUri; private final List<Runnable> asked = new ArrayList<>();      // asked: waiting for the permission of Android 9

    // ---------- start ----------
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); prefs = getSharedPreferences("wrapper", MODE_PRIVATE); if (BuildConfig.TRIAL) WebView.setWebContentsDebuggingEnabled(true);
        box = new FrameLayout(this); box.setBackgroundColor(Color.parseColor("#0B5CAD")); setContentView(box);
        // Android 15 and newer draw the program under the clock, the buttons and the keyboard: the page is kept between them
        box.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT < 30) return v.onApplyWindowInsets(in);
            int t = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime(); Insets i = in.getInsets(t); v.setPadding(i.left, i.top, i.right, i.bottom);
            return new WindowInsets.Builder(in).setInsets(t, Insets.NONE).build();
        });
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        if (store == null) prepare();
        looked = now(); if (webVersion() < BuildConfig.MIN_WEBVIEW) { notice(true); return; }
        show(); tick();
    }
    private void prepare() {
        Context c = getApplicationContext(); store = new Store(c); broken = null;
        try {
            JSONObject o = new JSONObject(new String(Inside.asset(c, "page.json"), StandardCharsets.UTF_8)); SharedPreferences p = prefs;
            net = new Net(o.getString("server"), o.getString("key"), n -> p.edit().putString("phone", n).apply());
            pages = new Pages(new File(getFilesDir(), "pages"), o.getInt("n"), o.getString("name"), () -> Inside.asset(c, "page.html"), new String(Inside.asset(c, "update.pub"), StandardCharsets.UTF_8), new String(Inside.asset(c, "spare.pub"), StandardCharsets.UTF_8), BRIDGE, BuildConfig.START_MS);
        } catch (Exception e) { throw new IllegalStateException(e); }
        copies = new Copies(new File(getFilesDir(), "copies.json"), store::shelves);
    }
    // the number of the browser part is asked from itself: makers count their own packages differently
    private int webVersion() { try { Matcher m = Pattern.compile("Chrome/([0-9]+)").matcher(WebSettings.getDefaultUserAgent(this)); return m.find() ? Integer.parseInt(m.group(1)) : 0; } catch (RuntimeException e) { return 0; } }
    private static long now() { return SystemClock.elapsedRealtime(); }

    // ---------- the page ----------
    private void show() {
        if (isDestroyed() || picking) return; picking = true; notice = null; watch.end(); if (bridge != null) bridge.over = true;
        files.execute(() -> { copies.forget(); pages.pick(); ui.post(() -> { picking = false; if (isDestroyed()) return; drop(); build(); if (pages.unproven()) { watch.begin(now(), here, pages.had()); if (here) pages.here(); wrote = now(); } web.loadUrl(Inside.HOME); }); });
    }
    private void build() {
        box.removeAllViews(); web = new WebView(this); web.setBackgroundColor(Color.parseColor("#EDF0F3")); WebSettings s = web.getSettings(); s.setTextZoom(Math.round(100 * getResources().getConfiguration().fontScale));
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false); s.setJavaScriptCanOpenWindowsAutomatically(false);      // links with target=_blank come to shouldOverrideUrlLoading
        try { inject = new String(Inside.asset(this, "inject.js"), StandardCharsets.UTF_8); } catch (Exception e) { inject = ""; }
        web.addJavascriptInterface(bridge = new Bridge(), "BabyAndroid"); web.setWebViewClient(new Client()); web.setWebChromeClient(new Chrome());
        web.setDownloadListener((url, ua, disp, mime, len) -> { if (url.startsWith("blob:" + "https://" + Inside.HOST) || url.startsWith("data:")) fetchInPage(url, URLUtil.guessFileName(url, disp, mime)); });
        box.addView(web, new FrameLayout.LayoutParams(-1, -1)); web.requestFocus();
    }
    private void drop() { if (web == null) return; WebView w = web; web = null; gen++; bridge.over = true; fileCb = null; box.removeView(w); w.destroy(); }

    private final class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl(); if (!Inside.HOST.equals(u.getHost())) return null; if (!"/boq/".equals(u.getPath())) return Inside.lib(MainActivity.this, u);
            Pages.Page p = pages.now(); if (p == null || !r.isForMainFrame()) return Inside.none(); gen++; files.execute(copies::forget); return Inside.answer("text/html", null, p.data);
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { if (Inside.home(r.getUrl().toString())) return false; outside(r.getUrl()); return true; }
        @Override public void onPageStarted(WebView v, String u, android.graphics.Bitmap i) { if (Inside.home(u)) v.evaluateJavascript(inject, null); }
        @Override public void onPageFinished(WebView v, String u) { if (Inside.home(u)) v.evaluateJavascript(inject, null); }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { if (v == web) ended(); else v.destroy(); return true; }
    }
    // the browser part ended the page's process (or we did): a fresh one, from what the phone holds
    private void ended() {
        drop(); if (!here) { watch.end(); gone = true; return; }
        if (watch.on()) { watch.end(); pages.failed(); }
        long t = now(); falls.removeIf(x -> t - x > 120_000); falls.add(t);
        if (falls.size() > 3 && !another()) { notice(false); return; } show();
    }
    private final Runnable again = this::show;
    private boolean another() { if (!pages.giveUp()) return false; falls.clear(); return true; }

    // once a second: has a new page said "started" in time, is it time to look for a newer one
    private void tick() {
        ui.removeCallbacks(tick); if (!here) return; long t = now();
        if (watch.on() && t - wrote >= 5000) { wrote = t; pages.stands(watch.spent(t)); }
        if (watch.due(t)) { watch.end(); pages.failed(); end(); }
        if (t - looked >= wait) { looked = t; wait = AGAIN_MS; line.execute(() -> { if ("net".equals(pages.look(null, net).optString("state"))) ui.post(() -> wait = RETRY_MS); }); }
        ui.postDelayed(tick, 1000);
    }
    private final Runnable tick = this::tick;
    // a page that hangs cannot be left by loading another one: its process has to go
    private void end() {
        if (web == null) return; if (Build.VERSION.SDK_INT >= 29 && web.getWebViewRenderProcess() != null) { falls.clear(); web.getWebViewRenderProcess().terminate(); return; }
        startActivity(new Intent(this, Restart.class).putExtra("pid", Process.myPid()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }
    @Override protected void onStart() { super.onStart(); here = true; if (pages != null && watch.on()) { pages.here(); watch.here(now()); } if (gone) { gone = false; show(); } tick(); }
    @Override protected void onStop() { super.onStop(); here = false; if (watch.on()) { watch.away(now()); pages.left(watch.spent(now())); } }
    @Override protected void onDestroy() { super.onDestroy(); ui.removeCallbacksAndMessages(null); drop(); }

    // ---------- the eight words ----------
    private final class Bridge {
        private volatile boolean over;                                              // over: its page is being left, nothing more is heard from it
        private boolean mine() { return !over && bridge == this && web != null && Inside.home(web.getUrl()); }
        @JavascriptInterface public void ask(int id, String word, String text) { int g = gen; ui.post(() -> { if (mine()) hear(g, id, String.valueOf(word), text == null || text.isEmpty() ? "{}" : text); }); }
        // for assets/inject.js: a file that the page hands over the way a browser downloads it
        @JavascriptInterface public void save(String name, String mime, String b64) { ui.post(() -> { if (mine()) withStorage(true, () -> files.execute(() -> { try { byte[] d = Base64.decode(b64, Base64.DEFAULT); keep(name, new ByteArrayInputStream(d)); } catch (Exception e) { sorry(e); } })); }); }
        @JavascriptInterface public void failed(String why) { sorry(null); }
        @JavascriptInterface public void print() {
            ui.post(() -> { PrintManager m = (PrintManager) getSystemService(PRINT_SERVICE); if (m != null && mine()) m.print(Store.NAME, web.createPrintDocumentAdapter(Store.NAME), Paper.a4(false)); });
        }
    }
    private interface Work { JSONObject go() throws Exception; }
    private void answer(int g, int id, Work w) {
        String t; boolean ok = true; try { t = w.go().toString(); } catch (Exception | OutOfMemoryError e) { ok = false; t = String.valueOf(e.getMessage()); }
        String js = "window.__babyAnswer&&window.__babyAnswer(" + id + "," + ok + "," + Say.quote(t) + ")"; ui.post(() -> { if (web != null && g == gen) web.evaluateJavascript(js, null); });
    }
    private void hear(int g, int id, String word, String text) {
        JSONObject o; try { o = new JSONObject(text); } catch (Exception e) { answer(g, id, () -> { throw new Exception("refused"); }); return; }
        switch (word) {
            case "hello": answer(g, id, () -> hello(o)); break;
            case "started": if (g == gen) { watch.end(); pages.started(); } answer(g, id, JSONObject::new); break;
            case "look": line.execute(() -> answer(g, id, () -> pages.look(o.optJSONObject("note"), net))); break;
            case "again": line.execute(() -> answer(g, id, () -> pages.again(null, net))); break;
            case "restart": answer(g, id, JSONObject::new); ui.removeCallbacks(again); ui.postDelayed(again, 50); break;
            case "copy": withStorage(false, () -> files.execute(() -> { if (g == gen) answer(g, id, () -> copies.copy(o)); })); break;      // a piece of a page that is gone must not begin or end anything
            case "copies": files.execute(() -> answer(g, id, () -> copies.copies(o))); break;
            case "paper": withStorage(true, () -> paper(g, id, o)); break;
            default: answer(g, id, () -> { throw new Exception("refused"); });
        }
    }
    private JSONObject hello(JSONObject o) throws Exception {
        String l = Say.known(o.optString("lang")); if (!l.isEmpty()) prefs.edit().putString("lang", l).apply(); Pages.Page p = pages.now();
        String m = Build.MODEL, by = Build.MANUFACTURER; return new JSONObject().put("bridge", BRIDGE).put("kind", "android").put("program", BuildConfig.VERSION_CODE).put("programName", BuildConfig.VERSION_NAME)
            .put("system", "Android " + Build.VERSION.RELEASE + ", WebView " + webVersion()).put("device", m.toLowerCase(Locale.ROOT).startsWith(by.toLowerCase(Locale.ROOT)) ? m : by + " " + m).put("page", new JSONObject().put("n", p.n).put("name", p.name).put("own", p.own));
    }
    private void paper(int g, int id, JSONObject o) {
        if (isDestroyed()) return;
        Paper.make(this, o.optString("html"), f -> files.execute(() -> answer(g, id, () -> {
            if (f == null) { sorry(null); throw new Exception("no paper"); }
            try (InputStream in = new FileInputStream(f)) { String n = o.optString("name"); return new JSONObject().put("file", keep(n.toLowerCase(Locale.ROOT).endsWith(".pdf") ? n : n + ".pdf", in).file); } catch (Exception e) { sorry(e); throw e; } finally { f.delete(); }
        })));
    }

    // ---------- files for the person ----------
    private String lang() { return Say.lang(prefs.getString("lang", ""), Locale.getDefault().getLanguage()); }
    private String say(String k) { return Say.t(lang(), k); }
    private AlertDialog.Builder dialog(String text) { return new AlertDialog.Builder(this).setMessage(text); }
    private void open(AlertDialog.Builder b) {
        if (isFinishing() || isDestroyed()) return; AlertDialog d = b.create(); int dir = lang().matches("ar|ckb") ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR; d.getWindow().getDecorView().setLayoutDirection(dir); d.show();
    }
    private Store.Saved keep(String name, InputStream in) throws java.io.IOException { Store.Saved s = store.save(name, in); ui.post(() -> saved(s, null)); return s; }
    /** The part that makes the PDF does not say why it could not write: then the phone is asked how much room it has (its last few MB are not for programs). */
    private void sorry(Throwable e) { boolean full = e != null && Copies.full(e) || getFilesDir().getUsableSpace() < 64 << 20; ui.post(() -> open(dialog(say(full ? "full" : "fail")).setPositiveButton(say("ok"), null))); }
    private void saved(Store.Saved s, String text) {
        AlertDialog.Builder b = dialog(text != null ? text : s.name).setNegativeButton(say("ok"), null).setNeutralButton(say("share"), (d, w) -> share(s));
        if (text == null) b.setTitle(say(s.own ? "savedown" : "saved")).setPositiveButton(say("open"), (d, w) -> {
            try { startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(s.at, Store.mime(s.name)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (ActivityNotFoundException | SecurityException e) { saved(s, say("noapp")); }
        });
        open(b);
    }
    private void share(Store.Saved s) {
        Intent i = new Intent(Intent.ACTION_SEND).setType(Store.mime(s.name)).putExtra(Intent.EXTRA_STREAM, s.at).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); i.setClipData(ClipData.newRawUri(s.name, s.at));
        startActivity(Intent.createChooser(i, s.name));
    }
    // Android 9: Downloads needs his yes. Asked once with the reason; after a no only when he saves something himself and the phone lets us ask
    private void withStorage(boolean his, Runnable r) {
        if (!asked.isEmpty()) { asked.add(r); return; }
        if (!store.mustAsk() || prefs.getBoolean("asked", false) && !(his && shouldShowRequestPermissionRationale(Manifest.permission.WRITE_EXTERNAL_STORAGE))) { r.run(); return; }
        asked.add(r);
        open(dialog(say("why")).setCancelable(false).setPositiveButton(say("ok"), (d, w) -> requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_STORAGE)));
    }
    @Override public void onRequestPermissionsResult(int req, String[] p, int[] r) {
        if (req != REQ_STORAGE) return; if (r.length > 0) prefs.edit().putBoolean("asked", true).apply();      // no answer: the phone ended the program meanwhile, or he went away. It is asked again
        List<Runnable> l = new ArrayList<>(asked); asked.clear(); for (Runnable x : l) x.run();
    }
    private void fetchInPage(String url, String name) {
        if (web != null) web.evaluateJavascript("fetch(" + Say.quote(url) + ").then(function(r){return r.blob();}).then(function(b){var f=new FileReader();f.onload=function(){var s=String(f.result);BabyAndroid.save(" + Say.quote(name) + ",'',s.slice(s.indexOf(',')+1));};f.readAsDataURL(b);})", null);
    }

    // ---------- links: WhatsApp, mail, telephone and the help pages of Supabase go to the phone, nothing else ----------
    private void outside(Uri u) {
        String s = String.valueOf(u.getScheme()), h = String.valueOf(u.getHost());
        if (s.matches("mailto|tel|whatsapp") || s.equals("https") && u.getPort() < 0 && u.getUserInfo() == null && (h.matches("wa\\.me|api\\.whatsapp\\.com") || h.equals("supabase.com") && String.valueOf(u.getPath()).startsWith("/docs/"))) view(u);
    }
    private boolean view(Uri u) { try { startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; } catch (ActivityNotFoundException | SecurityException e) { if (!"market".equals(u.getScheme())) open(dialog(say("nolink")).setPositiveButton(say("ok"), null)); return false; } }

    // ---------- the program's own page ----------
    private void notice(boolean old) {
        drop(); box.removeAllViews(); String n = prefs.getString("phone", "");
        notice = new Notice(this, old, lang(), l -> prefs.edit().putString("lang", l).apply(), old ? this::update : () -> { falls.clear(); show(); }, n.isEmpty() ? null : () -> view(Uri.parse("https://wa.me/" + n)));
        box.addView(notice, new FrameLayout.LayoutParams(-1, -1));
        if (n.isEmpty()) number(notice, old);
    }
    // our WhatsApp number comes from the server: asked again every ten seconds, never twice at the same time, only while somebody looks at this page
    private void number(Notice of, boolean old) {
        if (notice != of || isDestroyed()) return; if (!here) { ui.postDelayed(() -> number(of, old), 1000); return; }
        line.execute(() -> { try { net.note(); } catch (Exception e) { /* no line, or no answer of our server */ } ui.post(() -> { if (notice != of || isDestroyed()) return; if (prefs.getString("phone", "").isEmpty()) ui.postDelayed(() -> number(of, old), 10_000); else notice(old); }); });
    }
    private void update() {
        String p = "com.google.android.webview"; try { PackageInfo i = WebView.getCurrentWebViewPackage(); if (i != null && i.packageName.startsWith("com.android.chrome")) p = i.packageName; } catch (RuntimeException e) { /* no browser part at all */ }
        if (!view(Uri.parse("market://details?id=" + p))) view(Uri.parse("https://play.google.com/store/apps/details?id=" + p));
    }

    // ---------- windows of the page, picking files ----------
    private final class Chrome extends WebChromeClient {
        @Override public boolean onJsBeforeUnload(WebView v, String u, String m, JsResult r) { r.confirm(); return true; }      // what he typed is kept by the page itself
        @Override public boolean onJsAlert(WebView v, String u, String m, JsResult r) { open(dialog(m).setPositiveButton(say("ok"), null).setOnDismissListener(d -> r.confirm())); return true; }
        @Override public boolean onJsConfirm(WebView v, String u, String m, JsResult r) { boolean[] yes = {false}; open(dialog(m).setPositiveButton(say("ok"), (d, w) -> yes[0] = true).setNegativeButton(say("cancel"), null).setOnDismissListener(d -> { if (yes[0]) r.confirm(); else r.cancel(); })); return true; }
        // all files are shown, the page checks the ending: Android knows only one of several endings and would hide .csv
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams fp) {
            if (fileCb != null) fileCb.onReceiveValue(null); fileCb = cb; cameraUri = null; boolean images = fp.getAcceptTypes().length > 0; for (String a : fp.getAcceptTypes()) images &= a != null && a.startsWith("image");
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT).setType(images ? "image/*" : "*/*").addCategory(Intent.CATEGORY_OPENABLE); if (fp.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            Intent ch = Intent.createChooser(pick, null);
            if (images) {
                cameraUri = FilesProvider.uriFor(MainActivity.this, new File(FilesProvider.camera(MainActivity.this), "photo-" + System.currentTimeMillis() + ".jpg"));
                Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, cameraUri).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION); ch.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
            }
            try { startActivityForResult(ch, REQ_FILE); } catch (ActivityNotFoundException e) { fileCb = null; return false; } return true;
        }
    }
    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req != REQ_FILE) { super.onActivityResult(req, res, data); return; } Uri[] out = null;
        if (fileCb == null) { if (res == RESULT_OK) open(dialog(say("lost")).setPositiveButton(say("ok"), null)); return; }      // to have room for the camera or the window with the files the phone ended the program, or its page: nobody waits for the file any more
        if (res == RESULT_OK) {
            if (data != null && data.getClipData() != null) { ClipData c = data.getClipData(); out = new Uri[c.getItemCount()]; for (int i = 0; i < out.length; i++) out[i] = c.getItemAt(i).getUri(); }
            else if (data != null && data.getData() != null) out = new Uri[]{data.getData()};
            else if (cameraUri != null && new File(FilesProvider.camera(this), cameraUri.getLastPathSegment()).length() > 0) out = new Uri[]{cameraUri};
        }
        fileCb.onReceiveValue(out); fileCb = null;
    }

    // ---------- Back: the phone closes the keyboard itself, then the page goes up one step, from its first page the program goes to the background ----------
    private static final String UP = "(function(){try{return window.babyBack()?1:0;}catch(e){return 0;}})()";
    private void back() {
        if (web == null) { moveTaskToBack(true); return; } boolean[] done = {false}; Runnable away = () -> { if (!done[0]) { done[0] = true; moveTaskToBack(true); } };
        ui.postDelayed(away, 3000); web.evaluateJavascript(UP, v -> { ui.removeCallbacks(away); if ("1".equals(v)) done[0] = true; else away.run(); });      // a page that hangs must not hold him
    }
    @SuppressWarnings("deprecation") @Override public void onBackPressed() { back(); }

    // a new language, letter size, direction or colours (wallpaper) of the phone does not build the window again: what he typed stays
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); if (web != null) web.getSettings().setTextZoom(Math.round(100 * c.fontScale)); }
}
