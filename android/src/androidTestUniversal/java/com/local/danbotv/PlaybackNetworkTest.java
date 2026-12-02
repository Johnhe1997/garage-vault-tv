package com.local.danbotv;

import android.net.Uri;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DataSpec;
import androidx.media3.datasource.okhttp.OkHttpDataSource;
import org.junit.Test;

import java.io.IOException;
import java.net.InetAddress;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import okhttp3.Dns;
import okhttp3.OkHttpClient;
import okhttp3.Protocol;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.ResponseBody;

import static org.junit.Assert.*;

@UnstableApi
public class PlaybackNetworkTest {
    private static final String ORIGIN = "https://media.example.org";
    private static final String CDN = "https://cdn.example.org";

    @Test public void streamsRedirectedRangesAndReportsTheFinalUri() throws Exception {
        List<Request> delivered = Collections.synchronizedList(new ArrayList<>());
        AtomicReference<OkHttpClient> client = new AtomicReference<>();
        Dns lookup = host -> Collections.singletonList(InetAddress.getByAddress(new byte[]{(byte)198,18,0,1}));
        client.set(new PlaybackNetwork(lookup).clientBuilder().addInterceptor(chain -> {
            Request request = chain.request();
            client.get().dns().lookup(request.url().host());
            delivered.add(request);
            Response.Builder response = response(request);
            if (request.url().encodedPath().equals("/open")) {
                return response.code(302).header("Location", CDN + "/part").build();
            }
            return response.code(206).header("Content-Range","bytes 5-7/10")
                .body(ResponseBody.create(null,new byte[]{5,6,7})).build();
        }).build());
        OkHttpDataSource source = new OkHttpDataSource.Factory(client.get()).setUserAgent("Fixture").createDataSource();
        try {
            DataSpec range = new DataSpec.Builder().setUri(ORIGIN + "/open").setPosition(5).setLength(3)
                .setHttpRequestHeaders(Collections.singletonMap("Authorization","Fixture")).build();
            assertEquals(3,source.open(range));
            assertEquals(Uri.parse(CDN + "/part"),source.getUri());
            byte[] bytes = new byte[3];
            assertEquals(3,source.read(bytes,0,bytes.length));
            assertArrayEquals(new byte[]{5,6,7},bytes);
        } finally {
            source.close();
        }
        assertEquals(2,delivered.size());
        for (Request request : delivered) {
            assertEquals("bytes=5-7",request.header("Range"));
            assertEquals("Fixture",request.header("User-Agent"));
        }
        assertNull(delivered.get(1).header("Authorization"));
    }

    @Test public void eachHopUsesItsOwnSchemeAndTheRedirectLimit() throws Exception {
        List<String> delivered = new ArrayList<>();
        AtomicReference<OkHttpClient> client = new AtomicReference<>();
        Dns lookup = host -> Collections.singletonList(InetAddress.getByAddress(new byte[]{(byte)198,18,0,1}));
        client.set(new PlaybackNetwork(lookup).clientBuilder().addInterceptor(chain -> {
            Request request = chain.request();
            client.get().dns().lookup(request.url().host());
            String path = request.url().encodedPath();
            delivered.add(path);
            String target = "/cleartext".equals(path) ? "http://cdn.example.org/part" : CDN + "/loop";
            return response(request).code(302).header("Location",target).build();
        }).build());
        assertThrows(IOException.class, () -> client.get().newCall(request(ORIGIN + "/cleartext")).execute());
        assertEquals(Collections.singletonList("/cleartext"),delivered);
        delivered.clear();
        assertThrows(IOException.class, () -> client.get().newCall(request(ORIGIN + "/open")).execute());
        assertEquals(Arrays.asList("/open","/loop","/loop","/loop"),delivered);
    }

    @Test public void rejectsProtocolChangesBeforeTheNextRequest() {
        List<Request> delivered = new ArrayList<>();
        OkHttpClient client = new PlaybackNetwork(Dns.SYSTEM).clientBuilder().addInterceptor(chain -> {
            Request request = chain.request();
            delivered.add(request);
            String next = request.url().isHttps() ? "http://cdn.example.org/part" : CDN + "/part";
            return response(request).code(302).header("Location",next).build();
        }).build();
        for (String origin : Arrays.asList(ORIGIN, "http://media.example.org")) {
            delivered.clear();
            assertThrows(IOException.class, () -> client.newCall(request(origin + "/open")).execute());
            assertEquals(1,delivered.size());
        }
    }

    private static Request request(String url) {
        return new Request.Builder().url(url).build();
    }

    private static Response.Builder response(Request request) {
        return new Response.Builder().request(request).protocol(Protocol.HTTP_1_1).message("fixture")
            .body(ResponseBody.create(null,new byte[0]));
    }
}
