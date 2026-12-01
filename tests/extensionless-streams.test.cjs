'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createRequire} = require('node:module');
const test = require('node:test');
const vm = require('node:vm');

function service(file, network) {
    const filename = require.resolve('../service/' + file);
    const local = createRequire(filename);
    const context = {module: {exports: {}}, require: name => name === './catalog-net' ? {
        ...local(name), readDocument: network, cached: (key, ttl, load) => load()
    } : local(name)};
    vm.runInNewContext(fs.readFileSync(filename, 'utf8'), context, {filename});
    return context.module.exports;
}

const source = 'danbo_resource_19';
const opaque = 'https://example.org/video/playlist?format=hls';
const direct = 'https://example.org/video/episode.mp4';
const webpage = 'https://example.org/watch.html';

function catalog(lines) {
    const movie = {vod_id: 1, vod_name: '示例剧', vod_year: '2024', type_name: '电视剧',
        vod_play_from: '4K$$$1080p', vod_play_url: lines.map(url => '第1集$' + url).join('$$$')};
    return service('catalog.js', async () => ({body: JSON.stringify({list: [movie], code: 1, pagecount: 1})}));
}

test('both catalog entry points keep a track with an accepted URL and omit known webpage links', async () => {
    for (const [url, playable] of [[opaque, true], [webpage, false], ['https://example.org/share/episode', false]]) {
        const api = catalog([url]);
        const lookup = {source, title: '示例剧', year: '2024', family: '剧集'};
        const card = (await api.sourcePage({source, query: lookup.title})).items[0];
        const edition = (await api.editions(lookup)).items[0];
        const detail = await api.detail({source, id: card.id});
        assert.equal(card.playable, playable);
        assert.equal(edition.playable, playable);
        assert.equal(detail.tracks.length > 0, playable);
        if (playable) assert.equal(detail.tracks[0].episodes[0].url, url);
    }
});

test('known direct tracks retain priority over candidates without a confirmed format', async () => {
    const api = catalog([opaque, direct]);
    const mixed = await api.detail({source, id: '1'});
    assert.deepEqual(Array.from(mixed.tracks, track => track.episodes[0].url), [direct, opaque]);

    const quality = service('quality.js', async () => {throw Error('header unavailable');});
    const [known] = (await quality.summarize({tracks: [mixed.tracks[0]]}, '第1集', 'android-tv', 2160)).items;
    const [unconfirmed] = (await quality.summarize({tracks: [mixed.tracks[1]]}, '第1集', 'android-tv', 2160)).items;
    assert.match(unconfirmed.quality, /2160p/);
    assert.ok(known.rank > unconfirmed.rank);
});
