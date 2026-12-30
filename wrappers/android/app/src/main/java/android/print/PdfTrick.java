// Writes what a WebView prints straight into a PDF file. The two callbacks can only be made inside this package.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package android.print;

import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.IOException;

public final class PdfTrick {
    /** why: null when the file is whole. */
    public interface Done { void done(String why); }
    private PdfTrick() { }
    public static void write(PrintDocumentAdapter ad, PrintAttributes at, File out, Done d) {
        ad.onStart();
        ad.onLayout(null, at, new CancellationSignal(), new PrintDocumentAdapter.LayoutResultCallback() {
            @Override public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                final ParcelFileDescriptor fd; try { fd = ParcelFileDescriptor.open(out, ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE | ParcelFileDescriptor.MODE_READ_WRITE); } catch (IOException e) { d.done("file " + e); return; }
                ad.onWrite(new PageRange[]{PageRange.ALL_PAGES}, fd, new CancellationSignal(), new PrintDocumentAdapter.WriteResultCallback() {
                    private void end(String why) { try { fd.close(); } catch (IOException e) { why = "file " + e; } ad.onFinish(); d.done(why); }
                    @Override public void onWriteFinished(PageRange[] p) { end(p != null && p.length > 0 ? null : "no pages"); }
                    @Override public void onWriteFailed(CharSequence e) { end("write " + e); }
                    @Override public void onWriteCancelled() { end("cancelled"); }
                });
            }
            @Override public void onLayoutFailed(CharSequence e) { d.done("layout " + e); }
            @Override public void onLayoutCancelled() { d.done("cancelled"); }
        }, new Bundle());
    }
}
