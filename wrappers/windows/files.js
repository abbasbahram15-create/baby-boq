// Copies of his projects in Documents and papers in Downloads. Nothing of Electron in here, so it can be tried alone.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
//
// Two duties of the page (the program cannot know these things):
//   · the FIRST piece of EVERY copy carries first:true, also of a copy in one call. Without it a half left by an earlier try stands in front of the new text.
//   · "who" holds something of the account's number within its first 60 signs ("Azad 3f9a2c"), or two people with one name share one folder.
//     Windows makes no difference between capital and small letters: neither in "who" nor in the names of the files.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const nap = ms => new Promise(r => setTimeout(r, ms)), WIN = process.platform === 'win32';
const same = s => WIN ? s.toLowerCase() : s;

// a name as Windows takes it. Signs that turn the direction of the writing go, letters of all languages stay
function clean(s, most) {
  s = [...String(s == null ? '' : s).normalize('NFC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '_').replace(/^[. ]+/, '')].slice(0, most).join('').replace(/[. ]+$/, '');
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s) ? '_' + s : s;
}
const DAY = /^\d{4}-\d\d-\d\d(?!\d)/;
const isDay = d => typeof d === 'string' && d.length === 10 && DAY.test(d);
// the day of the copy stands in front of every name, except when the name begins with exactly this day
function nameOf(name, day) {
  const m = /^(.*?)(\.(?:json|babycopy))?$/is.exec(String(name == null ? '' : name)); let s = clean(m[1], 100) || 'copy';
  if (isDay(day) && !s.startsWith(day)) s = day + ' ' + s; return s + (m[2] || '.json').toLowerCase();
}

module.exports = function files({ documents, own, log = () => {} }) {
  const sub = who => { if (who === '*') return 'All accounts'; const w = clean(who, 60); if (!w) throw new Error('who'); return path.join('Copies', w); };
  // his folder in Documents first, then the program's own one
  function dirs(who) { const s = sub(who), L = []; try { L.push({ dir: path.join(documents(), 'B.A.B.Y BOQ', s) }); } catch (e) { if (e.message === 'who') throw e; log('no Documents', e.message); } L.push({ dir: path.join(own, s), own: true }); return L; }
  const why = e => e && ['ENOSPC', 'EDQUOT'].includes(e.code) ? 'full' : e && ['EACCES', 'EPERM', 'EROFS', 'ENOENT', 'ENOTDIR', 'EEXIST', 'EBUSY', 'EISDIR', 'ENAMETOOLONG'].includes(e.code) ? 'folder' : 'other';

  const jobs = new Map(), lines = new Map();                                          // what is being written; one line of waiting for each file
  function inLine(k, f) { const p = (lines.get(k) || Promise.resolve()).then(f); lines.set(k, p); const end = () => { if (lines.get(k) === p) lines.delete(k); }; p.then(end, end); return p; }
  async function giveUp(j) { if (!j || j.dead) return; try { await j.h.close(); } catch (e) {} try { await fs.promises.rm(j.part, { force: true }); } catch (e) {} }

  async function begin(who, file) {
    const L = dirs(who); let last;
    for (const d of L) try { await fs.promises.mkdir(d.dir, { recursive: true }); const part = path.join(d.dir, file + '.part'), h = await fs.promises.open(part, 'w'); return { ...d, part, h, file: path.join(d.dir, file), sum: crypto.createHash('sha256'), bytes: 0, rest: '' }; } catch (e) { log('copy', d.dir, e.code); last = last && why(last) === 'full' ? last : e; }
    throw Object.assign(last, { folder: L[0].dir });
  }
  async function add(j, text, end) {
    let t = j.rest + text; j.rest = ''; if (!end && /[\ud800-\udbff]$/.test(t)) { j.rest = t.slice(-1); t = t.slice(0, -1); }   // a sign of two halves is not torn
    const b = Buffer.from(t, 'utf8'); for (let i = 0; i < b.length;) i += (await j.h.write(b, i, b.length - i)).bytesWritten; j.sum.update(b); j.bytes += b.length;
  }
  async function checked(part, j) {                                                     // what stands on the disk is what was written
    const sum = crypto.createHash('sha256'), h = await fs.promises.open(part, 'r'); let n = 0;
    try { const b = Buffer.alloc(1024 * 1024); for (let r; (r = (await h.read(b, 0, b.length, n)).bytesRead);) { sum.update(b.subarray(0, r)); n += r; } } finally { await h.close(); }
    if (n !== j.bytes || sum.digest('hex') !== j.hex) throw new Error('read again: not the same');
  }
  async function place(part, file) {
    for (let i = 0; ; i++) try { await fs.promises.rename(part, file); break; } catch (e) { if (i > 9 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; await nap(50); }   // a virus scanner holds new files for a moment
  }
  async function finish(j, who) {
    await j.h.sync(); await j.h.close(); j.hex = j.sum.digest('hex'); await checked(j.part, j);
    try { await place(j.part, j.file); } catch (e) { if (j.own || why(e) !== 'folder' || !await aside(j, who, e)) throw e; }
  }
  // Documents took the text but not the finished file (the older one is locked or read-only): the whole file goes into the program's own folder
  async function aside(j, who, e) {
    log('copy', j.dir, e.code); const { dir } = dirs(who).find(d => d.own), file = path.join(dir, path.basename(j.file)), part = file + '.part';
    try { await fs.promises.mkdir(dir, { recursive: true }); await fs.promises.copyFile(j.part, part); const h = await fs.promises.open(part, 'r+'); try { await h.sync(); } finally { await h.close(); } await checked(part, j); await place(part, file); }
    catch (x) { log('copy', dir, x.code || x.message); await fs.promises.rm(part, { force: true }).catch(() => {}); return false; }
    await fs.promises.rm(j.part, { force: true }).catch(() => {}); Object.assign(j, { dir, file, own: true }); return true;
  }

  // {who, name, day, text, first, more}: written beside the older copy, read again, and only then put in its place
  async function copy(o) {
    let file, k; try { file = nameOf(o.name, o.day); k = same(path.join(sub(o.who), file)); } catch (e) { return { error: 'other', folder: '' }; }
    return inLine(k, async () => {
      let j = jobs.get(k); if (o.first) { await giveUp(j); j = null; jobs.delete(k); }
      if (j && j.dead) { if (!o.more) jobs.delete(k); return j.dead; }                    // a piece was lost: what still comes is no file
      try {
        if (o.text != null && typeof o.text !== 'string') throw new Error('no text');
        if (!j) jobs.set(k, j = await begin(o.who, file)); await add(j, o.text || '', !o.more); if (o.more) return { more: true, folder: j.dir };
        await finish(j, o.who); jobs.delete(k); return { file: j.file, folder: j.dir, ...(j.own ? { own: true } : {}) };
      } catch (e) {
        log('copy', file, e.code || e.message); await giveUp(j); const r = { error: why(e), folder: j ? j.dir : e.folder || '' };
        if (o.more) jobs.set(k, { dead: r }); else jobs.delete(k); return r;
      }
    });
  }
  // the page went away: what it had begun is given up. The next copy of the same file waits in the line until that is done
  function forget() { for (const k of new Set([...jobs.keys(), ...lines.keys()])) inLine(k, async () => { const j = jobs.get(k); jobs.delete(k); await giveUp(j); }).catch(() => {}); }

  // the copies of one person out of both folders. The same name in both: the later one. folder: where the newest one lies
  async function all(who) {
    const got = new Map(), L = dirs(who); let folder = L[0].dir, top = -1;
    for (const d of L) {
      let N; try { N = await fs.promises.readdir(d.dir); } catch (e) { continue; }
      for (const name of N) try {
        const f = path.join(d.dir, name); if (/\.part$/.test(name)) { const k = same(path.join(sub(who), name.slice(0, -5))); if (!jobs.has(k) && !lines.has(k)) await fs.promises.rm(f, { force: true }); continue; }
        const s = await fs.promises.stat(f); if (!s.isFile() || name.startsWith('.')) continue; if (s.mtimeMs > top) { top = s.mtimeMs; folder = d.dir; }
        const m = DAY.exec(name), old = got.get(same(name)), t = new Date(s.mtimeMs); if (old && old.at >= s.mtimeMs) continue;
        got.set(same(name), { name, f, bytes: s.size, at: s.mtimeMs, day: m ? m[0] : new Date(t - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10) });
      } catch (e) { log('list', name, e.code); }
    }
    return { L, folder, files: [...got.values()].sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at) };
  }
  const heads = new Map();                                                              // which file a reading in parts began with
  // {who, do: list | drop {names} | read {name, from, bytes}}. last: time of the newest copy (ms) or null. read: next = where the next part begins
  async function copies(o) {
    const plain = n => typeof n === 'string' && n && n === path.basename(n) && !/[\\/]/.test(n) && !/^\.+$/.test(n);
    if (o.do === 'drop') for (const n of Array.isArray(o.names) ? o.names.filter(plain) : []) for (const d of dirs(o.who)) try { await fs.promises.unlink(path.join(d.dir, n)); } catch (e) { if (!['ENOENT', 'ENOTDIR'].includes(e.code)) log('drop', n, e.code); }
    if (o.do === 'list' || o.do === 'drop') { const a = await all(o.who); return { files: a.files.map(({ name, bytes, day }) => ({ name, bytes, day })), last: a.files.length ? Math.max(...a.files.map(x => Math.round(x.at))) : null, folder: a.folder }; }
    if (o.do !== 'read' || !plain(o.name)) throw new Error('refused');
    const x = (await all(o.who)).files.find(x => same(x.name) === same(o.name)); if (!x) throw new Error('no such copy');
    const h = await fs.promises.open(x.f, 'r'); try {
      const s = await h.stat(), size = s.size, k = same(path.join(sub(o.who), x.name)), v = [s.ino, s.mtimeMs, size].join(' '), from = Math.min(Math.max(0, Math.floor(+o.from || 0)), size), want = Math.min(Math.max(4, Math.floor(+o.bytes || 400000)), 8 * 1024 * 1024), b = Buffer.alloc(Math.min(want + 1, size - from)); let n = 0;
      if (!from) heads.set(k, v); else if (heads.has(k) && heads.get(k) !== v) throw new Error('the copy was written anew');
      while (n < b.length) { const r = (await h.read(b, n, b.length - n, from + n)).bytesRead; if (!r) break; n += r; }
      if (n > want) { n = want; while (n > 0 && (b[n] & 0xc0) === 0x80) n--; }           // only whole signs
      return { text: b.toString('utf8', 0, n), end: from + n >= size, next: from + n };
    } finally { await h.close(); }
  }

  // a paper goes into the first folder that takes it, never over another one
  async function paper(dirs, name, data) {
    const base = clean(String(name == null ? '' : name).replace(/\.pdf$/i, ''), 100) || 'B.A.B.Y BOQ'; let last = new Error('no folder');
    for (const dir of dirs) try {
      await fs.promises.mkdir(dir, { recursive: true });
      for (let i = 1; ; i++) { const f = path.join(dir, base + (i > 1 ? ' (' + i + ')' : '') + '.pdf'); try { await fs.promises.writeFile(f, data, { flag: 'wx' }); return f; } catch (e) { if (e.code !== 'EEXIST' || i > 999) { if (!['EEXIST', 'EPERM', 'EACCES'].includes(e.code)) await fs.promises.rm(f, { force: true }).catch(() => {}); throw e; } } }
    } catch (e) { log('paper', dir, e.code); last = e; }
    throw last;
  }
  return { copy, copies, paper, forget };
};
