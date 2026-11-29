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
const apks = [
    {profile: 'z7x', label: 'Z7X APK', link: 'apk', tagLabel: 'APK'},
    {profile: 'tcl-65a400-pro', label: 'TCL 65A400 Pro APK', link: 'tcl-apk', tagLabel: 'TCL APK'}
].map(device => ({...device, name: 'garage-vault-tv_' + version + '_' + device.profile + '.apk'}));
const packagePaths = [relative, ...apks.map(apk => 'dist/' + apk.name)];
const readme = path.join(root, 'README.md');
const downloadBase = 'https://github.com/Johnhe1997/garage-vault-tv/releases/download/' + tag + '/';

function releaseFields(markdown, digest, apkDigests) {
    function replace(pattern, count, replacement) {
        if ((markdown.match(pattern) || []).length !== count) {
            throw Error('Expected ' + count + ' README release field(s) matching ' + pattern);
        }
        markdown = markdown.replace(pattern, replacement);
    }
    replace(/^v[\d.]+ IPK · SHA-256 `[0-9a-f]{64}`$/gm, 1, tag + ' IPK · SHA-256 `' + digest + '`');
    replace(/^ares-install -d myTV \.\/garage-vault-tv_[\d.]+_all\.ipk$/gm, 2, 'ares-install -d myTV ./' + name);
    replace(/^\[ipk\]: \S+$/gm, 1, '[ipk]: ' + downloadBase + name);
    for (const apk of apks) {
        replace(new RegExp('^v[\\d.]+ ' + apk.label + ' · SHA-256 `[0-9a-f]{64}`$', 'gm'), 1,
            tag + ' ' + apk.label + ' · SHA-256 `' + apkDigests[apk.profile] + '`');
        replace(new RegExp('^adb install -r \\.\\/garage-vault-tv_[\\d.]+_' + apk.profile + '\\.apk$', 'gm'), 2,
            'adb install -r ./' + apk.name);
        replace(new RegExp('^\\[' + apk.link + '\\]: \\S+$', 'gm'), 1, '[' + apk.link + ']: ' + downloadBase + apk.name);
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

function verifyTag(checksumLines, allowLaterDocs = false) {
    if (git('cat-file', '-t', ref) !== 'tag') throw Error(tag + ' must be an annotated tag');
    const target = git('rev-parse', ref + '^{commit}');
    if (target !== git('rev-parse', 'HEAD')) {
        if (!allowLaterDocs) throw Error(tag + ' does not point to this commit');
        git('merge-base', '--is-ancestor', target, 'HEAD');
        git('diff', '--quiet', target, 'HEAD', '--', 'app', 'service', 'android', ...packagePaths);
    }
    const notes = git('for-each-ref', '--format=%(contents)', ref).split(/\r?\n/);
    for (const line of checksumLines) {
        if (!notes.includes(line)) throw Error(tag + ' is missing ' + line);
    }
}

function ensureTag(notesFile, checksumLines) {
    if (git('branch', '--show-current') !== 'main') throw Error('Publish the release commit from main');
    if (git('status', '--porcelain', '--untracked-files=all', '--', 'app', 'service', 'android', 'releases', 'tools', 'tests', '.github', 'README.md', 'AGENTS.md', ...packagePaths)) {
        throw Error('Commit the release changes before publishing');
    }
    git('ls-files', '--error-unmatch', ...packagePaths);
    if (!hasTag()) {
        if (!notesFile) throw Error('Pass a UTF-8 release notes file with the changes in Chinese and English');
        const notes = fs.readFileSync(path.resolve(notesFile), 'utf8').trim();
        if (!notes) throw Error('Release notes are empty');
        execFileSync('git', ['tag', '-a', tag, '-F', '-'], { cwd: root, input: notes + '\n\n' + checksumLines.join('\n') + '\n' });
    }
    verifyTag(checksumLines, true);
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
    const apkDigests = Object.fromEntries(apks.map(apk => [
        apk.profile, sha256(fs.readFileSync(path.join(root, 'dist', apk.name)))
    ]));
    let markdown = fs.readFileSync(readme, 'utf8');
    if (mode === 'prepare' && hasTag()) throw Error(tag + ' already exists. Use check, or choose a new version for a new release.');
    if (mode !== 'check-readme') {
        const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'garage-vault-release-'));
        try {
            execFileSync(process.execPath, [path.join(__dirname, 'package.js'), temp], { cwd: root });
            const rebuilt = path.join(temp, name);
            if (mode === 'prepare') {
                const bytes = fs.readFileSync(rebuilt);
                const updated = releaseFields(markdown, sha256(bytes), apkDigests);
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
    if (releaseFields(markdown, digest, apkDigests) !== markdown) {
        throw Error('The README version, checksum, download link or installation commands differ from ' + relative);
    }
    const checksumLines = ['IPK SHA-256 ' + digest, ...apks.map(apk => apk.tagLabel + ' SHA-256 ' + apkDigests[apk.profile])];
    if (mode === 'check' && argument) verifyTag(checksumLines);
    console.log(tag + '  ' + packagePaths.join('\n') + '\n' + checksumLines.join('\n'));
    if (mode === 'tag' || mode === 'publish') ensureTag(argument, checksumLines);
    if (mode === 'publish') {
        execFileSync('git', ['push', '--atomic', 'origin', 'refs/heads/main:refs/heads/main', ref + ':' + ref], { cwd: root, stdio: 'inherit' });
        console.log('Check the GitHub Actions release run and its verified download for ' + tag + '.');
    }
}

try { run(); } catch (error) { console.error(error.message); process.exitCode = 1; }
