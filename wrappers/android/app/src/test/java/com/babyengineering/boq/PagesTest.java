package com.babyengineering.boq;

import static org.junit.Assert.*;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.*;
import java.security.spec.ECGenParameterSpec;
import java.util.*;
import java.util.concurrent.*;
import java.util.zip.GZIPOutputStream;

/** The rules for newer pages: the same damaged downloads and broken pages as in the Windows program. */
public class PagesTest {
    @Rule public TemporaryFolder tmp = new TemporaryFolder();
    static final KeyPair FIRST = pair(), SPARE = pair(), STRANGE = pair();
    File dir; Pages p; int own = 1, loads; Srv net;

    static KeyPair pair() { try { KeyPairGenerator g = KeyPairGenerator.getInstance("EC"); g.initialize(new ECGenParameterSpec("secp256r1")); return g.generateKeyPair(); } catch (Exception e) { throw new RuntimeException(e); } }
    static String pem(KeyPair k) { return "-----BEGIN PUBLIC KEY-----\n" + Base64.getMimeEncoder(64, new byte[]{'\n'}).encodeToString(k.getPublic().getEncoded()) + "\n-----END PUBLIC KEY-----\n"; }
    static byte[] gz(byte[] d) { try { ByteArrayOutputStream o = new ByteArrayOutputStream(); try (GZIPOutputStream g = new GZIPOutputStream(o)) { g.write(d); } return o.toByteArray(); } catch (IOException e) { throw new RuntimeException(e); } }
    static String sha(byte[] d) throws Exception { StringBuilder s = new StringBuilder(); for (byte b : MessageDigest.getInstance("SHA-256").digest(d)) s.append(String.format("%02x", b)); return s.toString(); }
    static JSONObject sign(String m, KeyPair k) throws Exception { Signature s = Signature.getInstance("SHA256withECDSA"); s.initSign(k.getPrivate()); s.update(m.getBytes(StandardCharsets.UTF_8)); return new JSONObject().put("m", m).put("s", Base64.getEncoder().encodeToString(s.sign())); }
    static byte[] page(int n) { return ("<!doctype html><p>page " + n + " پڕۆژە").getBytes(StandardCharsets.UTF_8); }
    static JSONObject m(int n, byte[] packed) throws Exception { return new JSONObject().put("app", "boq").put("n", n).put("name", "1.0." + (n - 1)).put("file", "boq-" + n + "-0a1b2c3d.bin").put("bytes", packed.length).put("sha256", sha(packed)).put("bridge", 1).put("back", false).put("form", 1); }

    /** The server: one note, files by name; it can be away. */
    static class Srv implements Pages.Source {
        JSONObject note; final Map<String, byte[]> files = new HashMap<>(); boolean away, fileAway; int asked, fetched; CountDownLatch hold;
        @Override public JSONObject note() throws Exception { asked++; if (hold != null) hold.await(); if (away) throw new IOException("no line"); return note; }
        @Override public byte[] file(String name, int most) throws Exception { fetched++; byte[] d = files.get(name); if (away || fileAway || d == null) throw new IOException("no file"); return d; }
        JSONObject put(int n, KeyPair k) throws Exception { byte[] g = gz(page(n)); files.put("boq-" + n + "-0a1b2c3d.bin", g); return note = sign(m(n, g).toString(), k); }
    }
    @Before public void begin() throws Exception { dir = new File(tmp.getRoot(), "pages"); net = new Srv(); fresh(); }
    void fresh() { p = new Pages(dir, own, "1.0.0", () -> { loads++; return page(own); }, pem(FIRST), pem(SPARE), 1, 45_000); }
    String look() throws Exception { return look(null); }
    String look(JSONObject note) throws Exception { JSONObject o = p.look(note, net); return o.getString("state") + (o.has("n") ? " " + o.getInt("n") : ""); }
    String again() throws Exception { JSONObject o = p.again(null, net); return o.getString("state") + (o.has("n") ? " " + o.getInt("n") : ""); }
    /** A start as the window makes it: the page is chosen, stands in front, and says "started" (or not). */
    int start(boolean says) { Pages.Page x = p.pick(); if (p.unproven()) p.here(); if (says) p.started(); return shown(x); }
    static int shown(Pages.Page x) { String t = new String(x.data, StandardCharsets.UTF_8); int n = Integer.parseInt(t.replaceAll("(?s).*page ([0-9]+) .*", "$1")); assertEquals(n, x.n); return n; }
    int restart(boolean says) { fresh(); return start(says); }

