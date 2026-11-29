// Exercise the catalog bundled into the APK, including its build-time panel preference.
(async () => {
    const realFetch = window.fetch;
    const master = 'https://example.org/profile-test/master.m3u8';
    const id = '94623751';
    window.fetch = async (input, init) => {
        const address = new URL(input, location.href).searchParams.get('url');
        if (address) {
            const target = new URL(address);
            let body;
            if (target.hostname === 'cj.lziapi.com' && target.searchParams.get('ids') === id) {
                body = JSON.stringify({code: 1, list: [{vod_id: id, vod_name: 'Panel test',
                    vod_play_from: 'HLS', vod_play_url: '正片$' + master}]});
            } else if (address === master) {
                body = ['#EXTM3U',
                    '#EXT-X-STREAM-INF:BANDWIDTH=1000000,RESOLUTION=1280x720', '720.m3u8',
                    '#EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=1920x1080', 'hd.m3u8',
                    '#EXT-X-STREAM-INF:BANDWIDTH=8000000,RESOLUTION=3840x2160', 'uhd.m3u8',
                    '#EXT-X-STREAM-INF:BANDWIDTH=20000000,RESOLUTION=7680x4320', '8k.m3u8'].join('\n');
            }
            if (body) return new Response(JSON.stringify({url: address}) + '\n' + body);
        }
        return realFetch(input, init);
    };
    try {
        const result = await GarageVaultPlatform.catalog('streamQuality', {source: 'danbo_resource_19', id});
        window.testRenditionHeight = result.items[0].height;
        window.testRenditionUrl = result.items[0].url;
    } finally {
        window.fetch = realFetch;
    }
})();
