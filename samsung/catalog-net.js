'use strict';

const common = require('../service/catalog-common');
const catalogLimit = 4 * 1024 * 1024;
const headerLimit = 64 * 1024;

function decode(bytes, json) {
    let body = new TextDecoder('utf-8').decode(bytes);
    if (!json && body.includes('\uFFFD')) {
        try { body = new TextDecoder('gb18030', {fatal: true}).decode(bytes); } catch (_) {}
    }
    return body;
}

// The widget's access policy enables XMLHttpRequest to the configured catalog servers.
function readCatalog(url, json, timeout) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url);
        xhr.responseType = 'arraybuffer';
        xhr.timeout = timeout;
        xhr.onprogress = event => {
            if (event.loaded > catalogLimit || event.lengthComputable && event.total > catalogLimit) {
                reject(Error('片源响应过大。'));
                xhr.abort();
            }
        };
        xhr.onerror = () => reject(Error('无法连接片源，请重试或切换片源。'));
        xhr.ontimeout = () => reject(Error('连接超时，请重试或切换片源。'));
        xhr.onload = () => {
            if (xhr.status !== 200) return reject(Error('片源返回 HTTP ' + xhr.status + '。'));
            const finalURL = common.publicHttp(xhr.responseURL || url);
            if (!finalURL || !xhr.response || xhr.response.byteLength > catalogLimit) return reject(Error('片源响应无效。'));
            resolve({url: finalURL, body: decode(xhr.response, json)});
        };
        xhr.send();
    });
}

// Media probes may point to third-party hosts. Reject redirects, omit credentials and
// stop reading after the requested prefix even if a server ignores the Range header.
function readProbe(url, header, timeout) {
    const limit = header ? headerLimit : 256 * 1024;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let reader, expired = false;
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            expired = true;
            if (controller) controller.abort();
            if (reader) reader.cancel().catch(() => {});
            reject(Error('连接超时，请重试或切换片源。'));
        }, timeout);
        async function read() {
            const response = await fetch(url, {redirect: 'error', credentials: 'omit',
                headers: header ? {Range: 'bytes=0-' + (limit - 1)} : {},
                ...(controller ? {signal: controller.signal} : {})});
            const finalURL = common.publicHttp(response.url);
            if (expired || !finalURL || (response.status !== 200 && !(header && response.status === 206))) {
                throw Error('媒体探测失败。');
            }
            let bytes;
            if (response.body && response.body.getReader) {
                reader = response.body.getReader();
                const chunks = [];
                let size = 0;
                try {
                    while (!expired) {
                        const {done, value} = await reader.read();
                        if (done) break;
                        if (!header && size + value.length > limit) throw Error('片源响应过大。');
                        const part = value.subarray(0, limit - size);
                        chunks.push(part);
                        size += part.length;
                        if (header && size === limit) break;
                    }
                } finally { reader.cancel().catch(() => {}); }
                bytes = new Uint8Array(size);
                let offset = 0;
                for (const part of chunks) { bytes.set(part, offset); offset += part.length; }
            } else {
                const length = Number(response.headers.get('Content-Length'));
                if (!length || length > limit) throw Error('电视无法安全读取这条线路的规格。');
                bytes = new Uint8Array(await response.arrayBuffer());
                if (bytes.length > limit) throw Error('片源响应过大。');
            }
            return {url: finalURL, body: header ? bytes : decode(bytes, true)};
        }
        read().then(resolve, reject).finally(() => clearTimeout(timer));
    });
}

function readDocument(address, json = false, hops = 0, deadline = Date.now() + 11000, media = false) {
    const url = common.publicHttp(address);
    const timeout = deadline - Date.now();
    if (!url || timeout <= 0) return Promise.reject(Error('片源地址无效或已超时。'));
    return media ? readProbe(url, media === 'header', timeout) : readCatalog(url, json, timeout);
}

module.exports = {...common, readDocument};
