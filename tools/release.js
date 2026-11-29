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
const apkName = 'garage-vault-tv_' + version + '_z7x.apk';
const apkRelative = 'dist/' + apkName;
const readme = path.join(root, 'README.md');
const download = 'https://github.com/Johnhe1997/garage-vault-tv/releases/download/' + tag + '/' + name;

function releaseFields(markdown, digest, apkDigest) {
    function replace(pattern, count, replacement) {
        if ((markdown.match(pattern) || []).length !== count) {
            throw Error('Expected ' + count + ' README release field(s) matching ' + pattern);
        }
        markdown = markdown.replace(pattern, replacement);
    }
    replace(/^v[\d.]+ IPK · SHA-256 `[0-9a-f]{64}`$/gm, 1, tag + ' IPK · SHA-256 `' + digest + '`');
    replace(/^ares-install -d myTV \.\/garage-vault-tv_[\d.]+_all\.ipk$/gm, 2, 'ares-install -d myTV ./' + name);
    replace(/^\[ipk\]: \S+$/gm, 1, '[ipk]: ' + download);
    replace(/^v[\d.]+ Z7X APK · SHA-256 `[0-9a-f]{64}`$/gm, 1, tag + ' Z7X APK · SHA-256 `' + apkDigest + '`');
    replace(/^adb install -r \.\/garage-vault-tv_[\d.]+_z7x\.apk$/gm, 2, 'adb install -r ./' + apkName);
    replace(/^\[apk\]: \S+$/gm, 1, '[apk]: ' + download.slice(0, download.lastIndexOf('/') + 1) + apkName);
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

function verifyTag(digest, apkDigest, allowLaterDocs = false) {
    if (git('cat-file', '-t', ref) !== 'tag') throw Error(tag + ' must be an annotated tag');
    const target = git('rev-parse', ref + '^{commit}');
    if (target !== git('rev-parse', 'HEAD')) {
        if (!allowLaterDocs) throw Error(tag + ' does not point to this commit');
        git('merge-base', '--is-ancestor', target, 'HEAD');
        git('diff', '--quiet', target, 'HEAD', '--', 'app', 'service', 'android', relative, apkRelative);
    }
    const notes = git('for-each-ref', '--format=%(contents)', ref);
    if (!notes.split(/\r?\n/).includes('APK SHA-256 ' + apkDigest)) throw Error(tag + ' does not record the APK SHA-256');
    if (!notes.split(/\r?\n/).includes('IPK SHA-256 ' + digest)) throw Error(tag + ' does not record the IPK SHA-256');
}

function ensureTag(notesFile, digest, apkDigest) {
    if (git('branch', '--show-current') !== 'main') throw Error('Publish the release commit from main');
    if (git('status', '--porcelain', '--untracked-files=all', '--', 'app', 'service', 'android', 'releases', 'tools', 'tests', '.github', 'README.md', 'AGENTS.md', relative, apkRelative)) {
        throw Error('Commit the release changes before publishing');
    }
    git('ls-files', '--error-unmatch', relative, apkRelative);
    if (!hasTag()) {
        if (!notesFile) throw Error('Pass a UTF-8 release notes file with the changes in Chinese and English');
        const notes = fs.readFileSync(path.resolve(notesFile), 'utf8').trim();
        if (!notes) throw Error('Release notes are empty');
        execFileSync('git', ['tag', '-a', tag, '-F', '-'], { cwd: root, input: notes + '\n\nIPK SHA-256 ' + digest + '\nAPK SHA-256 ' + apkDigest + '\n' });
    }
    verifyTag(digest, apkDigest, true);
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
    const apkDigest = sha256(fs.readFileSync(path.join(root, apkRelative)));
    let markdown = fs.readFileSync(readme, 'utf8');
    if (mode === 'prepare' && hasTag()) throw Error(tag + ' already exists. Use check, or choose a new version for a new release.');
    if (mode !== 'check-readme') {
        const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'garage-vault-release-'));
        try {
            execFileSync(process.execPath, [path.join(__dirname, 'package.js'), temp], { cwd: root });
            const rebuilt = path.join(temp, name);
            if (mode === 'prepare') {
                const bytes = fs.readFileSync(rebuilt);
                const updated = releaseFields(markdown, sha256(bytes), apkDigest);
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
    if (releaseFields(markdown, digest, apkDigest) !== markdown) {
        throw Error('The README version, checksum, download link or installation commands differ from ' + relative);
    }
    if (mode === 'check' && argument) verifyTag(digest, apkDigest);
    console.log(tag + '  ' + relative + '\nIPK SHA-256 ' + digest + '\n' + apkRelative + '\nAPK SHA-256 ' + apkDigest);
    if (mode === 'tag' || mode === 'publish') ensureTag(argument, digest, apkDigest);
    if (mode === 'publish') {
        execFileSync('git', ['push', '--atomic', 'origin', 'refs/heads/main:refs/heads/main', ref + ':' + ref], { cwd: root, stdio: 'inherit' });
        console.log('Check the GitHub Actions release run and its verified download for ' + tag + '.');
    }
}

try { run(); } catch (error) { console.error(error.message); process.exitCode = 1; }
