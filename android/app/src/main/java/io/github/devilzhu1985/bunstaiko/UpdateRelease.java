package io.github.devilzhu1985.bunstaiko;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import javax.net.ssl.HttpsURLConnection;

/** Only accept the named assets of the stable release in this repository. */
final class UpdateRelease {
    private static final String REPO = "Devilzhu1985/buns-taiko";
    private static final String LATEST = "https://api.github.com/repos/" + REPO + "/releases/latest";
    private static final long LIMIT = 256L * 1024 * 1024;

    final int code;
    final String version;
    final long size;
    final String url;
    final String sha256;

    private UpdateRelease(String tag, int code, JSONObject asset) throws Exception {
        this.code = code;
        version = tag.substring(1);
        size = asset.getLong("size");
        String digest = asset.getString("digest");
        if (!"uploaded".equals(asset.getString("state")) || size < 1 || size > LIMIT
                || !digest.matches("sha256:[a-f0-9]{64}")) throw new IOException("Bad asset");
        sha256 = digest.substring(7);
        url = "https://github.com/" + REPO + "/releases/download/" + tag + "/" + asset.getString("name");
    }

    static UpdateRelease parse(String json) throws Exception {
        JSONObject release = new JSONObject(json);
        String tag = release.getString("tag_name");
        if (release.getBoolean("draft") || release.getBoolean("prerelease")
                || !tag.matches("v[1-9][0-9]{0,3}\\.(0|[1-9][0-9]?)\\.(0|[1-9][0-9]?)"))
            throw new IOException("Not a stable release");
        int code = 0;
        for (String field : tag.substring(1).split("\\.")) code = code * 100 + Integer.parseInt(field);
        JSONArray assets = release.getJSONArray("assets");
        String name = "Buns-Taiko-" + tag.substring(1) + ".apk";
        JSONObject fallback = null;
        for (int i=0; i<assets.length(); ++i) {
            JSONObject item = assets.getJSONObject(i);
            if (name.equals(item.getString("name"))) return new UpdateRelease(tag, code, item);
            if ("Buns-Taiko.apk".equals(item.getString("name"))) fallback = item;
        }
        if (fallback == null) throw new IOException("APK unavailable");
        return new UpdateRelease(tag, code, fallback);
    }

    private static HttpsURLConnection connect(String address) throws IOException {
        URL url = new URL(address);
        for (int hop=0; hop<5; ++hop) {
            if (!"https".equals(url.getProtocol()) || url.getUserInfo()!=null
                    || (url.getPort()!=-1 && url.getPort()!=443))
                throw new IOException("Unexpected URL");
            String host = url.getHost();
            if (!(host.equals("api.github.com") || host.equals("github.com")
                    || host.equals("release-assets.githubusercontent.com")
                    || host.equals("objects.githubusercontent.com")))
                throw new IOException("Unexpected download host");
            HttpsURLConnection conn = (HttpsURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setUseCaches(false);
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(18000);
            conn.setRequestProperty("User-Agent", "BunsTaiko-Android");
            conn.setRequestProperty("Accept-Encoding", "identity");
            try {
                int status = conn.getResponseCode();
                if (status == 200) return conn;
                String next = conn.getHeaderField("Location");
                if (status < 300 || status >= 400 || next == null) throw new IOException("HTTP " + status);
                url = new URL(url, next);
            } catch (IOException e) {
                conn.disconnect();
                throw e;
            }
            conn.disconnect();
        }
        throw new IOException("Too many redirects");
    }

    static UpdateRelease latest() throws Exception {
        HttpsURLConnection conn = connect(LATEST);
        try (InputStream in = conn.getInputStream()) {
            ByteArrayOutputStream raw = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) != -1;) {
                if (raw.size() + n > 1048576) throw new IOException("Release too large");
                raw.write(buf, 0, n);
            }
            return parse(new String(raw.toByteArray(), StandardCharsets.UTF_8));
        } finally { conn.disconnect(); }
    }

    interface Progress { void bytes(long count) throws InterruptedIOException; }

    void download(File temp, Progress progress) throws Exception {
        HttpsURLConnection conn = connect(url);
        try (InputStream in = conn.getInputStream()) {
            long length = conn.getContentLengthLong();
            if (length >= 0 && length != size) throw new IOException("Wrong size");
            copy(in, temp, progress);
        } finally { conn.disconnect(); }
    }

    void copy(InputStream in, File dest, Progress progress) throws IOException {
        try (FileOutputStream out = new FileOutputStream(dest)) {
            byte[] buf = new byte[65536];
            long total = 0;
            for (int n; (n = in.read(buf)) != -1;) {
                if ((total += n) > size) throw new IOException("Oversize APK");
                progress.bytes(total);
                out.write(buf, 0, n);
            }
            if (total != size) throw new IOException("Incomplete APK");
        }
    }

    boolean matches(File file) throws Exception {
        if (!file.isFile() || file.length() != size) return false;
        MessageDigest hash = MessageDigest.getInstance("SHA-256");
        try (FileInputStream in = new FileInputStream(file)) {
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) != -1;) hash.update(buf, 0, n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : hash.digest()) hex.append(String.format(Locale.ROOT, "%02x", b & 255));
        return sha256.contentEquals(hex);
    }
}
