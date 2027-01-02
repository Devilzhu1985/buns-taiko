package io.github.devilzhu1985.bunstaiko;

import android.app.Activity;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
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
import android.webkit.WebChromeClient;
import android.webkit.PermissionRequest;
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
    private Vibrator motor;
    private boolean amplitudeControl;
    private SensorManager sensors;
    private LanRoom room;
    private LanRoom.Partner partner;
    private final java.util.concurrent.ExecutorService joinWorker=java.util.concurrent.Executors.newSingleThreadExecutor();
    private PermissionRequest camera;
    private boolean cameraOrigin(PermissionRequest req){
        return HOME.equals(game.getUrl()) && "https://appassets.androidplatform.net".equals(
            req.getOrigin().toString().replaceAll("/$","")) &&
            req.getResources().length==1 && PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(req.getResources()[0]);
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] grants){
        super.onRequestPermissionsResult(code,names,grants);
        if(code!=24||camera==null)return;
        PermissionRequest req=camera;camera=null;
        if(grants.length==1 && grants[0]==android.content.pm.PackageManager.PERMISSION_GRANTED && cameraOrigin(req))
            req.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else req.deny();
    }
    private int roomGeneration;
    private void stopRoom(){
        roomGeneration++;
        if(game!=null)game.setKeepScreenOn(false);
        if(room!=null)room.close();
        if(partner!=null)partner.close();
        partner=null;
        room=null;
    }
    private long lastPose, lastMove;
    private boolean tracking;
    private final float[] matrix = new float[9];
    private final SensorEventListener motion = new SensorEventListener() {
        @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
        @Override public void onSensorChanged(SensorEvent event) {
            if (!tracking || !game.hasWindowFocus())return;
            int rotation = game.getDisplay() == null ? 0 : game.getDisplay().getRotation();
            if(event.sensor.getType()==Sensor.TYPE_LINEAR_ACCELERATION){
                if(event.timestamp-lastMove<30000000L)return;
                lastMove=event.timestamp;
                float x=event.values[0], y=event.values[1];
                float move=rotation==0?x:rotation==1?-y:rotation==2?-x:y;
                if(Float.isFinite(move))game.evaluateJavascript("window.sidePose&&window.sidePose(null,"+rotation+","+move+")",null);
                return;
            }
            if (event.timestamp-lastPose < 30000000L) return;
            lastPose = event.timestamp;
            SensorManager.getRotationMatrixFromVector(matrix, event.values);
            float tilt = rotation == 0 ? -matrix[6] : rotation == 1 ? matrix[7]
                : rotation == 2 ? matrix[6] : -matrix[7];
            if(Float.isFinite(tilt))game.evaluateJavascript("window.sidePose&&window.sidePose("+tilt+","+rotation+",null)",null);
        }
    };

    private void trackPose(boolean enable) {
        if (sensors == null) sensors = getSystemService(SensorManager.class);
        if (sensors == null) return;
        if (tracking) sensors.unregisterListener(motion);
        tracking = false;
        lastPose = lastMove = 0;
        if (!enable) return;
        Sensor sensor = sensors.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
        if (sensor == null) sensor = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        if (sensor != null) tracking = sensors.registerListener(motion, sensor, 30000);
        Sensor linear=sensors.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION);
        if(linear!=null)tracking=sensors.registerListener(motion,linear,30000)||tracking;
    }

    private boolean bluetoothOutput() {
        try {
            AudioManager audio = getSystemService(AudioManager.class);
            if (audio == null) return false;
            if (Build.VERSION.SDK_INT >= 33) {
                AudioAttributes attrs = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build();
                for (AudioDeviceInfo device : audio.getAudioDevicesForAttributes(attrs)) {
                    int type = device.getType();
                    if (type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO
                        || type == AudioDeviceInfo.TYPE_BLE_HEADSET || type == AudioDeviceInfo.TYPE_BLE_SPEAKER
                        || type == AudioDeviceInfo.TYPE_HEARING_AID) return true;
                }
                return false;
            }
            return false; // Older releases cannot reliably distinguish connected from routed.
        } catch (RuntimeException ignored) { return false; }
    }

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
            if (motor == null) return;
            // The skin has a short attack with a rumbling decay. The rim stops immediately.
            if ("burst".equals(key)) {
                if (amplitudeControl) {
                    motor.vibrate(VibrationEffect.createWaveform(
                        new long[]{12, 16, 16 + level, 21}, new int[]{126 + 12 * level, 0, 255, 96 + 9 * level}, -1));
                } else {
                    motor.vibrate(VibrationEffect.createWaveform(new long[]{0, 12, 16, 21 + 2 * level}, -1));
                }
            } else if ("don".equals(key) && amplitudeControl) {
                motor.vibrate(VibrationEffect.createWaveform(
                    new long[]{8, 13 + level, 18}, new int[]{229 + 8 * level, 152 + 12 * level, 63 + 8 * level}, -1));
            } else {
                boolean bell = "ding".equals(key);
                boolean skin = "don".equals(key);
                int duration = skin ? 32 : bell ? 13 : 8;
                int strength = bell ? 128 + 10 * level : 208 + 12 * level;
                if (!amplitudeControl) {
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
        game.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest req){
                if(camera!=null||!cameraOrigin(req)){req.deny();return;}
                if(checkSelfPermission(android.Manifest.permission.CAMERA)==android.content.pm.PackageManager.PERMISSION_GRANTED)
                    req.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                else{
                    camera=req;
                    requestPermissions(new String[]{android.Manifest.permission.CAMERA},24);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest req){if(camera==req)camera=null;}
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(game, "BunsRoom",
                Collections.singleton("https://appassets.androidplatform.net"),
                (view, message, origin, mainFrame, reply) -> {
                    if (!mainFrame || !HOME.equals(view.getUrl()))return;
                    String msg=message.getData();
                    if(msg==null||msg.length()>2048)return;
                    if(msg.equals("close")){stopRoom();return;}
                    if(msg.startsWith("open:")){
                        stopRoom();
                        int generation=roomGeneration;
                        new Thread(()->{
                            try{
                                java.util.List<java.net.InetAddress> ips=LanRoom.networks();
                                int pick=Integer.parseInt(msg.substring(5))%ips.size();
                                LanRoom created=new LanRoom(ips.get(pick));
                                runOnUiThread(()->{
                                    if(roomGeneration!=generation){created.close();return;}
                                    room=created;
                                    game.setKeepScreenOn(true);
                                    reply.postMessage("{\"code\":"+JSONObject.quote(room.code())+",\"count\":"+ips.size()+"}");
                                });
                            }catch(Exception error){
                                runOnUiThread(()->{if(roomGeneration==generation)reply.postMessage("{\"error\":true}");});
                            }
                        },"SideStep-Bind").start();
                    }else if(msg.startsWith("join:")){
                        stopRoom();
                        try{
                            partner=new LanRoom.Partner(msg.substring(5));
                            game.setKeepScreenOn(true);
                            reply.postMessage("{\"joined\":true}");
                        }catch(Exception e){reply.postMessage("{\"error\":true}");}
                    }else if(msg.startsWith("sync:")&&partner!=null){
                        int generation=roomGeneration;
                        LanRoom.Partner client=partner;
                        joinWorker.execute(()->{
                            try{
                                String data=client.sync(msg.substring(5));
                                runOnUiThread(()->{if(generation==roomGeneration)reply.postMessage(data);});
                            }catch(Exception e){
                                runOnUiThread(()->{if(generation==roomGeneration)reply.postMessage("{\"retry\":true}");});
                            }
                        });
                    }else if(msg.startsWith("sync:")){
                        try{reply.postMessage(room.host(msg.substring(5)));}
                        catch(Exception e){reply.postMessage("{\"closed\":true}");}
                    }
                });
            WebViewCompat.addWebMessageListener(game, "BunsRoute",
                Collections.singleton("https://appassets.androidplatform.net"),
                (view, message, origin, mainFrame, reply) -> {
                    if (mainFrame && HOME.equals(view.getUrl()) && "check".equals(message.getData()))
                        reply.postMessage(bluetoothOutput() ? "bt" : "other");
                });
            WebViewCompat.addWebMessageListener(game, "BunsPose",
                Collections.singleton("https://appassets.androidplatform.net"),
                (view, message, origin, mainFrame, reply) -> {
                    if (mainFrame && HOME.equals(view.getUrl())) trackPose("start".equals(message.getData()));
                });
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
        // Query hardware once on foregrounding, outside the timing-sensitive
        // WebView callback for each drum strike.
        try {
            motor = getSystemService(Vibrator.class);
            if (motor != null && !motor.hasVibrator()) motor = null;
            amplitudeControl = motor != null && motor.hasAmplitudeControl();
        } catch (RuntimeException ignored) { motor = null; }
        updater.resume();
    }

    @Override protected void onDestroy() {
        stopRoom();
        joinWorker.shutdownNow();camera=null;
        updater.close();
        super.onDestroy();
    }

    @Override protected void onPause() {
        stopRoom();
        trackPose(false);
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