    @Test public void aNewerPageWaitsAndIsShownAtTheNextStart() throws Exception {
        assertEquals(1, start(true)); assertTrue(p.now().own); assertFalse(p.unproven()); assertEquals("same", look()); net.put(2, FIRST); JSONObject o = p.look(null, net); assertEquals("ready", o.getString("state")); assertEquals(2, o.getInt("n")); assertEquals("1.0.1", o.getString("name"));
        assertEquals(1, p.now().n); assertEquals("ready 2", look()); assertEquals(1, net.fetched); assertEquals(2, start(false)); assertTrue(p.unproven()); assertFalse(p.now().own); p.started(); assertFalse(p.unproven()); assertEquals("same 2", look()); assertEquals(2, restart(true)); net.away = true; assertEquals("net", look()); assertEquals(1, net.fetched);
    }
    @Test public void olderOnesOfferedAgainDoNothing() throws Exception {
        start(true); JSONObject two = net.put(2, FIRST), three = net.put(3, FIRST); assertEquals("ready 3", look()); assertEquals("ready 3", look(two)); assertEquals(3, start(true)); assertEquals("same 2", look(two)); net.note = two; assertEquals("same 2", look()); assertEquals(3, restart(true)); assertEquals("same 3", look(three));
        own = 5; assertEquals(5, restart(true)); assertEquals("same 3", look(three)); assertEquals(0, new File(dir, "3.gz").length()); net.put(5, FIRST); assertEquals("same 5", look()); net.put(6, FIRST); assertEquals("ready 6", look());
    }
    @Test public void theNoteOfTheOwnerComesFirst() throws Exception { start(true); JSONObject seven = net.put(7, FIRST); net.put(3, FIRST); assertEquals("ready 7", look(seven)); assertEquals("ready 7", look()); assertEquals(7, start(true)); assertEquals("same 3", look()); assertEquals("wrong", look(new JSONObject().put("m", "x"))); assertEquals("wrong", look(new JSONObject())); }

