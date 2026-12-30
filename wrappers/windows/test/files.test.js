// Copies in Documents and papers in Downloads: files.js alone, without Electron.   node --test test/files.test.js
'use strict';
const test = require('node:test'), is = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const make = require('../files.js'), WHO = 'Azad 3f9a2c', DAY = '2026-12-26';
const TOP = fs.mkdtempSync(path.join(os.tmpdir(), 'files-')); process.on('exit', () => fs.rmSync(TOP, { recursive: true, force: true }));
let no = 0;
function pc(o = {}) {
  const dir = path.join(TOP, 'محمد ' + ++no), docs = path.join(dir, 'Documents'), own = path.join(dir, 'own', 'Files'), log = [];
  const f = make(Object.assign({ documents: () => docs, own, log: (...a) => log.push(a.join(' ')) }, o));
  return { dir, docs, own, log, f, at: path.join(docs, 'B.A.B.Y BOQ', 'Copies', WHO), copy: (name, text, x) => f.copy(Object.assign({ who: WHO, name, text, day: DAY, first: true }, x)), list: (who = WHO) => f.copies({ who, do: 'list' }), read: x => f.copies(Object.assign({ who: WHO, do: 'read' }, x)) };
}
const rd = f => fs.readFileSync(f, 'utf8'), later = (f, s) => { const t = Date.now() / 1000 + s; fs.utimesSync(f, t, t); };
// Documents refuses: a file stands where the folder should be (also for root)
const refuse = p => { fs.mkdirSync(p.dir, { recursive: true }); fs.rmSync(p.docs, { recursive: true, force: true }); fs.writeFileSync(p.docs, 'no folder'); };

