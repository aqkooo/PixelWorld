package dev.pixelworld;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** A full-screen shell. The game itself is one page in assets, served from a private address. */
public class MainActivity extends Activity {
    static final String HOST = "pixelworld.local";
    static final int PICK = 1;
    private WebView web;
    private ValueCallback<Uri[]> picked;
    private long lastBack;
    private final android.os.Handler rest = new android.os.Handler(android.os.Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        open();
    }

    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(34, 39, 42));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Host(), "PixelHost");
        web.setWebViewClient(new Local());
        web.setWebChromeClient(new Chrome());
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    /** Back closes the top window of the game first. A second press sends the app to the background, where the page still finishes its automatic save. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.pixelBack&&pixelBack())", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if ("true".equals(handled)) return;
                long now = System.currentTimeMillis();
                if (now - lastBack < 2500) { moveTaskToBack(true); return; }
                lastBack = now;
                toast("Ещё раз «Назад», чтобы выйти. Игра сохранится сама.");
            }
        });
    }

    /** A hidden page writes the world once. Its timers stop a little later so that the save can finish. */
    private final Runnable sleep = new Runnable() { @Override public void run() { web.pauseTimers(); } };
    @Override protected void onPause() { super.onPause(); web.onPause(); rest.postDelayed(sleep, 5000); }
    @Override protected void onResume() { super.onResume(); rest.removeCallbacks(sleep); web.resumeTimers(); web.onResume(); }
    @Override protected void onDestroy() { rest.removeCallbacks(sleep); web.destroy(); super.onDestroy(); }

    private void toast(String text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    private class Local extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (HOST.equals(u.getHost()) && "/index.html".equals(u.getPath())) {
                try { return new WebResourceResponse("text/html", "utf-8", getAssets().open("PixelWorld.html")); } catch (IOException e) { /* 404 below */ }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) { return !HOST.equals(req.getUrl().getHost()); }

        /** A huge world can exhaust the page process. Start it again instead of closing the app. */
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
            v.destroy();
            open();
            toast("Игре не хватило памяти, она запущена заново.");
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> result, FileChooserParams params) {
            if (picked != null) picked.onReceiveValue(null);
            picked = result;
            // .pxw has no registered type, so every file has to be offered.
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { picked = null; return false; }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code != PICK || picked == null) return;
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        picked.onReceiveValue(u == null ? null : new Uri[] {u});
        picked = null;
    }

    class Host {
        /** Writes a file the player asked for and returns where it is, or "" on failure. */
        @JavascriptInterface
        public String save(String name, String type, String base64) {
            String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues c = new ContentValues();
                    c.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
                    c.put(MediaStore.MediaColumns.MIME_TYPE, type);
                    c.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/PixelWorld");
                    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c);
                    if (u == null) return "";
                    try (OutputStream out = getContentResolver().openOutputStream(u)) { out.write(bytes); }
                    return "Загрузки/PixelWorld/" + safe;
                }
                File f = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), safe);
                try (OutputStream out = new FileOutputStream(f)) { out.write(bytes); }
                return f.getPath();
            } catch (IOException | RuntimeException e) {
                return "";
            }
        }
    }
}
