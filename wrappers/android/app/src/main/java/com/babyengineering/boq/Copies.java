// The daily copies on this phone: written in pieces, read again, and only then in the place of the older one. Nothing of Android in here.
// The program remembers the address of each file it wrote and never looks one up by its name (a new installation would make "(1)", "(2)").
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

final class Copies {
    /** A place for files. An address is what the shelf gave back; a file has no name for others until publish. */
    interface Shelf {
        String id();
        String shown(String sub);                                                           // the folder as the person reads it
        String begin(String sub, String name) throws IOException;                           // an unseen half, its address
        OutputStream write(String at) throws IOException;
        InputStream read(String at) throws IOException;
        String publish(String at, String sub, String name) throws IOException;              // the name, or "name (1)" when a strange file has it; the address may be another one
        String name(String at) throws IOException;                                                             // the name it has now; null: the file is gone; an exception: it cannot be said now
        long size(String at);
        void drop(String at) throws IOException;
    }
    interface Shelves { List<Shelf> get(); }                                                // in the order in which they are tried
    private static final class Half { Shelf shelf; String at; OutputStream out; MessageDigest sum; char rest; JSONObject note; }

    private final File file; private final Shelves shelves; private JSONObject memory; private final Map<String, Half> halves = new HashMap<>(); private final Map<String, JSONObject> heads = new HashMap<>();             // heads: which file a reading in pieces began with
    Copies(File file, Shelves shelves) { this.file = file; this.shelves = shelves; }

    // ---------- names ----------
    static String clean(String s) {
        String t = (s == null ? "" : s).replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim().replaceAll("^[. ]+", "");
        if (t.length() > 60) t = t.substring(0, Character.isHighSurrogate(t.charAt(59)) ? 59 : 60); t = t.replaceAll("[. ]+$", ""); return t.isEmpty() ? "_" : t;
    }
    /** "2026-12-25 Villa.json": the day always stands in front, except when the name already begins with exactly this day. */
    static String name(String name, String day) {
        String n = (name == null ? "" : name).replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim(), end = ".json"; for (String e : new String[]{".json", ".babycopy"}) if (n.toLowerCase(java.util.Locale.ROOT).endsWith(e)) { end = e; n = n.substring(0, n.length() - e.length()); }
        if (!day.isEmpty() && !(n.startsWith(day) && (n.length() == day.length() || !Character.isDigit(n.charAt(day.length()))))) n = day + " " + n;
        if (n.getBytes(StandardCharsets.UTF_8).length > 190) { String all = n; while (n.getBytes(StandardCharsets.UTF_8).length > 180) n = n.substring(0, n.length() - (Character.isLowSurrogate(n.charAt(n.length() - 1)) ? 2 : 1)); n += " " + Integer.toHexString(all.hashCode()); }      // the phone allows 255 bytes
        n = n.replaceAll("^[. ]+|[. ]+$", ""); return (n.isEmpty() ? "_" : n) + end;
    }
    /** "Bill (1).xls", as Android numbers them too. */
    static String numbered(String name, int i) { int dot = name.lastIndexOf('.'); return (dot > 0 ? name.substring(0, dot) : name) + " (" + i + ")" + (dot > 0 ? name.substring(dot) : ""); }
    static String sub(String who) { return "B.A.B.Y BOQ/" + ("*".equals(who) ? "All accounts" : "Copies/" + clean(who)); }
    static boolean full(Throwable e) { for (; e != null; e = e.getCause()) if (String.valueOf(e.getMessage()).matches("(?s).*(ENOSPC|No space left|EDQUOT|SQLITE_FULL|disk is full).*")) return true; return false; }

    /** The phone says for certain that there is no such file. Anything else (no answer, too many open files) is no reason to forget a copy, or to delete it. */
    static boolean gone(Throwable e) { for (; e != null; e = e.getCause()) if (String.valueOf(e.getMessage()).matches("(?s).*(ENOENT|No such file|No item at).*")) return true; return false; }

