'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const fs = require('node:fs');
const vm = require('node:vm');
const {createRequire} = require('node:module');

function transport() {
    const requests = [], resolutions = [], connections = [];
    class Agent {
        constructor(options) { this.options = options; this.sockets = new Set(); }
    }
    const dns = {lookup(host, options, callback) {
        resolutions.push(host);
        const address = host === 'catalog.example.org' ? '8.8.8.8' : '198.18.0.1';
        const answers = host === 'unavailable.example.org' ? [] : [{address,family:4}];
        assert.equal(options.all,true);
        queueMicrotask(() => callback(null,answers));
    }};
    function get(target, {agent,headers}, receive) {
        const url = new URL(target), request = new EventEmitter();
        requests.push({target,agent,headers});
        let destroyed = false;
        request.destroy = error => { destroyed = true; request.emit('error',error); };
        function send() {
            if (destroyed || url.pathname === '/slow') return;
            const response = new EventEmitter();
            response.resume = () => {};
            response.destroy = () => { agent.sockets.delete(url.origin); };
            if (url.pathname === '/redirect') {
                response.statusCode = 302;
                response.headers = {location:'https://cdn.example.org/list'};
            } else {
                response.statusCode = headers.Range ? 206 : 200;
                agent.sockets.add(url.origin);
            }
            receive(response);
            response.emit('data',Buffer.from('fixture'));
            response.emit('end');
        }
        if (agent.options.keepAlive && agent.sockets.has(url.origin)) queueMicrotask(send);
        else agent.options.lookup(url.hostname,{},(error,address) => {
            if (error) return request.emit('error',error);
            if (destroyed) return;
            connections.push({address,scheme:url.protocol});
            send();
        });
        return request;
    }
    const http = {Agent,get}, https = {Agent,get};
    const filename = require.resolve('../service/catalog-net'), local = createRequire(filename);
    const module = {exports:{}};
    vm.runInNewContext(fs.readFileSync(filename,'utf8'), {
        module, Buffer, setTimeout, clearTimeout, require: name => ({http,https,dns})[name] || local(name)
    }, {filename});
    return {...module.exports,requests,resolutions,connections};
}

test('directory, live and header requests reuse only sockets created by the shared address policy',async () => {
    const net = transport();
    const catalog = 'https://catalog.example.org/';
    assert.equal((await net.readDocument(catalog+'directory',true)).body,'fixture');
    assert.equal((await net.readDocument(catalog+'live')).body,'fixture');
    assert.equal((await net.readDocument(catalog+'clip',true,0,Date.now()+1000,'header')).body.toString(),'fixture');
    assert.deepEqual(net.resolutions,['catalog.example.org']);
    assert.equal(net.connections.length,1);
    assert.equal(net.requests[0].agent.options.rejectUnauthorized,true);
    assert.equal(net.requests[2].headers.Range,'bytes=0-65535');
});

test('each redirect uses the address policy and retains the request deadline',async () => {
    const net = transport();
    assert.equal((await net.readDocument('https://catalog.example.org/redirect')).url,'https://cdn.example.org/list');
    assert.deepEqual(net.resolutions,['catalog.example.org','cdn.example.org']);
    await assert.rejects(net.readDocument('https://unavailable.example.org/list'),/无法连接片源/);
    await assert.rejects(net.readDocument('http://cdn.example.org/list'),/无法连接片源/);
    assert.equal(net.connections.length,2);
    await assert.rejects(net.readDocument('https://catalog.example.org/slow',true,0,Date.now()+25),/超时/);
});
