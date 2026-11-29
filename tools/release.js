'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const { gunzipSync } = require('node:zlib');

const root = path.resolve(__dirname, '..');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const version = require('../app/appinfo.json').version;
const tag = 'v' + version;
const ref = 'refs/tags/' + tag;
const name = 'garage-vault-tv_' + version + '_all.ipk';
const relative = 'dist/' + name;
const artifact = path.join(root, relative);
const androidPackages = [
    {key: 'android', profile: 'android-tv', title: 'Android TV APK', link: 'android-apk'},
    {key: 'hisense', profile: 'hisense-55v1kd-r', title: 'Hisense 55V1KD-R APK', link: 'hisense-apk'},
    {key: 'tcl', profile: 'tcl-65a400-pro', title: 'TCL 65A400 Pro APK', link: 'tcl-apk'},
    {key: 'apk', profile: 'z7x', title: 'Z7X APK', link: 'apk'}
].map(pkg => {
    const name = 'garage-vault-tv_' + version + '_' + pkg.profile + '.apk';
    return {...pkg, name, relative: 'dist/' + name};
});
const trackedPackages = [relative, ...androidPackages.map(pkg => pkg.relative)];
const readme = path.join(root, 'README.md');
const download = 'https://github.com/Johnhe1997/garage-vault-tv/releases/download/' + tag + '/' + name;

const samsungBuilder = path.join(root, 'samsung', 'build.cjs');
const samsung = fs.existsSync(samsungBuilder);
const widget = 'garage-vault-tv_' + version + '_samsung-q60r_unsigned.wgt';
const widgetField = /^v[\d.]+ Samsung Q60R WGT \(unsigned\) · SHA-256 `([0-9a-f]{64})`$/m;

function releaseFields(markdown, digests) {
    function replace(pattern, count, replacement) {
        if ((markdown.match(pattern) || []).length !== count) {
            throw Error('Expected ' + count + ' README release field(s) matching ' + pattern);
        }
        markdown = markdown.replace(pattern, replacement);
    }
    replace(/^v[\d.]+ IPK · SHA-256 `[0-9a-f]{64}`$/gm, 1, tag + ' IPK · SHA-256 `' + digests.ipk + '`');
    replace(/^ares-install -d myTV \.\/garage-vault-tv_[\d.]+_all\.ipk$/gm, 2, 'ares-install -d myTV ./' + name);
    replace(/^\[ipk\]: \S+$/gm, 1, '[ipk]: ' + download);
    for (const pkg of androidPackages) {
        replace(new RegExp('^v[\\d.]+ ' + pkg.title + ' · SHA-256 `[0-9a-f]{64}`$', 'gm'), 1,
            tag + ' ' + pkg.title + ' · SHA-256 `' + digests[pkg.key] + '`');
        replace(new RegExp('^adb install -r \\./garage-vault-tv_[\\d.]+_' + pkg.profile + '\\.apk$', 'gm'), 2,
            'adb install -r ./' + pkg.name);
        replace(new RegExp('^\\[' + pkg.link + '\\]: \\S+$', 'gm'), 1,
            '[' + pkg.link + ']: ' + download.slice(0, -name.length) + pkg.name);
    }
    if (samsung) {
        const saved = markdown.match(widgetField);
        if (!saved) throw Error('Missing Samsung WGT release checksum');
        replace(new RegExp(widgetField.source, 'gm'), 1, tag + ' Samsung Q60R WGT (unsigned) · SHA-256 `' + (digests.wgt || saved[1]) + '`');
        replace(/^unzip garage-vault-tv_[\d.]+_samsung-q60r_unsigned\.wgt -d q60r-widget$/gm, 2, 'unzip ' + widget + ' -d q60r-widget');
        replace(/^\[wgt\]: \S+$/gm, 1, '[wgt]: ' + download.slice(0, -name.length) + widget);
    }
    return markdown;
}

function hasTag() {
    const { status, error } = spawnSync('git', ['show-ref', '--verify', '--quiet', ref], { cwd: root });
    if (error || (status !== 0 && status !== 1)) throw error || Error('Cannot read ' + ref);
    return status === 0;
}

function writeFile(file, bytes) {
    const dir = path.dirname(file);
    fs.mkdirSync(dir, { recursive: true });
    const temp = fs.mkdtempSync(path.join(dir, '.release-'));
    try {
        const staged = path.join(temp, 'new');
        fs.writeFileSync(staged, bytes);
        fs.renameSync(staged, file);
    } finally {
        fs.rmSync(temp, { recursive: true, force: true });
    }
}

// Different Node/zlib builds can encode the same tar stream differently. The stored
// IPK remains the release artifact. Compare every uncompressed member to the rebuild.
function comparePackages(rebuilt) {
    if (fs.readFileSync(rebuilt).equals(fs.readFileSync(artifact))) return;
    const members = ['debian-binary', 'control.tar.gz', 'data.tar.gz'];
    const ar = (...args) => execFileSync('ar', args, { maxBuffer: Math.max(fs.statSync(artifact).size, fs.statSync(rebuilt).size) + 4096 });
    for (const file of [artifact, rebuilt]) {
        if (ar('t', file).toString().trim().split(/\r?\n/).join(' ') !== members.join(' ')) {
            throw Error('Unexpected IPK member list in ' + file);
        }
    }
    for (const member of members) {
        const unpack = file => {
            const bytes = ar('p', file, member);
            return member.endsWith('.gz') ? gunzipSync(bytes) : bytes;
        };
        if (!unpack(artifact).equals(unpack(rebuilt))) throw Error(relative + ' differs from the source in ' + member);
    }
}