test('a copy in one call stands in Documents', async () => {
  const p = pc(), r = await p.copy('Villa.json', '{"name":"ڤیلا"}'); is.deepEqual(r, { file: path.join(p.at, DAY + ' Villa.json'), folder: p.at }); is.equal(rd(r.file), '{"name":"ڤیلا"}'); is.deepEqual(fs.readdirSync(p.at), [DAY + ' Villa.json']);
});
test('a copy in pieces, cut also in the middle of a sign', async () => {
  const p = pc(), text = 'ک😀ێ'.repeat(5000); let r; for (let i = 0; i < text.length; i += 7) { const more = i + 7 < text.length; r = await p.copy('Villa', text.slice(i, i + 7), { first: i === 0, more }); is.equal('file' in r, !more); } is.equal(rd(r.file), text);
});
test('pieces that are sent without waiting for the answers keep their order', async () => { const p = pc(), L = await Promise.all([...'abcdefghij'].map((x, i) => p.copy('V', x.repeat(1000), { first: !i, more: i < 9 }))); is.equal(rd(L[9].file), [...'abcdefghij'].map(x => x.repeat(1000)).join('')); });
test('a second copy of the same day goes over the first, one of the next day beside it', async () => {
  const p = pc(); await p.copy('Villa', 'one'); await p.copy('Villa', 'two'); await p.copy('Villa', 'three', { day: '2026-12-27' }); is.equal(rd(path.join(p.at, DAY + ' Villa.json')), 'two');
  const l = await p.list(); is.deepEqual(l.files.map(x => [x.name, x.bytes, x.day]), [['2026-12-27 Villa.json', 5, '2026-12-27'], [DAY + ' Villa.json', 3, DAY]]); is.equal(l.folder, p.at); is.ok(Math.abs(l.last - Date.now()) < 5000);
});
test('a project whose name begins with a date: every day has its own copy, under the right day', async () => {
  const p = pc(); for (const day of ['2026-12-23', '2026-12-24', '2026-12-25']) await p.copy('2026-03-01 Villa.json', 'x' + day, { day });
  is.deepEqual((await p.list()).files.map(x => [x.name, x.day]).sort(), ['23', '24', '25'].map(d => ['2026-12-' + d + ' 2026-03-01 Villa.json', '2026-12-' + d])); await p.copy(DAY + ' Shop.json', 's'); is.ok(fs.existsSync(path.join(p.at, DAY + ' Shop.json')), 'the same day is not written twice');
});
test('the locked copy of all accounts', async () => { const p = pc(), r = await p.f.copy({ who: '*', name: DAY + '.babycopy', day: DAY, text: 'x', first: true }); is.equal(r.file, path.join(p.docs, 'B.A.B.Y BOQ', 'All accounts', DAY + '.babycopy')); is.deepEqual((await p.list('*')).files.map(x => [x.name, x.day]), [[DAY + '.babycopy', DAY]]); is.deepEqual((await p.list()).files, []); });
test('names that Windows does not take', async () => {
  const p = pc(); for (const [name, out] of [['a/b\\c:d*e?f"g<h>i|j', 'a_b_c_d_e_f_g_h_i_j'], ['...hidden', 'hidden'], ['end. . ', 'end'], ['CON', '_CON'], ['two\nlines\u0000', 'two_lines_'], ['\u202eabc\u202c', 'abc'], ['', 'copy'], ['ڤیلای ئازاد', 'ڤیلای ئازاد'], ['x'.repeat(300), 'x'.repeat(100)]])
    is.equal(path.basename((await p.copy(name, 'x', { day: undefined })).file), out + '.json', JSON.stringify(name));
  is.equal(path.basename((await p.copy('../../../../etc/passwd', 'x')).folder), WHO); is.equal(path.dirname((await p.copy('../../x', 'x')).file), p.at);
  is.equal(path.basename((await p.copy('V', 'x', { day: '../../..' })).file), 'V.json', 'a day is a day');
  for (const [who, out] of [['../../..', '_.._'], ['..', null], ['', null], [undefined, null], ['😀'.repeat(80), '😀'.repeat(60)], ['nul', '_nul'], ['a.', 'a']]) { const r = await p.copy('V', 'x', { who }); if (out) is.equal(path.basename(r.folder), out); else is.equal(r.error, 'other', String(who)); }
});
test('Documents refuses: the own folder, and that is said', async () => {
  const p = pc(); refuse(p); const r = await p.copy('Villa', 'x'); is.deepEqual(r, { file: path.join(p.own, 'Copies', WHO, DAY + ' Villa.json'), folder: path.join(p.own, 'Copies', WHO), own: true });
  const l = await p.list(); is.equal(l.folder, path.join(p.own, 'Copies', WHO)); is.equal(l.files.length, 1); is.deepEqual(await p.read({ name: l.files[0].name, from: 0, bytes: 100 }), { text: 'x', end: true, next: 1 });
});
test('Windows does not even name the Documents folder', async () => { const p = pc({ documents: () => { throw new Error('Failed to get path'); } }); is.equal((await p.copy('Villa', 'x')).own, true); is.equal((await p.list()).files.length, 1); });
test('nothing can be written anywhere', async () => { const p = pc(); refuse(p); fs.writeFileSync(path.join(p.dir, 'own'), ''); const r = await p.copy('Villa', 'x'); is.equal(r.error, 'folder'); is.equal(r.folder, p.at); is.ok(!r.file); is.deepEqual((await p.list()).files, []); });
test('Documents refuses later on the same day: list and read give the later one', async () => {
  const p = pc(); await p.copy('Villa', 'old'); later(path.join(p.at, DAY + ' Villa.json'), -600); const keep = path.join(p.dir, 'aside'); fs.renameSync(p.docs, keep); refuse(p); is.equal((await p.copy('Villa', 'newer, longer')).own, true); fs.rmSync(p.docs); fs.renameSync(keep, p.docs);
  const l = await p.list(); is.deepEqual(l.files.map(x => [x.name, x.bytes]), [[DAY + ' Villa.json', 13]]); is.equal((await p.read({ name: DAY + ' Villa.json', from: 0, bytes: 99 })).text, 'newer, longer');
  await p.f.copies({ who: WHO, do: 'drop', names: [DAY + ' Villa.json'] }); is.deepEqual((await p.list()).files, [], 'both are gone');
});
test('Documents takes the text but not the finished file (the older one is locked or read-only): the own folder, and that is said', async () => {
  const p = pc(), at = path.join(p.own, 'Copies', WHO), text = 'ڤیلا 😀'.repeat(300000); await p.copy('Villa', 'old'); later(path.join(p.at, DAY + ' Villa.json'), -600);
  const was = fs.promises.rename; fs.promises.rename = async (a, b) => { if (String(b).startsWith(p.docs)) throw Object.assign(new Error('locked'), { code: 'EPERM' }); return was(a, b); };
  let r; try { r = await p.copy('Villa', text); } finally { fs.promises.rename = was; }
  is.deepEqual(r, { file: path.join(at, DAY + ' Villa.json'), folder: at, own: true }); is.equal(rd(r.file), text); is.deepEqual(fs.readdirSync(at), [DAY + ' Villa.json']);
  is.deepEqual(fs.readdirSync(p.at), [DAY + ' Villa.json'], 'nothing half is left in Documents'); is.equal(rd(path.join(p.at, DAY + ' Villa.json')), 'old'); is.deepEqual((await p.list()).files.map(x => x.bytes), [Buffer.byteLength(text)]);
});
test('neither folder takes the finished file: said with the name of Documents, nothing half is left', async () => {
  const p = pc(), was = fs.promises.rename; fs.promises.rename = async () => { throw Object.assign(new Error('locked'), { code: 'EPERM' }); };
  let r; try { r = await p.copy('Villa', 'x'); } finally { fs.promises.rename = was; } is.deepEqual(r, { error: 'folder', folder: p.at }); is.deepEqual(fs.readdirSync(p.at), []); is.deepEqual(fs.readdirSync(path.join(p.own, 'Copies', WHO)), []); is.ok((await p.copy('Villa', 'y')).file);
});
test('the way into the own folder damages the file: refused, the older copy there stays', async () => {
  const p = pc(), own = path.join(p.own, 'Copies', WHO), g = make({ documents: () => { throw new Error('no Documents'); }, own: p.own }); await g.copy({ who: WHO, name: 'Villa', day: DAY, text: 'good', first: true });
  const was = fs.promises.rename, cf = fs.promises.copyFile; fs.promises.rename = async (a, b) => { if (String(b).startsWith(p.docs)) throw Object.assign(new Error('locked'), { code: 'EBUSY' }); return was(a, b); }; fs.promises.copyFile = async (a, b) => fs.promises.writeFile(b, 'hal');
  try { is.deepEqual(await p.copy('Villa', 'half'), { error: 'folder', folder: p.at }); } finally { fs.promises.rename = was; fs.promises.copyFile = cf; } is.deepEqual(fs.readdirSync(own), [DAY + ' Villa.json']); is.equal(rd(path.join(own, DAY + ' Villa.json')), 'good');
});
test('the folder that is named is the one with the newest copy', async () => {
  const p = pc(), own = path.join(p.own, 'Copies', WHO); await p.copy('Villa', 'old'); later(path.join(p.at, DAY + ' Villa.json'), -90000); is.equal((await p.list()).folder, p.at);
  const g = make({ documents: () => { throw new Error('no Documents'); }, own: p.own }); is.equal((await g.copy({ who: WHO, name: 'Villa', day: '2026-12-27', text: 'new', first: true })).folder, own); is.equal((await p.list()).folder, own);
});
test('Documents takes copies again on the same day: list and read give that one, not the one in the own folder', async () => {
  const p = pc(), g = make({ documents: () => { throw new Error('no Documents'); }, own: p.own }), r = await g.copy({ who: WHO, name: 'Villa', day: DAY, text: 'morning', first: true }); is.equal(r.own, true); later(r.file, -600); await p.copy('Villa', 'evening!');
  const l = await p.list(); is.deepEqual(l.files.map(x => x.bytes), [8]); is.equal(l.folder, p.at); is.equal((await p.read({ name: DAY + ' Villa.json', from: 0, bytes: 99 })).text, 'evening!');
});
test('dropped: only what is named, only in his folder', async () => {
  const p = pc(); await p.copy('A', 'a'); await p.copy('B', 'b'); await p.copy('A', 'other', { who: 'Rebin 111111' }); fs.writeFileSync(path.join(p.dir, 'mine.txt'), 'keep');
  const r = await p.f.copies({ who: WHO, do: 'drop', names: [DAY + ' A.json', '../../../../mine.txt', '..', '', 7, null, 'not there.json', '../Rebin 111111/' + DAY + ' A.json'] }); is.deepEqual(r.files.map(x => x.name), [DAY + ' B.json']); is.ok(fs.existsSync(path.join(p.dir, 'mine.txt'))); is.equal((await p.list('Rebin 111111')).files.length, 1);
  is.equal((await p.f.copies({ who: WHO, do: 'drop' })).files.length, 1);
});
test('read in small parts gives the same text; what is not there is refused', async () => {
  const p = pc(), text = 'پرۆژە 😀 villa '.repeat(400); await p.copy('V', text); const name = DAY + ' V.json';
  for (const bytes of [4, 5, 7, 1000, undefined]) { let t = '', from = 0; for (;;) { const r = await p.read({ name, from, bytes }); t += r.text; from = r.next; if (r.end) break; is.ok(r.text.length); } is.equal(t, text, 'parts of ' + bytes); }
  await is.rejects(p.read({ name: 'nothing.json', from: 0, bytes: 9 })); await is.rejects(p.read({ name: '../../../../../etc/passwd', from: 0, bytes: 9 })); await is.rejects(p.f.copies({ who: WHO, do: 'format' }));
  is.deepEqual(await p.read({ name, from: 1e9, bytes: 9 }), { text: '', end: true, next: Buffer.byteLength(text) });
});
test('a copy that is written anew while it is read in parts: said, never two copies mixed into one text', async () => {
  const p = pc(), name = DAY + ' V.json'; await p.copy('V', '{"a":11111,"b":11111}'); const one = await p.read({ name, from: 0, bytes: 10 }); is.equal(one.end, false); await p.copy('V', '{"a":22222,"b":22222}');
  await is.rejects(p.read({ name, from: one.next, bytes: 99 })); is.equal((await p.read({ name, from: 0, bytes: 99 })).text, '{"a":22222,"b":22222}'); is.equal((await p.read({ name, from: 10, bytes: 99 })).text, ',"b":22222}');
});
test('60 MB in pieces: the program stays awake', async () => {
  const p = pc(), one = 'ک'.repeat(400000), n = 75; let last = performance.now(), worst = 0; const t = setInterval(() => { const x = performance.now(); worst = Math.max(worst, x - last - 10); last = x; }, 10);
  let r; for (let i = 0; i < n; i++) r = await p.copy('Big', one, { first: !i, more: i < n - 1 }); clearInterval(t); is.equal(fs.statSync(r.file).size, 60e6); is.ok(worst < 400, 'asleep for ' + Math.round(worst) + ' ms');
});

