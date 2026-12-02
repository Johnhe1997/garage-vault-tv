package com.local.danbotv;

import java.io.IOException;
import java.util.concurrent.TimeUnit;

import okhttp3.Dns;
import okhttp3.HttpUrl;
import okhttp3.Interceptor;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;

final class PlaybackNetwork implements Interceptor {
    private static final int MAX_REDIRECTS = 3;
    private final Dns resolver;
    private final ThreadLocal<Boolean> tlsHop = new ThreadLocal<>();

    PlaybackNetwork(Dns resolver) {
        this.resolver = resolver;
    }

    OkHttpClient.Builder clientBuilder() {
        return CatalogNetwork.clientBuilder(host -> CatalogNetwork.resolve(resolver, host, Boolean.TRUE.equals(tlsHop.get())))
            .connectTimeout(8, TimeUnit.SECONDS).readTimeout(8, TimeUnit.SECONDS)
            .addInterceptor(this);
    }

    @Override public Response intercept(Chain chain) throws IOException {
        Request request = chain.request();
        for (int hop = 0; ; hop++) {
            HttpUrl url = request.url();
            if (!CatalogNetwork.valid(url)) throw new IOException("Unsupported media address");
            Response response;
            // OkHttp resolves routes synchronously within proceed(). Limit the DNS proxy
            // exception to this HTTPS hop, with the usual certificate and hostname checks.
            tlsHop.set(url.isHttps());
            try {
                response = chain.proceed(request);
            } finally {
                tlsHop.remove();
            }
            if (!response.isRedirect()) return response;
            String location = response.header("Location");
            response.close();
            HttpUrl next = location == null ? null : url.resolve(location);
            if (next == null || hop == MAX_REDIRECTS) throw new IOException("Media redirect failed");
            if (!url.scheme().equals(next.scheme())) throw new IOException("Media redirect changed protocol");
            Request.Builder follow = request.newBuilder().url(next);
            if (!url.host().equals(next.host()) || url.port() != next.port()) {
                follow.removeHeader("Authorization").removeHeader("Proxy-Authorization").removeHeader("Cookie").removeHeader("Host");
            }
            request = follow.build();
        }
    }
}
