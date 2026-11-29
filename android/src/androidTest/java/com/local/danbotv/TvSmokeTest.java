package com.local.danbotv;

import android.app.Activity;
import android.app.Instrumentation;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.view.View;
import android.view.ViewGroup;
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
    private Activity activity;
    private WebView web;

    @Before public void launch() throws Exception {
        media.setDispatcher(new Dispatcher() {
            @Override public MockResponse dispatch(RecordedRequest request) {
                String file = request.getRequestUrl().encodedPath().substring(1);
                try (InputStream in = device.getContext().getAssets().open(file)) {
                    Buffer data = new Buffer().readFrom(in);
                    MockResponse response = new MockResponse().setHeader("Accept-Ranges","bytes");
                    String range = request.getHeader("Range");
                    if (range != null && range.matches("bytes=[0-9]+-[0-9]*")) {
                        String[] bounds = range.substring(6).split("-", -1);
                        long size = data.size(), start = Long.parseLong(bounds[0]);
                        long last = bounds[1].isEmpty() ? size-1 : Math.min(size-1, Long.parseLong(bounds[1]));
                        if (start > last) return response.setResponseCode(416);
                        data.skip(start);
                        Buffer slice = new Buffer();
                        slice.write(data, last-start+1);
                        data = slice;
                        response.setResponseCode(HttpURLConnection.HTTP_PARTIAL)
                            .setHeader("Content-Range","bytes " + start + "-" + last + "/" + size);
                    }
                    String type = file.endsWith(".m3u8") ? "application/vnd.apple.mpegurl" :
                        file.endsWith(".ts") ? "video/mp2t" : "video/mp4";
                    return response.setHeader("Content-Type",type).setBody(data);
                } catch (Exception error) { return new MockResponse().setResponseCode(404); }
            }
        });
        media.start();
        Intent intent = new Intent().setClassName(device.getTargetContext(), "com.local.danbotv.TvActivity")
            .setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        activity = device.startActivitySync(intent);
        device.runOnMainSync(() -> web = findWeb(activity.findViewById(android.R.id.content)));
        waitFor("!!(window.GarageVaultPlayer && document.querySelector('.card'))");
    }
    private WebView findWeb(View root) {
        if (root instanceof WebView) return (WebView)root;
        if (root instanceof ViewGroup) {
            ViewGroup group = (ViewGroup)root;
            for (int i = 0; i < group.getChildCount(); i++) {
                WebView found = findWeb(group.getChildAt(i));
                if (found != null) return found;
            }
        }
        return null;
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
        // Home moves focus to the featured film once the initial catalog arrives.
        waitFor("!!document.querySelector('[data-key=hero-play]')");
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
        String expectedFile = expectedHeight == 2160 ? "master.m3u8" : "hd.m3u8";
        assertEquals("true", js("window.testRenditionUrl.endsWith('" + expectedFile + "')"));
    }

    @Test public void playsUhdHlsOnTheTclProfile() throws Exception {
        org.junit.Assume.assumeTrue("tcl-65a400-pro".equals(
            InstrumentationRegistry.getArguments().getString("tvProfile")));
        String url = JSONObject.quote(media.url("/tcl-uhd.m3u8").toString());
        js("GarageVaultPlayer.open({title:'4K',urls:[" + url + "]})");
        waitFor("GarageVaultPlayer.state().phase === 'playing' && document.getElementById('video').currentTime > 0.5"
            + " && document.getElementById('video').videoWidth === 3840 && document.getElementById('video').videoHeight === 2160");
    }

    // Check pixels from the composited TV screen. A running audio clock or decoder size alone
    // would pass when the video plane is black, frozen, or covered by the web interface.
    private void expectColor(int rgb, int floorSeconds) throws Exception {
        String atTarget = "document.getElementById('video').currentTime >= " + floorSeconds;
        waitFor(atTarget);
        long timeout = SystemClock.elapsedRealtime() + 7000;
        int pixel = 0;
        do {
            Bitmap screen = device.getUiAutomation().takeScreenshot();
            assertNotNull(screen);
            pixel = screen.getPixel(screen.getWidth()*2/3, screen.getHeight()*2/5);
            screen.recycle();
            if (Math.abs(Color.red(pixel)-Color.red(rgb)) < 95
                && Math.abs(Color.green(pixel)-Color.green(rgb)) < 95
                && Math.abs(Color.blue(pixel)-Color.blue(rgb)) < 95) return;
            SystemClock.sleep(160);
        } while (SystemClock.elapsedRealtime() < timeout);
        fail("Expected picture " + Integer.toHexString(rgb) + " got " + Integer.toHexString(pixel) + " at "
            + js("document.getElementById('video').currentTime"));
    }

    @Test public void visibleFramesAfterRemoteSeeks() throws Exception {
        org.junit.Assume.assumeTrue("tcl-65a400-pro".equals(InstrumentationRegistry.getArguments().getString("tvProfile")));
        for (String file : new String[]{"seek.mp4", "seek-4k.m3u8"}) {
            String url = JSONObject.quote(media.url("/" + file).toString());
            js("GarageVaultPlayer.open({title:'Seek test',urls:[" + url + "],start:2})");
            waitFor("GarageVaultPlayer.state().phase === 'playing'");
            expectColor(Color.RED, 1);
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_MEDIA_FAST_FORWARD);
            expectColor(Color.GREEN, 10);
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_RIGHT);
            expectColor(Color.BLUE, 20);
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_MEDIA_PAUSE);
            waitFor("GarageVaultPlayer.state().phase === 'paused'");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_MEDIA_REWIND);
            expectColor(Color.GREEN, 10);
            assertEquals("true", js("document.getElementById('video').paused"));
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_RIGHT);
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_RIGHT);
            expectColor(Color.YELLOW, 30);
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_MEDIA_PLAY);
            waitFor("GarageVaultPlayer.state().phase === 'playing'");
            if (file.endsWith(".m3u8")) assertEquals("3840", js("document.getElementById('video').videoWidth"));
            js("GarageVaultPlayer.close()");
        }
    }

    // Both MP4 dimension fields report 853 x 480. The H.264 sequence header specifies 854 x 480.
    @Test public void decodesAvcWhenTheMp4RoundsItsWidthDown() throws Exception {
        org.junit.Assume.assumeTrue("tcl-65a400-pro".equals(InstrumentationRegistry.getArguments().getString("tvProfile")));
        String url = JSONObject.quote(media.url("/rounded-width.mp4").toString());
        js("GarageVaultPlayer.open({title:'AVC',urls:[" + url + "]})");
        waitFor("GarageVaultPlayer.state().phase === 'playing'");
        expectColor(Color.RED, 0);
    }

    @Test public void audioOnlyMovieLineFallsBackToVideo() throws Exception {
        org.junit.Assume.assumeTrue("tcl-65a400-pro".equals(InstrumentationRegistry.getArguments().getString("tvProfile")));
        String audio = JSONObject.quote(media.url("/audio-only.m4a").toString());
        String video = JSONObject.quote(media.url("/seek.mp4").toString());
        js("GarageVaultPlayer.open({title:'Movie',urls:[" + audio + "," + video + "]})");
        waitFor("GarageVaultPlayer.state().index === 1 && GarageVaultPlayer.state().phase === 'playing'");
        expectColor(Color.RED, 0);
    }

    @Test public void detailBannersFollowTheirTitles() throws Exception {
        org.junit.Assume.assumeTrue("tcl-65a400-pro".equals(InstrumentationRegistry.getArguments().getString("tvProfile")));
        try (InputStream fixture = device.getContext().getAssets().open("detail-check.js")) {
            js(new Buffer().readFrom(fixture).readUtf8());
        }
        for (int i = 0; i < 3; i++) {
            waitFor("document.querySelectorAll('.shelf .card:not(.ghost):not(.more)').length >= 3");
            js("document.querySelectorAll('.shelf .card:not(.ghost):not(.more)')[" + i + "].focus()");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
            waitFor("!!document.querySelector('.detail-hero')");
            assertEquals("true", js("window.checkTitleLayout()"));
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
            waitFor("!document.querySelector('.detail') && document.getElementById('ambient').parentNode === document.body");
        }
    }

    @Test public void playMp4AndHls() throws Exception {
        for (String file : new String[]{"sample.mp4","sample.m3u8"}) {
            String url = JSONObject.quote(media.url("/" + file).toString());
            js("GarageVaultPlayer.open({title:'测试',urls:[" + url + "],start:4})");
            waitFor("GarageVaultPlayer.state().phase === 'playing' && document.getElementById('video').currentTime > 4.1 && document.getElementById('video').videoWidth === 160");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_MEDIA_PAUSE);
            waitFor("GarageVaultPlayer.state().phase === 'paused'");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
            waitFor("!GarageVaultPlayer.isOpen()");
        }
    }
}