// ---- given up, cut off, broken
test('a copy that is cut off leaves the older one as it was', async () => { const p = pc(); await p.copy('Villa', 'good'); await p.copy('Villa', 'ha', { more: true }); is.equal(rd(path.join(p.at, DAY + ' Villa.json')), 'good'); const f = make({ documents: () => p.docs, own: p.own }), l = await f.copies({ who: WHO, do: 'list' }); is.deepEqual(l.files.map(x => x.bytes), [4], 'the half one is not listed'); });
test('half files of an earlier life are cleared away, one that is being written is not', async () => {
  const p = pc(); await p.copy('A', 'ha', { more: true }); await p.copy('B', 'ha', { more: true }); is.equal(fs.readdirSync(p.at).length, 2); const g = pc({ documents: () => p.docs }); await g.list(); is.deepEqual(fs.readdirSync(p.at), []);
  const q = pc(); await q.copy('A', 'ha', { more: true }); await q.list(); is.equal(rd((await q.copy('A', 'lf', { first: false })).file), 'half');
});
test('first:true begins anew', async () => { const p = pc(); await p.copy('V', '{"half":', { more: true }); is.equal(rd((await p.copy('V', '{"whole":1}')).file), '{"whole":1}'); });
test('the page was changed while a copy was written: forget() and the next one is whole', async () => {
  const p = pc(); for (let i = 0; i < 40; i++) { p.copy('V', 'old page ' + 'y'.repeat(20000), { more: true }); p.copy('V', 'z'.repeat(20000), { first: false, more: true }); p.f.forget(); const r = await p.copy('V', '{"whole":' + i + '}'); is.ok(r.file, JSON.stringify(r)); is.equal(rd(r.file), '{"whole":' + i + '}'); }
  is.deepEqual(fs.readdirSync(p.at), [DAY + ' V.json']);
});
test('an error in the middle: the rest does not become a file of its own', async () => {
  const p = pc(); await p.copy('V', 'good'); const was = fs.promises.open; let on = false; fs.promises.open = async (...a) => { const h = await was(...a), w = h.write.bind(h); h.write = (...b) => { if (on) return Promise.reject(Object.assign(new Error('full'), { code: 'ENOSPC' })); return w(...b); }; return h; };
  try { await p.copy('V', '1', { more: true }); on = true; const r = await p.copy('V', '2', { first: false, more: true }); is.deepEqual(r, { error: 'full', folder: p.at }); on = false; is.equal((await p.copy('V', '3', { first: false, more: true })).error, 'full'); is.equal((await p.copy('V', '4', { first: false })).error, 'full'); } finally { fs.promises.open = was; }
  is.equal(rd(path.join(p.at, DAY + ' V.json')), 'good'); is.deepEqual(fs.readdirSync(p.at), [DAY + ' V.json']); is.ok((await p.copy('V', 'again')).file);
});
test('what is read again is not what was written: refused', async () => {
  const p = pc(); await p.copy('V', 'good'); const was = fs.promises.open; let k = 0; fs.promises.open = async (...a) => { const h = await was(...a); if (/part$/.test(String(a[0])) && k++ === 0) { const s = h.sync.bind(h); h.sync = async () => { await h.write(Buffer.from('X'), 0, 1, 0); return s(); }; } return h; };
  try { const r = await p.copy('V', 'other text'); is.equal(r.error, 'other'); } finally { fs.promises.open = was; } is.equal(rd(path.join(p.at, DAY + ' V.json')), 'good'); is.deepEqual(fs.readdirSync(p.at), [DAY + ' V.json']);
});
test('texts that are no texts', async () => { const p = pc(); is.equal(rd((await p.copy('V', undefined)).file), ''); is.equal((await p.copy('V', { a: 1 })).error, 'other'); });

