// Which page is shown and which newer one is taken: pages.js alone, without Electron.   node --test test/pages.test.js
// The keys are made here and thrown away.
'use strict';
const test = require('node:test'), is = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const make = require('../pages.js'), START = 45000;
const TOP = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-')); process.on('exit', () => fs.rmSync(TOP, { recursive: true, force: true }));
const pair = () => crypto.generateKeyPairSync('ec', { namedCurve: 'P-256', publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
const K = { update: pair(), spare: pair(), other: pair() }, PUB = { update: K.update.publicKey, spare: K.spare.publicKey };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const sign = (m, key = 'update') => ({ m, s: crypto.sign('sha256', Buffer.from(m), K[key].privateKey).toString('base64') });
// a version: number, and what is to be different from a good one
function ver(n, o = {}) {
  const data = o.data || zlib.gzipSync(Buffer.from(o.html || '<p>page ' + n + '</p>')), h = sha(data);
  const m = Object.assign({ app: 'boq', n, name: '1.0.' + n, file: 'boq-' + n + '-' + h.slice(0, 8) + '.bin', bytes: data.length, sha256: h, bridge: 1, back: false, form: 1 }, o.m);
  return { n, note: sign(JSON.stringify(m), o.key), data: o.sent || data, m };
}
let no = 0;
// a world: one folder of the program, a server, and lives of the program one after the other
function world(o = {}) {
  const dir = path.join(TOP, 'w' + ++no), own = path.join(dir, 'page.html'), kept = path.join(dir, 'pages'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(own, '<p>built in</p>');
  const w = { dir, kept, own, latest: null, files: {}, calls: [], line: true, log: [],
    net: { latest: async () => { w.calls.push('latest'); if (!w.line) throw new Error('no line'); return w.latest; }, file: async (n, b) => { w.calls.push(n); if (!w.line || !(n in w.files)) throw new Error('no line'); return w.files[n]; } },
    open: x => w.p = make(Object.assign({ dir: kept, builtIn: { n: 1, name: '1.0.0', file: own }, keys: PUB, bridge: 1, startMs: START, log: (...a) => w.log.push(a.join(' ')) }, o, x)),
    put: v => { w.latest = v.note; w.files[JSON.parse(v.note.m).file] = v.data; return v; },
    start: x => { w.open(x); return w.p.pick().n; },                                            // the program starts: which page?
    good: x => { const n = w.start(x); w.p.started(); w.p.stayed(); return n; },                // … and the page says "started" and stays
    fails: x => { const n = w.start(x); w.p.fell(); return n; },                                // … and its process ends
    look: note => w.p.look({ note }, w.net), state: () => JSON.parse(fs.readFileSync(path.join(kept, 'state.json'), 'utf8').split('\n')[0]),
    has: () => fs.readdirSync(kept).filter(f => /^\d+\.(bin|json)$/.test(f)).sort() };
  return w;
}
const T = (name, f) => test(name, f);

T('without anything the page inside is shown', async () => { const w = world(); is.equal(w.start(), 1); is.equal(w.p.now.own, true); is.equal(w.p.now.data.toString(), '<p>built in</p>'); is.deepEqual(await w.look(), { state: 'same' }); });
T('a newer page is fetched, waits, and is shown at the next start', async () => {
  const w = world(), v = w.put(ver(2)); w.start(); is.deepEqual(await w.look(), { state: 'ready', n: 2, name: '1.0.2' }); is.equal(w.p.now.n, 1);
  is.deepEqual(await w.look(), { state: 'ready', n: 2, name: '1.0.2' }); is.equal(w.calls.filter(x => x === v.m.file).length, 1, 'fetched once');
  is.equal(w.good(), 2); is.equal(w.p.now.data.toString(), '<p>page 2</p>'); is.equal(w.p.now.own, false); is.deepEqual(await w.look(), { state: 'same', n: 2, name: '1.0.2' }); is.equal(w.good(), 2);
});
T('without a line everything goes on', async () => { const w = world(); w.put(ver(2)); w.line = false; w.start(); is.deepEqual(await w.look(), { state: 'net' }); w.line = true; await w.look(); w.line = false; is.deepEqual(await w.look(), { state: 'ready', n: 2, name: '1.0.2' }); is.equal(w.good(), 2); });
T('the line goes away between the note and the file', async () => { const w = world(), v = w.put(ver(2)); w.files = {}; w.start(); is.deepEqual(await w.look(), { state: 'net', n: 2, name: '1.0.2' }); w.put(v); is.equal((await w.look()).state, 'ready'); });
T('a note from the sign-in (for the owner only) is taken without asking the server', async () => { const w = world(), v = ver(3); w.start(); w.files[v.m.file] = v.data; is.equal((await w.look(v.note)).state, 'ready'); is.deepEqual(w.calls, [v.m.file]); is.equal(w.good(), 3); });
T('an older number is never taken', async () => { const w = world(); w.put(ver(5)); w.start(); await w.look(); w.good(); w.put(ver(4)); is.deepEqual(await w.look(), { state: 'same', n: 4, name: '1.0.4' }); w.put(ver(1)); is.equal((await w.look()).state, 'same'); is.equal(w.good(), 5); });
T('an old note offered again after the page went away does nothing', async () => {
  const w = world(), a = w.put(ver(2)); w.start(); await w.look(); w.good(); w.put(ver(3)); await w.look(); w.good(); w.put(ver(4)); await w.look(); w.good(); is.equal((await w.look(a.note)).state, 'same'); is.equal(w.start(), 4);
});
T('back on purpose: the older page under a higher number', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); w.put(ver(3, { html: '<p>built in</p>', m: { back: true, name: '1.0.0' } })); is.deepEqual(await w.look(), { state: 'ready', n: 3, name: '1.0.0' }); is.equal(w.good(), 3); });

// ---- damaged and false downloads
const wrong = {
  'signed with a strange key': () => ver(2, { key: 'other' }), 'not signed': () => { const v = ver(2); v.note.s = ''; return v; }, 'signature of another note': () => { const v = ver(2); v.note.s = ver(3).note.s; return v; },
  'one sign of the note changed': () => { const v = ver(2); v.note.m = v.note.m.replace('1.0.2', '1.0.9'); return v; }, 'another app': () => ver(2, { m: { app: 'baby' } }), 'number 0': () => ver(2, { m: { n: 0 } }), 'number as text': () => ver(2, { m: { n: '2' } }), 'number with a fraction': () => ver(2, { m: { n: 2.5 } }),
  'number too high': () => ver(2, { m: { n: 2147483648 } }), 'no name': () => ver(2, { m: { name: undefined } }), 'name too long': () => ver(2, { m: { name: 'x'.repeat(41) } }), 'a path as file': () => ver(2, { m: { file: '../../../etc/x.bin' } }), 'an address as file': () => ver(2, { m: { file: 'https://x.y/z.bin' } }),
  'no size': () => ver(2, { m: { bytes: 0 } }), 'too big': () => ver(2, { m: { bytes: 9 * 1024 * 1024 } }), 'no sum': () => ver(2, { m: { sha256: 'abc' } }), 'the file is cut off': () => { const v = ver(2); v.data = v.data.subarray(0, 20); return v; },
  'one bit of the file is changed': () => { const v = ver(2); v.data = Buffer.from(v.data); v.data[15] ^= 1; return v; }, 'another file': () => { const v = ver(2); v.data = ver(9).data; return v; },
  'not packed': () => ver(2, { data: Buffer.from('<p>plain page, not packed</p>') }), 'packed and empty': () => ver(2, { html: ' ', data: zlib.gzipSync(Buffer.alloc(0)) }), 'a bomb': () => ver(2, { data: zlib.gzipSync(Buffer.alloc(21e6)) }),
  'the note is no json': () => ({ note: sign('hello') }), 'the note is a list': () => ({ note: sign('[1]') }), 'a page instead of the note': () => ({ note: '<html>' }), 'numbers instead of texts': () => ({ note: { m: 1, s: 2 } }), 'a very long note': () => ({ note: sign('"' + 'x'.repeat(30000) + '"') }),
};
for (const k of Object.keys(wrong)) T('refused: ' + k, async () => {
  const w = world(), v = wrong[k](); w.start(); w.latest = v.note; try { w.files[JSON.parse(v.note.m).file] = v.data; } catch (e) {}
  const r = await w.look(); is.ok(['wrong'].includes(r.state), JSON.stringify(r)); is.deepEqual(w.has(), []); is.equal(w.good(), 1);
  w.put(ver(2)); is.equal((await w.look()).state, 'ready', 'a right one is taken afterwards'); is.equal(w.good(), 2);
});
T('the page needs a newer program', async () => { const w = world(); w.put(ver(2, { m: { bridge: 2 } })); w.start(); is.deepEqual(await w.look(), { state: 'program', n: 2, name: '1.0.2' }); is.deepEqual(w.has(), []); is.equal(w.start({ bridge: 2 }), 1); is.equal((await w.look()).state, 'ready'); });

// ---- pages that do not run
T('a page whose process ends is tried twice, then the page before comes back', async () => {
  const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); w.put(ver(3)); await w.look();
  is.equal(w.fails(), 3); is.equal(w.fails(), 3); is.equal(w.good(), 2); is.deepEqual(await w.look(), { state: 'bad', n: 3, name: '1.0.3' }); is.equal(w.good(), 2);
});
T('the first newer page does not run: the page inside comes back', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.fails(); w.fails(); is.equal(w.start(), 1); is.equal(w.p.now.own, true); is.equal((await w.look()).state, 'bad'); });
T('an older note offered after a bad page does nothing, although it is newer than the page that is shown', async () => {
  const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); w.put(ver(5)); await w.look(); w.fails(); w.fails(); is.equal(w.good(), 2);
  const v = ver(4); w.files[v.m.file] = v.data; is.equal((await w.look(v.note)).state, 'same'); is.equal(w.start(), 2);
});
T('a power cut: the page, its note and the state are on the disk before they get their names', async () => {
  const w = world(); w.put(ver(2)); w.start(); const L = [], s = fs.fsyncSync, r = fs.renameSync; fs.fsyncSync = h => { L.push('sync'); return s(h); }; fs.renameSync = (a, b) => { L.push(path.basename(b)); return r(a, b); };
  try { await w.look(); } finally { fs.fsyncSync = s; fs.renameSync = r; } is.deepEqual(L, ['sync', '2.bin', 'sync', '2.json', 'sync', 'state.json']);
});
T('a new page that could not be noted at the start (full disk) is fetched again later, not lost', async () => {
  const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); w.put(ver(3)); await w.look(); const was = fs.openSync; let full = true;
  w.open(); fs.openSync = (f, ...a) => { if (full && /state\.json/.test(String(f))) { full = false; throw Object.assign(new Error('full'), { code: 'ENOSPC' }); } return was(f, ...a); };
  try { is.equal(w.p.pick().n, 2); } finally { fs.openSync = was; }
  w.p.started(); w.p.stayed(); is.deepEqual(await w.look(), { state: 'ready', n: 3, name: '1.0.3' }); is.equal(w.good(), 3);
});
T('the same with nothing but the page inside: the new one is fetched again', async () => {
  const w = world(); w.put(ver(2)); w.start(); await w.look(); w.open(); const was = fs.openSync; let full = true;
  fs.openSync = (f, ...a) => { if (full && /state\.json/.test(String(f))) { full = false; throw Object.assign(new Error('full'), { code: 'ENOSPC' }); } return was(f, ...a); };
  try { is.equal(w.p.pick().n, 1); } finally { fs.openSync = was; } w.p.started(); is.equal((await w.look()).state, 'ready'); is.equal(w.good(), 2);
});
T('after a bad one a higher number is taken', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.fails(); w.fails(); w.start(); w.put(ver(3)); is.equal((await w.look()).state, 'ready'); is.equal(w.good(), 3); });
T('failures of different pages are not added up', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); is.equal(w.fails(), 2); w.put(ver(3)); await w.look(); is.equal(w.fails(), 3); is.equal(w.good(), 3); });
T('it said "started" and dies: after two times in a row the good one before comes', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); w.put(ver(3)); await w.look(); w.start(); w.p.started(); w.p.fell(); is.equal(w.fails(), 3); is.equal(w.good(), 2); });
T('it stayed for a minute: the count begins anew', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); for (let i = 0; i < 5; i++) { is.equal(w.fails(), 2); is.equal(w.good(), 2); } });
T('"again" tries the bad one once more', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.fails(); w.fails(); w.start(); is.deepEqual(await w.p.again(w.net), { state: 'ready', n: 2, name: '1.0.2' }); is.equal(w.good(), 2); is.deepEqual(w.state().bad, []); });
T('"again" without a line: the kept file is enough', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.fails(); w.fails(); w.start(); w.line = false; is.equal((await w.p.again(w.net)).state, 'ready'); is.equal(w.good(), 2); });
T('"again" when the kept file is gone: it is fetched once more', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.fails(); w.fails(); w.start(); for (const f of w.has()) fs.rmSync(path.join(w.kept, f)); is.equal((await w.p.again(w.net)).state, 'ready'); is.equal(w.good(), 2); });
T('"again" with nothing bad is a look', async () => { const w = world(); w.start(); is.deepEqual(await w.p.again(w.net), { state: 'same' }); });
T('"again" on an older bad version does not push a newer waiting one away', async () => {
  const w = world(); w.put(ver(3)); w.start(); await w.look(); w.fails(); w.fails(); w.start(); w.put(ver(5)); is.equal((await w.look()).n, 5);
  is.deepEqual(await w.p.again(w.net), { state: 'ready', n: 5, name: '1.0.5' }); is.equal(w.good(), 5);
});

