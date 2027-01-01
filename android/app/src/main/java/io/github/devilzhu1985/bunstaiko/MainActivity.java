package io.github.devilzhu1985.bunstaiko;

import android.app.Activity;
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
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.Collections;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final String MOUNT = "/game-" + BuildConfig.VERSION_CODE + "/";
    private static final String HOME = "https://appassets.androidplatform.net" + MOUNT + "index.html";
    private static final String WEB = "https://devilzhu1985.github.io/buns-taiko/";
    private static final String QR_FILE = "Buns-Taiko.png";
    private static final Uri QR_URI = Uri.parse("content://io.github.devilzhu1985.bunstaiko.share/" + QR_FILE);

    private WebView game;
    private AppUpdater updater;
    private long lastPulse;

    private void drumPulse(String key) {
        if (key == null || key.length() > 7) return;
        int level = 0;
        int split = key.indexOf(':');
        if (split >= 0) {
            if (key.length() != split + 2) return;
            level = key.charAt(split + 1) - '0';
            if (level < 1 || level > 3) return;
            key = key.substring(0, split);
        }
        if (!game.hasWindowFocus() || !("don".equals(key) || "ka".equals(key) || "ding".equals(key) || "burst".equals(key))) return;
        long now = SystemClock.uptimeMillis();
        if (now - lastPulse < 35) return;
        lastPulse = now;
        try {
            Vibrator motor = getSystemService(Vibrator.class);
            if (motor == null || !motor.hasVibrator()) return;
            // The skin has a short attack with a rumbling decay. The rim stops immediately.
            if ("burst".equals(key)) {
                if (motor.hasAmplitudeControl()) {
                    motor.vibrate(VibrationEffect.createWaveform(
                        new long[]{12, 16, 16 + level, 21}, new int[]{126 + 12 * level, 0, 255, 96 + 9 * level}, -1));
                } else {
                    motor.vibrate(VibrationEffect.createWaveform(new long[]{0, 12, 16, 21 + 2 * level}, -1));
                }
            } else if ("don".equals(key) && motor.hasAmplitudeControl()) {
                motor.vibrate(VibrationEffect.createWaveform(
                    new long[]{8, 13 + level, 18}, new int[]{229 + 8 * level, 152 + 12 * level, 63 + 8 * level}, -1));
            } else {
                boolean bell = "ding".equals(key);
                boolean skin = "don".equals(key);
                int duration = skin ? 32 : bell ? 13 : 8;
                int strength = bell ? 128 + 10 * level : 208 + 12 * level;
                if (!motor.hasAmplitudeControl()) {
                    duration += (skin ? 2 : 1) * level;
                    strength = VibrationEffect.DEFAULT_AMPLITUDE;
                }
                motor.vibrate(VibrationEffect.createOneShot(duration, strength));
            }
        } catch (RuntimeException ignored) { /* Haptics may be disabled by the system. */ }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        updater = new AppUpdater(this);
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
                    if (address.equals("bunstaiko://check")) updater.check();
                    if (address.equals("bunstaiko://share-qr")) shareGame(true);
                    if (address.equals("bunstaiko://share-link")) shareGame(false);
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

    @Override protected void onResume() {
        super.onResume();
        updater.resume();
    }

    @Override protected void onDestroy() {
        updater.close();
        super.onDestroy();
    }

    @Override protected void onPause() {
        updater.pause();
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
}
