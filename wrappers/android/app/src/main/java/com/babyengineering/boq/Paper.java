// A paper of the page (html text) as an A4 PDF. It is laid out in a page nobody sees; no script of it runs and nothing comes from the internet.
// The paper brings its own margin (@page). A margin of Android on top of it never finished writing, so there is none.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import android.app.Activity;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.print.PdfTrick;
import android.print.PrintAttributes;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;

final class Paper {
    interface Made { void file(File f); }                                                       // null: there is no paper
    private static final Pattern WIDE = Pattern.compile("@page[^}]*size\\s*:[^;}]*landscape", Pattern.CASE_INSENSITIVE);
    private static final Set<Paper> working = new HashSet<>();                                  // held here: Android would throw away a view that nobody holds
    private static final long LAID_MS = 600, MOST_MS = 180_000;

    private final Handler ui = new Handler(Looper.getMainLooper()); private final WebView v; private final Made made; private final boolean wide; private File f; private boolean begun, over;
    static PrintAttributes a4(boolean wide) {
        PrintAttributes.MediaSize a = PrintAttributes.MediaSize.ISO_A4;
        return new PrintAttributes.Builder().setMediaSize(wide ? a.asLandscape() : a).setResolution(new PrintAttributes.Resolution("pdf", "pdf", 600, 600)).setMinMargins(PrintAttributes.Margins.NO_MARGINS).setColorMode(PrintAttributes.COLOR_MODE_COLOR).build();
    }
    /** To be called on the main thread; made is called there too, once. */
    static void make(Activity c, String html, Made made) {
        if (html.isEmpty()) { made.file(null); return; } Paper p; try { p = new Paper(c, html, made); } catch (RuntimeException e) { made.file(null); return; } working.add(p); p.start(c, html);
    }
    private Paper(Activity c, String html, Made made) { this.made = made; wide = WIDE.matcher(html).find(); v = new WebView(c); }
    private void start(Activity c, String html) {
        WebSettings s = v.getSettings(); s.setJavaScriptEnabled(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);       // the paper does not follow the letters of the phone
        v.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) { Uri u = r.getUrl(); return "data".equals(u.getScheme()) ? null : Inside.HOST.equals(u.getHost()) ? Inside.lib(c, u) : Inside.none(); }
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) { return true; }
            @Override public void onPageFinished(WebView w, String u) { if (begun) return; begun = true; ui.postDelayed(() -> print(c), LAID_MS); }                // the view is not on the screen: only this kind of waiting works
            @Override public boolean onRenderProcessGone(WebView w, RenderProcessGoneDetail d) { end(false); return true; }
        });
        ui.postDelayed(() -> end(false), MOST_MS); v.loadDataWithBaseURL("https://" + Inside.HOST + "/paper/", html, "text/html", "utf-8", null);
    }
    private void print(Activity c) {
        if (over) return; try { f = File.createTempFile("paper", ".pdf", c.getCacheDir()); PdfTrick.write(v.createPrintDocumentAdapter(Store.NAME), a4(wide), f, why -> ui.post(() -> end(why == null && whole(f)))); } catch (IOException | RuntimeException e) { end(false); }
    }
    private static boolean whole(File f) { byte[] b = new byte[5]; try (FileInputStream in = new FileInputStream(f)) { return in.read(b) == 5 && new String(b, java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-"); } catch (IOException e) { return false; } }
    private void end(boolean ok) { if (over) return; over = true; working.remove(this); ui.removeCallbacksAndMessages(null); v.destroy(); if (!ok && f != null) f.delete(); made.file(ok ? f : null); }
}
