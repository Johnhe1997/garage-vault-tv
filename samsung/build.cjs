'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {build} = require('esbuild');
const {zipSync} = require('fflate');
const {version} = require('../app/appinfo.json');
const root = path.resolve(__dirname, '..');
const app = path.join(root, 'app');
const name = 'garage-vault-tv_' + version + '_samsung-q60r_unsigned.wgt';

async function assemble() {
    const files = {};
    const html = await fs.readFile(path.join(app, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script defer src="([\w-]+\.js)"><\/script>/g)].map(match => match[1]);
    if (!scripts.includes('app.js') || !scripts.includes('player.js')) throw Error('Missing TV application scripts');
    const entry = ["require('./samsung/platform.js');", ...scripts.map(script => "require('./app/" + script + "');")];
    const result = await build({
        absWorkingDir: root, stdin: {contents: entry.join('\n'), resolveDir: root},
        bundle: true, platform: 'browser', target: 'chrome63', format: 'iife', write: false,
        charset: 'utf8', legalComments: 'inline',
        plugins: [{
            name: 'tizen-catalog',
            setup(builder) {
                builder.onResolve({filter: /^\.\/catalog-net$/}, () => ({path: path.join(__dirname, 'catalog-net.js')}));
                builder.onResolve({filter: /^url$/}, () => ({path: 'url', namespace: 'browser'}));
                builder.onLoad({filter: /^url$/, namespace: 'browser'}, () => ({contents: 'exports.URL = window.URL;'}));
            }
        }]
    });
    files['garage.js'] = result.outputFiles[0].contents;
    files['index.html'] = Buffer.from(html.replace('width=device-width', 'width=1920')
        .replace(/  <script defer src="[\w-]+\.js"><\/script>\n/g, '')
        .replace('</head>', '  <link rel="stylesheet" href="q60r.css">\n  <script src="$WEBAPIS/webapis/webapis.js"></script>\n  <script defer src="garage.js"></script>\n</head>'));
    files['config.xml'] = await fs.readFile(path.join(__dirname, 'config.xml'));
    if (!files['config.xml'].toString().includes('version="' + version + '" viewmodes=')) throw Error('Samsung and app versions differ');
    files['q60r.css'] = await fs.readFile(path.join(__dirname, 'q60r.css'));
    files['licenses/core-js.txt'] = await fs.readFile(require.resolve('core-js/LICENSE'));
    for (const asset of ['app.css', 'rockstar.png', 'LICENSE.txt']) files[asset] = await fs.readFile(path.join(app, asset));
    for (const dir of ['posters', 'backdrops']) {
        for (const entry of await fs.readdir(path.join(app, dir))) {
            if (/\.(webp|jpg|png)$/i.test(entry)) files[dir + '/' + entry] = await fs.readFile(path.join(app, dir, entry));
        }
    }
    return files;
}

async function run() {
    const [out = path.join(root, 'dist'), ...extra] = process.argv.slice(2);
    if (extra.length) throw Error('Usage: node samsung/build.cjs [output-directory]');
    const files = await assemble();
    const sorted = Object.fromEntries(Object.keys(files).sort().map(key => [key, files[key]]));
    const bytes = zipSync(sorted, {level: 6, mtime: new Date(2000, 0, 1)});
    await fs.mkdir(out, {recursive: true});
    const file = path.join(out, name);
    await fs.writeFile(file, bytes);
    console.log(file + '\nSHA-256 ' + createHash('sha256').update(bytes).digest('hex'));
}

if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = {assemble, name};
