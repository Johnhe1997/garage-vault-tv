'use strict';

// GMUI can retain the Android 9 system WebView that shipped with the projector.
require('core-js/es/array/flat-map');
require('core-js/es/object/from-entries');
require('core-js/es/string/match-all');
require('core-js/es/promise/finally');

if (!Element.prototype.replaceChildren) {
    Element.prototype.replaceChildren = function (...children) {
        this.textContent = '';
        this.append(...children);
    };
}
const measure = document.createElement('div');
measure.style.cssText = 'position:absolute;display:flex;flex-direction:column;row-gap:1px';
measure.append(document.createElement('div'), document.createElement('div'));
document.body.append(measure);
if (measure.offsetHeight !== 1) document.documentElement.classList.add('legacy-gap');
measure.remove();

const catalog = require('../../service/catalog');
window.GarageVaultPlatform = {
    catalog(method, params) {
        if (!Object.prototype.hasOwnProperty.call(catalog, method)) throw Error('没有这个方法。');
        if (method === 'streamQuality') {
            params = {...params, profile: TV_PLAYBACK_PROFILE};
            if (TV_PLAYBACK_PROFILE === 'android-tv') params.displayHeight = window.AndroidTvMedia.displayHeight();
        }
        return catalog[method](params);
    }
};

if (TV_PLAYBACK_PROFILE !== 'xgimi-z7x') {
    require('./media3-player').attachPlayer(document.getElementById('video'), window.AndroidTvMedia);
    window.GarageVaultPlatform.mountDetailBanner = (page, back, hero) => {
        const ambient = document.getElementById('ambient');
        const shell = document.getElementById('shell');
        const banner = document.createElement('header');
        banner.className = 'detail-banner';
        banner.append(ambient, back, hero);
        page.append(banner);
        return () => shell.parentNode.insertBefore(ambient, shell);
    };
}
