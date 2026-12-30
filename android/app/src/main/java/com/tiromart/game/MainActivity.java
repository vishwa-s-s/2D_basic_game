package com.tiromart.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Lean offline Android host for the TIRO MART first-person 3D supermarket simulator.
 * Serves packaged web assets over a virtual HTTPS origin and provides an atomic
 * file-backed save bridge inside app-private storage (survives force-stop & updates).
 */
public class MainActivity extends Activity {
    private static final String ASSET_HOST = "appassets.tiromart.local";
    private static final String ASSET_ORIGIN = "https://" + ASSET_HOST;
    private static final String START_URL = ASSET_ORIGIN + "/index.html";
    private static final String ASSET_ROOT = "www";
    private static final int BG_COLOR = Color.parseColor("#0f172a");

    private static final Map<String, String> MIME_TYPES;

    static {
        Map<String, String> map = new HashMap<>();
        map.put("html", "text/html");
        map.put("htm", "text/html");
        map.put("js", "text/javascript");
        map.put("mjs", "text/javascript");
        map.put("css", "text/css");
        map.put("json", "application/json");
        map.put("svg", "image/svg+xml");
        map.put("png", "image/png");
        map.put("jpg", "image/jpeg");
        map.put("jpeg", "image/jpeg");
        map.put("webp", "image/webp");
        map.put("ico", "image/x-icon");
        map.put("woff2", "font/woff2");
        map.put("woff", "font/woff");
        map.put("mp3", "audio/mpeg");
        map.put("ogg", "audio/ogg");
        map.put("wav", "audio/wav");
        MIME_TYPES = Collections.unmodifiableMap(map);
    }

    /**
     * Thread-safe atomic save store backed by Context.getFilesDir().
     * Never throws to JS and never overwrites a valid save with corrupt data.
     */
    public static final class SaveBridge {
        private static final Object LOCK = new Object();
        private static final String PRIMARY_NAME = "tiromart_save_v2.json";
        private static final String BACKUP_NAME = "tiromart_save_v2.bak";
        private static final String TMP_NAME = "tiromart_save_v2.tmp";
        private static final String BAK_TMP_NAME = "tiromart_save_v2.bak.tmp";

        private final File filesDir;

        SaveBridge(Context context) {
            this.filesDir = context.getFilesDir();
        }

        @JavascriptInterface
        public boolean writeSave(String json) {
            if (json == null || json.isEmpty()) {
                return false;
            }
            if (!isValidSaveJson(json)) {
                return false;
            }
            synchronized (LOCK) {
                File primary = new File(filesDir, PRIMARY_NAME);
                File backup = new File(filesDir, BACKUP_NAME);
                File tmp = new File(filesDir, TMP_NAME);
                File bakTmp = new File(filesDir, BAK_TMP_NAME);
                try {
                    byte[] payload = json.getBytes(StandardCharsets.UTF_8);
                    writeFileSynced(tmp, payload);

                    // Promote the previous valid primary save to backup atomically.
                    if (primary.exists() && primary.isFile()) {
                        String existing = readFileUtf8(primary);
                        if (isValidSaveJson(existing)) {
                            writeFileSynced(bakTmp, existing.getBytes(StandardCharsets.UTF_8));
                            atomicMove(bakTmp, backup);
                        }
                    }

                    atomicMove(tmp, primary);
                    return true;
                } catch (Exception e) {
                    return false;
                }
            }
        }

        @JavascriptInterface
        public String readSave() {
            synchronized (LOCK) {
                File primary = new File(filesDir, PRIMARY_NAME);
                File backup = new File(filesDir, BACKUP_NAME);
                File tmp = new File(filesDir, TMP_NAME);

                if (primary.exists() && primary.isFile()) {
                    try {
                        String data = readFileUtf8(primary);
                        if (isValidSaveJson(data)) {
                            return data;
                        }
                    } catch (IOException ignored) {
                    }
                }

                if (backup.exists() && backup.isFile()) {
                    try {
                        String data = readFileUtf8(backup);
                        if (isValidSaveJson(data)) {
                            try {
                                writeFileSynced(tmp, data.getBytes(StandardCharsets.UTF_8));
                                atomicMove(tmp, primary);
                            } catch (Exception ignored) {
                            }
                            return data;
                        }
                    } catch (IOException ignored) {
                    }
                }
                return "";
            }
        }

        @JavascriptInterface
        public boolean hasSave() {
            return !readSave().isEmpty();
        }

        @JavascriptInterface
        public boolean clearSave() {
            synchronized (LOCK) {
                boolean ok = true;
                String[] names = {PRIMARY_NAME, BACKUP_NAME, TMP_NAME, BAK_TMP_NAME};
                for (String name : names) {
                    File f = new File(filesDir, name);
                    if (f.exists() && !f.delete()) {
                        ok = false;
                    }
                }
                return ok;
            }
        }

        private static boolean isValidSaveJson(String raw) {
            if (raw == null || raw.length() < 16) {
                return false;
            }
            try {
                JSONObject obj = new JSONObject(raw);
                return obj.has("schemaVersion") && obj.has("checksum") && obj.has("level");
            } catch (Exception e) {
                return false;
            }
        }

        private static void writeFileSynced(File file, byte[] bytes) throws IOException {
            FileOutputStream fos = new FileOutputStream(file, false);
            try {
                fos.write(bytes);
                fos.flush();
                fos.getFD().sync();
            } finally {
                try {
                    fos.close();
                } catch (IOException ignored) {
                }
            }
        }

