package com.local.danbotv;

import android.net.Uri;
import android.webkit.WebResourceResponse;

import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.PipedInputStream;
import java.io.PipedOutputStream;
import java.net.InetAddress;
import java.net.Proxy;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

import okhttp3.Call;
import okhttp3.Dns;
import okhttp3.HttpUrl;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.ResponseBody;

final class CatalogNetwork {
    private final ThreadPoolExecutor pool = new ThreadPoolExecutor(6, 6, 0L, TimeUnit.SECONDS, new ArrayBlockingQueue<>(48));
    private final OkHttpClient http = clientBuilder(host -> resolve(Dns.SYSTEM, host, false)).build();
    private final OkHttpClient https = http.newBuilder().dns(host -> resolve(Dns.SYSTEM, host, true)).build();
    private volatile boolean closed;

    static OkHttpClient.Builder clientBuilder(Dns dns) {
        return new OkHttpClient.Builder().followRedirects(false).followSslRedirects(false)
            .proxy(Proxy.NO_PROXY).dns(dns);
    }

    private static boolean publicAddress(InetAddress address, boolean allowBenchmark) {
        byte[] ip = address.getAddress();
        if (ip.length == 16) return (ip[0] & 0xe0) == 0x20
            && !(ip[0] == 0x20 && ip[1] == 1 && ip[2] == 0x0d && ip[3] == (byte)0xb8);
        int a = ip[0] & 255, b = ip[1] & 255;
        if (a == 198 && (b == 18 || b == 19)) return allowBenchmark;
        return a != 0 && a < 224 && !address.isLoopbackAddress() && !address.isSiteLocalAddress()
            && !address.isLinkLocalAddress() && !(a == 100 && b >= 64 && b <= 127);
    }

    static List<InetAddress> resolve(Dns dns, String host, boolean tls) throws UnknownHostException {
        List<InetAddress> allowed = new ArrayList<>();
        for (InetAddress address : dns.lookup(host)) {
            if (publicAddress(address, tls)) allowed.add(address);
        }
        if (allowed.isEmpty()) throw new UnknownHostException("Unsupported catalog address");
        return allowed;
    }

    static boolean valid(HttpUrl url) throws UnknownHostException {
        if (url == null || !url.username().isEmpty() || !url.password().isEmpty()) return false;
        String host = url.host().replaceFirst("\\.$", "");
        if (host.contains(":") || host.matches("[0-9.]+")) return publicAddress(InetAddress.getByName(host), false);
        return host.contains(".") && !host.matches(".*\\.(localhost|local|lan|internal|home|test|invalid)");
    }

    // Returning the pipe immediately keeps a slow provider off Chromium's resource thread.
    // Its first line contains the final URL or error. The remaining bytes are the unmodified body.
    WebResourceResponse open(Uri uri) {
        try {
            PipedInputStream input = new PipedInputStream(32768);
            PipedOutputStream output = new PipedOutputStream(input);
            try { pool.execute(() -> serve(uri, output)); }
            catch (RejectedExecutionException busy) { output.close(); input.close(); throw new IOException(); }
            return stream(input);
        } catch (IOException error) {
            return stream(new ByteArrayInputStream(envelope("error", "片源请求繁忙，请重试。")));
        }
    }
    private static WebResourceResponse stream(InputStream input) {
        return new WebResourceResponse("application/octet-stream", null, 200, "OK",
            Collections.singletonMap("Cache-Control", "no-store"), input);
    }
    private static byte[] envelope(String key, String value) {
        return ("{\"" + key + "\":" + JSONObject.quote(value) + "}\n").getBytes(StandardCharsets.UTF_8);
    }

    private void serve(Uri uri, OutputStream output) {
        try (OutputStream out = output) {
            try {
                long deadline = Math.min(Long.parseLong(uri.getQueryParameter("deadline")), System.currentTimeMillis() + 11000);
                fetch(uri.getQueryParameter("url"), uri.getQueryParameter("mode"), deadline, out);
            } catch (Exception e) {
                String text = e instanceof SourceError ? e.getMessage() : "无法连接片源，请重试或切换片源。";
                out.write(envelope("error", text));
            }
        } catch (IOException ignored) { /* The page disposed its response. */ }
    }

    private static final class SourceError extends IOException {
        SourceError(String message) { super(message); }
    }
    private void fetch(String address, String mode, long deadline, OutputStream out) throws IOException {
        if (address == null || address.length() > 6000) throw new SourceError("片源地址不受支持。");
        boolean header = "header".equals(mode), playlist = "playlist".equals(mode);
        int limit = header ? 65536 : playlist ? 256 * 1024 : 4 * 1024 * 1024;
        HttpUrl url = HttpUrl.parse(address);
        for (int hop = 0; hop <= 3; hop++) {
            if (!valid(url)) throw new SourceError("片源地址不受支持。");
            long remaining = deadline - System.currentTimeMillis();
            if (closed || remaining <= 0) throw new SourceError("连接超时，请重试或切换片源。");
            Request.Builder request = new Request.Builder().url(url)
                .header("User-Agent", "GarageVaultTV/" + BuildConfig.VERSION_NAME + " (Android TV)")
                .header("Accept", "json".equals(mode) ? "application/json, text/plain, */*" : "*/*");
            if (header) request.header("Range", "bytes=0-65535").header("Accept-Encoding", "identity");
            Call call = (url.isHttps() ? https : http).newCall(request.build());
            call.timeout().timeout(remaining, TimeUnit.MILLISECONDS);
            try (Response response = call.execute()) {
                int status = response.code();
                if (response.isRedirect()) {
                    String next = response.header("Location");
                    url = next == null ? null : url.resolve(next);
                    continue;
                }
                if (status != 200 && !(header && status == 206)) throw new SourceError("片源返回 HTTP " + status + "。");
                ResponseBody body = response.body();
                if (body == null) throw new SourceError("读取片源失败。");
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                InputStream input = body.byteStream();
                byte[] chunk = new byte[8192];
                int n;
                while ((n = input.read(chunk)) != -1) {
                    int available = limit - bytes.size();
                    if (!header && n > available) throw new SourceError("片源响应过大。");
                    bytes.write(chunk, 0, Math.min(n, available));
                    if (header && bytes.size() == limit) break;
                }
                out.write(envelope("url", url.toString()));
                bytes.writeTo(out);
                return;
            }
        }
        throw new SourceError("片源跳转失败。");
    }
    void close() {
        closed = true;
        pool.shutdown();
        // Closing a TLS socket may perform network I/O even after the page is gone.
        new Thread(() -> {
            http.dispatcher().cancelAll();
            http.connectionPool().evictAll();
        }, "catalog-shutdown").start();
    }
}