// ---- a start that ends without a word (power cut, task manager), and one that he closes
T('the power goes twice in the first seconds of a good page: it is not bad', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); for (let i = 0; i < 2; i++) { is.equal(w.start(), 2); w.p.stands(3000); } is.equal(w.good(), 2); is.deepEqual(w.state().bad, []); });
T('a page that takes the whole program down at once is left after four starts', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); for (let i = 0; i < 4; i++) is.equal(w.start(), 2, 'start ' + (i + 1)); is.equal(w.start(), 1); is.equal((await w.look()).state, 'bad'); });
T('it had 25 s in the foreground and ended without a word: that counts in full', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); for (let i = 0; i < 2; i++) { is.equal(w.start(), 2); w.p.stands(25000); } is.equal(w.start(), 1); });
T('power cuts of a page that ran before do not count', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); for (let i = 0; i < 9; i++) is.equal(w.start(), 2); });
T('he closes it early: no failure, but the time it had is kept', async () => {
  const w = world(); w.put(ver(2)); w.start(); await w.look(); for (let i = 0; i < 4; i++) { is.equal(w.start(), 2); is.equal(w.p.now.left, START - i * 10000); w.p.left(10000); }
  is.equal(w.start(), 2); is.equal(w.p.now.left, 5000, 'at least five seconds'); w.p.left(5000); is.equal(w.state().tried.times, 1, 'its 45 seconds are over: one failure'); is.equal(w.start(), 2); is.equal(w.p.now.left, START); w.p.fell(); is.equal(w.start(), 1);
});
T('closed at once, twenty times: still tried', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); for (let i = 0; i < 20; i++) { is.equal(w.start(), 2); w.p.left(500); } is.equal(w.good(), 2); });
T('the time in the foreground is written while it stands', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.start(); w.p.stands(5000); is.deepEqual([w.state().tried.open, w.state().tried.ran], [true, 5000]); w.p.started(); is.ok(!w.state().tried.open); const s = fs.readFileSync(path.join(w.kept, 'state.json')); w.p.stands(9000); is.deepEqual(fs.readFileSync(path.join(w.kept, 'state.json')), s, 'not after "started"'); });
T('a state file of the version before is read as before', async () => {
  const w = world(); w.put(ver(2)); w.start(); await w.look(); const s = w.state(); s.tried = { n: 2, times: 1, ms: 20000 }; const t = JSON.stringify(s); fs.writeFileSync(path.join(w.kept, 'state.json'), t + '\n' + sha(t)); is.equal(w.start(), 2); is.equal(w.p.now.left, 25000); w.p.fell(); is.equal(w.start(), 1);
});
T('the page inside is never counted', async () => { const w = world(); for (let i = 0; i < 9; i++) is.equal(w.fails(), 1); w.p.left(5); w.p.stands(5); w.p.stayed(); w.p.started(); is.equal(w.start(), 1); });

