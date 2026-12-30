// Where files for the person go: Downloads/B.A.B.Y BOQ, and when the phone refuses that, a folder of the program itself.
// Android 10 and newer keep a list of all files (MediaStore): the program writes through it without asking and works with the address it
// got, never by searching for a name. Android 9 has plain files and needs his yes.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import android.Manifest;
import android.annotation.TargetApi;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.webkit.MimeTypeMap;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

final class Store {
    static final String NAME = "B.A.B.Y BOQ";
    static final class Saved { final String name, file; final Uri at; final boolean own; Saved(String name, Uri at, boolean own, String file) { this.name = name; this.at = at; this.own = own; this.file = file; } }
    private final Context c; Store(Context c) { this.c = c; }

    static String mime(String name) {
        String n = name.toLowerCase(Locale.ROOT), e = n.substring(n.lastIndexOf('.') + 1); switch (e) { case "xlsx": return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"; case "xls": return "application/vnd.ms-excel"; case "csv": return "text/csv"; case "json": return "application/json"; case "pdf": return "application/pdf"; default: }
        String m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(e); return m == null ? "application/octet-stream" : m;
    }
    boolean mustAsk() { return Build.VERSION.SDK_INT < 29 && c.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED; }
    @SuppressWarnings("deprecation") static File downloads() { return Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS); }
    private FileShelf own() { File d = c.getExternalFilesDir(null); return new FileShelf("own", "Android/data/" + c.getPackageName() + "/files", d != null ? d : c.getFilesDir()); }
    /** Downloads first, then the program's own folder. */
    List<Copies.Shelf> shelves() {
        List<Copies.Shelf> l = new ArrayList<>(); boolean there = Environment.getExternalStorageState().startsWith(Environment.MEDIA_MOUNTED); if (!there) { l.add(own()); return l; } if (Build.VERSION.SDK_INT >= 29) l.add(new Media(c.getContentResolver())); else if (!mustAsk()) l.add(new FileShelf("pub", "Downloads", downloads())); l.add(own()); return l;
    }
    /** A file he asked for. A file of the same name is never written over: "Bill (1).xls". */
    Saved save(String name, InputStream in) throws IOException {
        int dot = name.lastIndexOf('.'); String end = dot > 0 && name.length() - dot < 12 ? Copies.clean(name.substring(dot + 1)) : "", n = Copies.clean(end.isEmpty() ? name : name.substring(0, dot)) + (end.isEmpty() ? "" : "." + end); IOException last = new IOException("no folder"); boolean begun = false;
        for (Copies.Shelf s : shelves()) {
            String at = null;
            try {
                at = s.begin(NAME, n); try (OutputStream o = s.write(at)) { begun = true; byte[] b = new byte[65536]; for (int k; (k = in.read(b)) > 0; ) o.write(b, 0, k); }
                at = s.publish(at, NAME, n); String now = null; try { now = s.name(at); } catch (IOException e) { /* it is saved, only its name cannot be said */ } if (now == null) now = n; boolean own = s.id().equals("own"); return new Saved(now, at.startsWith("content:") ? Uri.parse(at) : FilesProvider.uriFor(c, new File(at)), own, s.shown(NAME) + "/" + now);
            } catch (IOException | RuntimeException e) { last = e instanceof IOException ? (IOException) e : new IOException(e); if (at != null) try { s.drop(at); } catch (IOException | RuntimeException x) { /* gone */ } if (begun || Copies.full(e)) throw last; }          // what was read once cannot be read again
        }
        throw last;
    }