        private static String readFileUtf8(File file) throws IOException {
            FileInputStream fis = new FileInputStream(file);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            try {
                byte[] buf = new byte[4096];
                int n;
                while ((n = fis.read(buf)) >= 0) {
                    bos.write(buf, 0, n);
                }
                return new String(bos.toByteArray(), StandardCharsets.UTF_8);
            } finally {
                try {
                    fis.close();
                } catch (IOException ignored) {
                }
            }
        }

        private static void atomicMove(File src, File dst) throws IOException {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    Files.move(
                        src.toPath(),
                        dst.toPath(),
                        StandardCopyOption.REPLACE_EXISTING,
                        StandardCopyOption.ATOMIC_MOVE
                    );
                    return;
                } catch (IOException atomicUnsupported) {
                    Files.move(
                        src.toPath(),
                        dst.toPath(),
                        StandardCopyOption.REPLACE_EXISTING
                    );
                    return;
                }
            }
            if (!src.renameTo(dst)) {
                if (dst.exists() && !dst.delete()) {
                    throw new IOException("Could not replace " + dst.getName());
                }
                if (!src.renameTo(dst)) {
                    throw new IOException("Could not rename " + src.getName() + " to " + dst.getName());
                }
            }
        }
    }

    private WebView webView;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.requestFeature(Window.FEATURE_NO_TITLE);
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        window.getDecorView().setBackgroundColor(BG_COLOR);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false);
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG_COLOR);
        root.setLayoutParams(new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        webView = new WebView(this);
        webView.setBackgroundColor(BG_COLOR);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setVerticalScrollBarEnabled(false);
        webView.setLongClickable(false);
        webView.setHapticFeedbackEnabled(false);
        webView.setOnLongClickListener(v -> true);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.addJavascriptInterface(new SaveBridge(getApplicationContext()), "TiroNativeSave");

        final AssetManager assets = getAssets();
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                return !(url != null && ASSET_HOST.equalsIgnoreCase(url.getHost()));
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (url == null) {
                    return null;
                }
                if (!"https".equalsIgnoreCase(url.getScheme())
                    || !ASSET_HOST.equalsIgnoreCase(url.getHost())) {
                    return emptyResponse(404, "Not Found");
                }

                String rawPath = url.getPath();
                if (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath)) {
                    rawPath = "/index.html";
                }
                if ("/favicon.ico".equals(rawPath)) {
                    return emptyResponse(204, "No Content");
                }

                String cleanPath = rawPath.startsWith("/") ? rawPath.substring(1) : rawPath;
                if (cleanPath.contains("..") || cleanPath.contains("\\")) {
                    return emptyResponse(403, "Forbidden");
                }

                String assetPath = ASSET_ROOT + "/" + cleanPath;
                try {
                    InputStream stream = assets.open(assetPath);
                    String ext = getExtension(cleanPath);
                    String mime = MIME_TYPES.getOrDefault(ext, "application/octet-stream");
                    String encoding = isTextMime(mime) ? "UTF-8" : null;

                    Map<String, String> headers = new HashMap<>();
                    headers.put("Access-Control-Allow-Origin", ASSET_ORIGIN);
                    headers.put("X-Content-Type-Options", "nosniff");
                    headers.put("Cache-Control", "no-cache");

                    return new WebResourceResponse(mime, encoding, 200, "OK", headers, stream);
                } catch (IOException e) {
                    return emptyResponse(404, "Not Found");
                }
            }
        });

        root.addView(webView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));
        setContentView(root);
        applyImmersiveMode();

        if (savedInstanceState == null) {
            webView.loadUrl(START_URL);
        } else {
            webView.restoreState(savedInstanceState);
        }
    }

    private void flushWebSave(String reason) {
        if (webView != null) {
            webView.evaluateJavascript(
                "window.__tiroMartFlushSave && window.__tiroMartFlushSave('" + reason + "');",
                null
            );
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        flushWebSave("saveInstanceState");
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveMode();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.resumeTimers();
        }
        applyImmersiveMode();
    }

    @Override
    protected void onPause() {
        flushWebSave("lifecycle");
        if (webView != null) {
            webView.onPause();
            webView.pauseTimers();
        }
        super.onPause();
    }

    @Override
    protected void onStop() {
        flushWebSave("stop");
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            flushWebSave("destroy");
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) {
                parent.removeView(webView);
            }
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript(
            "(function(){try{return window.__tiroMartBackButton?!!window.__tiroMartBackButton():false;}catch(e){return false;}})()",
            value -> {
                if (!"true".equals(value)) {
                    flushWebSave("backExit");
                    runOnUiThread(MainActivity.super::onBackPressed);
                }
            }
        );
    }

    @SuppressWarnings("deprecation")
    private void applyImmersiveMode() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
            }
        } else {
            window.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
            );
        }
    }

    private static String getExtension(String path) {
        int dot = path.lastIndexOf('.');
        if (dot < 0 || dot == path.length() - 1) {
            return "";
        }
        return path.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private static boolean isTextMime(String mime) {
        return mime.startsWith("text/")
            || "application/json".equals(mime)
            || "image/svg+xml".equals(mime);
    }

    private static WebResourceResponse emptyResponse(int statusCode, String reason) {
        return new WebResourceResponse(
            "text/plain",
            "UTF-8",
            statusCode,
            reason,
            Collections.emptyMap(),
            new ByteArrayInputStream(new byte[0])
        );
    }
}
