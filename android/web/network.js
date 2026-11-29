'use strict';

const common = require('../../service/catalog-common');

// The APK serves /read on its own origin. Android performs the bounded HTTP
// request, including DNS and redirect checks, and returns the final media URL.
async function readDocument(address, supplied = false, hops = 0, deadline = Date.now() + 11000, media = false) {
    const url = common.publicHttp(address);
    if (!url) throw Error('片源地址不受支持。');
    if (Date.now() >= deadline) throw Error('连接超时，请重试或切换片源。');
    const mode = media === 'header' ? 'header' : media ? 'playlist' : supplied ? 'json' : 'text';
    const query = new URLSearchParams({url, mode, deadline: String(deadline)});
    const response = await fetch('/read?' + query, {cache: 'no-store', headers: {'X-Garage-Catalog': '1'}});
    if (!response.ok) throw Error(await response.text());
    const payload = new Uint8Array(await response.arrayBuffer());
    const newline = payload.indexOf(10);
    if (newline < 0) throw Error('读取片源失败。');
    const meta = JSON.parse(new TextDecoder().decode(payload.subarray(0, newline)));
    if (meta.error) throw Error(meta.error);
    const bytes = payload.subarray(newline + 1);
    let body = bytes;
    if (mode !== 'header') {
        body = new TextDecoder().decode(bytes);
        if (!supplied && body.includes('\uFFFD')) {
            try { body = new TextDecoder('gb18030', {fatal: true}).decode(bytes); } catch (_) {}
        }
    }
    return {body, url: meta.url};
}
module.exports = {...common, readDocument};