    // ---------- what is remembered: files {sub, want, name, at, shelf, folder, day, when}, the newest last; halves {key, sub, want, at, shelf, day, ready} ----------
    private JSONObject memory() throws JSONException, IOException {
        if (memory == null) { JSONObject m; try { m = new JSONObject(new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8)); m.getJSONArray("files"); m.getJSONArray("halves"); } catch (NoSuchFileException | JSONException e) { m = new JSONObject().put("files", new JSONArray()).put("halves", new JSONArray()); } memory = m; }
        return memory;
    }
    private void keep() throws IOException { Pages.put(file, memory.toString().getBytes(StandardCharsets.UTF_8)); }
    private void tryKeep() { try { keep(); } catch (IOException e) { /* the disk refuses: it is asked again at the next change or start */ } }
    private static void remove(JSONArray a, JSONObject o) { for (int i = a.length() - 1; i >= 0; i--) if (a.opt(i) == o) a.remove(i); }
    private static List<JSONObject> each(JSONArray a) { List<JSONObject> l = new ArrayList<>(); for (int i = 0; i < a.length(); i++) if (a.optJSONObject(i) != null) l.add(a.optJSONObject(i)); return l; }
    private Shelf shelf(String id) { for (Shelf s : shelves.get()) if (s.id().equals(id)) return s; return null; }
    /** The files of one person, the newest first; want: only those of this name (more than one: an older one could not be deleted yet). */
    private List<JSONObject> known(String sub, String want) throws JSONException, IOException { List<JSONObject> l = new ArrayList<>(); for (JSONObject f : each(memory().getJSONArray("files"))) if (sub.equals(f.optString("sub")) && (want == null || want.equals(f.optString("want")))) l.add(0, f); return l; }
    /** A file goes. One that cannot be deleted now (its folder is away, somebody holds it) stays remembered and goes later. */
    private boolean away(JSONObject f) throws JSONException { Shelf s = shelf(f.optString("shelf")); if (s == null || !dropped(s, f.optString("at"))) return false; remove(memory.getJSONArray("files"), f); return true; }
    private static boolean dropped(Shelf s, String at) { try { s.drop(at); return true; } catch (IOException | RuntimeException e) { return gone(e); } }

    // ---------- writing ----------
    private JSONObject refused(String why, String sub) throws JSONException { List<Shelf> l = shelves.get(); return new JSONObject().put("error", why).put("folder", l.isEmpty() ? "" : l.get(0).shown(sub)); }
    /** {who, name, day, text, more, first}: first belongs to the first piece of EVERY copy, or a half given up earlier would be mixed into this one. */
    synchronized JSONObject copy(JSONObject o) throws JSONException {
        String sub = sub(o.optString("who")), day = o.optString("day").matches("[0-9]{4}-[0-9]{2}-[0-9]{2}") ? o.optString("day") : "", want = name(o.optString("name"), day), key = sub + "/" + want;
        Half h = halves.get(key);
        try {
            if (o.optBoolean("first")) { if (h != null) drop(key, h); for (JSONObject n : each(memory().getJSONArray("halves"))) if (key.equals(n.optString("key"))) settle(n); h = begin(shelves.get(), sub, want, day, key); if (h == null) return refused("folder", sub); halves.put(key, h); }
            if (h == null) return refused("other", sub);
            String t = o.optString("text"); if (h.rest != 0) { t = h.rest + t; h.rest = 0; } int l = t.length(); if (o.optBoolean("more") && l > 0 && Character.isHighSurrogate(t.charAt(l - 1))) { h.rest = t.charAt(l - 1); t = t.substring(0, l - 1); }     // one sign cut in two by the pieces
            byte[] d = t.getBytes(StandardCharsets.UTF_8); h.out.write(d); h.sum.update(d); if (o.optBoolean("more")) return new JSONObject();
            byte[] sum = whole(h); halves.remove(key); JSONObject f; try { f = finish(h.note); } catch (IOException | RuntimeException e) { if (full(e)) throw e; f = aside(h, sum, e); }
            JSONObject r = new JSONObject().put("file", f.getString("folder") + "/" + f.getString("name")).put("folder", f.getString("folder")); return f.getString("shelf").equals("own") ? r.put("own", true) : r;
        } catch (Exception | OutOfMemoryError e) { if (h != null && halves.get(key) == h) drop(key, h); return refused(full(e) ? "full" : "other", sub); }
    }
    /** What lies there is what was written: read again. From now on this text is finished whatever happens. */
    private byte[] whole(Half h) throws Exception {
        h.out.close(); h.out = null; byte[] sum = h.sum.digest(); MessageDigest again = MessageDigest.getInstance("SHA-256"); byte[] b = new byte[65536]; try (InputStream in = h.shelf.read(h.at)) { for (int k; (k = in.read(b)) > 0; ) again.update(b, 0, k); }
        if (!MessageDigest.isEqual(sum, again.digest())) throw new IOException("what was read is not what was written"); h.note.put("ready", true); keep(); return sum;
    }
    /** The folder took the text but gives it no name: the whole text goes into the next folder, so that he has his copy today. The first one stays until that is done. */
    private JSONObject aside(Half h, byte[] sum, Exception why) throws Exception {
        List<Shelf> l = shelves.get(); int i = 0; while (i < l.size() && !l.get(i).id().equals(h.shelf.id())) i++; Half n = i < l.size() ? begin(l.subList(i + 1, l.size()), h.note.getString("sub"), h.note.getString("want"), h.note.getString("day"), "") : null; if (n == null) throw why;
        try { byte[] b = new byte[65536]; try (InputStream in = h.shelf.read(h.at)) { for (int k; (k = in.read(b)) > 0; ) { n.out.write(b, 0, k); n.sum.update(b, 0, k); } } if (!MessageDigest.isEqual(sum, whole(n))) throw new IOException("not the same text"); return finish(n.note); } catch (Exception e) { drop("", n); throw e; }
    }
    private Half begin(List<Shelf> l, String sub, String want, String day, String key) throws Exception {
        for (Shelf s : l) {
            Half h = new Half(); h.shelf = s; h.sum = MessageDigest.getInstance("SHA-256"); try { h.at = s.begin(sub, want); } catch (IOException | RuntimeException e) { if (full(e)) throw e; continue; }
            h.note = new JSONObject().put("key", key).put("sub", sub).put("want", want).put("day", day).put("at", h.at).put("shelf", s.id()); memory().getJSONArray("halves").put(h.note);
            try { h.out = s.write(h.at); } catch (IOException | RuntimeException e) { drop(key, h); if (full(e)) throw e; continue; } try { keep(); } catch (IOException e) { drop(key, h); throw e; } return h;
        }
        return null;
    }
    private void drop(String key, Half h) { halves.remove(key); try { if (h.out != null) h.out.close(); } catch (IOException e) { /* the half goes anyway */ } giveUp(h.note); }
    /** A half that will not be finished. When it cannot be deleted now, its note stays and it goes later. */
    private void giveUp(JSONObject n) { n.remove("ready"); Shelf s = shelf(n.optString("shelf")); if (s != null && dropped(s, n.optString("at"))) remove(memory.optJSONArray("halves"), n); tryKeep(); }
    /** The whole new text lies there: the older one goes, the new one gets the name. It can be done again after a power cut at any point. */
    private JSONObject finish(JSONObject n) throws Exception {
        String sub = n.getString("sub"), want = n.getString("want"); Shelf s = shelf(n.getString("shelf")); if (s == null) throw new IOException("the folder is away"); JSONArray files = memory().getJSONArray("files"), open = memory.getJSONArray("halves"); for (JSONObject f : known(sub, want)) if (away(f)) tryKeep();
        String at = s.publish(n.getString("at"), sub, want), name = want; try { name = s.name(at); } catch (IOException e) { /* the phone has said yes to it */ } if (name == null) { remove(open, n); tryKeep(); throw new IOException("lost: " + want); }
        JSONObject f = new JSONObject().put("sub", sub).put("want", want).put("name", name).put("day", n.optString("day")).put("at", at).put("shelf", s.id()).put("folder", s.shown(sub)).put("when", System.currentTimeMillis()); files.put(f);
        // an older text that still waits for its name must not take the place of this one later
        for (JSONObject m : each(open)) { if (m == n) break; if (sub.equals(m.optString("sub")) && want.equals(m.optString("want"))) giveUp(m); }
        remove(open, n); tryKeep(); return f;
    }
    private void settle(JSONObject n) {
        Shelf s = shelf(n.optString("shelf")); if (s == null) return;
        if (n.optBoolean("ready")) try { finish(n); return; } catch (Exception e) { try (InputStream in = s.read(n.optString("at"))) { return; } catch (IOException | RuntimeException x) { if (!gone(x)) return; } }           // it lies there and waits for its name
        giveUp(n);
    }
    /** A page is loaded (again): what the one before began will not be finished. */
    synchronized void forget() { try { for (Map.Entry<String, Half> e : new ArrayList<>(halves.entrySet())) drop(e.getKey(), e.getValue()); for (JSONObject n : each(memory().getJSONArray("halves"))) settle(n); } catch (JSONException | IOException e) { /* nothing remembered, or it cannot be read now */ } }

    // ---------- what lies here ----------
    synchronized JSONObject copies(JSONObject o) throws Exception {
        String who = o.optString("who"), sub = sub(who), what = o.optString("do"); JSONArray files = memory().getJSONArray("files"); List<JSONObject> l = new ArrayList<>(); Map<JSONObject, String> names = new HashMap<>(); Set<String> newer = new HashSet<>(); boolean gone = false;
        for (JSONObject f : known(sub, null)) {
            if (newer.contains(f.optString("want"))) { gone |= away(f); continue; } Shelf s = shelf(f.optString("shelf")); String n = f.optString("name", f.optString("want"));
            // gone for certain: dropped in the phone's own list too, or Android would keep the name and refuse it to the next copy. What only cannot be opened now stays
            if (s != null) try { n = s.name(f.optString("at")); if (n == null) { if (!away(f)) remove(files, f); gone = true; continue; } } catch (IOException e) { /* it cannot be said now */ }
            newer.add(f.optString("want")); l.add(0, f); names.put(f, n);
        }
        if (gone) tryKeep();
        switch (what) {
            case "read": {
                String name = o.optString("name"), k = sub + "/" + name; long from = Math.max(0, o.optLong("from")); for (JSONObject f : l) if (names.get(f).equals(name)) {
                    Shelf s = shelf(f.optString("shelf")); if (from == 0) heads.put(k, f); else if (heads.containsKey(k) && heads.get(k) != f) break;             // written anew since the first piece: never half of one and half of the other
                    if (s != null) try { return piece(s, f.getString("at"), from, Math.max(4, Math.min(o.optInt("bytes", 1 << 20), 8 << 20))); } catch (IOException e) { /* it cannot be opened */ } break;
                }
                return refused("other", sub);
            }
            case "drop": { JSONArray d = o.optJSONArray("names"); for (int i = 0; d != null && i < d.length(); i++) for (JSONObject f : l) if (names.get(f).equals(d.optString(i))) for (JSONObject x : known(sub, f.optString("want"))) if (away(x)) tryKeep(); return copies(new JSONObject().put("who", who).put("do", "list")); }
            case "list": break; default: throw new Exception("refused");
        }
        JSONArray a = new JSONArray(); long last = 0; List<Shelf> all = shelves.get(); String folder = all.isEmpty() ? "" : all.get(0).shown(sub);
        for (JSONObject f : l) { Shelf s = shelf(f.optString("shelf")); a.put(new JSONObject().put("name", names.get(f)).put("bytes", s == null ? 0 : Math.max(0, s.size(f.getString("at")))).put("day", f.optString("day"))); if (f.optLong("when") >= last) { last = f.optLong("when"); folder = f.optString("folder", folder); } }
        return new JSONObject().put("files", a).put("last", last == 0 ? JSONObject.NULL : last).put("folder", folder);
    }
    /** next: where the next piece begins; end: there is none (the same answer as in the Windows program). A piece never ends in the middle of a sign. */
    private static JSONObject piece(Shelf s, String at, long from, int bytes) throws Exception {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); long size = s.size(at); if (size < 0) throw new IOException("no size " + at);
        try (InputStream in = s.read(at)) { for (long k = Math.max(0, from); k > 0; ) { long j = in.skip(k); if (j <= 0) { if (in.read() < 0) break; j = 1; } k -= j; } byte[] b = new byte[65536]; for (int k; o.size() < bytes && (k = in.read(b, 0, Math.min(b.length, bytes - o.size()))) > 0; ) o.write(b, 0, k); }
        byte[] d = o.toByteArray(); int n = d.length; if (from + n < size) { int i = n - 1; while (i > 0 && n - i < 4 && (d[i] & 0xC0) == 0x80) i--; if (i >= 0) { int c = d[i] & 0xFF, need = c >= 0xF0 ? 4 : c >= 0xE0 ? 3 : c >= 0xC0 ? 2 : 1; if (n - i < need) n = i; } }
        return new JSONObject().put("text", new String(d, 0, n, StandardCharsets.UTF_8)).put("end", Math.max(0, from) + n >= size).put("next", Math.min(size, Math.max(0, from) + n));
    }
}