    @Test public void damagedDownloads() throws Exception {
        start(true); byte[] g = gz(page(2)); String f = "boq-2-0a1b2c3d.bin"; JSONObject good = sign(m(2, g).toString(), FIRST); LinkedHashMap<String, Object[]> bad = new LinkedHashMap<>();
        byte[] flip = g.clone(); flip[g.length / 2] ^= 1; byte[] junk = new byte[g.length]; new Random(1).nextBytes(junk); String s = good.getString("s"), msg = good.getString("m");
        bad.put("half", new Object[]{good, Arrays.copyOf(g, g.length / 2)}); bad.put("one byte short", new Object[]{good, Arrays.copyOf(g, g.length - 1)}); bad.put("one byte more", new Object[]{good, Arrays.copyOf(g, g.length + 1)}); bad.put("one bit", new Object[]{good, flip}); bad.put("empty", new Object[]{good, new byte[0]}); bad.put("junk", new Object[]{good, junk});
        bad.put("a web page of the hotel", new Object[]{good, "<html>Please sign in".getBytes()}); bad.put("not packed", new Object[]{sign(m(2, page(2)).toString(), FIRST), page(2)}); bad.put("packed badly", new Object[]{sign(m(2, Arrays.copyOf(g, g.length - 6)).toString(), FIRST), Arrays.copyOf(g, g.length - 6)});
        bad.put("strange key", new Object[]{sign(msg, STRANGE), g}); bad.put("changed text", new Object[]{new JSONObject().put("m", msg.replace("1.0.1", "9.9.9")).put("s", s), g}); bad.put("no signature", new Object[]{new JSONObject().put("m", msg), g}); bad.put("signature no base64", new Object[]{new JSONObject().put("m", msg).put("s", "%%%"), g}); bad.put("empty signature", new Object[]{new JSONObject().put("m", msg).put("s", ""), g}); bad.put("m no json", new Object[]{sign("hello", FIRST), g});
        bad.put("other program", new Object[]{sign(m(2, g).put("app", "full").toString(), FIRST), g}); bad.put("n a text", new Object[]{sign(m(2, g).put("n", "2").toString(), FIRST), g}); bad.put("n zero", new Object[]{sign(m(2, g).put("n", 0).toString(), FIRST), g}); bad.put("n half", new Object[]{sign(m(2, g).put("n", 2.5).toString(), FIRST), g}); bad.put("n too large", new Object[]{sign(m(2, g).put("n", 3e9).toString(), FIRST), g});
        bad.put("file name leads away", new Object[]{sign(m(2, g).put("file", "../../secret").toString(), FIRST), g}); bad.put("no sum", new Object[]{sign(m(2, g).put("sha256", "").toString(), FIRST), g}); bad.put("too large", new Object[]{sign(m(2, g).put("bytes", 8 * 1024 * 1024 + 1).toString(), FIRST), g}); bad.put("negative size", new Object[]{sign(m(2, g).put("bytes", -1).toString(), FIRST), g});
        for (Map.Entry<String, Object[]> b : bad.entrySet()) {
            net.note = (JSONObject) b.getValue()[0]; net.files.put(f, (byte[]) b.getValue()[1]); assertTrue(b.getKey(), look().startsWith("wrong")); assertEquals(b.getKey(), 1, start(true)); assertEquals(b.getKey(), 1, restart(true));
        }
        net.note = good; net.files.put(f, g); assertEquals("ready 2", look()); assertEquals(2, start(true));                            // and the good one is still taken afterwards
    }
    @Test public void aBombIsNotUnpacked() throws Exception { start(true); byte[] g = gz(new byte[41 << 20]); net.files.put("boq-2-0a1b2c3d.bin", g); net.note = sign(m(2, g).toString(), FIRST); assertEquals("wrong 2", look()); assertEquals(1, start(true)); }
    @Test public void theLineBreaks() throws Exception { start(true); net.put(2, FIRST); net.fileAway = true; assertEquals("net 2", look()); assertEquals(1, start(true)); net.fileAway = false; assertEquals("ready 2", look()); net.away = true; assertEquals("ready 2", look()); }
    @Test public void needsANewerProgram() throws Exception { start(true); byte[] g = gz(page(2)); net.files.put("boq-2-0a1b2c3d.bin", g); net.note = sign(m(2, g).put("bridge", 2).toString(), FIRST); assertEquals("program 2", look()); assertEquals(0, net.fetched); }

