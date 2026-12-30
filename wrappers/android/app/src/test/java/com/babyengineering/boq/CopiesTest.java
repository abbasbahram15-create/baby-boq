package com.babyengineering.boq;

import static org.junit.Assert.*;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.*;

public class CopiesTest {
    @Rule public TemporaryFolder tmp = new TemporaryFolder();
    File pub, own, state; Shelf a, b; Copies c; boolean away;

    /** A folder of this computer in place of the phone's; it can refuse, be full, be damaged, or be cut off. */
    static class Shelf extends FileShelf {
        boolean refuses, full, lies, noName, loses, mute, stays, killed; final List<String> dropped = new ArrayList<>(); int cutAt = -1; Shelf(String id, String shown, File dir) { super(id, shown, dir); }
        @Override public String begin(String sub, String name) throws IOException { if (refuses) throw new IOException("EACCES (Permission denied)"); return super.begin(sub, name); }
        @Override public OutputStream write(String at) throws IOException {
            return new FilterOutputStream(super.write(at)) {
                int n; @Override public void write(byte[] d, int o, int l) throws IOException { if (full || cutAt >= 0 && n + l > cutAt) throw new IOException("write failed", new IOException("ENOSPC (No space left on device)")); n += l; out.write(d, o, l); }
            };
        }
        @Override public String name(String at) throws IOException { if (mute) throw new IOException("open failed: EMFILE (Too many open files)"); return super.name(at); }
        @Override public long size(String at) { return mute ? -1 : super.size(at); }
        @Override public InputStream read(String at) throws IOException { if (mute) throw new IOException("open failed: EMFILE (Too many open files)"); return lies ? new ByteArrayInputStream("something else".getBytes()) : super.read(at); }
        @Override public String publish(String at, String sub, String name) throws IOException { if (noName) throw new IOException("no name"); String r = super.publish(at, sub, name); if (loses) assertTrue(new File(r).delete()); if (killed) throw new Killed(); return r; }
        @Override public void drop(String at) throws IOException { dropped.add(at); if (stays) throw new IOException("stays " + at); super.drop(at); }
    }
    static final class Killed extends Error { }
    @Before public void begin() throws Exception { pub = tmp.newFolder("pub"); own = tmp.newFolder("own"); state = new File(tmp.getRoot(), "copies.json"); a = new Shelf("pub", "Downloads", pub); b = new Shelf("own", "Program", own); fresh(); }
    void fresh() { c = new Copies(state, () -> away ? Arrays.asList(b) : Arrays.asList(a, b)); }
    static JSONObject o(Object... kv) throws Exception { JSONObject o = new JSONObject(); for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]); return o; }
    JSONObject one(String who, String name, String day, String text) throws Exception { return c.copy(o("who", who, "name", name, "day", day, "text", text, "first", true)); }
    JSONObject list(String who) throws Exception { return c.copies(o("who", who, "do", "list")); }
    static String names(JSONObject l) throws Exception { List<String> r = new ArrayList<>(); JSONArray f = l.getJSONArray("files"); for (int i = 0; i < f.length(); i++) r.add(f.getJSONObject(i).getString("name")); Collections.sort(r); return String.join("|", r); }
    static String text(File f) throws Exception { return new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8); }
    static List<String> all(File d) { List<String> r = new ArrayList<>(); File[] l = d.listFiles(); if (l != null) for (File f : l) if (f.isDirectory()) r.addAll(all(f)); else r.add(f.getName()); Collections.sort(r); return r; }
    JSONObject read(String who, String name, long from, int bytes) throws Exception { return c.copies(o("who", who, "do", "read", "name", name, "from", from, "bytes", bytes)); }
    File in(String who, String file) { return new File(pub, "B.A.B.Y BOQ/Copies/" + who + "/" + file); }

    @Test public void oneCall() throws Exception {
        JSONObject r = one("Bawar 3f9a2c", "Villa شیت.json", "2026-12-25", "{\"پڕۆژە\":1}\n\u2028\uD83C\uDFD7");
        assertEquals("Downloads/B.A.B.Y BOQ/Copies/Bawar 3f9a2c/2026-12-25 Villa شیت.json", r.getString("file")); assertEquals("{\"پڕۆژە\":1}\n\u2028\uD83C\uDFD7", text(in("Bawar 3f9a2c", "2026-12-25 Villa شیت.json")));
        JSONObject l = list("Bawar 3f9a2c"), f = l.getJSONArray("files").getJSONObject(0); assertEquals("2026-12-25 Villa شیت.json", f.getString("name")); assertEquals("2026-12-25", f.getString("day")); assertEquals(in("Bawar 3f9a2c", "2026-12-25 Villa شیت.json").length(), f.getLong("bytes"));
        assertTrue(l.getLong("last") > 0); assertEquals("Downloads/B.A.B.Y BOQ/Copies/Bawar 3f9a2c", l.getString("folder")); assertEquals("", names(list("Somebody else"))); assertTrue(list("Somebody else").isNull("last"));
    }
    @Test public void namesAndFolders() throws Exception {
        one("Azad \"پرۆژە\"/x", "a/b:c*?.json", "2026-12-25", "1"); assertEquals("2026-12-25 a_b_c__.json", names(list("Azad \"پرۆژە\"/x"))); assertTrue(in("Azad _پرۆژە__x", "2026-12-25 a_b_c__.json").exists());
        assertEquals("_", Copies.clean("..")); assertEquals("_", Copies.clean("  ")); assertEquals("_", Copies.clean(null)); assertEquals("a", Copies.clean(" .a. ")); assertEquals("a_b", Copies.clean("a\nb")); assertEquals(60, Copies.clean("x".repeat(90)).length()); assertEquals("x".repeat(59), Copies.clean("x".repeat(59) + "\uD83C\uDFD7"));
        assertEquals("2026-12-25 Villa.json", Copies.name("Villa", "2026-12-25")); assertEquals("2026-12-25 Villa.json", Copies.name("2026-12-25 Villa.json", "2026-12-25")); assertEquals("2026-12-25 2026-03-01 Villa.json", Copies.name("2026-03-01 Villa.json", "2026-12-25"));
        assertEquals("2026-12-25 Villa v1.2.json", Copies.name("Villa v1.2", "2026-12-25")); assertEquals("2026-12-25.babycopy", Copies.name("2026-12-25.babycopy", "2026-12-25")); assertEquals("2026-12-25 2026-12-251.json", Copies.name("2026-12-251", "2026-12-25")); assertEquals("Villa.json", Copies.name("Villa", ""));
        String x = "ب".repeat(200); assertTrue(Copies.name(x + "1", "2026-12-25").getBytes(StandardCharsets.UTF_8).length < 230); assertNotEquals(Copies.name(x + "1", "2026-12-25"), Copies.name(x + "2", "2026-12-25")); assertTrue(Copies.name(x, "2026-12-25").endsWith(".json"));
        JSONObject r = one("*", "2026-12-25.babycopy", "2026-12-25", "z"); assertEquals("Downloads/B.A.B.Y BOQ/All accounts/2026-12-25.babycopy", r.getString("file")); assertEquals("2026-12-25.babycopy", names(list("*")));
    }
    @Test public void theSameDayIsOneFileTheNextDayAnother() throws Exception {
        one("H", "V.json", "2026-12-25", "old"); one("H", "V.json", "2026-12-25", "new, longer"); assertEquals("2026-12-25 V.json", names(list("H"))); assertEquals("new, longer", text(in("H", "2026-12-25 V.json"))); assertEquals(1, all(pub).size());
        one("H", "V.json", "2026-12-26", "z"); assertEquals("2026-12-25 V.json|2026-12-26 V.json", names(list("H"))); one("H", "2026-12-25 V.json", "2026-12-27", "k"); assertEquals("2026-12-27", list("H").getJSONArray("files").getJSONObject(2).getString("day"));
    }
    @Test public void piecesInOrder() throws Exception {
        String s = "شیت\uD83C\uDFD7é"; assertEquals("{}", c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", s.substring(0, 4), "more", true, "first", true)).toString());            // cut in the middle of one sign
        assertEquals("", names(list("H"))); assertEquals("{}", c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", s.substring(4), "more", true)).toString()); assertTrue(c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "!")).has("file")); assertEquals(s + "!", text(in("H", "2026-12-25 V.json")));
    }
    @Test public void aPieceWithoutABeginningIsNoCopy() throws Exception {
        one("H", "V", "2026-12-25", "good"); assertEquals("other", c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "tail")).getString("error")); assertEquals("other", c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "tail", "more", true)).getString("error")); assertEquals("good", text(in("H", "2026-12-25 V.json")));
    }
    @Test public void aGivenUpHalfIsNotMixedIntoTheNext() throws Exception {
        one("H", "V", "2026-12-25", "good"); c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "HALF", "more", true, "first", true)); assertEquals("good", text(in("H", "2026-12-25 V.json")));
        one("H", "V", "2026-12-25", "second"); assertEquals("second", text(in("H", "2026-12-25 V.json"))); assertEquals(1, all(pub).size());
        c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "HALF", "more", true, "first", true)); c.forget(); assertEquals("other", c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "rest")).getString("error")); assertEquals("second", text(in("H", "2026-12-25 V.json"))); assertEquals(1, all(pub).size());
    }
    @Test public void twoCopiesAtTheSameTime() throws Exception {
        c.copy(o("who", "*", "name", "x.babycopy", "text", "1", "more", true, "first", true)); one("H", "V", "2026-12-25", "good"); assertTrue(c.copy(o("who", "*", "name", "x.babycopy", "text", "2")).has("file")); assertEquals("12", text(new File(pub, "B.A.B.Y BOQ/All accounts/x.babycopy"))); assertEquals("2026-12-25 V.json", names(list("H")));
    }
    @Test public void theProgramWasEndedInTheMiddle() throws Exception {
        one("H", "V", "2026-12-25", "good"); c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "HALF", "more", true, "first", true)); fresh(); assertEquals("2026-12-25 V.json", names(list("H"))); c.forget(); assertEquals(Collections.singletonList("2026-12-25 V.json"), all(pub)); assertEquals("good", text(in("H", "2026-12-25 V.json")));
    }
    @Test public void endedBetweenWrittenAndNamed() throws Exception {
        one("H", "V", "2026-12-25", "good"); a.noName = b.refuses = true; assertEquals("other", one("H", "V", "2026-12-25", "newer").getString("error")); a.noName = b.refuses = false;                                          // the whole new text lies there without its name
        fresh(); c.forget(); assertEquals("2026-12-25 V.json", names(list("H"))); assertEquals("newer", text(in("H", "2026-12-25 V.json"))); assertEquals(1, all(pub).size());
    }
    @Test public void refusedFolderThenTheOwnOne() throws Exception {
        one("H", "V", "2026-12-25", "old"); a.refuses = true; JSONObject r = one("H", "V", "2026-12-25", "newer, longer"); assertEquals("Program/B.A.B.Y BOQ/Copies/H/2026-12-25 V.json", r.getString("file")); JSONObject l = list("H"); assertEquals(1, l.getJSONArray("files").length()); assertEquals(13, l.getJSONArray("files").getJSONObject(0).getLong("bytes")); assertEquals("Program/B.A.B.Y BOQ/Copies/H", l.getString("folder"));
        assertEquals("newer, longer", c.copies(o("who", "H", "do", "read", "name", "2026-12-25 V.json", "from", 0, "bytes", 100)).getString("text")); b.refuses = true; r = one("H", "W", "2026-12-25", "x"); assertEquals("folder", r.getString("error")); assertTrue(r.getString("folder").contains("B.A.B.Y BOQ"));
    }
    @Test public void fullAndDamaged() throws Exception {
        one("H", "V", "2026-12-25", "good"); a.full = true; assertEquals("full", one("H", "V", "2026-12-25", "x").getString("error")); a.full = false; a.cutAt = 5; assertEquals("full", one("H", "V", "2026-12-25", "123456").getString("error")); a.cutAt = -1;
        a.lies = true; assertEquals("other", one("H", "V", "2026-12-25", "x").getString("error")); a.lies = false; assertEquals("good", text(in("H", "2026-12-25 V.json"))); assertEquals(1, all(pub).size()); assertEquals("2026-12-25 V.json", names(list("H")));
        assertTrue(Copies.full(new IOException("x", new IOException("write failed: ENOSPC (No space left on device)")))); assertTrue("the phone's own list of files", Copies.full(new IOException("not taken", new RuntimeException("database or disk is full (code 13 SQLITE_FULL)")))); assertFalse(Copies.full(new IOException("EACCES"))); assertFalse(Copies.full(null));
    }
    @Test public void aStrangeFileUnderTheNameStays() throws Exception {
        File f = in("H", "2026-12-25 V.json"); f.getParentFile().mkdirs(); Files.write(f.toPath(), "of an earlier installation".getBytes()); one("H", "V", "2026-12-25", "mine"); assertEquals("of an earlier installation", text(f)); assertEquals("2026-12-25 V (1).json", names(list("H")));
        one("H", "V", "2026-12-25", "mine again"); assertEquals("2026-12-25 V (1).json", names(list("H"))); assertEquals(2, all(pub).size()); assertEquals("mine again", c.copies(o("who", "H", "do", "read", "name", "2026-12-25 V (1).json", "from", 0, "bytes", 99)).getString("text")); assertEquals("Bill (1).xls", Copies.numbered("Bill.xls", 1)); assertEquals("Bill (2)", Copies.numbered("Bill", 2));
    }
    @Test public void whatHeDeletedHimselfIsGone() throws Exception { one("H", "V", "2026-12-25", "1"); assertTrue(in("H", "2026-12-25 V.json").delete()); assertEquals("", names(list("H"))); one("H", "V", "2026-12-25", "2"); assertEquals("2026-12-25 V.json", names(list("H"))); }
    @Test public void dropOnlyHis() throws Exception {
        one("H", "V", "2026-12-25", "1"); one("H", "W", "2026-12-25", "1"); one("K", "V", "2026-12-25", "1"); JSONObject r = c.copies(o("who", "H", "do", "drop", "names", new JSONArray(Arrays.asList("2026-12-25 V.json", "../K/2026-12-25 V.json", "nothing")))); assertEquals("2026-12-25 W.json", names(r)); assertEquals("2026-12-25 V.json", names(list("K")));
    }
    @Test public void readInPieces() throws Exception {
        String s = "abc شیت \uD83C\uDFD7 ژ".repeat(50); one("H", "V", "2026-12-25", s); long size = in("H", "2026-12-25 V.json").length(); StringBuilder t = new StringBuilder(); long from = 0; int n = 0;
        while (from < size) { JSONObject r = c.copies(o("who", "H", "do", "read", "name", "2026-12-25 V.json", "from", from, "bytes", 7)); t.append(r.getString("text")); assertTrue(r.getLong("next") > from); from = r.getLong("next"); assertEquals(from == size, r.getBoolean("end")); n++; } assertEquals(s, t.toString()); assertEquals(size, from); assertTrue(n > 10);
        assertEquals("", c.copies(o("who", "H", "do", "read", "name", "2026-12-25 V.json", "from", size, "bytes", 7)).getString("text")); assertEquals("other", c.copies(o("who", "K", "do", "read", "name", "2026-12-25 V.json", "from", 0, "bytes", 7)).getString("error")); try { c.copies(o("who", "H", "do", "burn")); fail(); } catch (Exception e) { /* refused */ }
    }
    @Test public void aDamagedMemoryIsNoEnd() throws Exception { one("H", "V", "2026-12-25", "1"); Files.write(state.toPath(), "{half".getBytes()); fresh(); assertEquals("", names(list("H"))); one("H", "V", "2026-12-25", "2"); assertEquals("2026-12-25 V (1).json", names(list("H"))); }
    @Test public void randomLives() throws Exception {
        Random r = new Random(7); Map<String, String> want = new HashMap<>(), half = new HashMap<>();
        for (int i = 0; i < 3000; i++) {
            String n = "P" + r.nextInt(3); JSONObject o = o("who", "H", "name", n, "day", "2026-12-25"); int k = r.nextInt(10);
            if (k == 0) { c.forget(); half.clear(); continue; } if (k == 1) { fresh(); c.forget(); half.clear(); continue; } if (k == 2) { a.full = !a.full; continue; }
            boolean first = r.nextInt(3) == 0, more = r.nextBoolean(); String t = Integer.toString(r.nextInt(100000), 36); if (first) o.put("first", true); if (more) o.put("more", true); String before = first ? "" : half.get(n);
            JSONObject a1 = c.copy(o.put("text", t)); if (a1.has("error")) { half.remove(n); continue; } assertNotNull("taken without a beginning", before); if (more) half.put(n, before + t); else { half.remove(n); want.put(n, before + t); }
        }
        for (Map.Entry<String, String> e : want.entrySet()) assertEquals(e.getValue(), c.copies(o("who", "H", "do", "read", "name", "2026-12-25 " + e.getKey() + ".json", "from", 0, "bytes", 9999)).getString("text")); c.forget(); assertEquals(want.size(), all(pub).size());
    }
    /** Android keeps the name of a file that somebody deleted, and refuses it later: what is gone must be dropped there too. */
    @Test public void aFileDeletedByHandIsForgottenByThePhoneToo() throws Exception {
        one("H", "V", "2026-12-25", "good"); File f = in("H", "2026-12-25 V.json"); assertTrue(f.delete()); a.dropped.clear(); assertEquals("", names(list("H"))); assertEquals(Arrays.asList(f.getPath()), a.dropped);
        assertEquals("Downloads/B.A.B.Y BOQ/Copies/H/2026-12-25 V.json", one("H", "V", "2026-12-25", "again").getString("file"));
    }
    /** Seen on a phone with Android 14: the answer was ".../null" and the copy was not in the list. */
    @Test public void aCopyThatGetsLostAtTheLastMomentIsNoCopy() throws Exception {
        a.loses = true; JSONObject r = one("H", "V", "2026-12-25", "good"); assertEquals("other", r.optString("error")); assertFalse(r.has("file")); assertEquals("", names(list("H"))); a.loses = false; assertEquals("Downloads/B.A.B.Y BOQ/Copies/H/2026-12-25 V.json", one("H", "V", "2026-12-25", "again").getString("file"));
        assertEquals("again", text(in("H", "2026-12-25 V.json"))); fresh(); c.forget(); assertEquals("2026-12-25 V.json", names(list("H"))); assertEquals(0, new JSONObject(text(state)).getJSONArray("halves").length());
    }

    // ---------- an older file that is locked, cannot be opened, or lies in a folder that is away ----------
    @Test public void whatOnlyCannotBeOpenedNowStays() throws Exception {
        one("H", "V", "2026-12-25", "good"); a.mute = true; a.dropped.clear(); JSONObject l = list("H"); assertEquals("2026-12-25 V.json", names(l)); assertFalse(l.isNull("last")); assertEquals("Downloads/B.A.B.Y BOQ/Copies/H", l.getString("folder")); assertEquals(0, l.getJSONArray("files").getJSONObject(0).getLong("bytes"));
        assertEquals("other", read("H", "2026-12-25 V.json", 0, 99).getString("error")); assertEquals(Collections.emptyList(), a.dropped); a.mute = false; assertEquals("good", read("H", "2026-12-25 V.json", 0, 99).getString("text")); fresh(); assertEquals("2026-12-25 V.json", names(list("H")));
    }
    @Test public void theStorageIsAwayForAMoment() throws Exception {
        one("H", "V", "2026-12-25", "good"); File p = new File(tmp.getRoot(), "taken out"); assertTrue(pub.renameTo(p)); assertEquals("2026-12-25 V.json", names(list("H"))); c.forget(); assertTrue(p.renameTo(pub)); fresh(); assertEquals("good", read("H", "2026-12-25 V.json", 0, 99).getString("text")); assertEquals(1, all(pub).size());
        assertTrue(pub.renameTo(p)); JSONObject r = c.copies(o("who", "H", "do", "drop", "names", new JSONArray(Arrays.asList("2026-12-25 V.json")))); assertEquals("it could not be deleted, and that is said", "2026-12-25 V.json", names(r)); assertTrue(p.renameTo(pub)); assertEquals("", names(c.copies(o("who", "H", "do", "drop", "names", new JSONArray(Arrays.asList("2026-12-25 V.json")))))); assertEquals(0, all(pub).size());
    }
    @Test public void anOlderOneThatCannotBeDeletedGoesLater() throws Exception {
        one("H", "V", "2026-12-25", "morning"); a.stays = true; JSONObject r = one("H", "V", "2026-12-25", "evening"); assertEquals("Downloads/B.A.B.Y BOQ/Copies/H/2026-12-25 V (1).json", r.getString("file")); fresh();
        for (int i = 0; i < 2; i++) { assertEquals("never both beside each other", "2026-12-25 V (1).json", names(list("H"))); assertEquals("evening", read("H", "2026-12-25 V (1).json", 0, 99).getString("text")); assertEquals(2, all(pub).size()); }
        a.stays = false; assertEquals("2026-12-25 V (1).json", names(list("H"))); assertEquals("the older one is gone now", 1, all(pub).size()); assertEquals("Downloads/B.A.B.Y BOQ/Copies/H/2026-12-25 V.json", one("H", "V", "2026-12-25", "night").getString("file")); assertEquals(1, all(pub).size()); assertEquals("night", text(in("H", "2026-12-25 V.json")));
    }
    /** Android 9: he took back his yes for the folder Downloads. */
    @Test public void theOlderOneLiesInAFolderThatIsAway() throws Exception {
        one("H", "V", "2026-12-25", "morning"); away = true; JSONObject r = one("H", "V", "2026-12-25", "evening"); assertTrue(r.getBoolean("own")); assertEquals("Program/B.A.B.Y BOQ/Copies/H", r.getString("folder")); JSONObject l = list("H"); assertEquals(1, l.getJSONArray("files").length()); assertEquals("Program/B.A.B.Y BOQ/Copies/H", l.getString("folder")); assertEquals("evening", read("H", "2026-12-25 V.json", 0, 99).getString("text"));
        away = false; assertEquals(1, list("H").getJSONArray("files").length()); assertEquals(0, all(pub).size()); assertEquals("evening", read("H", "2026-12-25 V.json", 0, 99).getString("text")); r = one("H", "V", "2026-12-25", "night"); assertFalse(r.has("own")); assertEquals(0, all(own).size()); assertEquals("night", text(in("H", "2026-12-25 V.json")));
        away = true; l = c.copies(o("who", "H", "do", "drop", "names", new JSONArray(Arrays.asList("2026-12-25 V.json")))); assertEquals("it is still there, and that is said", "2026-12-25 V.json", names(l)); assertEquals("Downloads/B.A.B.Y BOQ/Copies/H", l.getString("folder"));
    }
    @Test public void aFolderThatTakesTheTextButGivesNoName() throws Exception {
        String s = "\u06a4\u06cc\u0644\u0627 \uD83D\uDE00".repeat(30000); one("H", "V", "2026-12-25", "old"); a.noName = true; JSONObject r = one("H", "V", "2026-12-25", s); assertTrue(r.getBoolean("own")); assertEquals("Program/B.A.B.Y BOQ/Copies/H/2026-12-25 V.json", r.getString("file")); assertEquals(s, text(new File(own, "B.A.B.Y BOQ/Copies/H/2026-12-25 V.json")));
        assertEquals("nothing half is left", 0, all(pub).size()); fresh(); c.forget(); assertEquals("2026-12-25 V.json", names(list("H"))); assertEquals(1, all(own).size()); assertEquals(0, new JSONObject(text(state)).getJSONArray("halves").length());
        b.lies = true; assertEquals("other", one("H", "V", "2026-12-25", "newer").getString("error")); b.lies = a.noName = false; fresh(); c.forget(); assertEquals("the text waits and gets its name later", "newer", text(in("H", "2026-12-25 V.json"))); assertEquals(1, list("H").getJSONArray("files").length()); assertEquals(0, all(own).size());
    }
    @Test public void anOlderTextNeverTakesThePlaceOfANewerOne() throws Exception {
        a.noName = b.refuses = true; assertEquals("other", one("H", "V", "2026-12-25", "ten o'clock").getString("error")); assertEquals("{}", c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "eleven ", "more", true, "first", true)).toString()); a.noName = false;
        assertTrue(c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "o'clock")).has("file")); c.forget(); fresh(); c.forget(); assertEquals("eleven o'clock", text(in("H", "2026-12-25 V.json"))); assertEquals(1, all(pub).size()); assertEquals(0, new JSONObject(text(state)).getJSONArray("halves").length());
    }
    @Test public void endedBetweenNamedAndNoted() throws Exception {
        a.killed = true; try { one("H", "V", "2026-12-25", "good"); fail(); } catch (Killed e) { /* the battery is empty */ } a.killed = false; fresh(); c.forget(); assertEquals("good", text(in("H", "2026-12-25 V.json"))); assertEquals("nothing is tried for ever", 0, new JSONObject(text(state)).getJSONArray("halves").length()); assertTrue(one("H", "V", "2026-12-25", "next").has("file")); assertEquals(1, list("H").getJSONArray("files").length());
    }
    @Test public void aMemoryThatCannotBeReadNowIsNotWrittenOver() throws Exception {
        one("H", "V", "2026-12-25", "good"); File k = new File(tmp.getRoot(), "kept"); assertTrue(state.renameTo(k)); assertTrue(state.mkdir()); fresh(); c.forget(); assertEquals("other", one("H", "W", "2026-12-25", "x").getString("error")); assertTrue(state.delete()); assertTrue(k.renameTo(state)); assertEquals("2026-12-25 V.json", names(list("H"))); assertTrue(one("H", "W", "2026-12-25", "x").has("file"));
    }
    // ---------- reading while a copy is written ----------
    @Test public void aCopyWrittenAnewWhileItIsReadIsNeverTwoInOne() throws Exception {
        one("H", "V", "2026-12-25", "{\"a\":11111,\"b\":11111}"); String n = "2026-12-25 V.json"; JSONObject r = read("H", n, 0, 6); assertFalse(r.getBoolean("end")); assertEquals("{}", c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "{\"a\":22222,", "more", true, "first", true)).toString()); assertEquals("still the older one", "1111", read("H", n, r.getLong("next"), 4).getString("text"));
        assertTrue(c.copy(o("who", "H", "name", "V", "day", "2026-12-25", "text", "\"b\":22222}")).has("file")); assertEquals("other", read("H", n, r.getLong("next"), 99).getString("error")); assertEquals("{\"a\":22222,\"b\":22222}", read("H", n, 0, 99).getString("text")); assertEquals(",\"b\":22222}", read("H", n, 10, 99).getString("text"));
        read("H", n, 0, 4); assertTrue(in("H", n).delete()); assertEquals("other", read("H", n, 4, 99).getString("error"));
    }
    /** Any order of copies, refusals, locks, folders that are away, restarts: what was said to be there is there, never an older text, and at the end no file too many. */
    @Test public void randomLivesWithFaults() throws Exception {
        for (int seed = 1; seed <= 40; seed++) {
            begin(seed); Random r = new Random(seed); Map<String, List<String>> may = new TreeMap<>();                                               // the first is the last one that was said to be there, then newer ones that were refused
            for (int i = 0; i < 150; i++) {
                String n = "P" + r.nextInt(2), t = seed + "-" + i; int k = r.nextInt(14);
                switch (k) { case 0: a.noName = !a.noName; continue; case 1: a.stays = !a.stays; continue; case 2: a.mute = !a.mute; continue; case 3: away = !away; continue; case 4: b.refuses = !b.refuses; continue; case 5: a.full = !a.full; continue; case 6: b.stays = !b.stays; continue; case 7: fresh(); c.forget(); continue; case 8: c.forget(); continue; case 9: a.lies = !a.lies; continue; case 10: list("H"); continue; default: }
                JSONObject x = one("H", n, "2026-12-25", t); List<String> l = may.computeIfAbsent(n, q -> new ArrayList<>()); if (x.has("file")) { l.clear(); JSONObject f = list("H"); assertTrue(seed + " " + i + " " + f, names(f).contains(x.getString("file").replaceAll(".*/", ""))); } l.add(t);
            }
            a.noName = a.stays = a.mute = a.full = a.lies = away = b.refuses = b.stays = false; fresh(); c.forget(); JSONArray f = list("H").getJSONArray("files"); int m = 0;
            for (int i = 0; i < f.length(); i++) { String name = f.getJSONObject(i).getString("name"), t = read("H", name, 0, 99).getString("text"); assertTrue("seed " + seed + ": " + name + " = " + t + ", possible " + may, may.get(name.substring(11, 13)).contains(t)); m++; }
            assertEquals("seed " + seed + " " + all(pub) + all(own), m, all(pub).size() + all(own).size());
        }
    }
    void begin(int seed) throws Exception { File d = tmp.newFolder("life" + seed); pub = new File(d, "pub"); own = new File(d, "own"); assertTrue(pub.mkdir() && own.mkdir()); state = new File(d, "copies.json"); a = new Shelf("pub", "Downloads", pub); b = new Shelf("own", "Program", own); fresh(); }
}
