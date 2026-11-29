'use strict';

const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const android = path.resolve(__dirname, '..');
const app = path.join(android, '../app');
const profile = process.argv[2] || 'z7x';
const profiles = {z7x: 'xgimi-z7x', 'tcl-65a400-pro': 'tcl-65a400-pro', 'android-tv': 'android-tv'};
if (!Object.hasOwn(profiles, profile)) throw Error('Unknown Android TV profile: ' + profile);

const generated = path.join(android, 'build', profile === 'z7x' ? '' : profile, 'generated/web');
const assets = path.join(generated, 'assets');
const drawable = path.join(generated, 'res/drawable-nodpi');

async function build() {
    fs.rmSync(generated, {recursive: true, force: true});
    fs.mkdirSync(assets, {recursive: true});
    fs.mkdirSync(drawable, {recursive: true});
    for (const name of ['posters', 'backdrops', 'rockstar.png', 'LICENSE.txt']) {
        fs.cpSync(path.join(app, name), path.join(assets, name), {recursive: true});
    }
    fs.mkdirSync(path.join(assets, 'licenses'), {recursive: true});
    fs.copyFileSync(require.resolve('core-js/LICENSE'), path.join(assets, 'licenses/core-js.txt'));
    fs.copyFileSync(path.join(app, 'rockstar.png'), path.join(drawable, 'rockstar.png'));

    const html = fs.readFileSync(path.join(app, 'index.html'), 'utf8');
    const scripts = /<script defer src="([\w.-]+\.js)"><\/script>/g;
    const ordered = Array.from(html.matchAll(scripts), match => match[1]);
    if (!ordered.includes('app.js')) throw Error('No TV application entry in index.html');
    const entries = ['./web/platform.js', ...ordered.map(file => '../app/' + file)];
    await esbuild.build({
        stdin: { contents: entries.map(file => 'require(' + JSON.stringify(file) + ');').join('\n'), resolveDir: android },
        outfile: path.join(assets, 'tv.js'), bundle: true, target: 'chrome66', legalComments: 'eof',
        define: {TV_PLAYBACK_PROFILE: JSON.stringify(profiles[profile])},
        plugins: [{
            name: 'android-catalog',
            setup(build) {
                build.onResolve({filter: /^\.\/catalog-net$/}, () => ({path: path.join(__dirname, 'network.js')}));
                build.onResolve({filter: /^url$/}, () => ({path: 'url', namespace: 'android'}));
                build.onLoad({filter: /^url$/, namespace: 'android'}, () => ({contents: 'exports.URL = window.URL;'}));
            }
        }]
    });
    const stylesheet = fs.readFileSync(path.join(app, 'app.css'), 'utf8') + '\n' +
        fs.readFileSync(path.join(__dirname, 'compat.css'), 'utf8') +
        (profile === 'z7x' ? '' : '\n' + fs.readFileSync(path.join(__dirname, 'media3.css'), 'utf8'));
    const css = await esbuild.transform(stylesheet, {loader: 'css', target: 'chrome66'});
    fs.writeFileSync(path.join(assets, 'app.css'), css.code);
    fs.writeFileSync(path.join(assets, 'index.html'), html.replace(scripts, '').replace('</head>', '<script defer src="tv.js"></script>\n</head>'));
}
build().catch(error => { console.error(error); process.exitCode = 1; });