function digestLines(digests) {
    return Object.entries(digests).filter(([, value]) => value)
        .map(([format, value]) => format.toUpperCase() + ' SHA-256 ' + value);
}

function verifyTag(digests, allowLaterDocs = false) {
    if (git('cat-file', '-t', ref) !== 'tag') throw Error(tag + ' must be an annotated tag');
    const target = git('rev-parse', ref + '^{commit}');
    if (target !== git('rev-parse', 'HEAD')) {
        if (!allowLaterDocs) throw Error(tag + ' does not point to this commit');
        git('merge-base', '--is-ancestor', target, 'HEAD');
        git('diff', '--quiet', target, 'HEAD', '--', 'app', 'service', 'samsung', 'android', ...trackedPackages);
    }
    const notes = git('for-each-ref', '--format=%(contents)', ref);
    for (const line of digestLines(digests)) {
        if (!notes.split(/\r?\n/).includes(line)) throw Error(tag + ' does not record ' + line);
    }
}

function ensureTag(notesFile, digests) {
    if (git('branch', '--show-current') !== 'main') throw Error('Publish the release commit from main');
    if (git('status', '--porcelain', '--untracked-files=all', '--', 'app', 'service', 'samsung', 'android', 'releases', 'tools', 'tests', '.github', 'README.md', 'AGENTS.md', ...trackedPackages)) {
        throw Error('Commit the release changes before publishing');
    }
    git('ls-files', '--error-unmatch', ...trackedPackages);
    if (!hasTag()) {
        if (!notesFile) throw Error('Pass a UTF-8 release notes file with the changes in Chinese and English');
        const notes = fs.readFileSync(path.resolve(notesFile), 'utf8').trim();
        if (!notes) throw Error('Release notes are empty');
        execFileSync('git', ['tag', '-a', tag, '-F', '-'], { cwd: root, input: notes + '\n\n' + digestLines(digests).join('\n') + '\n' });
    }
    verifyTag(digests, true);
}

function run() {
    const [mode, argument, ...extra] = process.argv.slice(2);
    if (!['prepare', 'check', 'check-readme', 'tag', 'publish'].includes(mode) || extra.length ||
        (argument && (mode === 'prepare' || mode === 'check-readme')) || (mode === 'check' && argument && argument !== tag)) {
        throw Error('Usage: release.js prepare | check [' + tag + '] | check-readme | tag [notes-file] | publish [notes-file]');
    }
    if (!/^(0|[1-9]\d{0,8})(\.(0|[1-9]\d{0,8})){2}$/.test(version) || version !== require('../service/package.json').version) {
        throw Error('Use the same X.Y.Z version in app/appinfo.json and service/package.json');
    }
    const apkDigests = Object.fromEntries(androidPackages.map(pkg =>
        [pkg.key, sha256(fs.readFileSync(path.join(root, pkg.relative)))]));
    let markdown = fs.readFileSync(readme, 'utf8');
    if (mode === 'prepare' && hasTag()) throw Error(tag + ' already exists. Use check, or choose a new version for a new release.');
    let widgetDigest;
    if (mode !== 'check-readme') {
        const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'garage-vault-release-'));
        try {
            execFileSync(process.execPath, [path.join(__dirname, 'package.js'), temp], { cwd: root });
            if (samsung) {
                execFileSync(process.execPath, [samsungBuilder, temp], {cwd: root});
                const bytes = fs.readFileSync(path.join(temp, widget));
                widgetDigest = sha256(bytes);
                if (mode === 'prepare') writeFile(path.join(root, 'dist', widget), bytes);
            }
            const rebuilt = path.join(temp, name);
            if (mode === 'prepare') {
                const bytes = fs.readFileSync(rebuilt);
                const updated = releaseFields(markdown, {ipk: sha256(bytes), ...apkDigests, wgt: widgetDigest});
                writeFile(artifact, bytes);
                if (updated !== markdown) writeFile(readme, updated);
                markdown = updated;
            } else {
                comparePackages(rebuilt);
            }
        } finally {
            fs.rmSync(temp, { recursive: true, force: true });
        }
    }
    const digest = sha256(fs.readFileSync(artifact));
    const digests = {ipk: digest, ...apkDigests, wgt: widgetDigest};
    if (releaseFields(markdown, digests) !== markdown) {
        throw Error('The README version, checksum, download link or installation commands differ from ' + relative);
    }
    if (mode === 'check' && argument) verifyTag(digests);
    console.log(tag + '  ' + relative + '\nIPK SHA-256 ' + digest);
    for (const pkg of androidPackages) console.log(pkg.relative + '\n' + pkg.key.toUpperCase() + ' SHA-256 ' + digests[pkg.key]);
    if (widgetDigest) console.log(widget + '\nWGT SHA-256 ' + widgetDigest);
    if (mode === 'tag' || mode === 'publish') ensureTag(argument, digests);
    if (mode === 'publish') {
        execFileSync('git', ['push', '--atomic', 'origin', 'refs/heads/main:refs/heads/main', ref + ':' + ref], { cwd: root, stdio: 'inherit' });
        console.log('Check the GitHub Actions release run and its verified download for ' + tag + '.');
    }
}

try { run(); } catch (error) { console.error(error.message); process.exitCode = 1; }
