package com.local.danbotv;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.os.Build;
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
import java.lang.reflect.Field;
import java.util.LinkedHashMap;
import java.util.Map;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import okhttp3.Call;
import okhttp3.HttpUrl;
import okhttp3.OkHttpClient;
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

    private final Map<Field, Object> realBuild = new LinkedHashMap<>();

    // Only the instrumented app process sees these firmware fields. The shipped APK
    // still reads android.os.Build on its normal startup path, even under test.
    private void emulateIdentity() throws Exception {
        String identity = InstrumentationRegistry.getArguments().getString("tvIdentity", "");
        if (identity.isEmpty()) return;
        String[] fields = {"MANUFACTURER", "BRAND", "MODEL", "PRODUCT", "DEVICE", "BOARD", "HARDWARE"};
        String[] values;
        switch (identity) {
            case "r55-firmware":
                values = new String[]{"Hisense", "Hisense", "VIDAA_TV", "VIDAA_TV", "MT9603", "V1KR_WIFI6", "mt9952"};
                break;
            case "tcl-model":
                values = new String[]{"TCL", "TCL", "65A400 Pro", "smart_tv", "smart_tv", "unknown", "unknown"};
                break;
            default: throw new IllegalArgumentException("Unknown test identity " + identity);
        }
        for (int i = 0; i < fields.length; i++) {
            Field field = Build.class.getField(fields[i]);
            field.setAccessible(true);
            realBuild.put(field, field.get(null));
            field.set(null, values[i]);
        }
    }

    private String profile() {
        String expected = InstrumentationRegistry.getArguments().getString("expectedProfile");
        if (expected != null) return expected;
        return InstrumentationRegistry.getArguments().getString("tvProfile", "z7x");
    }

    private boolean hasUhdPanel() {
        return "tcl-65a400-pro".equals(profile()) || "hisense-55v1kd-r".equals(profile());
    }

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
        emulateIdentity();
        openCatalog();
    }

    private void openCatalog() throws Exception {
        PackageManager packages = device.getTargetContext().getPackageManager();
        String appId = device.getTargetContext().getPackageName();
        assertNotNull("Standard launcher entry", packages.getLaunchIntentForPackage(appId));
        Intent intent = packages.getLeanbackLaunchIntentForPackage(appId);
        assertNotNull("TV launcher entry", intent);
        for (String category : new String[]{Intent.CATEGORY_LAUNCHER, Intent.CATEGORY_LEANBACK_LAUNCHER}) {
            Intent query = new Intent(Intent.ACTION_MAIN).addCategory(category).setPackage(appId);
            assertEquals("One launcher tile per launcher", 1, packages.queryIntentActivities(query, 0).size());
        }
        assertNotNull(packages.getApplicationIcon(appId));
        assertNotNull(packages.getApplicationBanner(appId));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        activity = device.startActivitySync(intent);
        attachFixtureTransport();
        device.runOnMainSync(() -> web = findWeb(activity.findViewById(android.R.id.content)));
        waitFor("!!(window.GarageVaultPlayer && document.querySelector('.card'))");
    }
    private void attachFixtureTransport() throws Exception {
        if (!"android-tv".equals(InstrumentationRegistry.getArguments().getString("tvProfile"))
                || InstrumentationRegistry.getArguments().containsKey("upgradeStage")) return;
        // These decoder tests use a local fixture. Replace the factory on this activity only.
        // The production path and every other origin keep the public address policy.
        Field transport = activity.getClass().getDeclaredField("mediaHttp");
        Field source = activity.getClass().getDeclaredField("mediaDataSource");
        transport.setAccessible(true);
        source.setAccessible(true);
        OkHttpClient guarded = (OkHttpClient) transport.get(activity);
        OkHttpClient fixture = new OkHttpClient.Builder().proxy(Proxy.NO_PROXY)
            .followRedirects(false).followSslRedirects(false).build();
        HttpUrl endpoint = media.url("/");
        Call.Factory calls = request -> {
            HttpUrl url = request.url();
            if (endpoint.scheme().equals(url.scheme()) && endpoint.host().equals(url.host())
                    && endpoint.port() == url.port()) return fixture.newCall(request);
            return guarded.newCall(request);
        };
        source.set(activity, source.getType().getConstructor(Call.Factory.class).newInstance(calls));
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
        for (Map.Entry<Field, Object> entry : realBuild.entrySet()) entry.getKey().set(null, entry.getValue());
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
        assertEquals("true", js("(() => {const ids=GarageVaultPlatform.catalog('sources',{}).sites.map(s=>s.id);"
            + "return ids.includes('xigua') && ids.includes('archive_chinese_films') && ids.includes('loc_screening_room') && !ids.includes('git_ikun')})()"));
        js("document.querySelector('[data-tab=home]').focus()");
        device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_RIGHT);
        waitFor("document.activeElement.dataset.tab === 'movie'");
        device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
        waitFor("document.querySelector('[data-tab=movie]').hasAttribute('aria-current')");
        device.sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
        waitFor("document.querySelector('[data-tab=home]').hasAttribute('aria-current')");
    }

    // Run with upgradeStage=save on the previous signed APK, then upgrade it in place
    // and run with upgradeStage=verify using the same instrumentation installation.
    @Test public void favoriteSurvivesUpgrade() throws Exception {
        String stage = InstrumentationRegistry.getArguments().getString("upgradeStage");
        org.junit.Assume.assumeNotNull(stage);
        android.content.SharedPreferences saved = device.getTargetContext().getSharedPreferences("upgradeTest", 0);
        String favorites = "localStorage.getItem('danbo.favorites')";
        if ("save".equals(stage)) {
            String card = "document.querySelector('.shelf .card:not(.ghost):not(.more)')";
            waitFor("!!" + card);
            js(card + ".focus()");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
            String button = "document.querySelector('[data-key=favorite]')";
            waitFor("!!" + button);
            if ("true".equals(js(button + ".getAttribute('aria-pressed') === 'false'"))) {
                js(button + ".focus()");
                device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
            }
            waitFor(button + ".getAttribute('aria-pressed') === 'true'");
            assertTrue(saved.edit().putString("favorites", js(favorites)).commit());
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
            waitFor("!!document.querySelector('[data-key^=fav-]')");
            // WebView batches localStorage writes. Let it flush before the runner kills
            // the process, then verify in a fresh run on the old APK before upgrading.
            device.runOnMainSync(() -> activity.moveTaskToBack(true));
            SystemClock.sleep(6000);
        } else {
            assertEquals("verify", stage);
            assertNotNull(saved.getString("favorites", null));
            assertEquals(saved.getString("favorites", null), js(favorites));
            waitFor("!!document.querySelector('[data-key^=fav-]')");
        }
    }
    @Test public void selectsTheRenditionForTheInstalledProfile() throws Exception {
        int expectedHeight = 1080;
        if (!"z7x".equals(profile())) assertEquals(JSONObject.quote(profile()), js("AndroidTvMedia.playbackProfile()"));
        if (hasUhdPanel()) expectedHeight = 2160;
        if ("android-tv".equals(profile())) {
            android.view.Display.Mode mode = activity.getWindowManager().getDefaultDisplay().getMode();
            int height = Math.min(mode.getPhysicalWidth(), mode.getPhysicalHeight());
            expectedHeight = height >= 4320 ? 4320 : height >= 2160 ? 2160 : height >= 1080 ? 1080 : 720;
        }
        try (InputStream fixture = device.getContext().getAssets().open("profile-check.js")) {
            js(new Buffer().readFrom(fixture).readUtf8());
        }
        waitFor("window.testRenditionHeight === " + expectedHeight);
        String expectedFile = "z7x".equals(profile()) ? "hd.m3u8" : "master.m3u8";
        assertEquals("true", js("window.testRenditionUrl.endsWith('" + expectedFile + "')"));
    }

    @Test public void modelChoiceSurvivesRelaunchAndReturnsToAutomatic() throws Exception {
        org.junit.Assume.assumeFalse("z7x".equals(profile()));
        String originalMode = js("AndroidTvMedia.profileMode()");
        try {
            String button = "document.querySelector('[data-key=playback-model]')";
            js("document.querySelector('[data-tab=mine]').focus()");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
            waitFor("!!" + button);
            js(button + ".focus()");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
            waitFor("!document.getElementById('picker').hidden");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_RIGHT);
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_RIGHT);
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
            waitFor("AndroidTvMedia.profileMode() === 'hisense-55v1kd-r' && " + button + ".textContent.includes('海信')");
            device.runOnMainSync(activity::finish);
            openCatalog();
            assertEquals("\"hisense-55v1kd-r\"", js("AndroidTvMedia.playbackProfile()"));
            js("document.querySelector('[data-tab=mine]').click()");
            waitFor("!!" + button);
            js(button + ".click();document.querySelector('#choices button').focus()");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
            waitFor("AndroidTvMedia.profileMode() === 'auto'");
            assertEquals(JSONObject.quote(profile()), js("AndroidTvMedia.playbackProfile()"));
        } finally {
            js("AndroidTvMedia.setProfileMode(" + originalMode + ")");
        }
    }

    @Test public void playsUhdHlsOnUhdPanels() throws Exception {
        org.junit.Assume.assumeTrue(hasUhdPanel());
        String url = JSONObject.quote(media.url("/tcl-uhd.m3u8").toString());
        js("GarageVaultPlayer.open({title:'4K',urls:[" + url + "]})");
        waitFor("GarageVaultPlayer.state().phase === 'playing' && document.getElementById('video').currentTime > 0.5"
            + " && document.getElementById('video').videoWidth === 3840 && document.getElementById('video').videoHeight === 2160");
    }

    @Test public void skipsRenditionsWiderThanTheUhdPanel() throws Exception {
        org.junit.Assume.assumeTrue(hasUhdPanel());
        String url = JSONObject.quote(media.url("/panel-limit.m3u8").toString());
        js("GarageVaultPlayer.open({title:'HD',urls:[" + url + "]})");
        waitFor("GarageVaultPlayer.state().phase === 'playing' && document.getElementById('video').videoWidth === 1280");
        expectColor(Color.RED, 1);
        // The 4096-wide URL is a sentinel. Even a failed request would violate the panel limit.
        RecordedRequest request;
        while ((request = media.takeRequest(100, TimeUnit.MILLISECONDS)) != null) {
            assertNotEquals("The player requested the over-limit rendition", "/outside-panel.m3u8", request.getPath());
        }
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
        org.junit.Assume.assumeFalse("z7x".equals(profile()));
        boolean universal = "android-tv".equals(profile());
        boolean useAdaptiveMaster = universal || "hisense-55v1kd-r".equals(profile());
        for (String file : new String[]{"seek.mp4", useAdaptiveMaster ? "adaptive.m3u8" : "seek-4k.m3u8"}) {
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
            if (file.equals("seek-4k.m3u8")) assertEquals("3840", js("document.getElementById('video').videoWidth"));
            if (file.equals("adaptive.m3u8")) {
                String decodedWidth = js("document.getElementById('video').videoWidth");
                if (universal && Integer.parseInt(js("AndroidTvMedia.displayHeight()")) < 2160) assertEquals("1280", decodedWidth);
                assertTrue("Unexpected adaptive rendition: " + decodedWidth, "1280".equals(decodedWidth) || "3840".equals(decodedWidth));
                String expected = InstrumentationRegistry.getArguments().getString("expectedAdaptiveWidth");
                if (expected != null) assertEquals(expected, decodedWidth);
            }
            js("GarageVaultPlayer.close()");
        }
    }

    @Test public void playsWide720pMovieWithItsPicture() throws Exception {
        org.junit.Assume.assumeFalse("z7x".equals(profile()));
        android.view.Display.Mode mode = activity.getWindowManager().getDefaultDisplay().getMode();
        org.junit.Assume.assumeTrue(hasUhdPanel() || Math.max(mode.getPhysicalWidth(), mode.getPhysicalHeight()) >= 1720);
        String url = JSONObject.quote(media.url("/wide-720.mp4").toString());
        js("GarageVaultPlayer.open({title:'Wide 720p',urls:[" + url + "]})");
        waitFor("GarageVaultPlayer.state().phase === 'playing' && document.getElementById('video').videoWidth === 1720");
        expectColor(Color.RED, 1);
    }

    // Both MP4 dimension fields report 853 x 480. The H.264 sequence header specifies 854 x 480.
    @Test public void decodesAvcWhenTheMp4RoundsItsWidthDown() throws Exception {
        org.junit.Assume.assumeFalse("z7x".equals(profile()));
        String url = JSONObject.quote(media.url("/rounded-width.mp4").toString());
        js("GarageVaultPlayer.open({title:'AVC',urls:[" + url + "]})");
        waitFor("GarageVaultPlayer.state().phase === 'playing'");
        expectColor(Color.RED, 0);
    }

    @Test public void audioOnlyMovieLineFallsBackToVideo() throws Exception {
        org.junit.Assume.assumeFalse("z7x".equals(profile()));
        String audio = JSONObject.quote(media.url("/audio-only.m4a").toString());
        String video = JSONObject.quote(media.url("/seek.mp4").toString());
        js("GarageVaultPlayer.open({title:'Movie',urls:[" + audio + "," + video + "]})");
        waitFor("GarageVaultPlayer.state().index === 1 && GarageVaultPlayer.state().phase === 'playing'");
        expectColor(Color.RED, 0);
    }

    @Test public void detailBannersFollowTheirTitles() throws Exception {
        org.junit.Assume.assumeFalse("z7x".equals(profile()));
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

    @Test public void retiredSourceResumesOnTheMatchingEpisode() throws Exception {
        String stage = InstrumentationRegistry.getArguments().getString("retiredStage", "test");
        try (InputStream fixture = device.getContext().getAssets().open("retired-source.js")) {
            js(new Buffer().readFrom(fixture).readUtf8());
        }
        if (!"verify".equals(stage)) js("retiredTest.seed()");
        assertEquals("true", js("retiredTest.stored()"));
        if ("save".equals(stage)) {
            device.runOnMainSync(() -> activity.moveTaskToBack(true));
            SystemClock.sleep(6000);
            return;
        }
        try {
            js("retiredTest.connect();document.querySelector('[data-tab=mine]').click()");
            String history = "document.querySelector('[data-key=history-git_ikun-9876]')";
            waitFor("!!" + history);
            js(history + ".focus()");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
            String play = "document.querySelector('[data-key=play]')";
            waitFor("!!" + play + " && " + play + ".textContent.includes('继续播放')");
            assertEquals("true", js("document.querySelector('[data-key=favorite]').getAttribute('aria-pressed')==='true'"));
            assertEquals("false", js("!!document.querySelector('[data-key^=provider-git_ikun]')"));
            js(play + ".focus()");
            device.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER);
            waitFor("retiredTest.opened && retiredTest.updated()");
            assertEquals("[]", js("retiredTest.retiredCalls"));
        } finally {
            js("retiredTest.clean()");
            device.runOnMainSync(() -> activity.moveTaskToBack(true));
            SystemClock.sleep(6000);
        }
    }

    @Test public void playsOnlineCatalogSelections() throws Exception {
        String group = InstrumentationRegistry.getArguments().getString("online", "");
        String[][] films;
        switch (group) {
            case "selections": films = new String[][]{{"马路天使","archive_chinese_films"},{"火车大劫案","loc_screening_room"}}; break;
            case "reported": films = new String[][]{{"哪吒之魔童闹海","danbo_resource_32"},{"流浪地球2","danbo_resource_32"}}; break;
            case "xigua": films = new String[][]{{"哪吒之魔童闹海","xigua"},{"我和妈妈的长征","xigua"}}; break;
            case "fallback": films = new String[][]{{"流浪地球2","xigua","danbo_resource_32"}}; break;
            default: org.junit.Assume.assumeTrue("Requires an online sample group", false); return;
        }
        for (String[] selection : films) {
            js("window.onlineError='';window.primaryLines=0;window.primaryFailed=false;(async () => {"
                + "const catalog=GarageVaultPlatform.catalog, [query,...sources]=" + new org.json.JSONArray(java.util.Arrays.asList(selection)) + ";"
                + "const urls=[];for(const source of sources){"
                + "const page=await catalog('sourcePage',{source,query});"
                + "const film=page.items.find(m=>m.title===query && m.playable && m.family!=='解说');"
                + "const result=await catalog('streamQuality',{source,id:film.id});"
                + "const lines=result.items.filter(l=>!l.unsupported).sort((a,b)=>b.rank.localeCompare(a.rank));"
                + "if(!urls.length){window.primaryFailed=lines.every(l=>l.failed);window.primaryLines=lines.length;}"
                + "urls.push(...lines.map(l=>l.url));}"
                + "GarageVaultPlayer.open({title:query,urls});})().catch(e=>window.onlineError=String(e))");
            String video = "document.getElementById('video')";
            waitFor("!!window.onlineError || (GarageVaultPlayer.state().phase==='playing' && " + video + ".currentTime>2)");
            assertEquals("true", js("window.onlineError.length===0"));
            assertEquals("true", js(video + ".videoWidth>0"));
            js(video + ".currentTime=178");
            waitFor("GarageVaultPlayer.state().phase==='playing' && " + video + ".currentTime>181 && " + video + ".videoWidth>0");
            if ("fallback".equals(group)) {
                android.util.Log.i("GarageVaultOnline", selection[0] + " " + js("({primaryFailed,primaryLines,index:GarageVaultPlayer.state().index})"));
                assertEquals("true", js("!primaryFailed || GarageVaultPlayer.state().index>=primaryLines"));
            }
            js("GarageVaultPlayer.close()");
            waitFor("!GarageVaultPlayer.isOpen()");
        }
    }

    @Test public void playsAnOnlineBlenderFilm() throws Exception {
        org.junit.Assume.assumeTrue("blender".equals(InstrumentationRegistry.getArguments().getString("online")));
        js("(async () => {"
            + "const catalog=GarageVaultPlatform.catalog, source='blender_movies';"
            + "const page=await catalog('sourcePage',{source,query:'Charge'});"
            + "const film=page.items.find(item => item.originalTitle.toLowerCase()==='charge');"
            + "const lines=await catalog('streamQuality',{source,id:film.id});"
            + "const urls=lines.items.filter(line => !line.unsupported).sort((a,b)=>b.rank.localeCompare(a.rank)).map(line=>line.url);"
            + "GarageVaultPlayer.open({title:film.title,urls});"
            + "})().catch(e=>window.onlineError=String(e))");
        waitFor("!!window.onlineError || (GarageVaultPlayer.state().phase === 'playing' && document.getElementById('video').currentTime > 5)");
        assertEquals("null", js("window.onlineError || null"));
        assertEquals("true", js("document.getElementById('video').videoWidth > 0"));
    }
}
