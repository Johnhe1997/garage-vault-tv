package com.local.danbotv;

import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Display;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;

import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionParameters;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.Tracks;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.okhttp.OkHttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.SeekParameters;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector;
import androidx.media3.exoplayer.DecoderCounters;
import androidx.media3.session.MediaSession;
import androidx.media3.ui.PlayerView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import okhttp3.Dns;
import okhttp3.OkHttpClient;

@UnstableApi
public final class TvActivity extends CatalogActivity {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final TvPlaybackProfile detectedProfile = TvPlaybackProfile.detectDevice();
    private static final String PROFILE_CHOICE = "playbackProfile";
    private final OkHttpClient mediaHttp = new PlaybackNetwork(Dns.SYSTEM).clientBuilder().build();
    private OkHttpDataSource.Factory mediaDataSource = new OkHttpDataSource.Factory(mediaHttp)
        .setUserAgent("GarageVaultTV/" + BuildConfig.VERSION_NAME);
    private PlayerView picture;
    private ExoPlayer player;
    private MediaSession mediaSession;
    private MediaItem item;
    private int generation, seekId;
    private long savedPosition, frameWaitStart;
    private boolean awaitingFrame, retriedPicture, background, expectVideo, triedHls, triedInRangeDecoder;
    private DecoderCounters previousDecoder;
    private int previousFrames;

    @Override void mountCatalog(WebView view) {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        picture = new PlayerView(this);
        picture.setUseController(false);
        picture.setFocusable(false);
        picture.setDescendantFocusability(ViewGroup.FOCUS_BLOCK_DESCENDANTS);
        picture.setVisibility(View.GONE);
        root.addView(picture);
        view.setBackgroundColor(Color.TRANSPARENT);
        root.addView(view);
        view.addJavascriptInterface(new Controls(), "AndroidTvMedia");
        setContentView(root);
    }

    // The packaged document owns the bridge. All player operations run on the UI thread.
    private TvPlaybackProfile playbackProfile() {
        TvPlaybackProfile choice = TvPlaybackProfile.fromId(getPreferences(MODE_PRIVATE).getString(PROFILE_CHOICE, ""));
        return choice == null ? detectedProfile : choice;
    }

    private final class Controls {
        @JavascriptInterface public String playbackProfile() { return TvActivity.this.playbackProfile().id; }

        @JavascriptInterface public String profileMode() {
            return getPreferences(MODE_PRIVATE).getString(PROFILE_CHOICE, "auto");
        }

        @JavascriptInterface public void setProfileMode(String id) {
            if ("auto".equals(id)) getPreferences(MODE_PRIVATE).edit().remove(PROFILE_CHOICE).apply();
            else if (TvPlaybackProfile.fromId(id) != null) getPreferences(MODE_PRIVATE).edit().putString(PROFILE_CHOICE, id).apply();
        }

        @JavascriptInterface public int displayHeight() {
            Display.Mode mode = getWindowManager().getDefaultDisplay().getMode();
            return Math.min(mode.getPhysicalWidth(), mode.getPhysicalHeight());
        }

        @JavascriptInterface public void open(int id, String url, boolean videoRequired) {
            ui.post(() -> {
                if (id <= generation || isDestroyed()) return;
                generation = id;
                releasePlayer();
                seekId = 0;
                savedPosition = 0;
                item = null;
                picture.setVisibility(View.GONE);
                if (url.isEmpty()) return;
                Uri uri = Uri.parse(url);
                if (!("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme())) || uri.getHost() == null) {
                    sendError();
                    return;
                }
                MediaItem.Builder builder = new MediaItem.Builder().setUri(uri);
                if (url.matches("(?i).*\\.m3u8(?:[?#&].*)?$")) builder.setMimeType(MimeTypes.APPLICATION_M3U8);
                item = builder.build();
                expectVideo = videoRequired;
                triedHls = false;
                triedInRangeDecoder = false;
                if (!background) prepare();
            });
        }

        @JavascriptInterface public void command(int id, String action, int request, long value) {
            ui.post(() -> {
                if (id != generation || player == null || isDestroyed()) return;
                switch (action) {
                    case "play": if (!background) player.play(); break;
                    case "pause": player.pause(); break;
                    case "seek":
                        if (!player.isCurrentMediaItemSeekable() || request <= seekId) return;
                        seekId = request;
                        long duration = player.getDuration();
                        savedPosition = Math.max(0, duration > 0 ? Math.min(value, duration - 1) : value);
                        watchForPicture();
                        player.seekTo(savedPosition);
                        break;
                    case "audio": selectTrack(C.TRACK_TYPE_AUDIO, (int) value, request); break;
                    case "text": selectTrack(C.TRACK_TYPE_TEXT, (int) value, request); break;
                    default: return;
                }
                publish(false);
            });
        }
    }

