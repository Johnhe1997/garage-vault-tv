'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createRequire} = require('node:module');
const test = require('node:test');
const vm = require('node:vm');

const filename = require.resolve('../service/catalog.js');
const local = createRequire(filename);
const wanted = {source: 'danbo_resource_19', title: '示例剧：续篇', year: '2024', family: '剧集'};
const poster = 'https://example.org/poster.jpg';

function catalog(reply) {
    const calls = [];
    const env = {module: {exports: {}}, require: name => name === './catalog-net' ? {
        ...local(name),
        cached: (key, ttl, load) => load(),
        readDocument: async address => {
            const params = new URL(address).searchParams;
            const call = [params.get('wd'), Number(params.get('pg'))];
            calls.push(call);
            return {body: JSON.stringify({code: 1, ...reply(...call)})};
        }
    } : local(name)};
    vm.runInNewContext(fs.readFileSync(filename, 'utf8'), env, {filename});
    return {api: env.module.exports, calls};
}

function row(id, playable = false, picture = '') {
    return {vod_id: id, vod_name: wanted.title, vod_year: wanted.year, type_name: '电视剧',
        vod_pic: picture, vod_play_url: playable ? '第1集$https://example.org/ep1.mp4' : ''};
}

test('a metadata-only match does not stop the search before a playable page', async () => {
    const {api, calls} = catalog((title, page) => ({pagecount: 3,
        list: page === 1 ? [row(1, false, poster)] : [row(2, true)]}));
    const result = await api.editions(wanted);
    assert.deepEqual(calls, [[wanted.title, 1], [wanted.title, 2]]);
    assert.deepEqual(Array.from(result.items, item => [item.id, item.playable]), [['1', false], ['2', true]]);
});

test('short title fallback can upgrade a repeated ID without dropping its artwork', async () => {
    const {api, calls} = catalog(title => ({pagecount: 1,
        list: [title === wanted.title ? row(1, false, poster) : row(1, true)]}));
    const result = await api.editions(wanted);
    assert.deepEqual(calls, [[wanted.title, 1], ['示例剧', 1]]);
    assert.equal(result.confirmed, true);
    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].playable, true);
    assert.equal(result.items[0].picture, poster);
});

test('the first playable hit ends lookup and an unavailable stream can still supply a poster', async () => {
    const immediate = catalog(() => ({pagecount: 3, list: [row(1, true)]}));
    assert.equal((await immediate.api.editions(wanted)).items[0].playable, true);
    assert.deepEqual(immediate.calls, [[wanted.title, 1]]);

    const artwork = catalog((title, page) => {
        assert.equal(page, 1, 'artwork lookup should stop at the metadata match');
        return {pagecount: 3, list: [row(1, false, poster)]};
    });
    assert.equal((await artwork.api.poster(wanted)).url, poster);
    assert.deepEqual(artwork.calls, [[wanted.title, 1]]);
});