// ---- what is named as waiting
T('a bad version does not hide a newer one that waits', async () => {
  const w = world(), a = w.put(ver(3)); w.start(); await w.look(); w.fails(); w.fails(); w.start(); const v = ver(5); w.files[v.m.file] = v.data; is.equal((await w.look(v.note)).n, 5);
  w.latest = a.note; is.deepEqual(await w.look(), { state: 'ready', n: 5, name: '1.0.5' }); is.equal((await w.look(a.note)).n, 5);
});
T('a version for a newer program does not hide a lower one that waits … and is itself named', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.put(ver(3, { m: { bridge: 2 } })); is.equal((await w.look()).state, 'program'); w.put(ver(2)); is.equal((await w.look()).state, 'ready'); });

// ---- the disk
T('a kept page is damaged: the one before is shown, and it is fetched again', async () => {
  const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); w.put(ver(3)); await w.look(); w.good(); fs.writeFileSync(path.join(w.kept, '3.bin'), 'x'); is.equal(w.good(), 2); is.equal((await w.look()).state, 'ready'); is.equal(w.good(), 3);
});
T('somebody puts another page into the folder: it is not shown', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); const d = zlib.gzipSync(Buffer.from('<p>evil</p>')); fs.writeFileSync(path.join(w.kept, '2.bin'), d); is.equal(w.start(), 1); const e = ver(9, { key: 'other' }); fs.writeFileSync(path.join(w.kept, '9.bin'), e.data); fs.writeFileSync(path.join(w.kept, '9.json'), JSON.stringify(e.note)); fs.rmSync(path.join(w.kept, 'state.json')); is.equal(w.start(), 1); });
T('the note of one number under another number is not taken', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); fs.renameSync(path.join(w.kept, '2.bin'), path.join(w.kept, '7.bin')); fs.renameSync(path.join(w.kept, '2.json'), path.join(w.kept, '7.json')); fs.rmSync(path.join(w.kept, 'state.json')); is.equal(w.start(), 1); });
for (const [k, f] of Object.entries({ gone: p => fs.rmSync(p), empty: p => fs.writeFileSync(p, ''), 'cut in half': p => fs.writeFileSync(p, fs.readFileSync(p).subarray(0, 40)), 'full of zeros': p => fs.writeFileSync(p, Buffer.alloc(200)), 'one digit changed': p => fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('"next":3', '"next":2')) }))
  T('the state file is ' + k + ': the kept pages are found again', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); w.put(ver(3)); await w.look(); w.good(); f(path.join(w.kept, 'state.json')); is.equal(w.good(), 3); is.equal((await w.look()).state, 'same'); });
