// Which page is shown, and where a newer one comes from. Nothing of Android in here, so it is tried on any computer (src/test).
// The same rules as pages.js of the Windows program: only a higher number is taken; size, sum and signature are checked after the
// download and again at every start; a new page has to say "started"; two failures and the last good page comes back; the page inside
// the program is the last resort.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.TreeSet;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.zip.GZIPInputStream;

final class Pages {
    static final class Page {
        final int n; final String name; final boolean own; final byte[] data; private final boolean first;                                    // first: signed with the first key
        Page(int n, String name, boolean own, byte[] data, boolean first) { this.n = n; this.name = name; this.own = own; this.data = data; this.first = first; }
    }
    interface Own { byte[] read() throws Exception; }
    /** The server. note(): {m,s} of the version for everybody, null when there is none. file(): never more than that many bytes. */
    interface Source { JSONObject note() throws Exception; byte[] file(String name, int most) throws Exception; }
    private static final class Note { JSONObject raw; int n, bytes, bridge; String name, file, sha; boolean first; }
    private static final int PACKED = 8 << 20, OPEN = 40 << 20, FAILED = 2, LEFT = 4;                                                         // a failure counts 2, a start that was cut off early 1; at 4 the page is left

    private final File dir; private final int ownN; private final String ownName; private final Own own; private final PublicKey update, spare; private final int bridge; private final long startMs;
    // next: the newest page kept here; good: the last one that said "started"; before: the good one before it; 0: the page inside the program.
    // tried, ran, open belong to next: failures so far, time it already stood in front, and that it stood in front when we last heard of it.
    private boolean loaded, open, firstOff; private int next, good, before, seen, tried; private long ran; private final TreeSet<Integer> bad = new TreeSet<>();
    private volatile Page now;

