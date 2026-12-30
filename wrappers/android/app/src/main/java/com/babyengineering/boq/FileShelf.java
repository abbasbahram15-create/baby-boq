// A shelf made of ordinary files: Downloads on Android 9, and the program's own folder when Downloads refuses.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

class FileShelf implements Copies.Shelf {
    private final String id, shown; private final File dir;
    FileShelf(String id, String shown, File dir) { this.id = id; this.shown = shown; this.dir = dir; }
    /** While the storage is taken out, or another one stands in its place, nothing can be said about a file. */
    private File file(String at) throws IOException { if (!dir.isDirectory() || !at.startsWith(dir.getPath() + "/")) throw new IOException("the folder is away " + dir); return new File(at); }
    @Override public String id() { return id; }
    @Override public String shown(String sub) { return shown + "/" + sub; }
    @Override public String begin(String sub, String name) throws IOException {
        File d = new File(dir, sub); if (!d.isDirectory() && !d.mkdirs()) throw new IOException("no folder " + d); return File.createTempFile("." + Integer.toHexString(name.hashCode()) + "-", ".part", d).getPath();
    }
    @Override public OutputStream write(String at) throws IOException { return new FileOutputStream(at) { @Override public void close() throws IOException { if (getChannel().isOpen()) getFD().sync(); super.close(); } }; }
    @Override public InputStream read(String at) throws IOException { return new FileInputStream(file(at)); }
    @Override public String publish(String at, String sub, String name) throws IOException {
        File d = new File(dir, sub), f = new File(d, name); for (int i = 1; f.exists(); i++) f = new File(d, Copies.numbered(name, i)); if (!new File(at).renameTo(f)) throw new IOException("no name " + f); return f.getPath();
    }
    @Override public String name(String at) throws IOException { File f = file(at); return f.isFile() ? f.getName() : null; }
    @Override public long size(String at) { File f = new File(at); return f.isFile() ? f.length() : -1; }
    @Override public void drop(String at) throws IOException { File f = file(at); if (f.exists() && !f.delete()) throw new IOException("stays " + at); }
}
