'use strict';

// Expose the media events and units used by the shared player on the AVPlay surface.
// Each open owns its callbacks, including late prepare/seek completions after a line switch.
function attachAVPlay(video, av) {
    const surface = video.ownerDocument.createElement('object');
    surface.id = video.id;
    surface.type = 'application/avplayer';
    video.parentNode.replaceChild(surface, video);
    const emit = name => surface.dispatchEvent(new Event(name));
    let generation = 0, opened = false, ready = false, playing = false, requested = false, ended = false;
    let duration = 0, time = 0, width = 0, height = 0, error = null;
    let seeking = false, seekTarget = 0, queued = null, audio = [], captions = [], selectedAudio, selectedText;

    function fail(cause) {
        if (error || !opened) return;
        error = cause || Error('电视无法播放这条线路。');
        playing = requested = false;
        emit('error');
    }
    function close() {
        generation++;
        if (opened) {
            try { av.stop(); } catch (_) {}
            try { av.close(); } catch (_) {}
        }
        opened = ready = playing = requested = ended = seeking = false;
        time = duration = width = height = seekTarget = 0;
        audio = []; captions = []; selectedAudio = selectedText = queued = error = null;
    }
    function updateSize(current) {
        const picture = current.find(t => t.type === 'VIDEO');
        if (!picture) return;
        let data;
        try { data = JSON.parse(picture.extra_info); } catch (_) { return; }
        const w = Number(data.Width || data.width), h = Number(data.Height || data.height);
        if (w > 0 && h > 0 && (w !== width || h !== height)) {
            width = w; height = h;
            emit('resize');
        }
    }
    function updateTracks() {
        function info(track) {
            try { return JSON.parse(track.extra_info); } catch (_) { return {}; }
        }
        let tracks, current;
        try { tracks = av.getTotalTrackInfo(); current = av.getCurrentStreamInfo(); } catch (_) { return; }
        updateSize(current);
        const voice = current.find(t => t.type === 'AUDIO');
        selectedAudio = voice ? voice.index : null;
        audio = tracks.filter(t => t.type === 'AUDIO').map(t => ({
            language: info(t).language || '',
            get enabled() { return selectedAudio === t.index; },
            set enabled(value) {
                if (value && selectedAudio !== t.index) {
                    try { av.setSelectTrack('AUDIO', t.index); selectedAudio = t.index; } catch (_) {}
                }
            }
        }));
        captions = tracks.filter(t => t.type === 'TEXT').map(t => ({
            kind: 'subtitles', language: info(t).language || '',
            get mode() { return selectedText === t.index ? 'showing' : 'disabled'; },
            set mode(value) {
                try {
                    if (value === 'showing') {
                        av.setSelectTrack('TEXT', t.index); av.setSilentSubtitle(false); selectedText = t.index;
                    } else if (selectedText === t.index) {
                        av.setSilentSubtitle(true); selectedText = null;
                    }
                } catch (_) {}
            }
        }));
    }
    function start() {
        if (!ready || !requested || playing || seeking || error) return;
        try { av.play(); } catch (cause) { fail(cause); return; }
        playing = true;
        updateTracks();
        emit('playing');
    }
    function seek(seconds) {
        if (!ready || !Number.isFinite(seconds)) return;
        queued = Math.max(0, duration ? Math.min(seconds, duration) : seconds);
        if (seeking || ended) return;
        const ticket = generation, target = queued;
        queued = null;
        seeking = true;
        seekTarget = target;
        function complete(ok) {
            if (ticket !== generation) return;
            seeking = false;
            if (ok) time = target;
            if (queued !== null) { seek(queued); return; }
            emit('seeked');
            start();
        }
        try { av.seekTo(Math.round(target * 1000), () => complete(true), () => complete(false)); }
        catch (_) { complete(false); }
    }
    surface.load = () => {
        const url = surface.getAttribute('src');
        close();
        if (!url) return;
        const ticket = generation;
        const active = () => generation === ticket && opened && !error;
        try {
            av.open(url);
            opened = true;
            av.setListener({
                onbufferingstart() { if (active()) emit('waiting'); },
                onbufferingcomplete() { if (active()) emit('canplay'); },
                onevent(event) {
                    if (active() && playing && event === 'PLAYER_MSG_RESOLUTION_CHANGED') {
                        try { updateSize(av.getCurrentStreamInfo()); } catch (_) {}
                    }
                },
                oncurrentplaytime(ms) {
                    if (!active() || seeking || ended) return;
                    time = ms / 1000; emit('timeupdate');
                },
                onstreamcompleted() {
                    if (!active()) return;
                    ended = true; playing = requested = false; time = duration || time; emit('ended');
                },
                onerror(cause) { if (active()) fail(cause); }
            });
            av.setDisplayRect(0, 0, 1920, 1080);
            av.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
            try { av.setSilentSubtitle(true); } catch (_) {}
            if (/\.m3u8(?:[?#]|$)/i.test(url)) {
                try { av.setStreamingProperty('ADAPTIVE_INFO', 'STARTBITRATE=LOWEST|FIXED_MAX_RESOLUTION=3840X2160'); } catch (_) {}
            }
            av.prepareAsync(() => {
                if (!active()) return;
                ready = true;
                try { duration = Math.max(0, av.getDuration() / 1000); } catch (_) {}
                // Native async READY does not expose all track operations; refresh after play.
                emit('loadedmetadata');
                start();
            }, cause => { if (active()) fail(cause); });
        } catch (cause) {
            // Report even if open() itself failed, after the caller finishes setting its UI.
            opened = true;
            Promise.resolve().then(() => { if (active()) fail(cause); });
        }
    };
    surface.play = () => {
        if (ended) surface.load();
        requested = true;
        start();
    };
    surface.pause = () => {
        if (!requested) return;
        if (playing) {
            try { av.pause(); } catch (cause) { fail(cause); return; }
        }
        requested = false;
        playing = false; emit('pause');
    };
    Object.defineProperties(surface, {
        nativeVideoSize: {value: true},
        src: {get: () => surface.getAttribute('src') || '', set: url => surface.setAttribute('src', url)},
        currentTime: {get: () => queued !== null ? queued : seeking ? seekTarget : time, set: seek},
        duration: {get: () => duration}, paused: {get: () => !requested}, ended: {get: () => ended},
        videoWidth: {get: () => width}, videoHeight: {get: () => height},
        readyState: {get: () => ready ? 4 : 0}, seeking: {get: () => seeking}, error: {get: () => error},
        audioTracks: {get: () => audio}, textTracks: {get: () => captions}
    });
    return surface;
}

module.exports = {attachAVPlay};
