'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createRequire} = require('node:module');
const test = require('node:test');
const vm = require('node:vm');

const run = (file, context) => {
    const filename = require.resolve(file);
    vm.runInNewContext(fs.readFileSync(filename, 'utf8'), context, {filename});
    return context;
};
const library = run('../app/library.js', {window: {}}).window.GarageVaultLibrary;
const local = createRequire(require.resolve('../service/catalog.js'));

test('the catalog and saved-work matching agree on explicit season identity', async () => {
    const source = 'danbo_resource_19';
    const work = {subject: '98765', year: '2023', family: '剧集'};
    const cases = [
        ['示例剧 第一季', '示例剧 第二季', false],
        ['示例剧 第一季', 'Example Season 1', true],
        ['示例剧 第十二季', 'Example S12', true],
        ['示例剧 第兩季', 'Example S02', true],
        ['示例剧 第２季', 'Example Season 2', true],
        ['示例剧 第零季', 'Example S01', false],
        ['示例剧 第二季', '示例剧', true],
        ['示例剧', 'Example S02', true],
        ['ExampleS01', 'ExampleS02', false],
        ['ExampleSeason1', '示例剧S01', true],
        ['示例剧S02', '示例剧第3季', false],
        ['Example Season 1', 'CARS2', true],
        ['Example Season 1', 'Cars 2', true]
    ];
    for (const [title, candidate, matches] of cases) {
        const row = {vod_id: 2, vod_douban_id: work.subject, vod_name: candidate,
            vod_year: work.year, type_name: '电视剧', vod_play_url: '第1集$https://example.org/ep1.mp4'};
        const catalog = run('../service/catalog.js', {
            module: {exports: {}},
            require: key => key === './catalog-net' ? {
                ...local(key),
                cached: (key, ttl, load) => load(),
                readDocument: async () => ({body: JSON.stringify({code: 1, pagecount: 1, list: [row]})})
            } : local(key)
        }).module.exports;
        const editions = await catalog.editions({source, title, ...work});
        assert.equal(editions.items.some(item => item.playable), matches, title + ' / ' + candidate);
        assert.equal(library.sameWork('old', {...work, id: '1', title}, source,
            {...work, id: '2', title: candidate}), matches, title + ' / ' + candidate);
    }
});
