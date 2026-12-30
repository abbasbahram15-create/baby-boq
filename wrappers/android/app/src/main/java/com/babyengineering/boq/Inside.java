// The fixed inner address. What stands under it comes out of the file, nothing of it from the internet; storage and rights of the page
// hang on this address, so it never changes.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

final class Inside {
    static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/boq/";
    private Inside() { }

    static byte[] asset(Context c, String name) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; try (InputStream in = c.getAssets().open(name)) { for (int k; (k = in.read(b)) > 0; ) o.write(b, 0, k); } return o.toByteArray();
    }
    /** The page itself, with or without a mark behind it. */
    static boolean home(String url) { return url != null && (url.equals(HOME) || url.startsWith(HOME + "#") || url.startsWith(HOME + "?")); }
    private static WebResourceResponse answer(int code, String word, String mime, Map<String, String> h, byte[] d) {
        Map<String, String> m = new HashMap<>(); m.put("Cache-Control", "no-store"); m.put("X-Content-Type-Options", "nosniff"); if (h != null) m.putAll(h);
        return new WebResourceResponse(mime, mime.startsWith("font/") ? null : "utf-8", code, word, m, new ByteArrayInputStream(d));
    }
    static WebResourceResponse answer(String mime, Map<String, String> h, byte[] d) { return answer(200, "OK", mime, h, d); }
    static WebResourceResponse none() { return answer(404, "Not found", "text/plain", null, new byte[0]); }
    /** /lib/<name> and /lib/fonts/<name>: the libraries and fonts of the page. */
    static WebResourceResponse lib(Context c, Uri u) {
        String p = String.valueOf(u.getPath()); if (!p.matches("/lib/(fonts/)?[A-Za-z0-9_@-][A-Za-z0-9_.@-]*\\.(js|mjs|css|woff2)")) return none();
        try { return answer(p.endsWith("js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : "font/woff2", null, asset(c, p.substring(1))); } catch (IOException e) { return none(); }
    }
}
