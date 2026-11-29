'use strict';

const http = require('http');
const https = require('https');
const net = require('net');
const dns = require('dns');
const { URL } = require('url');
const { TextDecoder } = require('util');
const { version } = require('./package.json');
const cache = new Map();
const pending = new Map();

function positive(value, fallback, max = 100000) {
    const number = Number(value);
    return Number.isInteger(number) && number > 0 ? Math.min(number, max) : fallback;
}

function publicHttp(value, base) {
    if (typeof value !== 'string' || !value.trim() || value.length > 6000) return '';
    try {
        const url = new URL(value.trim(), base);
        const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
        const family = net.isIP(host);
        if (family === 6 && (!/^[23][a-f\d]{3}:/.test(host) || /^2001:db8:/.test(host))) return '';
        if (!family && (!host.includes('.') || /(^|\.)(localhost|local|lan|internal|home|test|invalid)$/.test(host))) return '';
        if (family === 4) {
            const [a, b] = host.split('.').map(Number);
            if (a === 0 || a === 10 || a === 127 || a >= 224 ||
                (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) ||
                (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) ||
                (a === 198 && (b === 18 || b === 19))) return '';
        }
        return url.href;
    } catch (_) { return ''; }
}

// Media hosts come from upstream catalogs. Connect only to a public DNS answer.
function publicLookup(tls,host, options, callback) {
    dns.lookup(host,{...options,all:true},(error,addresses)=>{
        if(error)return callback(error);
        // DNS proxies such as the one on this TV's network use the benchmark range
        // as virtual routes. Only allow these DNS answers with hostname-verified TLS.
        const allowed=addresses.filter(({address,family})=>publicHttp('http://'+(family===6?'['+address+']':address)+'/') ||
            tls && family===4 && /^198\.(18|19)\./.test(address));
        if(!allowed.length)return callback(Error('片源地址不受支持。'));
        if(options.all)return callback(null,allowed);
        callback(null,allowed[0].address,allowed[0].family);
    });
}

function readDocument(address,supplied=false,hops=0,deadline=Date.now()+11000,media=false) {
    const checked = publicHttp(address);
    if (!checked) return Promise.reject(new Error('片源地址不受支持。'));
    if(Date.now()>=deadline)return Promise.reject(new Error('连接超时，请重试或切换片源。'));
    return new Promise((resolve, reject) => {
        const client = checked.startsWith('https:') ? https : http;
        const header=media==='header',headerBytes=65536;
        let settled = false;
        const timer = setTimeout(() => request.destroy(new Error('连接超时，请重试或切换片源。')),Math.max(1,deadline-Date.now()));
        function finish(error, value) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (error) reject(error); else resolve(value);
        }
        const request = client.get(checked, {lookup:media?publicLookup.bind(null,client===https):undefined,headers: {
            'User-Agent': `GarageVaultTV/${version} (LG webOS)`,
            'Accept': supplied ? 'application/json, text/plain, */*' : 'text/plain, */*',
            ...(header?{Range:'bytes=0-'+(headerBytes-1)}:{}),
            'Accept-Encoding': 'identity'
        }}, response => {
            if ([301,302,303,307,308].includes(response.statusCode)) {
                const next = publicHttp(response.headers.location, checked);
                response.resume();
                if (hops >= 3 || !next) return finish(new Error('片源跳转失败。'));
                clearTimeout(timer);
                return readDocument(next,supplied,hops+1,deadline,media).then(v => finish(null, v), finish);
            }
            if (response.statusCode !== 200 && !(header && response.statusCode===206)) {
                response.resume();
                return finish(new Error('片源返回 HTTP ' + response.statusCode + '。'));
            }
            const chunks = [];
            let bytes = 0;
            response.on('data', chunk => {
                if(header && bytes+chunk.length>=headerBytes) {
                    chunks.push(chunk.subarray(0,headerBytes-bytes));
                    finish(null,{body:Buffer.concat(chunks),url:checked});response.destroy();return;
                }
                bytes += chunk.length;
                if (bytes > (media?256*1024:4*1024*1024)) {
                    request.destroy(new Error('片源响应过大。'));
                    return;
                }
                chunks.push(chunk);
            });
            response.on('aborted', () => finish(new Error('片源中断了连接。')));
            response.on('error', () => finish(new Error('读取片源失败。')));
            response.on('end', () => {
                if (settled) return;
                const buffer = Buffer.concat(chunks);
                if(header)return finish(null,{body:buffer,url:checked});
                let s = buffer.toString('utf8').replace(/^\uFEFF/, '');
                if (!supplied && s.includes('\uFFFD')) {
                    try { s = new TextDecoder('gb18030', {fatal:true}).decode(buffer); } catch (_) {}
                }
                finish(null, {body:s, url:checked});
            });
        });
        request.on('error', e => finish(new Error(/超时|过大/.test(e.message) ? e.message : '无法连接片源，请重试或切换片源。')));
    });
}

function cached(key,lifetime,loader,keep=()=>true) {
    const hit = cache.get(key);
    if(hit && Date.now()<hit.until){cache.delete(key);cache.set(key,hit);return Promise.resolve(hit.value);}
    if (pending.has(key)) return pending.get(key);
    const job = Promise.resolve().then(loader).then(value => {
        if(!keep(value))return value;
        cache.delete(key);
        cache.set(key, {until: Date.now() + lifetime, value});
        while (cache.size > 96) cache.delete(cache.keys().next().value);
        return value;
    }).finally(() => pending.delete(key));
    pending.set(key, job);
    return job;
}

function cleanText(value, max = 120) {
    const entities = {nbsp:' ', amp:'&', quot:'"', apos:"'", lt:'<', gt:'>'};
    return String(value == null ? '' : value)
        .replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')
        .replace(/&(nbsp|amp|quot|apos|lt|gt);/g, (_, k) => entities[k])
        .replace(/[\u0000-\u001F\s]+/g, ' ').trim().slice(0,max);
}

module.exports = {positive, publicHttp, readDocument, cleanText, cached};
