'use strict';

require('core-js/modules/es.array.flat-map');
require('core-js/modules/es.object.from-entries');
require('core-js/modules/es.promise.finally');
require('core-js/modules/es.string.match-all');

if (!Element.prototype.replaceChildren) {
    Element.prototype.replaceChildren = function (...children) {
        while (this.firstChild) this.removeChild(this.firstChild);
        this.append(...children);
    };
}
const catalog = require('../service/catalog');
const {attachAVPlay} = require('./avplay');
const tv = window.tizen;

window.GarageVaultPlatform = {
    adaptivePlayback: true,
    liveMirrorWaitMs: 9000,
    catalog(method, params) {
        if (!Object.prototype.hasOwnProperty.call(catalog, method)) throw Error('没有这个方法。');
        return catalog[method](method === 'streamQuality' ? {...params, profile: 'samsung-q60r'} : params);
    },
    exit() {
        if (tv && tv.application) tv.application.getCurrentApplication().exit();
        else window.close();
    }
};

if (tv && tv.tvinputdevice) {
    const mediaKeys = ['MediaPlay', 'MediaPause', 'MediaPlayPause', 'MediaStop', 'MediaRewind', 'MediaFastForward', 'ChannelUp', 'ChannelDown'];
    for (const key of mediaKeys) {
        try { tv.tvinputdevice.registerKey(key); } catch (_) { /* Remote models expose different keys. */ }
    }
}
if (window.webapis && window.webapis.avplay) {
    attachAVPlay(document.getElementById('video'), window.webapis.avplay);
}
