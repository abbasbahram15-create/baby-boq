// Lends single files of the program to other programs: "camera" (the camera writes a photo for the page), "saved" (a file he saved, when it lies
// in the program's own folder) and "down" (the same in Downloads on Android 9). A small stand-in for androidx FileProvider: no libraries.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

public class FilesProvider extends ContentProvider {
    static String authority(Context c) { return c.getPackageName() + ".files"; }
    static File camera(Context c) { File d = new File(c.getCacheDir(), "camera"); d.mkdirs(); return d; }
    private static File dir(Context c, String kind) throws FileNotFoundException {
        switch (kind) { case "camera": return camera(c); case "down": return new File(Store.downloads(), Store.NAME); case "saved": File d = c.getExternalFilesDir(null); return new File(d != null ? d : c.getFilesDir(), Store.NAME); default: throw new FileNotFoundException(); }
    }
    static Uri uriFor(Context c, File f) {
        String kind = "camera"; for (String k : new String[]{"down", "saved"}) try { if (dir(c, k).equals(f.getParentFile())) kind = k; } catch (FileNotFoundException e) { /* not this one */ }
        return new Uri.Builder().scheme("content").authority(authority(c)).appendPath(kind).appendPath(f.getName()).build();
    }
    private File fileOf(Uri u) throws FileNotFoundException {
        if (u.getPathSegments().size() != 2) throw new FileNotFoundException(); File d = dir(getContext(), u.getPathSegments().get(0)), f = new File(d, u.getLastPathSegment());
        try { if (!f.getCanonicalFile().getParentFile().equals(d.getCanonicalFile())) throw new FileNotFoundException(); } catch (java.io.IOException e) { throw new FileNotFoundException(); } return f;
    }
    @Override public boolean onCreate() { return true; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        if (!"r".equals(mode) && !"camera".equals(u.getPathSegments().get(0))) throw new FileNotFoundException("only to read"); return ParcelFileDescriptor.open(fileOf(u), ParcelFileDescriptor.parseMode(mode));
    }
    @Override public String getType(Uri u) {
        return Store.mime(String.valueOf(u.getLastPathSegment()));
    }
    @Override public Cursor query(Uri u, String[] proj, String sel, String[] args, String sort) {
        File f; try { f = fileOf(u); } catch (FileNotFoundException e) { return null; }
        MatrixCursor c = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        c.addRow(new Object[]{f.getName(), f.length()}); return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
