package com.local.danbotv;

import android.content.Context;
import android.media.MediaFormat;
import androidx.media3.common.Format;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.container.NalUnitUtil;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.mediacodec.MediaCodecAdapter;

@UnstableApi
final class TclRenderersFactory extends DefaultRenderersFactory {
    TclRenderersFactory(Context context) {
        super(context);
        setEnableDecoderFallback(true);
    }

    @Override protected MediaCodecAdapter.Factory getCodecAdapterFactory() {
        MediaCodecAdapter.Factory delegate = super.getCodecAdapterFactory();
        return configuration -> {
            correctAvcDimensions(configuration.format, configuration.mediaFormat);
            return delegate.createAdapter(configuration);
        };
    }

    // Some MP4s round a display width down by one (e.g. 853 instead of the SPS's 854).
    // MediaCodec needs the actual AVC dimensions. Preserve the container's display metadata.
    private static void correctAvcDimensions(Format format, MediaFormat codec) {
        if (!MimeTypes.VIDEO_MP4.equals(format.containerMimeType) || !MimeTypes.VIDEO_H264.equals(format.sampleMimeType)
                || format.width <= 0 || format.height <= 0 || ((format.width | format.height) & 1) == 0
                || format.initializationData.isEmpty()) return;
        byte[] sps = format.initializationData.get(0);
        int offset = NalUnitUtil.NAL_START_CODE.length;
        if (sps.length <= offset || (sps[offset] & 31) != NalUnitUtil.H264_NAL_UNIT_TYPE_SPS) return;
        NalUnitUtil.SpsData size;
        try { size = NalUnitUtil.parseSpsNalUnit(sps, offset, sps.length); }
        catch (IllegalStateException | IndexOutOfBoundsException invalid) { return; }
        if (Math.abs(size.width - format.width) > 1 || Math.abs(size.height - format.height) > 1) return;
        setDimension(codec, MediaFormat.KEY_WIDTH, MediaFormat.KEY_MAX_WIDTH, size.width);
        setDimension(codec, MediaFormat.KEY_HEIGHT, MediaFormat.KEY_MAX_HEIGHT, size.height);
    }

    private static void setDimension(MediaFormat codec, String key, String maximum, int value) {
        codec.setInteger(key, value);
        if (codec.containsKey(maximum) && codec.getInteger(maximum) < value) codec.setInteger(maximum, value);
    }
}
