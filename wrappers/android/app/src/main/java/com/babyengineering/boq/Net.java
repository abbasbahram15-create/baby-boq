// What the program itself asks the server: which page is the newest, and its file. The page does everything else.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

final class Net implements Pages.Source {
    interface Phone { void number(String n); }
    private final String server, key; private final Phone phone;
    /** phone: hears our WhatsApp number, for the moments when the page cannot be shown. */
    Net(String server, String key, Phone phone) { this.server = server; this.key = key; this.phone = phone; }

    private byte[] get(String path, String body, int most) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(server + path).openConnection();
        try {
            c.setConnectTimeout(30_000); c.setReadTimeout(60_000); c.setInstanceFollowRedirects(false); c.setUseCaches(false); c.setRequestProperty("apikey", key); c.setRequestProperty("Authorization", "Bearer " + key);
            if (body != null) { c.setRequestMethod("POST"); c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json"); c.getOutputStream().write(body.getBytes(StandardCharsets.UTF_8)); }
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; try (InputStream in = c.getInputStream()) { for (int k; (k = in.read(b)) > 0; ) { if (o.size() + k > most) throw new IOException("too long"); o.write(b, 0, k); } } return o.toByteArray();
        } finally { c.disconnect(); }
    }
    @Override public JSONObject note() throws Exception {
        JSONObject o = new JSONObject(new String(get("/rest/v1/rpc/app_now", "{}", 1 << 20), StandardCharsets.UTF_8)); String n = o.optString("phone"); if (n.matches("[0-9]{8,15}")) phone.number(n); return o.optJSONObject("page");
    }
    @Override public byte[] file(String name, int most) throws IOException { return get("/storage/v1/object/public/app/" + name, null, most); }
}
