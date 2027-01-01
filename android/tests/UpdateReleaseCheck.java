package io.github.devilzhu1985.bunstaiko;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.InterruptedIOException;
import java.io.IOException;
import java.nio.file.Files;
import java.util.Arrays;

// JVM smoke test with org.json on the classpath. Pass --live to also download the latest production APK.
public final class UpdateReleaseCheck {
    private interface Test { void run() throws Exception; }

    private static void fails(Test test) throws Exception {
        try { test.run(); }
        catch (IOException expected) { return; }
        throw new AssertionError("Invalid release accepted");
    }

    private static void require(boolean ok) {
        if (!ok) throw new AssertionError();
    }

    public static void main(String[] args) throws Exception {
        JSONObject asset = new JSONObject().put("name","Buns-Taiko.apk")
                .put("state","uploaded").put("size",3)
                .put("browser_download_url","https://invalid.example/other.apk")
                .put("digest","sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        JSONObject release = new JSONObject().put("draft",false).put("prerelease",false)
                .put("tag_name","v1.4.2").put("assets",new JSONArray().put(asset));
        require(UpdateRelease.parse(release.toString()).url.endsWith("/v1.4.2/Buns-Taiko.apk"));
        JSONObject preferred = new JSONObject(asset.toString()).put("name","Buns-Taiko-1.4.2.apk");
        release.getJSONArray("assets").put(preferred);
        UpdateRelease r = UpdateRelease.parse(release.toString());
        require(r.code == 10402 && r.size == 3);
        require(r.url.equals("https://github.com/Devilzhu1985/buns-taiko/releases/download/v1.4.2/Buns-Taiko-1.4.2.apk"));
        for (String key : Arrays.asList("draft","prerelease")) {
            fails(() -> UpdateRelease.parse(release.put(key,true).toString()));
            release.put(key,false);
        }
        for (String bad : Arrays.asList("v1.4.2-beta.1","v1.400.1","v1.04.2","v1.4.2/../other")) {
            fails(() -> UpdateRelease.parse(release.put("tag_name",bad).toString()));
        }
        release.put("tag_name","v1.4.2");
        preferred.put("size",300000000L);
        fails(() -> UpdateRelease.parse(release.toString()));
        preferred.put("size",3).put("digest","sha256:bad");
        fails(() -> UpdateRelease.parse(release.toString()));
        File tmp = File.createTempFile("update-check", ".apk");
        try {
            byte[] data = new byte[]{97,98,99};
            fails(() -> r.copy(new ByteArrayInputStream(data),tmp,n -> { throw new InterruptedIOException(); }));
            fails(() -> r.copy(new ByteArrayInputStream(new byte[2]),tmp,n -> {}));
            fails(() -> r.copy(new ByteArrayInputStream(new byte[4]),tmp,n -> {}));
            r.copy(new ByteArrayInputStream(new byte[3]),tmp,n -> {});
            require(!r.matches(tmp));
            r.copy(new ByteArrayInputStream(data),tmp,n -> {});
            require(r.matches(tmp));
            System.out.println("PASS metadata, size limits, cancellation, truncation, hash rejection and retry");
            if (Arrays.asList(args).contains("--live")) {
                UpdateRelease live = UpdateRelease.latest();
                try {
                    live.download(tmp,n -> { if(n>131072) throw new InterruptedIOException(); });
                    throw new AssertionError("Not canceled");
                } catch (InterruptedIOException expected) { require(!live.matches(tmp)); }
                live.download(tmp,n -> {});
                require(live.matches(tmp));
                System.out.println("PASS live cancel and retry v"+live.version+" "+tmp.length()+" bytes "+live.sha256);
            }
        } finally { Files.deleteIfExists(tmp.toPath()); }
    }
}
