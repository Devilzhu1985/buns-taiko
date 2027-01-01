package io.github.devilzhu1985.bunstaiko;

import java.io.*;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/** One verified, local-only archive. Never unpack a path supplied by the picker. */
final class PrivatePack {
    private static final long SIZE = 24517416L;
    private static final String SHA256 = "fd6b0b81ad6fc5c1d8204202151d2d94bb9a37fff52e221bdc09c49aa0fcc4cb";
    private final File archive;

    PrivatePack(File directory) {
        archive = new File(directory, "private-01.zip");
    }

    void install(InputStream input) throws IOException {
        File tmp = File.createTempFile("import-", ".tmp", archive.getParentFile());
        try {
            MessageDigest md;
            try {
                md = MessageDigest.getInstance("SHA-256");
            } catch (NoSuchAlgorithmException e) { throw new IOException(e); }
            byte[] buffer = new byte[65536];
            long length = 0;
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                int count;
                while ((count = input.read(buffer)) != -1) {
                    length += count;
                    if (length > SIZE) throw new IOException("Oversized archive");
                    md.update(buffer, 0, count);
                    out.write(buffer, 0, count);
                }
                out.getFD().sync();
            }
            StringBuilder digest = new StringBuilder();
            for (byte b : md.digest()) digest.append(Integer.toHexString((b & 255) | 256).substring(1));
            if (length != SIZE || !SHA256.contentEquals(digest)) throw new IOException("Wrong archive");
            Files.move(tmp.toPath(), archive.toPath(), StandardCopyOption.ATOMIC_MOVE,
                StandardCopyOption.REPLACE_EXISTING);
        } finally {
            tmp.delete();
        }
    }

    InputStream open(String key) throws IOException {
        boolean index = "songs.json".equals(key);
        if (!index && !key.matches("0[1-5]\\.mp3")) throw new FileNotFoundException();
        if (index && !archive.exists()) return new ByteArrayInputStream(new byte[]{'n','u','l','l'});
        ZipFile zip = new ZipFile(archive);
        try {
            ZipEntry entry = zip.getEntry(key);
            if (entry == null) throw new FileNotFoundException();
            return new FilterInputStream(zip.getInputStream(entry)) {
                @Override public void close() throws IOException {
                    try { super.close(); } finally { zip.close(); }
                }
            };
        } catch (IOException | RuntimeException e) {
            zip.close();
            throw e;
        }
    }
}