    @Test public void twoFailuresAndTheLastGoodPageComesBack() throws Exception {
        start(true); net.put(2, FIRST); look(); start(true); net.put(3, FIRST); look(); assertEquals(3, start(false)); p.failed(); assertEquals(3, start(false)); p.failed(); assertEquals(2, start(true)); assertEquals("bad 3", look()); assertEquals(2, restart(true)); assertEquals("bad 3", look()); net.away = true; assertEquals("net", look());
        net.away = false; net.put(4, FIRST); assertEquals("ready 4", look()); assertEquals(4, start(true));
    }
    @Test public void aBadFirstOneEndsAtThePageInTheProgram() throws Exception { start(true); net.put(2, FIRST); look(); start(false); p.failed(); start(false); p.failed(); assertEquals(1, start(true)); assertTrue(p.now().own); p.failed(); assertEquals(1, start(true)); assertFalse(p.giveUp()); }
    @Test public void tryAgain() throws Exception {
        start(true); net.put(2, FIRST); look(); start(false); p.failed(); start(false); p.failed(); assertEquals(1, start(true)); assertEquals("bad 2", look()); assertEquals("ready 2", again()); assertEquals(2, start(false)); p.failed(); assertEquals(2, start(true)); assertEquals("same 2", look());
        net.put(3, FIRST); look(); start(false); p.failed(); start(false); p.failed(); start(true); restart(true); net.away = true; assertEquals("ready 3", again()); assertEquals(3, start(true));                           // the file is still there, no line needed
    }
    @Test public void againOnAnOldBadOneDoesNotReplaceTheWaitingNewer() throws Exception {
        start(true); net.put(2, FIRST); look(); start(false); p.failed(); start(false); p.failed(); start(true); net.put(3, FIRST); assertEquals("ready 3", look()); JSONObject two = net.put(2, FIRST); assertEquals("ready 3", look(two)); assertEquals("ready 3", look()); assertEquals("ready 3", again()); assertEquals(3, start(true)); assertEquals("bad 2", look(two)); assertEquals("bad 2", again()); assertEquals(3, start(true));
    }
    @Test public void startsHeEndsDoNotCountButTheTimeDoes() throws Exception {
        start(true); net.put(2, FIRST); look(); for (int i = 0; i < 9; i++) { assertEquals(2, restart(false)); p.left(1000); } assertEquals(1000, p.had()); assertEquals(2, restart(false)); p.left(30_000); restart(false); assertEquals(30_000, p.had()); p.failed(); assertEquals(0, p.had()); assertEquals(2, restart(false)); p.failed(); assertEquals(1, restart(true));
    }
    @Test public void aPowerCut() throws Exception {
        start(true); net.put(2, FIRST); look(); fresh(); p.pick(); fresh(); p.pick(); fresh(); p.pick(); for (int i = 0; i < 6; i++) assertEquals(2, restart2());                     // only picked: does not count
        for (int i = 0; i < 4; i++) assertEquals("cut " + i, 2, restart(false)); assertEquals("four starts that ended without a word", 1, restart(true)); assertEquals("bad 2", look());
        net.put(3, FIRST); look(); restart(false); p.stands(30_000); restart(false); p.stands(30_000); assertEquals("stood long, ended without a word: counts whole", 1, restart(true));
        net.put(4, FIRST); look(); restart(false); assertEquals(4, restart(true)); for (int i = 0; i < 9; i++) assertEquals(4, restart(false));                                          // proven: nothing counts any more
    }
    int restart2() { fresh(); return shown(p.pick()); }
    @Test public void restartPressedOften() throws Exception { start(true); net.put(2, FIRST); look(); for (int i = 0; i < 12; i++) assertEquals(2, start(false)); p.started(); assertEquals(2, restart(true)); assertEquals("same 2", look()); }
    @Test public void aGoodPageThatKeepsDyingIsLeft() throws Exception { start(true); net.put(2, FIRST); look(); start(true); net.put(3, FIRST); look(); start(true); assertTrue(p.giveUp()); assertEquals(2, start(true)); assertTrue(p.giveUp()); assertEquals(1, start(true)); assertFalse(p.giveUp()); assertEquals("bad 3", look()); }
    @Test public void aNewerOneArrivesWhileTheOtherStillStarts() throws Exception { start(true); net.put(2, FIRST); look(); start(false); net.put(3, FIRST); assertEquals("ready 3", look()); p.failed(); assertEquals(3, start(true)); assertEquals(3, restart(true)); net.put(4, FIRST); look(); start(false); net.put(5, FIRST); look(); p.started(); assertEquals("ready 5", look()); assertEquals(5, start(false)); p.failed(); start(false); p.failed(); assertEquals(4, start(true)); }

