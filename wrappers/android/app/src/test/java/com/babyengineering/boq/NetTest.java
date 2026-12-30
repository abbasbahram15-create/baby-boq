package com.babyengineering.boq;

import static org.junit.Assert.*;
import org.json.JSONObject;
import org.junit.*;

import java.io.*;
import java.net.*;
import java.util.*;

/** What the program itself asks the server: against a small server on this computer. */
public class NetTest {
    ServerSocket s; String at; volatile String answer = "null"; volatile int code = 200; final List<String> log = Collections.synchronizedList(new ArrayList<>()); final List<String> phones = new ArrayList<>(); Net net;
    @Before public void begin() throws Exception {
        s = new ServerSocket(0, 20, InetAddress.getByName("127.0.0.1")); at = "http://127.0.0.1:" + s.getLocalPort(); net = new Net(at, "sb_publishable_test", phones::add);
        Thread t = new Thread(() -> { while (!s.isClosed()) try (Socket c = s.accept()) { one(c); } catch (IOException e) { /* the next one */ } }); t.setDaemon(true); t.start();
    }
    private void one(Socket c) throws IOException {
        InputStream in = c.getInputStream(); String first = line(in), key = "", l; int n = 0; while (!(l = line(in)).isEmpty()) { String low = l.toLowerCase(Locale.ROOT); if (low.startsWith("apikey:")) key = l.substring(7).trim(); if (low.startsWith("content-length:")) n = Integer.parseInt(l.substring(15).trim()); }
        byte[] b = new byte[n]; for (int i = 0; i < n; i++) b[i] = (byte) in.read(); log.add(first.replace(" HTTP/1.1", "") + " " + key + " " + new String(b)); byte[] d = answer.getBytes("UTF-8");
        c.getOutputStream().write(("HTTP/1.1 " + code + " X\r\n" + (code == 302 ? "Location: " + at + "/other\r\n" : "") + "Content-Length: " + d.length + "\r\nConnection: close\r\n\r\n").getBytes("UTF-8")); c.getOutputStream().write(d); c.getOutputStream().flush();
    }
    private static String line(InputStream in) throws IOException { StringBuilder b = new StringBuilder(); for (int c; (c = in.read()) >= 0 && c != '\n'; ) if (c != '\r') b.append((char) c); return b.toString(); }
    @After public void end() throws IOException { s.close(); }
    @Test public void note() throws Exception {
        answer = "{\"now\":\"x\",\"phone\":\"9647501234567\",\"page\":null}"; assertNull(net.note()); assertEquals("POST /rest/v1/rpc/app_now sb_publishable_test {}", log.get(0)); assertEquals("[9647501234567]", phones.toString());
        answer = "{\"phone\":\"0750<x>\",\"page\":{\"m\":\"a\",\"s\":\"b\"}}"; JSONObject n = net.note(); assertEquals("a", n.getString("m")); assertEquals(1, phones.size());
        for (String bad : new String[]{"", "<html>", "[]", "null"}) { answer = bad; try { net.note(); fail(bad); } catch (Exception e) { /* no answer of ours */ } }
    }
    @Test public void file() throws Exception {
        answer = "0123456789"; assertEquals("0123456789", new String(net.file("boq-2-0a1b2c3d.bin", 10))); assertEquals("GET /storage/v1/object/public/app/boq-2-0a1b2c3d.bin sb_publishable_test ", log.get(0)); try { net.file("boq-2-0a1b2c3d.bin", 9); fail(); } catch (IOException e) { /* longer than said */ }
        for (int c : new int[]{404, 500, 302}) { code = c; try { net.file("boq-2-0a1b2c3d.bin", 10); fail("" + c); } catch (IOException e) { /* refused */ } } for (String l : log) assertFalse(l.contains("/other")); s.close(); try { net.note(); fail(); } catch (IOException e) { /* no line */ }
    }
}
