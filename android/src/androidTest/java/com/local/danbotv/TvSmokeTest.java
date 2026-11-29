package com.local.danbotv;

import android.app.Instrumentation;
import android.content.Intent;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.webkit.WebView;
import androidx.test.platform.app.InstrumentationRegistry;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import okhttp3.mockwebserver.Dispatcher;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import okhttp3.mockwebserver.RecordedRequest;
import okio.Buffer;
import static org.junit.Assert.*;

public class TvSmokeTest {
    private final Instrumentation device = InstrumentationRegistry.getInstrumentation();
    private final MockWebServer media = new MockWebServer();
    private TvActivity activity;
    private WebView web;

    @Before public void launch() throws Exception {
        media.setDispatcher(new Dispatcher() {
            @Override public MockResponse dispatch(RecordedRequest request) {
                String file = request.getRequestUrl().encodedPath().substring(1);
                try (InputStream in = device.getContext().getAssets().open(file)) {
                    Buffer data = new Buffer().readFrom(in);
                    MockResponse response = new MockResponse().setHeader("Accept-Ranges","bytes");
                    String range = request.getHeader("Range");
                    if (range != null && range.matches("bytes=[0-9]+-")) {
                        long start = Long.parseLong(range.substring(6,range.length()-1));
                        long size = data.size();
                        if (start >= size) return response.setResponseCode(416);
                        data.skip(start);
                        response.setResponseCode(HttpURLConnection.HTTP_PARTIAL)
                            .setHeader("Content-Range","bytes " + start + "-" + (size-1) + "/" + size);
                    }
                    String type = file.endsWith(".m3u8") ? "application/vnd.apple.mpegurl" :
                        file.endsWith(".ts") ? "video/mp2t" : "video/mp4";
                    return response.setHeader("Content-Type",type).setBody(data);
                } catch (Exception error) { return new MockResponse().setResponseCode(404); }
            }
        });
        media.start();
        Intent intent = new Intent(device.getTargetContext(), TvActivity.class)
            .setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        activity = (TvActivity) device.startActivitySync(intent);
        device.runOnMainSync(() -> web = (WebView)((android.view.ViewGroup)activity.findViewById(android.R.id.content)).getChildAt(0));
        waitFor("!!(window.GarageVaultPlayer && document.querySelector('.card'))");
    }
    @After public void shutdown() throws Exception {
        if (activity != null) device.runOnMainSync(activity::finish);
        media.shutdown();
    }
    private String js(String expression) throws Exception {
        ArrayBlockingQueue<String> result = new ArrayBlockingQueue<>(1);
        device.runOnMainSync(() -> web.evaluateJavascript(expression, value -> result.add(value == null ? "null" : value)));
        return result.poll(5,TimeUnit.SECONDS);
    }
    private void waitFor(String expression) throws Exception {
        long end = SystemClock.elapsedRealtime() + 24000;
        do {
            if ("true".equals(js(expression))) return;
            SystemClock.sleep(150);
        } while (SystemClock.elapsedRealtime() < end);
        fail(expression + "  " + js("({phase:window.GarageVaultPlayer && GarageVaultPlayer.state(),focus:document.activeElement.outerHTML.slice(0,100)})"));
    }
    @Test public void remoteAndCatalog() throws Exception {
        assertEquals("15", js("GarageVaultPlatform.catalog('sources',{}).sites.length"));
        js("document.querySelector('[data-tab=home]').focus()");
        device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_RIGHT);
        waitFor("document.activeElement.dataset.tab === 'movie'");
        device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
        waitFor("document.querySelector('[data-tab=movie]').hasAttribute('aria-current')");
        device.sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
        waitFor("document.querySelector('[data-tab=home]').hasAttribute('aria-current')");
    }
    @Test public void selectsTheRenditionForTheInstalledProfile() throws Exception {
        String profile = InstrumentationRegistry.getArguments().getString("tvProfile", "z7x");
        int expectedHeight = "tcl-65a400-pro".equals(profile) ? 2160 : 1080;
        try (InputStream fixture = device.getContext().getAssets().open("profile-check.js")) {
            js(new Buffer().readFrom(fixture).readUtf8());
        }
        waitFor("window.testRenditionHeight === " + expectedHeight);
    }

    @Test public void playsUhdHlsOnTheTclProfile() throws Exception {
        org.junit.Assume.assumeTrue("tcl-65a400-pro".equals(
            InstrumentationRegistry.getArguments().getString("tvProfile")));
        String url = JSONObject.quote(media.url("/tcl-uhd.m3u8").toString());
        js("GarageVaultPlayer.open({title:'4K',urls:[" + url + "]})");
        waitFor("GarageVaultPlayer.state().phase === 'playing' && document.querySelector('video').currentTime > 0.5"
            + " && document.querySelector('video').videoWidth === 3840 && document.querySelector('video').videoHeight === 2160");
    }

    @Test public void playMp4AndHls() throws Exception {
        for (String file : new String[]{"sample.mp4","sample.m3u8"}) {
            String url = JSONObject.quote(media.url("/" + file).toString());
            js("GarageVaultPlayer.open({title:'测试',urls:[" + url + "],start:4})");
            waitFor("GarageVaultPlayer.state().phase === 'playing' && document.querySelector('video').currentTime > 4.1 && document.querySelector('video').videoWidth === 160");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_MEDIA_PAUSE);
            waitFor("GarageVaultPlayer.state().phase === 'paused'");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
            waitFor("!GarageVaultPlayer.isOpen()");
        }
    }
}