T('half written files are cleared away', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); fs.writeFileSync(path.join(w.kept, '3.bin.tmp'), 'half'); fs.writeFileSync(path.join(w.kept, '4.json'), 'no bin'); is.equal(w.good(), 2); is.ok(!fs.existsSync(path.join(w.kept, '3.bin.tmp'))); is.deepEqual(w.has(), ['2.bin', '2.json']); });
T('only three pages are kept', async () => { const w = world(); w.start(); for (let n = 2; n < 9; n++) { w.put(ver(n)); await w.look(); w.good(); } is.deepEqual(w.has(), ['7.bin', '7.json', '8.bin', '8.json']); });
T('the program itself is newer than every kept page', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); fs.writeFileSync(w.own, '<p>four</p>'); is.equal(w.good({ builtIn: { n: 4, name: '1.0.4', file: w.own } }), 4); is.equal((await w.look()).state, 'same'); is.deepEqual(w.has(), []); });
T('the disk is full: the old page stays, nothing half is left', async () => {
  const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); w.put(ver(3)); const was = fs.writeSync; let k = 0; fs.writeSync = (...a) => { if (++k > 1) throw Object.assign(new Error('full'), { code: 'ENOSPC' }); return was(...a); };
  try { is.deepEqual(await w.look(), { state: 'net', n: 3, name: '1.0.3' }); } finally { fs.writeSync = was; } is.deepEqual(w.has(), ['2.bin', '2.json']); is.ok(!fs.readdirSync(w.kept).some(f => /tmp$/.test(f))); is.equal((await w.look()).state, 'ready'); is.equal(w.good(), 3);
});
T('nothing can be written at all: an untried page is not shown', async () => {
  const w = world(); w.put(ver(2)); w.start(); await w.look(); const was = fs.writeSync; fs.writeSync = () => { throw Object.assign(new Error('full'), { code: 'ENOSPC' }); }; try { is.equal(w.start(), 1); } finally { fs.writeSync = was; } is.equal(w.good(), 2);
});
T('a virus scanner holds the new file for a moment', async () => { const w = world(); w.put(ver(2)); w.start(); const was = fs.renameSync; let k = 0; fs.renameSync = (...a) => { if (k++ < 3) throw Object.assign(new Error('busy'), { code: 'EPERM' }); return was(...a); }; try { is.equal((await w.look()).state, 'ready'); } finally { fs.renameSync = was; } is.equal(w.good(), 2); });
T('the page inside is missing: that is said', () => { const w = world(); fs.rmSync(w.own); w.open(); is.throws(() => w.p.pick(), /ENOENT/); });

