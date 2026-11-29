'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

test('prepare, verify and retry a release against a local bare origin', t => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'garage-vault-release-test-'));
    t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
    const work = path.join(temp, 'work'), origin = path.join(temp, 'origin.git');
    fs.mkdirSync(work);
    const git = (...args) => execFileSync('git', args, { cwd: work, encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim();
    const run = (...args) => spawnSync(process.execPath, ['tools/release.js', ...args], { cwd: work, encoding: 'utf8' });
    const ok = (...args) => {
        const result = run(...args);
        assert.equal(result.status, 0, result.stderr);
        return result.stdout;
    };
    const write = (file, value) => fs.writeFileSync(path.join(work, file), value);
    const read = file => fs.readFileSync(path.join(work, file), 'utf8');

    git('init', '-b', 'main');
    git('init', '--bare', '-b', 'main', origin);
    git('config', 'user.name', 'Release test');
    git('config', 'user.email', 'release@example.test');
    git('config', 'commit.gpgsign', 'false');
    git('config', 'tag.gpgsign', 'false');
    git('remote', 'add', 'origin', origin);
    for (const dir of ['app', 'service', 'tools']) fs.mkdirSync(path.join(work, dir));
    for (const tool of ['package.js', 'release.js']) fs.copyFileSync(path.join(root,'tools',tool),path.join(work,'tools',tool));
    write('app/appinfo.json', JSON.stringify({ id:'com.test.garage', version:'1.2.3' }));
    write('service/package.json', JSON.stringify({ name:'com.test.garage.catalog', version:'1.2.3' }));
    write('app/index.html', '<title>车房宝库</title>');
    fs.copyFileSync(path.join(root,'README.md'),path.join(work,'README.md'));

    fs.mkdirSync(path.join(work,'dist'));
    const apk = 'dist/garage-vault-tv_1.2.3_z7x.apk';
    write(apk, 'test Android package');
    ok('prepare');
    const artifact = 'dist/garage-vault-tv_1.2.3_all.ipk';
    const bytes = fs.readFileSync(path.join(work,artifact));
    const digest = createHash('sha256').update(bytes).digest('hex');
    const docs = read('README.md');
    assert.ok(docs.includes('v1.2.3 IPK · SHA-256 `'+digest+'`'));
    assert.equal(docs.split('ares-install -d myTV ./garage-vault-tv_1.2.3_all.ipk').length-1, 2);
    assert.ok(docs.includes('/releases/download/v1.2.3/garage-vault-tv_1.2.3_all.ipk'));
    write(apk, 'different Android package');
    assert.notEqual(run('check-readme').status, 0);
    write(apk, 'test Android package');
    write('README.md', docs.replace(digest, '1'.repeat(64)));
    assert.notEqual(run('check-readme').status, 0);
    write('README.md', docs);
    write('app/index.html','different source');
    assert.notEqual(run('check').status, 0);
    write('app/index.html', '<title>车房宝库</title>');

    // Gzip headers can differ between build environments without changing the tar.
    const raw = execFileSync('ar', ['p', artifact, 'data.tar.gz'], { cwd: work });
    const offset = bytes.indexOf(raw);
    assert.ok(offset > 0);
    const repacked = Buffer.from(bytes);
    repacked.writeUInt32LE(1, offset + 4);
    write(artifact, repacked);
    assert.notDeepEqual(repacked, bytes);
    write('README.md', docs.replace(digest, createHash('sha256').update(repacked).digest('hex')));
    ok('check');
    ok('prepare');

    git('add', '.');
    git('commit', '-m', 'Prepare test release');
    const notes = path.join(temp, 'notes.md');
    fs.writeFileSync(notes, '更新应用图标。\n\nUpdate the app icon.');
    ok('publish', notes);
    ok('check', 'v1.2.3');
    ok('publish');
    assert.equal(git('cat-file','-t','v1.2.3'), 'tag');
    assert.ok(git('for-each-ref','--format=%(contents)','refs/tags/v1.2.3').includes('IPK SHA-256 '+digest));
    assert.equal(git('--git-dir='+origin,'rev-parse','refs/heads/main'),git('rev-parse','HEAD'));
    assert.equal(git('--git-dir='+origin,'rev-parse','refs/tags/v1.2.3'),git('rev-parse','v1.2.3'));
    assert.notEqual(run('prepare').status, 0);
    assert.notEqual(run('check', 'v1.2.2').status, 0);
    assert.equal(git('status','--porcelain'),'');
    write('README.md', docs+'\nDocumentation update.\n');
    git('add', 'README.md');
    git('commit', '-m', 'Document the existing release');
    ok('tag');
    assert.notEqual(git('rev-parse', 'v1.2.3^{commit}'), git('rev-parse','HEAD'));
    write('app/index.html', '<title>Unreleased</title>');
    git('add','app/index.html');
    git('commit','-m','Change the application');
    assert.notEqual(run('tag').status, 0);
});