// ---- papers
const PDF = Buffer.from('%PDF-1.7 test');
test('a paper never goes over another one', async () => { const p = pc(), d = path.join(p.dir, 'Downloads'); const L = []; for (let i = 0; i < 3; i++) L.push(path.basename(await p.f.paper([d], 'Offer: ڤیلا/1.pdf', PDF))); is.deepEqual(L, ['Offer_ ڤیلا_1.pdf', 'Offer_ ڤیلا_1 (2).pdf', 'Offer_ ڤیلا_1 (3).pdf']); is.deepEqual(fs.readFileSync(path.join(d, L[2])), PDF); is.equal(path.basename(await p.f.paper([d], undefined, PDF)), 'B.A.B.Y BOQ.pdf'); });
test('two papers at the same moment', async () => { const p = pc(), d = path.join(p.dir, 'Downloads'), L = await Promise.all([1, 2, 3, 4].map(() => p.f.paper([d], 'A', PDF))); is.equal(new Set(L).size, 4); });
test('Downloads refuses: the next folder; none is left: said', async () => { const p = pc(); refuse(p); const d2 = path.join(p.dir, 'two'); is.equal(await p.f.paper([p.docs, d2], 'A', PDF), path.join(d2, 'A.pdf')); await is.rejects(p.f.paper([p.docs], 'A', PDF)); await is.rejects(p.f.paper([], 'A', PDF)); });
