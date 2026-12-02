'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const {unzipSync} = require('fflate');
const {name} = require('../build.cjs');
const {attachAVPlay} = require('../avplay');
const quality = require('../../service/quality');

test('the packaged Q60R entry starts without Luna or newer browser built-ins', async t => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'garage-q60r-test-'));
    t.after(() => fs.rmSync(tmp, {recursive: true, force: true}));
    execFileSync(process.execPath, [require.resolve('../build.cjs'), tmp]);
    const entries = unzipSync(fs.readFileSync(path.join(tmp, name)));
    const str = key => Buffer.from(entries[key]).toString();
    assert.match(str('config.xml'), /package="GarageVlt1" required_version="5.0"/);
    assert.match(str('index.html'), /\$WEBAPIS\/webapis\/webapis\.js/);
    assert.match(str('index.html'), /<script defer src="garage\.js">/);
    assert.ok(entries['posters/1291546.webp']);
    assert.ok(!entries['author-signature.xml']);
    const dom = new JSDOM(str('index.html'), {url: 'https://widget.example.org/', runScripts: 'outside-only', pretendToBeVisual: true});
    const w = dom.window;
    t.after(() => w.close());
    const registered = [];
    w.tizen = {tvinputdevice: {registerKey: key => registered.push(key)}};
    w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
    w.CSS = {escape: value => String(value).replace(/["\\]/g, '\\$&')};
    w.XMLHttpRequest = class { open() {} send() { Promise.resolve().then(() => this.onerror()); } };
    w.eval('delete Array.prototype.flatMap; delete Object.fromEntries; delete String.prototype.matchAll; delete Promise.prototype.finally; delete Element.prototype.replaceChildren;');
    w.eval(str('garage.js'));
    assert.ok(registered.includes('ChannelUp') && registered.includes('ChannelDown'));
    await new Promise(resolve => setTimeout(resolve, 50));
    assert.ok(w.document.querySelector('[data-tab="home"]').hasAttribute('aria-current'));
    assert.equal(w.document.activeElement.dataset.key, 'hero-play');
    assert.ok(w.document.querySelector('.shelf .row .card'));
    const sources = (await w.GarageVaultPlatform.catalog('sources', {})).sites;
    assert.deepEqual(Array.from(sources, site => site.id), require('../../service/sources.json').sites.map(site => site.id));
    assert.throws(() => w.GarageVaultPlatform.catalog('constructor', {}));
    w.document.querySelector('[data-tab="mine"]').click();
    assert.equal(w.document.querySelector('[data-tab="mine"]').hasAttribute('aria-current'), true);
    w.document.querySelector('[data-tab="mine"]').focus();
    w.document.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', {keyCode: 10009, bubbles: true}));
    assert.equal(w.document.querySelector('[data-tab="home"]').hasAttribute('aria-current'), true);
});

test('Q60R selects supported HLS variants when LG and Samsung decoder capabilities differ', () => {
    const hls = '#EXTM3U\n#EXT-X-STREAM-INF:RESOLUTION=3840x2160,FRAME-RATE=60,CODECS="dvh1.05.06"\ndv.m3u8\n' +
        '#EXT-X-STREAM-INF:RESOLUTION=3840x2160,FRAME-RATE=60,CODECS="av01.0.08M"\nav1.m3u8\n' +
        '#EXT-X-STREAM-INF:RESOLUTION=1920x1080,FRAME-RATE=30,CODECS="avc1.640028"\navc.m3u8';
    assert.equal(quality.master(hls, 'https://media.example.org/main.m3u8', 'samsung-q60r').url, 'https://media.example.org/avc.m3u8');
    assert.match(quality.master(hls, 'https://media.example.org/main.m3u8').url, /dv\.m3u8$/);
    assert.equal(quality.specification({width:3840, height:2160, fps:120, codecs:'hvc1'}, 'samsung-q60r').unsupported, true);
});

function player(video, attach = attachAVPlay) {
    const calls = [], prepares = [], listeners = [], seeks = [], picture = {Width:1920, Height:1080};
    class Surface extends EventTarget {
        setAttribute(name, value) { this[name + 'Attribute'] = value; }
        getAttribute(name) { return this[name + 'Attribute']; }
        removeAttribute(name) { delete this[name + 'Attribute']; }
    }
    const av = {
        open(url) { calls.push(['open', url]); },
        close() { calls.push(['close']); }, stop() { calls.push(['stop']); },
        setListener(listener) { listeners.push(listener); },
        setDisplayRect(...rect) { calls.push(rect); }, setDisplayMethod() {}, setSilentSubtitle() {},
        setStreamingProperty(...args) { calls.push(args); }, prepareAsync(ok, fail) { prepares.push({ok, fail}); },
        play() { calls.push(['play']); }, pause() { calls.push(['pause']); },
        seekTo(ms, ok, fail) { seeks.push({ms, ok, fail}); }, getDuration() { return 90000; },
        getTotalTrackInfo() { return []; }, getCurrentStreamInfo() { return [{type:'VIDEO', extra_info:JSON.stringify(picture)}]; }
    };
    const surface = attach(video || {
        id:'video', ownerDocument:{createElement:() => new Surface()}, parentNode:{replaceChild() {}}
    }, av);
    return {surface, calls, prepares, listeners, seeks, picture};
}

test('AVPlay fences stale callbacks, resumes in milliseconds, pauses and releases the decoder', () => {
    const {surface, calls, prepares, listeners, seeks, picture} = player();
    surface.src = 'https://example.org/first.mp4'; surface.load(); surface.play();
    surface.src = 'https://example.org/main.m3u8'; surface.load(); surface.play();
    prepares[0].ok(); listeners[0].onerror('old');
    assert.equal(surface.error, null); assert.equal(surface.paused, false);
    assert.ok(!calls.some(([action]) => action === 'play'));
    surface.addEventListener('loadedmetadata', () => { surface.currentTime = 12; }, {once: true});
    prepares[1].ok();
    assert.equal(seeks[0].ms, 12000); assert.equal(surface.currentTime, 12);
    seeks[0].ok(); assert.equal(surface.paused, false);
    assert.deepEqual(calls.find(x => x[0] === 'ADAPTIVE_INFO'), ['ADAPTIVE_INFO', 'STARTBITRATE=LOWEST|FIXED_MAX_RESOLUTION=3840X2160']);
    assert.equal(surface.videoWidth, 1920);
    picture.Width=640;picture.Height=360;
    listeners[0].onevent('PLAYER_MSG_RESOLUTION_CHANGED');assert.equal(surface.videoWidth,1920);
    listeners[1].onevent('PLAYER_MSG_RESOLUTION_CHANGED');assert.equal(surface.videoWidth,640);
    listeners[1].oncurrentplaytime(14300); assert.equal(surface.currentTime, 14.3);
    surface.currentTime = 27; surface.currentTime = 33; seeks[1].ok();
    assert.equal(seeks[2].ms, 33000);
    surface.pause(); assert.ok(surface.paused);
    surface.removeAttribute('src'); surface.load(); seeks[2].ok(); listeners[1].onstreamcompleted();
    assert.equal(surface.readyState, 0); assert.equal(surface.currentTime, 0); assert.equal(surface.ended, false);
    assert.deepEqual(calls.at(-1), ['close']);
});

for (const [control, pause] of [
    ['remote', (shared, w) => shared.handleKey({keyCode:19})],
    ['screen', (shared, w) => w.document.getElementById('play-toggle').click()]
]) {
    test(`the ${control} control cancels pending AVPlay and stops its line watchdog`, async t => {
        const html = fs.readFileSync(path.join(__dirname, '../../app/index.html'), 'utf8');
        const js = fs.readFileSync(path.join(__dirname, '../../app/player.js'), 'utf8');
        const adapter = fs.readFileSync(require.resolve('../avplay'), 'utf8');
        const {window:w} = new JSDOM(html, {runScripts:'outside-only', pretendToBeVisual:true});
        t.after(() => w.close());
        const timers = new Map();
        let timer = 0;
        w.setTimeout = (run, delay) => { timers.set(++timer, {run, delay}); return timer; };
        w.clearTimeout = id => timers.delete(id);
        const attach = w.eval('(function(module) {' + adapter + '\nreturn module.exports.attachAVPlay;})')({exports:{}});
        const {surface, calls, prepares} = player(w.document.getElementById('video'), attach);
        w.eval(js);
        const shared = w.GarageVaultPlayer;
        shared.open({urls:['https://example.org/film.mp4', 'https://example.org/backup.mp4']});
        assert.ok([...timers.values()].some(({delay}) => delay === 25000));
        pause(shared, w);
        assert.equal(surface.paused, true);
        assert.equal(shared.state().phase, 'paused');
        assert.ok(![...timers.values()].some(({delay}) => delay >= 25000));
        prepares[0].ok();
        assert.equal(shared.state().index, 0);
        assert.ok(!calls.some(([action]) => action === 'play' || action === 'pause'));
        shared.handleKey({keyCode:415});
        assert.equal(shared.state().phase, 'playing');
        assert.equal(calls.filter(([action]) => action === 'play').length, 1);
        pause(shared, w);
        assert.equal(shared.state().phase, 'paused');
        assert.deepEqual(calls.at(-1), ['pause']);
        shared.close();
    });
}
