// The program's own page: the browser part of the phone is too old, or the page kept ending. Made of Android's own parts, because the
// browser part is just what cannot be relied on here (on some phones there is none at all).
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

final class Notice extends ScrollView {
    interface Lang { void set(String l); }
    private static final String[] NAMES = {"English", "العربية", "کوردی", "Türkçe"};
    private final boolean old; private final Lang keep; private final Runnable action, ask;
    /** ask: opens WhatsApp, null as long as our number is not known. */
    Notice(Context c, boolean old, String lang, Lang keep, Runnable action, Runnable ask) { super(c); this.old = old; this.keep = keep; this.action = action; this.ask = ask; setFillViewport(true); setBackgroundColor(Color.parseColor("#EDF0F3")); draw(lang); }
    private int dp(float x) { return Math.round(x * getResources().getDisplayMetrics().density); }
    private Button button(String text, int back, int front, Runnable r) {
        Button b = new Button(getContext()); b.setText(text); b.setAllCaps(false); b.setTextSize(17); b.setTextColor(front); b.setStateListAnimator(null); b.setMinHeight(dp(52)); b.setPadding(dp(16), dp(10), dp(16), dp(10));
        GradientDrawable g = new GradientDrawable(); g.setColor(back); g.setCornerRadius(dp(10)); b.setBackground(g); b.setOnClickListener(v -> r.run()); return b;
    }
    private void add(LinearLayout l, View v, int above) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = dp(above); l.addView(v, p); }
    private void draw(String lang) {
        removeAllViews(); LinearLayout l = new LinearLayout(getContext()); l.setOrientation(LinearLayout.VERTICAL); l.setGravity(Gravity.CENTER_VERTICAL); l.setPadding(dp(24), dp(24), dp(24), dp(24)); boolean rtl = lang.matches("ar|ckb"); int blue = Color.parseColor("#0B5CAD"), ink = Color.parseColor("#1C2733");
        LinearLayout row = new LinearLayout(getContext()); row.setLayoutDirection(LAYOUT_DIRECTION_LTR);
        for (int i = 0; i < NAMES.length; i++) { String to = Say.LANGS.get(i); boolean on = to.equals(lang); Button b = button(NAMES[i], on ? blue : Color.WHITE, on ? Color.WHITE : ink, () -> { keep.set(to); draw(to); }); b.setTextSize(14); b.setMinWidth(0); b.setMinimumWidth(0); b.setSingleLine(true); b.setPadding(dp(4), dp(8), dp(4), dp(8)); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1); p.setMargins(dp(3), 0, dp(3), 0); row.addView(b, p); }
        l.addView(row); TextView h = new TextView(getContext()), t = new TextView(getContext()); h.setText(Say.t(lang, old ? "oldhead" : "stophead")); h.setTextSize(23); h.setTypeface(Typeface.DEFAULT_BOLD); h.setTextColor(ink); h.setAccessibilityHeading(true); t.setText(Say.t(lang, old ? "oldtext" : "stoptext")); t.setTextSize(17); t.setTextColor(ink); t.setLineSpacing(0, 1.25f);
        for (TextView x : new TextView[]{h, t}) { x.setTextDirection(rtl ? TEXT_DIRECTION_RTL : TEXT_DIRECTION_LTR); x.setTextAlignment(TEXT_ALIGNMENT_VIEW_START); } l.setLayoutDirection(rtl ? LAYOUT_DIRECTION_RTL : LAYOUT_DIRECTION_LTR);
        add(l, h, 32); add(l, t, 12); add(l, button(Say.t(lang, old ? "oldbutton" : "stopbutton"), blue, Color.WHITE, action), 28); if (ask != null) add(l, button(Say.t(lang, "ask"), Color.parseColor("#0F7A4D"), Color.WHITE, ask), 12);
        addView(l, new LayoutParams(-1, -2));
    }
}
