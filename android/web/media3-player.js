'use strict';

// The catalog keeps its existing controls and history. The SurfaceView below it owns all media.
function attachPlayer(video, bridge) {
    const surface = document.createElement('div');
    surface.id = video.id;
    video.parentNode.replaceChild(surface, video);
    const emit = name => surface.dispatchEvent(new Event(name));
    let generation = 0, seekId = 0, target = null;
    let state = {}, metadata = false, phase = '', requested = false;
    let audio = [], captions = [];

    const command = (action, request = 0, value = 0) => bridge.command(generation, action, request, value);
    surface.load = () => {
        state = {}; metadata = requested = false; phase = ''; target = null; seekId = 0;
        audio = []; captions = [];
        const url = surface.getAttribute('src') || '';
        document.body.classList.toggle('media3-playing', !!url);
        bridge.open(++generation, url, !document.getElementById('player').classList.contains('live'));
    };
    surface.play = () => {
        if (state.ended) surface.load();
        requested = true;
        command('play');
    };
    surface.pause = () => {
        if (!requested) return;
        requested = false;
        command('pause');
        phase = 'pause';
        emit('pause');
    };
    function makeTracks(rows, subtitles) {
        let selected = rows.findIndex(row => row.selected);
        return rows.map((row, i) => subtitles ? {
            kind: 'subtitles', language: row.language || '',
            get mode() { return selected === i ? 'showing' : 'disabled'; },
            set mode(value) {
                if (value === 'showing') { selected = i; command('text', row.group, row.index); }
                else if (selected === i) { selected = -1; command('text', row.group, -1); }
            }
        } : {
            language: row.language || '',
            get enabled() { return selected === i; },
            set enabled(value) { if (value) { selected = i; command('audio', row.group, row.index); } }
        });
    }
    window.androidTvPlaybackUpdate = (session, request, next) => {
        if (session !== generation) return;
        if (next.error) { state = next; requested = false; emit('error'); return; }
        if (request < seekId) return;
        const previous = state;
        state = next;
        if (next.audio) audio = makeTracks(next.audio, false);
        if (next.text) captions = makeTracks(next.text, true);
        if (next.audio || next.text) emit('trackschange');
        if (!metadata && next.ready) {
            metadata = true;
            emit('loadedmetadata');
            if (request < seekId) return; // Restoring history submitted a new seek.
        }
        if (next.width !== previous.width || next.height !== previous.height) emit('resize');
        if (target !== null && next.ready && !next.picturePending) {
            target = null;
            emit('seeked');
        }
        if (next.ended || previous.requested && !next.requested) requested = false;
        const active = next.ready && !next.picturePending;
        const nextPhase = next.ended ? 'ended' : active && next.playing ? 'playing'
            : requested ? 'waiting' : metadata ? 'pause' : '';
        if (nextPhase && phase !== nextPhase) {
            phase = nextPhase;
            emit(nextPhase);
        }
        if (metadata && active && (next.position !== previous.position || next.buffer !== previous.buffer)) emit('timeupdate');
    };
    Object.defineProperties(surface, {
        src: {get: () => surface.getAttribute('src') || '', set: value => surface.setAttribute('src', value)},
        currentTime: {
            get: () => target !== null ? target : state.position || 0,
            set(value) {
                if (!state.seekable || !Number.isFinite(value)) return;
                target = Math.max(0, value);
                command('seek', ++seekId, Math.round(target * 1000));
            }
        },
        canSeek: {get: () => metadata ? !!state.seekable : undefined},
        duration: {get: () => state.duration || 0}, paused: {get: () => !requested},
        readyState: {get: () => metadata ? 4 : 0}, ended: {get: () => !!state.ended},
        seeking: {get: () => target !== null || !!state.picturePending}, error: {get: () => state.error},
        nativeVideoSize: {value: true},
        videoWidth: {get: () => state.width || 0}, videoHeight: {get: () => state.height || 0},
        buffered: {get: () => ({length: state.buffer > 0 ? 1 : 0, start: () => 0, end: () => state.buffer})},
        audioTracks: {get: () => audio}, textTracks: {get: () => captions}
    });
}

module.exports = {attachPlayer};