    private void prepare() {
        DefaultTrackSelector selector = new DefaultTrackSelector(this);
        DefaultTrackSelector.Parameters.Builder tracks = selector.buildUponParameters();
        TvPlaybackProfile profile = playbackProfile();
        boolean hisenseR55 = profile == TvPlaybackProfile.HISENSE_R55;
        // The R55 can expose a 1080p Android display mode on its 4K panel.
        if (profile != TvPlaybackProfile.UNIVERSAL) {
            tracks.setViewportSize(3840, 2160, false).setMaxVideoSize(3840, 2160)
                .setExceedVideoConstraintsIfNecessary(false);
        } else {
            Display.Mode mode = getWindowManager().getDefaultDisplay().getMode();
            int width = Math.max(mode.getPhysicalWidth(), mode.getPhysicalHeight());
            int height = Math.min(mode.getPhysicalWidth(), mode.getPhysicalHeight());
            // Prefer a rendition that fits the active HDMI/panel mode. A single larger
            // rendition can still be scaled down if the decoder supports it.
            tracks.setViewportSize(width, height, false).setMaxVideoSize(width, height)
                .setExceedVideoConstraintsIfNecessary(!triedInRangeDecoder);
        }
        // Some Android codecs underreport their size/rate combinations. On R55 prefer a
        // supported track, then let Media3 try a decodable format inside the panel limit.
        // checkPicture() moves to the next source if that decoder cannot produce frames.
        selector.setParameters(tracks.setExceedRendererCapabilitiesIfNecessary(hisenseR55 || triedInRangeDecoder));
        ExoPlayer.Builder builder = new ExoPlayer.Builder(this, new TvRenderersFactory(this))
            .setTrackSelector(selector)
            .setMediaSourceFactory(new DefaultMediaSourceFactory(this)
                .setDataSourceFactory(mediaDataSource))
            .setAudioAttributes(AudioAttributes.DEFAULT, true);
        if (hisenseR55) {
            // Leave room for the catalog WebView and decoder on the R55's 32-bit firmware.
            builder.setLoadControl(new DefaultLoadControl.Builder().setTargetBufferBytes(32 * 1024 * 1024).build());
        }
        player = builder.build();
        ExoPlayer active = player;
        player.setSeekParameters(SeekParameters.CLOSEST_SYNC);
        picture.setVisibility(View.VISIBLE);
        picture.setPlayer(player);
        mediaSession = new MediaSession.Builder(this, player).build();
        player.addListener(new Player.Listener() {
            @Override public void onEvents(Player source, Player.Events events) {
                if (source != player) return;
                PlaybackException error = source.getPlayerError();
                if (error != null) {
                    // Some catalogs return a manifest from an extensionless HTTP endpoint.
                    if (!triedHls && error.errorCode == PlaybackException.ERROR_CODE_PARSING_CONTAINER_UNSUPPORTED
                            && item != null && item.localConfiguration != null && item.localConfiguration.mimeType == null) {
                        triedHls = true;
                        item = item.buildUpon().setMimeType(MimeTypes.APPLICATION_M3U8).build();
                        player.setMediaItem(item, savedPosition);
                        player.prepare();
                    } else fail();
                    return;
                }
                publish(events.contains(Player.EVENT_TRACKS_CHANGED));
            }
            @Override public void onPositionDiscontinuity(Player.PositionInfo oldPosition, Player.PositionInfo newPosition, int reason) {
                if (active == player && reason == Player.DISCONTINUITY_REASON_SEEK) {
                    savedPosition = newPosition.positionMs;
                    watchForPicture();
                }
            }
        });
        watchForPicture();
        player.setMediaItem(item, savedPosition);
        player.prepare();
        ui.post(tick);
    }

    private void watchForPicture() {
        awaitingFrame = true;
        retriedPicture = false;
        frameWaitStart = 0;
        previousDecoder = player.getVideoDecoderCounters();
        previousFrames = rendered(previousDecoder);
    }

    private static int rendered(DecoderCounters counters) {
        if (counters == null) return 0;
        counters.ensureUpdated();
        return counters.renderedOutputBufferCount;
    }