// ---- the spare key
T('the spare key switches the update key off for good', async () => {
  const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); w.put(ver(3)); await w.look(); const v = w.put(ver(4, { key: 'spare' })); is.equal((await w.look()).state, 'ready'); is.deepEqual(w.has(), ['4.bin', '4.json']); is.equal(w.p.state.first, 'off');
  is.equal((await w.look(ver(9).note)).state, 'wrong'); is.equal(w.good(), 4); w.put(ver(9)); is.equal((await w.look()).state, 'wrong');
  fs.rmSync(path.join(w.kept, 'state.json')); is.equal(w.good(), 4); is.equal((await w.look()).state, 'wrong', 'also without the state file'); w.put(ver(5, { key: 'spare' })); is.equal((await w.look()).state, 'ready'); is.equal(w.good(), 5);
});
T('a page of the thief with a very high number: the spare key comes below it', async () => { const w = world(); w.put(ver(2000000000)); w.start(); await w.look(); is.equal(w.good(), 2000000000); w.put(ver(3, { key: 'spare' })); is.deepEqual(await w.look(), { state: 'ready', n: 3, name: '1.0.3' }); is.equal(w.good(), 3); });
T('the spare key while the line is weak: the note alone switches the other key off', async () => { const w = world(); w.put(ver(2)); w.start(); await w.look(); w.good(); const v = ver(3, { key: 'spare' }); w.latest = v.note; is.equal((await w.look()).state, 'net'); is.equal(w.p.state.first, 'off'); w.p.stayed(); w.p.started(); is.equal(w.good(), 1); });

T('three hundred random lives: never an exception, at the end the newest good page', async () => {
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let r = 0; r < 300; r++) {
    const w = world(); let top = 1, n = 1; w.start();
    for (let i = 0; i < 12; i++) switch (rnd(8)) {
      case 0: case 1: { n++; const ok = rnd(3); w.put(ver(n, ok ? {} : { key: 'other' })); w.badOnes = w.badOnes || new Set(); if (!ok) w.badOnes.add(n); is.ok((await w.look()).state); break; }
      case 2: w.line = !w.line; await w.look(); break;
      case 3: w.fails(); break; case 4: w.good(); break; case 5: w.start(); w.p.left(rnd(60000)); break; case 6: w.start(); w.p.stands(rnd(45000)); break;
      case 7: { const L = fs.existsSync(w.kept) ? fs.readdirSync(w.kept) : []; if (L.length) { const f = path.join(w.kept, L[rnd(L.length)]); fs.writeFileSync(f, fs.readFileSync(f).subarray(0, rnd(60))); } w.start(); }
    }
    w.line = true; w.start(); w.put(ver(++n)); top = n; is.equal((await w.look()).state, 'ready', 'life ' + r); is.equal(w.good(), top, 'life ' + r);
  }
});