    @Test public void filesDamagedOnTheDisk() throws Exception {
        start(true); net.put(2, FIRST); look(); start(true); net.put(3, FIRST); look(); start(true); byte[] g = Files.readAllBytes(new File(dir, "3.gz").toPath()); g[g.length / 2] ^= 1; Files.write(new File(dir, "3.gz").toPath(), g);
        assertEquals(2, restart(true)); assertEquals("ready 3", look()); assertEquals(3, start(true)); assertTrue(new File(dir, "3.json").delete()); assertEquals(2, restart(true)); Files.write(new File(dir, "2.gz").toPath(), new byte[0]); assertEquals(1, restart(true)); assertEquals("ready 3", look()); assertEquals(3, start(true));
        for (String bad : new String[]{"", "{", "[]", "null", "{\"next\":\"x\",\"bad\":7}", "\0\0\0\0", "{\"next\":99,\"good\":98,\"bad\":[1]}"}) { Files.write(new File(dir, "state.json").toPath(), bad.getBytes()); int n = restart(true); assertTrue(bad + " " + n, n == 3 || n == 1); { String l = look(); assertTrue(bad + " then " + l, l.matches("(same|ready) 3")); } assertEquals(3, start(true)); }
        assertTrue(new File(dir, "state.json").delete()); assertEquals("the page he had is found again", 3, restart(true)); for (File f : dir.listFiles()) assertTrue(f.delete()); assertEquals(1, restart(true)); for (File f : dir.listFiles()) assertTrue(f.delete()); assertTrue(dir.delete()); assertEquals(1, restart(true)); assertEquals("ready 3", look());
    }
    @Test public void theDiskRefuses() throws Exception { dir = new File(tmp.newFile("notAFolder"), "pages"); assertEquals(1, restart(true)); net.put(2, FIRST); assertEquals("net 2", look()); assertEquals(1, start(true)); assertEquals(1, restart(true)); }
    /** The disk refuses the notes, and only them: a page that takes the whole program down would be shown for ever, because nobody could count its failures. */
    void full(boolean on) throws Exception { File t = new File(dir, "state.json.tmp"), x = new File(t, "x"); if (on) { dir.mkdirs(); assertTrue(t.mkdir()); assertTrue(x.createNewFile()); } else { assertTrue(x.delete()); assertTrue(t.delete()); } }
    @Test public void aNewPageThatCannotBeNotedWaitsAndIsNotLost() throws Exception {
        start(true); net.put(2, FIRST); look(); start(true); net.put(3, FIRST); assertEquals("ready 3", look()); full(true); for (int i = 0; i < 3; i++) { assertEquals("the good one stays", 2, restart(true)); assertFalse(p.unproven()); assertEquals("ready 3", look()); }
        full(false); assertEquals("ready 3", look()); assertEquals(3, restart(true)); assertEquals("same 3", look()); assertEquals(3, restart(true)); assertEquals("one file was enough", 2, net.fetched);
    }
    @Test public void theSameWithNothingButThePageInTheProgram() throws Exception {
        start(true); net.put(2, FIRST); look(); full(true); assertEquals(1, restart(true)); assertTrue(p.now().own); assertFalse(p.unproven()); assertEquals("ready 2", look()); full(false); assertEquals(2, start(true)); assertEquals(2, restart(true));
    }
    @Test public void aDownloadThatCannotBeNotedIsFetchedAgain() throws Exception {
        start(true); net.put(2, FIRST); look(); start(true); net.put(3, FIRST); full(true); assertEquals("net 3", look()); assertEquals("[2.gz, 2.json, state.json, state.json.tmp]", new TreeSet<>(Arrays.asList(dir.list())).toString()); assertEquals(2, start(true)); full(false); assertEquals("ready 3", look()); assertEquals(3, start(true)); assertEquals(3, restart(true));
    }
    @Test public void onlyWhatIsNeededStays() throws Exception { start(true); for (int n = 2; n < 8; n++) { net.put(n, FIRST); look(); start(true); } Set<String> s = new TreeSet<>(Arrays.asList(dir.list())); assertEquals("[6.gz, 6.json, 7.gz, 7.json, state.json]", s.toString()); }

