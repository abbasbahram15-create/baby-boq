package com.babyengineering.boq;

import static org.junit.Assert.*;
import org.json.JSONObject;
import org.junit.Test;

public class SayTest {
    static final String[] LANGS = {"en", "ar", "ckb", "tr"};
    @Test public void languages() {
        assertEquals("ckb", Say.lang("ckb", "en")); assertEquals("ckb", Say.lang("ku", "en")); assertEquals("ckb", Say.lang("", "ku")); assertEquals("tr", Say.lang("", "tr"));
        assertEquals("ar", Say.lang("fr", "ar")); assertEquals("en", Say.lang("", "de")); assertEquals("en", Say.lang(null, null)); assertEquals("tr", Say.lang("tr-TR", "en")); assertEquals("ckb", Say.lang("KU_IQ", "en"));
        assertEquals("", Say.known("fr")); assertEquals("ckb", Say.known("ku"));
    }
    @Test public void everyTextInFourLanguages() {
        for (String k : Say.keys()) for (String l : LANGS) { String t = Say.t(l, k); assertNotNull(l + " " + k, t); assertFalse(l + " " + k, t.trim().isEmpty()); if (!l.equals("en")) assertNotEquals(l + " " + k, Say.t("en", k), t.equals("WhatsApp") ? "x" : t); }
        for (String k : "full fail ok share savedown saved open noapp why nolink cancel oldhead oldtext oldbutton stophead stoptext stopbutton ask".split(" ")) assertTrue(k, Say.keys().contains(k));
    }
    @Test public void quotedTextArrivesUnchanged() throws Exception {
        String s = "\"'\\/\n\r\t\b\f\u0001\u2028\u2029 پڕۆژە شیت \uD83C\uDFD7 </script><!-- \uD800"; String q = Say.quote(s);
        assertEquals(s, new JSONObject("{\"a\":" + q + "}").getString("a")); for (char c : new char[]{'\n', '\r', '\u2028', '\u2029', '<', '\uD800'}) assertEquals(String.valueOf((int) c), -1, q.indexOf(c)); assertEquals("\"\"", Say.quote(null));
    }
}
