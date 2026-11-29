package com.local.danbotv;

import android.app.Activity;
import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public abstract class CatalogActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final String POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
        + "img-src 'self' http: https: data: android-webview-video-poster:; media-src http: https:; connect-src 'self'; "
        + "frame-src 'none'; base-uri 'none'; form-action 'none'";
    private final CatalogNetwork network = new CatalogNetwork();
    WebView web;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.isForMainFrame() || !HOME.equals(request.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getEncodedAuthority())) {
                    return request.isForMainFrame() ? missing() : null;
                }
                if (!"GET".equals(request.getMethod())) return missing();
                String path = uri.getPath();
                if ("/read".equals(path)) {
                    if (request.isForMainFrame() || !"1".equals(request.getRequestHeaders().get("X-Garage-Catalog"))) return missing();
                    return network.open(uri);
                }
                if (path == null || !path.matches("/[a-zA-Z0-9_./-]+") || path.contains("..")) return missing();
                try {
                    Map<String,String> headers = new HashMap<>();
                    headers.put("Content-Security-Policy", POLICY);
                    headers.put("Cache-Control", "no-store");
                    String type = mime(path);
                    return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null,
                        200, "OK", headers, getAssets().open(path.substring(1)));
                } catch (IOException e) { return missing(); }
            }
        });
        web.setFocusableInTouchMode(true);
        mountCatalog(web);
        web.requestFocus();
        web.loadUrl(HOME);
    }

    void mountCatalog(WebView view) {
        setContentView(view);
    }

    private static String mime(String path) {
        String extension = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        switch (extension) {
            case "html": return "text/html";
            case "css": return "text/css";
            case "js": return "text/javascript";
            case "png": return "image/png";
            case "webp": return "image/webp";
            case "jpg": return "image/jpeg";
            default: return "text/plain";
        }
    }
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", Collections.emptyMap(),
            new ByteArrayInputStream("Not found".getBytes(StandardCharsets.UTF_8)));
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.GarageVaultBack && window.GarageVaultBack())", handled -> {
            if ("false".equals(handled) && !isFinishing()) finish();
        });
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getKeyCode() == KeyEvent.KEYCODE_DPAD_CENTER && event.getAction() == KeyEvent.ACTION_UP) {
            boolean handled = super.dispatchKeyEvent(event);
            web.evaluateJavascript("document.activeElement.matches('input[type=search]') && !document.activeElement.value", emptySearch -> {
                if ("true".equals(emptySearch)) {
                    InputMethodManager ime = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                    ime.showSoftInput(web, InputMethodManager.SHOW_IMPLICIT);
                }
            });
            return handled;
        }
        int code;
        switch (event.getKeyCode()) {
            case KeyEvent.KEYCODE_MEDIA_PLAY: code = 415; break;
            case KeyEvent.KEYCODE_MEDIA_PAUSE: code = 19; break;
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: code = 179; break;
            case KeyEvent.KEYCODE_MEDIA_STOP: code = 413; break;
            case KeyEvent.KEYCODE_MEDIA_REWIND: code = 412; break;
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: code = 417; break;
            default: return super.dispatchKeyEvent(event);
        }
        if (event.getAction() == KeyEvent.ACTION_DOWN && web != null) {
            web.evaluateJavascript("window.GarageVaultPlayer && window.GarageVaultPlayer.handleKey({keyCode:" + code + "})", null);
        }
        return true;
    }

    @Override protected void onPause() {
        web.evaluateJavascript("document.getElementById('video') && document.getElementById('video').pause()", null);
        web.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }
    @Override protected void onDestroy() {
        network.close();
        setContentView(new View(this));
        web.destroy();
        super.onDestroy();
    }
}