    @Test public void theSpareKeySwitchesTheFirstOff() throws Exception {
        start(true); JSONObject two = net.put(2, FIRST); look(); start(true); JSONObject three = net.put(3, FIRST), nine = net.put(9, FIRST); assertEquals("ready 3", look(three)); net.put(4, SPARE); assertEquals("ready 4", look());
        assertEquals("wrong", look(nine)); assertEquals("wrong", look(two)); assertEquals(4, start(false)); p.failed(); start(false); p.failed(); assertEquals("the page he had stays until a new one runs", 2, start(true)); assertEquals("ready 4", again()); assertEquals(4, start(true)); assertEquals("wrong", look(nine)); fresh(); start(true); assertEquals("wrong", look(nine)); net.put(5, SPARE); assertEquals("ready 5", look()); assertEquals(5, start(true));
    }
    @Test public void theWaitingPageOfAStolenKeyIsNotShown() throws Exception { start(true); JSONObject nine = net.put(9, FIRST); assertEquals("ready 9", look(nine)); net.note = net.put(4, SPARE); assertEquals("ready 4", look()); assertEquals(4, start(true)); assertEquals(4, restart(true)); }
    @Test public void aStolenFirstKeyCannotUseTheSpare() throws Exception { start(true); JSONObject f = net.put(2, SPARE); f.put("s", sign(f.getString("m"), STRANGE).getString("s")); assertEquals("wrong", look(f)); net.put(3, FIRST); assertEquals("ready 3", look()); }

    @Test public void twoLooksAreOne() throws Exception {
        start(true); JSONObject three = net.put(3, FIRST); net.put(2, FIRST); net.hold = new CountDownLatch(1); ExecutorService x = Executors.newCachedThreadPool(); Future<String> a = x.submit(() -> look()); while (net.asked == 0) Thread.sleep(5); Future<String> b = x.submit(() -> look()); Thread.sleep(100); Future<String> c = x.submit(() -> look(three)); Thread.sleep(100); assertFalse(b.isDone()); assertFalse(c.isDone()); net.hold.countDown();
        assertEquals("ready 2", a.get(5, TimeUnit.SECONDS)); assertEquals("ready 2", b.get(5, TimeUnit.SECONDS)); assertEquals("ready 3", c.get(5, TimeUnit.SECONDS)); assertEquals(1, net.asked); x.shutdown(); assertEquals(3, start(true));
    }
    @Test public void oneMayBeShownWhileAnotherIsFetched() throws Exception { start(true); net.put(2, FIRST); net.hold = new CountDownLatch(1); ExecutorService x = Executors.newCachedThreadPool(); Future<String> a = x.submit(() -> look()); while (net.asked == 0) Thread.sleep(5); Future<Integer> b = x.submit(() -> start(true)); assertEquals(1, (int) b.get(2, TimeUnit.SECONDS)); net.hold.countDown(); assertEquals("ready 2", a.get(5, TimeUnit.SECONDS)); x.shutdown(); }

    @Test public void randomLives() throws Exception {
        for (int seed = 0; seed < 300; seed++) {
            Random r = new Random(seed); dir = new File(tmp.getRoot(), "r" + seed); own = 1; net = new Srv(); fresh(); start(true); int top = 1; Set<Integer> works = new HashSet<>(Collections.singleton(1)); boolean full = false;
            for (int i = 0; i < 60; i++) switch (r.nextInt(9)) {
                case 0: top++; if (r.nextBoolean()) works.add(top); net.put(top, FIRST); break;
                case 1: look(); break; case 2: again(); break; case 3: { int n = p.pick().n; assertFalse("a new page while the disk is full", full && p.unproven()); if (p.unproven()) p.here(); if (works.contains(n)) p.started(); else p.failed(); break; }
                case 4: { int n = restart(false); if (works.contains(n)) p.started(); break; } case 5: { File[] l = dir.listFiles(File::isFile); if (l != null && l.length > 0) try (RandomAccessFile f = new RandomAccessFile(l[r.nextInt(l.length)], "rw")) { f.setLength(f.length() / 2); } break; }
                case 6: net.away = !net.away; break; case 7: full(full = !full); break; default: { p.pick(); if (p.unproven()) p.here(); p.left(r.nextInt(20_000)); }
            }
            if (full) full(false); boolean good = false; StringBuilder way = new StringBuilder(); for (int i = 0; i < 12 && !good; i++) { int n = restart(false); way.append(n).append(' ').append(CopiesTest.text(new File(dir, "state.json"))).append('\n'); if (works.contains(n)) { p.started(); good = true; } else p.failed(); } assertTrue("life " + seed + " ends at a page that works " + works + "\n" + way, good);
        }
    }
}
