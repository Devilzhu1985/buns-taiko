package io.github.devilzhu1985.bunstaiko.audition;
import android.app.Activity;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.net.Uri;
import java.io.*;
import java.util.Collections;

public final class MainActivity extends Activity {
    private WebView game;
    private static final String HOME="https://appassets.androidplatform.net/index.html";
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


    public final class Haptics {
        @JavascriptInterface public void postMessage(final String key) {
            runOnUiThread(() -> {
                if(game!=null && HOME.equals(game.getUrl()))drumPulse(key);
            });
        }
    }
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        game=new WebView(this);
        game.setBackgroundColor(0xff151630);
        WebSettings s=game.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        game.addJavascriptInterface(new Haptics(),"BunsHaptic");
        game.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                Uri url=req.getUrl();
                String path=url.getPath();
                if("https".equals(url.getScheme()) && "appassets.androidplatform.net".equals(url.getAuthority()) &&
                        "GET".equals(req.getMethod()) && path!=null && path.matches("/[a-zA-Z0-9_./-]+") && !path.contains("..")){
                    String ext=path.substring(path.lastIndexOf('.')+1);
                    String type=ext.equals("html")?"text/html":ext.equals("css")?"text/css":
                      ext.equals("js")?"application/javascript":ext.equals("mp3")?"audio/mpeg":
                      ext.equals("wav")?"audio/wav":ext.equals("png")?"image/png":ext.equals("webp")?"image/webp":null;
                    if(type!=null)try{
                        WebResourceResponse result=new WebResourceResponse(type,
                          type.startsWith("text")||ext.equals("js")?"UTF-8":null,getAssets().open(path.substring(1)));
                        result.setResponseHeaders(Collections.singletonMap("Cache-Control","no-store"));
                        return result;
                    }catch(IOException missing){}
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),null);
            }
        });
        setContentView(game);
        hideSystemBars();
        game.loadUrl(HOME);
    }
    @Override public void onBackPressed(){
        game.evaluateJavascript("Boolean(window.onBack && window.onBack())",value->{
            if(!"true".equals(value))finish();
        });
    }
    @Override protected void onPause(){
        if(game!=null)game.evaluateJavascript("window.handleBackground && window.handleBackground()",null);
        super.onPause();
    }
    @Override protected void onDestroy(){
        if(game!=null){game.removeJavascriptInterface("BunsHaptic");game.destroy();game=null;}
        super.onDestroy();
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


}