    @TargetApi(29) private static final class Media implements Copies.Shelf {
        private static final Uri ALL = MediaStore.Downloads.EXTERNAL_CONTENT_URI; private static final int TRIES = 60;
        private final ContentResolver r; Media(ContentResolver r) { this.r = r; }
        @Override public String id() { return "pub"; }
        @Override public String shown(String sub) { return "Downloads/" + sub; }
        /** Android also remembers names of files that are long gone, or that it does not show us, and refuses them: then the next number. */
        @Override public String begin(String sub, String name) throws IOException {
            RuntimeException last = null;
            for (int i = 0; i < TRIES; i++) {
                ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, i == 0 ? name : Copies.numbered(name, i)); v.put(MediaStore.MediaColumns.MIME_TYPE, mime(name)); v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + sub); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                try { Uri u = r.insert(ALL, v); if (u != null) return u.toString(); } catch (RuntimeException e) { last = e; if (Copies.full(e)) break; }
            }
            throw new IOException("not taken: " + name, last);
        }
        private ParcelFileDescriptor open(String at, String how) throws IOException { try { ParcelFileDescriptor d = r.openFileDescriptor(Uri.parse(at), how); if (d == null) throw new IOException("gone " + at); return d; } catch (RuntimeException e) { throw new IOException(e); } }
        @Override public OutputStream write(String at) throws IOException { return new ParcelFileDescriptor.AutoCloseOutputStream(open(at, "rwt")) { private boolean shut; @Override public void close() throws IOException { if (!shut) { shut = true; try { getFD().sync(); } finally { super.close(); } } } }; }
        @Override public InputStream read(String at) throws IOException { return new ParcelFileDescriptor.AutoCloseInputStream(open(at, "r")); }
        @Override public String publish(String at, String sub, String name) throws IOException {
            Uri u = Uri.parse(at); String want = free(sub, name); ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); if (!want.equals(shownName(u))) v.put(MediaStore.MediaColumns.DISPLAY_NAME, want);
            try { if (r.update(u, v, null, null) > 0 && size(at) >= 0) return at; } catch (RuntimeException e) { throw new IOException("no name: " + name, e); }
            throw new IOException("no name: " + name);
        }
        /** The name that Android really gives. Asked with an empty entry before our file is moved: when Android refuses a remembered name only while moving
         *  (seen on Android 14), the file has already gone to the new place, our address points to nothing, and a second try cannot find it any more. */
        private String free(String sub, String name) throws IOException {
            RuntimeException last = null;
            for (int i = 0; i < TRIES; i++) {
                ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, i == 0 ? name : Copies.numbered(name, i)); v.put(MediaStore.MediaColumns.MIME_TYPE, mime(name)); v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + sub);
                try { Uri u = r.insert(ALL, v); if (u == null) continue; String n = shownName(u); r.delete(u, null, null); if (n != null) return n; } catch (RuntimeException e) { last = e; if (Copies.full(e)) break; }
            }
            throw new IOException("no name: " + name, last);
        }
        private String shownName(Uri u) { try (Cursor q = r.query(u, new String[]{MediaStore.MediaColumns.DISPLAY_NAME}, null, null, null)) { return q != null && q.moveToFirst() ? q.getString(0) : null; } catch (RuntimeException e) { return null; } }
        /** Android's list can still hold a file that somebody deleted: that one does not open, and Android says why. */
        @Override public String name(String at) throws IOException {
            String n; try (Cursor q = r.query(Uri.parse(at), new String[]{MediaStore.MediaColumns.DISPLAY_NAME}, null, null, null)) { if (q == null) throw new IOException("no answer"); n = q.moveToFirst() ? q.getString(0) : null; } catch (RuntimeException e) { throw new IOException(e); }
            if (n != null) try (ParcelFileDescriptor d = open(at, "r")) { return n; } catch (IOException e) { if (!Copies.gone(e)) throw e; } return null;
        }
        @Override public long size(String at) { try (ParcelFileDescriptor d = open(at, "r")) { return d.getStatSize(); } catch (IOException e) { return -1; } }
        @Override public void drop(String at) throws IOException { try { if (r.delete(Uri.parse(at), null, null) == 0 && shownName(Uri.parse(at)) != null) throw new IOException("stays " + at); } catch (RuntimeException e) { throw new IOException(e); } }
    }
}