    // Audio and the playback clock can advance while the decoder produces no picture.
    // Observe decoded output across this seek. Re-prepare once at the destination if needed.
    private boolean checkPicture() {
        Tracks tracks = player.getCurrentTracks();
        if (tracks.isEmpty()) return true;
        if (!tracks.isTypeSelected(C.TRACK_TYPE_VIDEO)) {
            // Some older decoders mark even wide 720p AVC as exceeding their limits.
            // When only audio was selected, try video once, confined to the display size.
            if (!triedInRangeDecoder && playbackProfile() == TvPlaybackProfile.UNIVERSAL
                    && !tracks.isTypeSupported(C.TRACK_TYPE_VIDEO) && tracks.isTypeSupported(C.TRACK_TYPE_VIDEO, true)) {
                triedInRangeDecoder = true;
                DefaultTrackSelector selector = (DefaultTrackSelector) player.getTrackSelector();
                player.stop();
                selector.setParameters(selector.buildUponParameters().setExceedVideoConstraintsIfNecessary(false)
                    .setExceedRendererCapabilitiesIfNecessary(true));
                player.setMediaItem(item, savedPosition);
                player.prepare();
                return false;
            }
            if (expectVideo || tracks.containsType(C.TRACK_TYPE_VIDEO)) { fail(); return false; }
            awaitingFrame = false;
            return true;
        }
        DecoderCounters decoder = player.getVideoDecoderCounters();
        int freshFrames = rendered(decoder) - (decoder == previousDecoder ? previousFrames : 0);
        if (freshFrames >= (player.isPlaying() ? 2 : 1)) {
            awaitingFrame = false;
            return true;
        }
        long now = SystemClock.elapsedRealtime();
        if (frameWaitStart == 0) frameWaitStart = now;
        if (now - frameWaitStart < 5000) return true;
        if (retriedPicture) { fail(); return false; }
        retriedPicture = true;
        frameWaitStart = 0;
        previousDecoder = decoder;
        previousFrames = rendered(decoder);
        player.stop();
        player.setMediaItem(item, savedPosition);
        player.prepare();
        return false;
    }

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (player == null) return;
            publish(false);
            if (player != null) ui.postDelayed(this, 300);
        }
    };

    private void publish(boolean includeTracks) {
        if (player == null) return;
        int state = player.getPlaybackState();
        picture.setKeepScreenOn(!background && player.getPlayWhenReady() && state != Player.STATE_ENDED);
        if (awaitingFrame && state == Player.STATE_READY && !background && !checkPicture()) return;
        long duration = player.getDuration();
        JSONObject snapshot = new JSONObject();
        try {
            snapshot.put("ready", state == Player.STATE_READY || state == Player.STATE_ENDED);
            snapshot.put("playing", player.isPlaying());
            snapshot.put("requested", player.getPlayWhenReady());
            snapshot.put("ended", state == Player.STATE_ENDED);
            snapshot.put("picturePending", awaitingFrame);
            snapshot.put("seekable", player.isCurrentMediaItemSeekable());
            snapshot.put("position", player.getCurrentPosition() / 1000.0);
            snapshot.put("duration", duration > 0 ? duration / 1000.0 : 0);
            snapshot.put("buffer", player.getBufferedPosition() / 1000.0);
            snapshot.put("width", player.getVideoSize().width);
            snapshot.put("height", player.getVideoSize().height);
            if (includeTracks) {
                snapshot.put("audio", tracks(C.TRACK_TYPE_AUDIO));
                snapshot.put("text", tracks(C.TRACK_TYPE_TEXT));
            }
        } catch (JSONException impossible) { throw new IllegalStateException(impossible); }
        send(snapshot.toString());
    }

    private JSONArray tracks(int type) throws JSONException {
        JSONArray result = new JSONArray();
        Tracks tracks = player.getCurrentTracks();
        for (int g = 0; g < tracks.getGroups().size(); g++) {
            Tracks.Group group = tracks.getGroups().get(g);
            if (group.getType() != type) continue;
            for (int t = 0; t < group.length; t++) {
                if (!group.isTrackSupported(t)) continue;
                result.put(new JSONObject().put("group",g).put("index",t)
                    .put("language",group.getTrackFormat(t).language)
                    .put("selected",group.isTrackSelected(t)));
            }
        }
        return result;
    }

    private void selectTrack(int type, int index, int groupIndex) {
        TrackSelectionParameters.Builder selection = player.getTrackSelectionParameters().buildUpon();
        if (type == C.TRACK_TYPE_TEXT && index < 0) {
            player.setTrackSelectionParameters(selection.setTrackTypeDisabled(type, true).build());
            return;
        }
        Tracks tracks = player.getCurrentTracks();
        if (groupIndex < 0 || groupIndex >= tracks.getGroups().size()) return;
        Tracks.Group group = tracks.getGroups().get(groupIndex);
        if (group.getType() != type || index < 0 || index >= group.length || !group.isTrackSupported(index)) return;
        player.setTrackSelectionParameters(selection.setTrackTypeDisabled(type, false)
            .setOverrideForType(new TrackSelectionOverride(group.getMediaTrackGroup(), index)).build());
    }

    private void send(String json) {
        web.evaluateJavascript("window.androidTvPlaybackUpdate && window.androidTvPlaybackUpdate(" + generation + "," + seekId + "," + json + ")", null);
    }
    private void sendError() { send("{\"error\":true}"); }

    private void fail() {
        releasePlayer();
        item = null;
        sendError();
    }

    private void releasePlayer() {
        ui.removeCallbacks(tick);
        if (picture != null) picture.setKeepScreenOn(false);
        ExoPlayer old = player;
        player = null;
        if (mediaSession != null) { mediaSession.release(); mediaSession = null; }
        if (old != null) { picture.setPlayer(null); old.release(); }
        previousDecoder = null;
    }

    @Override protected void onPause() {
        background = true;
        if (player != null) player.pause();
        super.onPause();
    }
    @Override protected void onStop() {
        if (player != null) {
            savedPosition = player.getCurrentPosition();
            releasePlayer();
        }
        super.onStop();
    }
    @Override protected void onResume() {
        super.onResume();
        background = false;
        if (item != null && player == null) prepare();
    }
    @Override protected void onDestroy() {
        releasePlayer();
        web.removeJavascriptInterface("AndroidTvMedia");
        super.onDestroy();
    }
}
