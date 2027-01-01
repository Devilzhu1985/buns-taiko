package io.github.devilzhu1985.bunstaiko;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.SystemClock;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URL;
import java.util.Collections;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final String MOUNT = "/game-" + BuildConfig.VERSION_CODE + "/";
    private static final String HOME = "https://appassets.androidplatform.net" + MOUNT + "index.html";
    private static final String REPO = "Devilzhu1985/buns-taiko";
    private static final String FILE = "Buns-Taiko.apk";
    private static final String RELEASES = "https://github.com/" + REPO + "/releases/";
    private static final String PAGE = RELEASES + "latest";
    private static final String WEB = "https://devilzhu1985.github.io/buns-taiko/";
    private static final String QR_FILE = "Buns-Taiko.png";
    private static final Uri QR_URI = Uri.parse("content://io.github.devilzhu1985.bunstaiko.share/" + QR_FILE);

    private WebView game;
    private boolean checking;
    private long lastPulse;

    private void drumPulse(String key) {
        if (!game.hasWindowFocus() || !("don".equals(key) || "ka".equals(key))) return;
        long now = SystemClock.uptimeMillis();
        if (now - lastPulse < 35) return;
        lastPulse = now;
        try {
            Vibrator motor = getSystemService(Vibrator.class);
            if (motor == null || !motor.hasVibrator()) return;
            // The skin has a short attack with a rumbling decay. The rim stops immediately.
            if ("don".equals(key) && motor.hasAmplitudeControl()) {
                motor.vibrate(VibrationEffect.createWaveform(
                    new long[]{8, 13, 18}, new int[]{229, 152, 63}, -1));
            } else {
                motor.vibrate(VibrationEffect.createOneShot("don".equals(key) ? 32 : 8,
                    motor.hasAmplitudeControl() ? 208 : VibrationEffect.DEFAULT_AMPLITUDE));
            }
        } catch (RuntimeException ignored) { /* Haptics may be disabled by the system. */ }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(20, 23, 43));
        WebSettings prefs = game.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setDomStorageEnabled(true);
        prefs.setMediaPlaybackRequiresUserGesture(false);
        prefs.setCacheMode(WebSettings.LOAD_NO_CACHE);
        prefs.setAllowContentAccess(false);
        prefs.setAllowFileAccess(false);
        prefs.setSupportZoom(false);
        prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(game, "BunsHaptic",
                Collections.singleton("https://appassets.androidplatform.net"),
                (view, message, origin, mainFrame, reply) -> {
                    if (mainFrame && HOME.equals(view.getUrl())) drumPulse(message.getData());
                });
        }

        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
            .addPathHandler(MOUNT, new WebViewAssetLoader.AssetsPathHandler(this)).build();

        game.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest r) {
                WebResourceResponse res = assets.shouldInterceptRequest(r.getUrl());
                if (res == null) return new WebResourceResponse("text/plain", "UTF-8", null);
                res.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-store"));
                return res;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest r) {
                String address = r.getUrl().toString();
                if (r.isForMainFrame() && HOME.equals(view.getUrl())) {
                    if (address.equals("bunstaiko://check")) checkUpdates();
                    if (address.equals("bunstaiko://share-qr")) shareGame(true);
                    if (address.equals("bunstaiko://share-link")) shareGame(false);
                    if (address.equals(PAGE) || address.startsWith(RELEASES)) open(address);
                }
                return !address.equals(HOME);
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (HOME.equals(url)) {
                    view.evaluateJavascript(
                        "window.androidVersion=" + JSONObject.quote(BuildConfig.VERSION_NAME)
                        + ";if(window.onAndroidReady)window.onAndroidReady();",
                        null
                    );
                }
            }
        });
        setContentView(game);
        hideSystemBars();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleGameBack);
        }
        game.loadUrl(HOME);
    }

    @Override public void onBackPressed() {
        handleGameBack();
    }

    private void handleGameBack() {
        if (game == null || !HOME.equals(game.getUrl())) { finish(); return; }
        game.evaluateJavascript("Boolean(window.onBack && window.onBack())", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override protected void onPause() {
        if (game != null && HOME.equals(game.getUrl())) {
            game.evaluateJavascript("window.handleBackground && window.handleBackground()", null);
        }
        super.onPause();
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            );
        }
    }

    private void shareGame(boolean picture) {
        try {
            Intent send = new Intent(Intent.ACTION_SEND);
            if (picture) {
                File cached = new File(getCacheDir(), QR_FILE);
                try (InputStream in = getAssets().open("docs/play.png");
                     FileOutputStream out = new FileOutputStream(cached)) {
                    byte[] bytes = new byte[4096];
                    for (int n; (n = in.read(bytes)) != -1;) out.write(bytes, 0, n);
                }
                send.setType("image/png");
                send.putExtra(Intent.EXTRA_STREAM, QR_URI);
                send.setClipData(ClipData.newUri(getContentResolver(), QR_FILE, QR_URI));
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } else {
                send.setType("text/plain").putExtra(Intent.EXTRA_TEXT, "软糖太鼓 · Buns Taiko " + WEB);
            }
            startActivity(Intent.createChooser(send, picture ? "发送二维码" : "分享游戏链接"));
        } catch (Exception e) {
            Toast.makeText(this, "无法打开分享菜单，可以截屏发送二维码", Toast.LENGTH_LONG).show();
        }
    }

    public static final class QrProvider extends ContentProvider {
        @Override public boolean onCreate() { return true; }
        @Override public String getType(Uri uri) { return QR_URI.equals(uri) ? "image/png" : null; }
        @Override public Cursor query(Uri uri, String[] columns, String selection, String[] args, String sort) {
            if (!QR_URI.equals(uri)) return null;
            if (columns == null) columns = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
            MatrixCursor cursor = new MatrixCursor(columns, 1);
            MatrixCursor.RowBuilder row = cursor.newRow();
            for (String col : columns) {
                if (OpenableColumns.DISPLAY_NAME.equals(col)) row.add(QR_FILE);
                else if (OpenableColumns.SIZE.equals(col)) row.add(new File(getContext().getCacheDir(), QR_FILE).length());
                else row.add(null);
            }
            return cursor;
        }
        @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
            if (!QR_URI.equals(uri) || !"r".equals(mode)) throw new FileNotFoundException();
            return ParcelFileDescriptor.open(new File(getContext().getCacheDir(), QR_FILE), ParcelFileDescriptor.MODE_READ_ONLY);
        }
        @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
        @Override public int delete(Uri uri, String s, String[] args) { throw new UnsupportedOperationException(); }
        @Override public int update(Uri uri, ContentValues values, String s, String[] args) { throw new UnsupportedOperationException(); }
    }

    private void open(String address) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(address))); }
        catch (Exception e) { Toast.makeText(this, "请在浏览器打开 GitHub 下载页", Toast.LENGTH_LONG).show(); }
    }

    private void checkUpdates() {
        if (checking) return;
        checking = true;
        Toast.makeText(this, "正在检查更新…", Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            HttpsURLConnection conn = null;
            try {
                URL api = new URL("https://api.github.com/repos/" + REPO + "/releases/latest");
                conn = (HttpsURLConnection) api.openConnection();
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(10000);
                conn.setRequestProperty("User-Agent", "BunsTaiko/" + BuildConfig.VERSION_NAME);
                conn.setRequestProperty("Accept", "application/vnd.github+json");
                conn.setUseCaches(false);
                if (conn.getResponseCode() != 200) throw new Exception();
                StringBuilder buf = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"))) {
                    String line;
                    while ((line = reader.readLine()) != null) {
                        buf.append(line);
                        if (buf.length() > 1048576) throw new Exception();
                    }
                }
                JSONObject release = new JSONObject(buf.toString());
                String tag = release.getString("tag_name");
                if (!tag.matches("v[0-9]{1,4}\\.[0-9]{1,2}\\.[0-9]{1,2}")) throw new Exception();
                String[] ver = tag.substring(1).split("\\.");
                int code = Integer.parseInt(ver[0]) * 10000 + Integer.parseInt(ver[1]) * 100 + Integer.parseInt(ver[2]);
                JSONArray files = release.getJSONArray("assets");
                String preferred = "Buns-Taiko-" + tag.substring(1) + ".apk";
                String apk = null;
                for (int i = 0; i < files.length(); i++) {
                    JSONObject item = files.getJSONObject(i);
                    if (item.optLong("size") <= 0) continue;
                    String name = item.getString("name");
                    if (preferred.equals(name)) { apk = preferred; break; }
                    if (FILE.equals(name)) apk = FILE;
                }
                if (apk == null) throw new Exception();
                showUpdate(tag, code, RELEASES + "download/" + tag + "/" + apk);
            } catch (Exception e) {
                showUpdate(null, 0, null);
            } finally {
                if (conn != null) conn.disconnect();
            }
        }, "bunstaiko-version").start();
    }

    private void showUpdate(String tag, int code, String download) {
        runOnUiThread(() -> {
            checking = false;
            if (isFinishing() || isDestroyed()) return;
            AlertDialog.Builder box = new AlertDialog.Builder(this);
            if (tag == null) {
                box.setTitle("检查更新失败")
                    .setMessage("当前版本 v" + BuildConfig.VERSION_NAME + "。请检查网络后重试，或打开下载页查看。")
                    .setPositiveButton("打开下载页", (d, w) -> open(PAGE))
                    .setNegativeButton("关闭", null);
            } else if (code > BuildConfig.VERSION_CODE) {
                box.setTitle("发现新版本 " + tag)
                    .setMessage("当前版本 v" + BuildConfig.VERSION_NAME + "。下载后直接覆盖安装即可保留存档。")
                    .setPositiveButton("立即下载", (d, w) -> open(download))
                    .setNegativeButton("稍后", null);
            } else {
                box.setTitle("已是最新版本")
                    .setMessage("当前版本 v" + BuildConfig.VERSION_NAME + " 已经是最新正式版。")
                    .setPositiveButton("好的", null);
            }
            box.show();
        });
    }
}