    Pages(File dir, int ownN, String ownName, Own own, String updatePem, String sparePem, int bridge, long startMs) {
        this.dir = dir; this.ownN = ownN; this.ownName = ownName; this.own = own; this.bridge = bridge; this.startMs = startMs; update = key(updatePem); spare = key(sparePem);
    }
    private static PublicKey key(String pem) {
        try { return KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(Base64.getMimeDecoder().decode(pem.replaceAll("-----[A-Z ]+-----", "")))); } catch (Exception e) { throw new IllegalArgumentException("public key", e); }
    }

    // ---------- what is remembered ----------
    private File gz(int n) { return new File(dir, n + ".gz"); }
    private File json(int n) { return new File(dir, n + ".json"); }
    /** Half a file never stands under its name. */
    static void put(File f, byte[] d) throws IOException {
        File t = new File(f.getPath() + ".tmp"); if (!f.getParentFile().isDirectory() && !f.getParentFile().mkdirs()) throw new IOException("no folder " + f.getParent());
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(d); o.flush(); o.getFD().sync(); } catch (IOException e) { t.delete(); throw e; } if (!t.renameTo(f)) { t.delete(); throw new IOException("no name " + f); }
    }
    private boolean keep() {
        try {
            JSONArray b = new JSONArray(); for (int n : bad) b.put(n);
            put(new File(dir, "state.json"), new JSONObject().put("next", next).put("good", good).put("before", before).put("seen", seen).put("tried", tried).put("ran", ran).put("open", open).put("bad", b).put("first", firstOff ? "off" : "on").toString().getBytes(StandardCharsets.UTF_8)); return true;
        } catch (IOException | JSONException e) { return false; }                                                                               // the disk refuses: what stands in memory counts until the program ends
    }
    private void load() {
        if (loaded) return; loaded = true;
        try {
            JSONObject o = new JSONObject(new String(Files.readAllBytes(new File(dir, "state.json").toPath()), StandardCharsets.UTF_8)); JSONArray b = o.getJSONArray("bad"); for (int i = 0; i < b.length(); i++) bad.add(b.getInt(i));
            next = o.getInt("next"); good = o.optInt("good"); before = o.optInt("before"); seen = o.optInt("seen"); tried = o.optInt("tried"); ran = o.optLong("ran"); open = o.optBoolean("open"); firstOff = "off".equals(o.optString("first"));
        } catch (Exception e) {                                                                                                                   // lost or damaged: the pages that lie here are found again
            next = good = before = tried = 0; ran = 0; open = false; bad.clear(); next = other();
        }
        if (next <= ownN) next = 0; if (good <= ownN) good = 0; if (before <= ownN) before = 0; bad.headSet(ownN, true).clear();
        // the program ended in the middle of a start, without a word: a power cut, or the page took everything down with it. Counts half when it was early
        if (open && next != 0 && next != good) count(ran * 2 >= startMs ? FAILED : 1); open = false;
    }

    // ---------- checking ----------
    private static boolean signed(PublicKey k, byte[] m, byte[] s) { try { Signature v = Signature.getInstance("SHA256withECDSA"); v.initVerify(k); v.update(m); return v.verify(s); } catch (Exception e) { return false; } }
    private Note check(JSONObject raw) {
        try {
            Note r = new Note(); r.raw = raw; byte[] m = raw.getString("m").getBytes(StandardCharsets.UTF_8), s = Base64.getDecoder().decode(raw.getString("s"));
            if (!signed(spare, m, s)) { if (!signed(update, m, s)) return null; r.first = true; }
            JSONObject o = new JSONObject(raw.getString("m")); Object n = o.get("n"), b = o.get("bytes"); if (!"boq".equals(o.get("app")) || !(n instanceof Integer) || !(b instanceof Integer)) return null;
            r.n = (Integer) n; r.bytes = (Integer) b; r.name = o.getString("name"); r.file = o.getString("file"); r.sha = o.getString("sha256"); r.bridge = o.optInt("bridge", 1);
            return r.n > 0 && r.n < 1_000_000_000 && r.bytes > 0 && r.bytes <= PACKED && r.sha.matches("[0-9a-f]{64}") && r.file.matches("[a-z0-9.-]{8,80}") && r.name.length() <= 40 ? r : null;
        } catch (Exception e) { return null; }
    }
    /** The page of a packed file, or null when anything about it is not as signed. */
    private static Page open(Note m, byte[] d) {
        try {
            if (d.length != m.bytes) return null; StringBuilder h = new StringBuilder(); for (byte b : MessageDigest.getInstance("SHA-256").digest(d)) h.append(Character.forDigit(b >> 4 & 15, 16)).append(Character.forDigit(b & 15, 16)); if (!h.toString().equals(m.sha)) return null;
            ByteArrayOutputStream o = new ByteArrayOutputStream(d.length * 4); byte[] b = new byte[65536]; try (GZIPInputStream g = new GZIPInputStream(new ByteArrayInputStream(d))) { for (int k; (k = g.read(b)) > 0; ) { if (o.size() + k > OPEN) return null; o.write(b, 0, k); } }
            return o.size() == 0 ? null : new Page(m.n, m.name, false, o.toByteArray(), m.first);
        } catch (Exception e) { return null; }
    }
    /** A page kept here is looked at again at every start: disk, power cut, somebody's hand. */
    private Page sound(int n) {
        if (n <= ownN || bad.contains(n)) return null;
        try { Note m = check(new JSONObject(new String(Files.readAllBytes(json(n).toPath()), StandardCharsets.UTF_8))); return m == null || m.n != n || gz(n).length() != m.bytes ? null : open(m, Files.readAllBytes(gz(n).toPath())); } catch (Exception e) { return null; }
    }
    private void lost(int n) { gz(n).delete(); json(n).delete(); if (seen >= n) seen = n - 1; }                                                       // it may be fetched again
    private void clear() { tried = 0; ran = 0; open = false; }
    private void count(int k) { tried += k; ran = 0; open = false; if (tried >= LEFT) { bad.add(next); next = good != 0 ? good : other(); clear(); } }

    /** No page is known as good: the newest that still lies here gets its chance, and has to say "started" like any other. */
    private int other() {
        String[] l = dir.list(); TreeSet<Integer> s = new TreeSet<>(); if (l != null) for (String f : l) if (f.matches("[0-9]{1,9}\\.json")) s.add(Integer.parseInt(f.substring(0, f.length() - 5)));
        for (int n : s.descendingSet()) { Page p = sound(n); if (p != null && !(p.first && firstOff)) return n; } return 0;
    }

    // ---------- which page ----------
    synchronized Page pick() {
        load(); Page p = null;
        if (next != 0 && next != good && (p = sound(next)) == null) { if (!bad.contains(next)) lost(next); next = good != 0 ? good : other(); clear(); if (next != 0 && next != good) p = sound(next); }
        // a page that never ran here and cannot be noted (the disk is full) could take everything down for ever, and nobody would count: it waits, the one before is shown
        boolean waits = p != null && !keep(); if (waits) p = null;
        if (p == null && good != 0 && (p = sound(good)) == null) { if (!bad.contains(good)) lost(good); good = before; before = 0; if (good != 0 && (p = sound(good)) == null) { lost(good); good = 0; } }
        if (!waits) next = p == null || p.n == good ? good : p.n;
        if (p == null) try { p = new Page(ownN, ownName, true, own.read(), false); } catch (Exception e) { throw new IllegalStateException("the page inside the program", e); }
        keep(); return now = p;
    }
    Page now() { return now; }
    /** Does the page that is shown still have to say "started"? */
    synchronized boolean unproven() { return now != null && !now.own && now.n != good; }
    synchronized long had() { return unproven() && now.n == next ? ran : 0; }
    private boolean starting() { return unproven() && now.n == next; }
    synchronized void here() { if (starting() && !open) { open = true; keep(); } }
    /** It stands in front and has not said anything yet: written now and then, for the case that everything ends without a word. */
    synchronized void stands(long ms) { if (starting()) { ran = ms; keep(); } }
    /** He closed the program or went to another one: that start does not count, only its time. */
    synchronized void left(long ms) { if (starting()) { ran = ms; open = false; keep(); } }
    synchronized void failed() { if (starting()) { count(FAILED); keep(); } }
    synchronized void started() {
        if (now == null) return; if (unproven()) { before = good; good = now.n; if (next == now.n || next < good) { next = good; clear(); } if (!now.first && before != 0) { Page b = sound(before); if (b == null || b.first) before = 0; } }
        String[] l = dir.list(); int last = bad.isEmpty() ? 0 : bad.last(); keep();                                                                    // the last two stay, and the newest bad one for "try again"
        if (l != null) for (String f : l) if (f.matches("[0-9]+\\.(gz|json)(\\.tmp)?")) { long n = Long.parseLong(f.substring(0, f.indexOf('.'))); if (n != good && n != before && n != next && (n != last || n < good)) new File(dir, f).delete(); }
    }
    /** A page that did start but keeps ending. False: it is the page inside the program, there is nothing else. */
    synchronized boolean giveUp() { if (now == null || now.own) return false; bad.add(now.n); if (good == now.n) { good = before; before = 0; } if (next == now.n) { next = good; clear(); } keep(); return true; }

    // ---------- newer ones ----------
    private static JSONObject say(String state, int n, String name) { try { JSONObject o = new JSONObject().put("state", state); return n > 0 ? o.put("n", n).put("name", name) : o; } catch (JSONException e) { throw new IllegalStateException(e); } }
    /** A newer good page that already waits here is named instead of "same", "net", or an older bad one. */
    private synchronized JSONObject answer(String state, Note m) {
        if (state.equals("same") || state.equals("net") || state.equals("bad")) { Page w = next != 0 && next != good && (now == null || next > now.n) && (!state.equals("bad") || next > m.n) ? sound(next) : null; if (w != null) return say("ready", w.n, w.name); }
        return m == null ? say(state, 0, "") : say(state, m.n, m.name);
    }
    private JSONObject find(JSONObject note, Source net) {
        if (note == null) { try { note = net.note(); } catch (Exception e) { return answer("net", null); } if (note == null) return answer("same", null); }
        Note m = check(note);
        synchronized (this) {
            load(); if (m == null || m.first && firstOff) return answer("wrong", null);
            // a good note of the spare key switches the first key off for good, and a page of the first key that never ran is not shown any more
            if (!m.first && !firstOff) { firstOff = true; if (next != 0 && next != good) { Page p = sound(next); if (p == null || p.first) { lost(next); next = good; clear(); seen = Math.max(good, ownN); } } keep(); }
            if (bad.contains(m.n)) return answer("bad", m); if (m.n == next) return answer(now != null && now.n == m.n ? "same" : "ready", m); if (m.n <= Math.max(ownN, Math.max(next, seen))) return answer("same", m);
        }
        if (m.bridge > bridge) return answer("program", m);
        byte[] d; try { d = net.file(m.file, m.bytes); } catch (Exception e) { return answer("net", m); }
        if (open(m, d) == null) return answer("wrong", m);
        synchronized (this) {
            if (m.n <= Math.max(next, seen)) return answer("same", m); try { put(gz(m.n), d); put(json(m.n), m.raw.toString().getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { lost(m.n); return answer("net", m); }
            int n = next, s = seen, t = tried; long r = ran; boolean o = open; next = seen = m.n; clear(); if (keep()) return answer("ready", m);
            next = n; seen = s; tried = t; ran = r; open = o; lost(m.n); return answer("net", m);                                                  // it is fetched again when it can be noted
        }
    }

    // One look at a time. A second one gets the answer of the one that runs, unless it brings another note: then it waits for its turn.
    private final Object turn = new Object(); private FutureTask<JSONObject> running; private String what = "";
    private JSONObject one(String key, Callable<JSONObject> f) {
        FutureTask<JSONObject> t, wait; boolean mine = false;
        synchronized (turn) { wait = running != null && !running.isDone() ? running : null; if (wait != null && (key.isEmpty() || key.equals(what))) t = wait; else { running = t = new FutureTask<>(f); what = key; mine = true; } }
        if (mine) { if (wait != null) try { wait.get(); } catch (Exception e) { /* its own affair */ } t.run(); }
        try { return t.get(); } catch (InterruptedException | ExecutionException e) { return answer("net", null); }
    }
    JSONObject look(JSONObject note, Source net) { return one(note == null ? "" : note.toString(), () -> find(note, net)); }
    /** Takes the mark "bad" off the newest version, then looks. An older one never takes the place of a newer one that waits. */
    JSONObject again(JSONObject note, Source net) {
        return one("again", () -> {
            synchronized (this) { load(); int b = bad.isEmpty() ? 0 : bad.last(); if (b > next && b > (now == null ? ownN : now.n)) { bad.remove(b); if (sound(b) != null) { next = b; clear(); } else if (seen >= b) seen = b - 1; keep(); } }
            return find(note, net);
        });
    }
}
