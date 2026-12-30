// What the program itself says, in his language (everything else is said by the page).
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

final class Say {
    static final List<String> LANGS = Arrays.asList("en", "ar", "ckb", "tr");
    private static final Map<String, String[]> T = new HashMap<>();
    private static void t(String key, String en, String ar, String ckb, String tr) { T.put(key, new String[]{en, ar, ckb, tr}); }
    static {
        t("ok", "OK", "حسناً", "باشە", "Tamam");
        t("cancel", "Cancel", "إلغاء", "هەڵوەشاندنەوە", "İptal");
        t("open", "Open", "فتح", "کردنەوە", "Aç");
        t("share", "Share", "مشاركة", "هاوبەشکردن", "Paylaş");
        t("saved", "Saved in Downloads, B.A.B.Y BOQ", "حُفظ في التنزيلات، B.A.B.Y BOQ", "لە Downloads، B.A.B.Y BOQ پاشەکەوت کرا", "İndirilenler, B.A.B.Y BOQ klasörüne kaydedildi");
        t("savedown", "Saved inside the program. Press Share to send it on.", "حُفظ داخل البرنامج. اضغط «مشاركة» لإرساله.", "لەناو بەرنامەکەدا پاشەکەوت کرا. بۆ ناردنی «هاوبەشکردن» دابگرە.", "Programın içine kaydedildi. Göndermek için Paylaş'a basın.");
        t("full", "The phone is full, so the file was not saved. Free some space and try again.", "ذاكرة الهاتف ممتلئة، لذلك لم يُحفظ الملف. أفرغ بعض المساحة وحاول مرة أخرى.", "بیرگەی مۆبایلەکە پڕە، بۆیە فایلەکە پاشەکەوت نەکرا. هەندێک شوێن بەتاڵ بکە و دووبارە هەوڵ بدەرەوە.", "Telefon dolu olduğu için dosya kaydedilmedi. Biraz yer açıp tekrar deneyin.");
        t("fail", "The file was not saved. Please try again.", "لم يُحفظ الملف. حاول مرة أخرى من فضلك.", "فایلەکە پاشەکەوت نەکرا. تکایە دووبارە هەوڵ بدەرەوە.", "Dosya kaydedilmedi. Lütfen tekrar deneyin.");
        t("noapp", "This phone has no program that opens this file. You can still share it.", "لا يوجد في هذا الهاتف برنامج يفتح هذا الملف. يمكنك مشاركته.", "لەم مۆبایلەدا بەرنامەیەک نییە ئەم فایلە بکاتەوە. دەتوانیت هاوبەشی بکەیت.", "Bu telefonda bu dosyayı açan bir program yok. Yine de paylaşabilirsiniz.");
        t("nolink", "This phone has no program for this link.", "لا يوجد في هذا الهاتف برنامج لهذا الرابط.", "لەم مۆبایلەدا بەرنامەیەک بۆ ئەم بەستەرە نییە.", "Bu telefonda bu bağlantı için bir program yok.");
        t("why", "B.A.B.Y BOQ saves your files and the daily copies of your projects in Downloads. The phone will now ask you. Please press Allow.", "يحفظ B.A.B.Y BOQ ملفاتك والنسخ اليومية لمشاريعك في التنزيلات. سيسألك الهاتف الآن. اضغط «سماح» من فضلك.", "B.A.B.Y BOQ فایلەکانت و کۆپیی ڕۆژانەی پرۆژەکانت لە Downloads پاشەکەوت دەکات. ئێستا مۆبایلەکە لێت دەپرسێت. تکایە «Allow / السماح» دابگرە.", "B.A.B.Y BOQ dosyalarınızı ve projelerinizin günlük kopyalarını İndirilenler klasörüne kaydeder. Telefon şimdi size soracak. Lütfen İzin ver'e basın.");
        t("lost", "The phone closed B.A.B.Y BOQ while you were choosing, so the file did not arrive. Please choose it again.", "أغلق الهاتف برنامج B.A.B.Y BOQ أثناء اختيارك، لذلك لم يصل الملف. اختره مرة أخرى من فضلك.", "کاتێک فایلەکەت هەڵدەبژارد، مۆبایلەکە بەرنامەکەی داخست، بۆیە فایلەکە نەگەیشت. تکایە دووبارە هەڵیبژێرە.", "Siz seçim yaparken telefon B.A.B.Y BOQ'u kapattı, bu yüzden dosya gelmedi. Lütfen dosyayı yeniden seçin.");
        t("oldhead", "Please update one part of the phone", "يرجى تحديث جزء من الهاتف", "تکایە بەشێکی مۆبایلەکە نوێ بکەرەوە", "Lütfen telefonun bir parçasını güncelleyin");
        t("oldtext", "B.A.B.Y BOQ needs a newer \"Android System WebView\" or Chrome. Press the button and then Update. Your work on this phone stays.", "يحتاج B.A.B.Y BOQ إلى إصدار أحدث من \"Android System WebView\" أو Chrome. اضغط الزر ثم «تحديث». عملك على هذا الهاتف يبقى كما هو.", "B.A.B.Y BOQ پێویستی بە وەشانێکی نوێتری \"Android System WebView\" یان Chrome هەیە. دوگمەکە دابگرە، پاشان «Update / تحديث». کارەکانت لەم مۆبایلەدا دەمێننەوە.", "B.A.B.Y BOQ için daha yeni bir \"Android System WebView\" veya Chrome gerekir. Düğmeye, sonra Güncelle'ye basın. Bu telefondaki çalışmanız kalır.");
        t("oldbutton", "Open the update", "افتح التحديث", "نوێکردنەوەکە بکەرەوە", "Güncellemeyi aç");
        t("stophead", "B.A.B.Y BOQ has stopped", "توقّف برنامج B.A.B.Y BOQ", "B.A.B.Y BOQ وەستا", "B.A.B.Y BOQ durdu");
        t("stoptext", "It ended several times in a short while. Your work on this phone stays. Try again, or write to us.", "توقّف عدة مرات خلال وقت قصير. عملك على هذا الهاتف يبقى كما هو. حاول مرة أخرى أو راسلنا.", "لە ماوەیەکی کەمدا چەند جارێک وەستا. کارەکانت لەم مۆبایلەدا دەمێننەوە. دووبارە هەوڵ بدەرەوە، یان بۆمان بنووسە.", "Kısa sürede birkaç kez kapandı. Bu telefondaki çalışmanız kalır. Tekrar deneyin veya bize yazın.");
        t("stopbutton", "Try again", "حاول مرة أخرى", "دووبارە هەوڵ بدەرەوە", "Tekrar dene");
        t("ask", "Ask us on WhatsApp", "اسألنا على واتساب", "لە واتساپ لێمان بپرسە", "WhatsApp'tan bize sorun");
    }
    static Set<String> keys() { return T.keySet(); }
    static String t(String lang, String key) { return T.get(key)[Math.max(0, LANGS.indexOf(lang))]; }
    /** One of our four languages, or "". Kurdish is called ku or ckb, and always means Sorani here. */
    static String known(String l) { String s = (l == null ? "" : l).toLowerCase(Locale.ROOT).split("[-_]", 2)[0]; return s.equals("ku") ? "ckb" : LANGS.contains(s) ? s : ""; }
    static String lang(String l, String fallback) { String s = known(l); if (s.isEmpty()) s = known(fallback); return s.isEmpty() ? "en" : s; }
    /** A text as it may stand in a script. */
    static String quote(String s) {
        StringBuilder b = new StringBuilder("\""); String t = s == null ? "" : s;
        for (int i = 0; i < t.length(); i++) {
            char c = t.charAt(i); boolean pair = Character.isHighSurrogate(c) && i + 1 < t.length() && Character.isLowSurrogate(t.charAt(i + 1));
            if (pair) b.append(c).append(t.charAt(++i)); else if (c == '"' || c == '\\') b.append('\\').append(c); else if (c < 32 || c == '<' || c == 0x2028 || c == 0x2029 || Character.isSurrogate(c)) b.append(String.format(Locale.ROOT, "\\u%04x", (int) c)); else b.append(c);
        }
        return b.append('"').toString();
    }
}
