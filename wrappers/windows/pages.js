// Which page is shown, and which newer one is taken. Nothing of Electron in here, so it can be tried alone.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const TRIES = 2, MOST = 8 * 1024 * 1024, MOST_OPEN = 20e6;
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// builtIn {n, name, file}: the page inside the program. keys {update, spare}: our public keys (PEM). bridge: the bridge of this program.
module.exports = function pages({ dir, builtIn, keys, bridge, startMs = 45000, log = () => {} }) {
  const STATE = path.join(dir, 'state.json'), SPARE = path.join(dir, 'spare.json'), dataF = n => path.join(dir, n + '.bin'), noteF = n => path.join(dir, n + '.json');
  const NONE = n => ({ n, times: 0, ms: 0, open: false, ran: 0 });
  const FRESH = () => ({ next: 0, good: 0, before: 0, seen: 0, tried: NONE(0), bad: [], first: 'on' });
  // next: the newest kept page; good: the last one that said "started"; before: the good one before it; seen: the highest number ever taken;
  // tried: failures of one page and the time it had so far; open: its start has not ended yet, ran: its time in the foreground in this start;
  // first: "off" when the spare key has switched the update key off

  function put(f, d) {                                                       // half a file never stands under its name
    const t = f + '.tmp', b = Buffer.from(d); let h;
    try { h = fs.openSync(t, 'w'); for (let i = 0; i < b.length;) i += fs.writeSync(h, b, i); fs.fsyncSync(h); fs.closeSync(h); h = null;
      for (let i = 0; ; i++) try { fs.renameSync(t, f); break; } catch (e) { if (i > 9 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; nap(50); }   // a virus scanner holds new files for a moment
    } catch (e) { try { if (h != null) fs.closeSync(h); } catch (x) {} try { fs.rmSync(t, { force: true }); } catch (x) {} throw e; }
  }
  const drop = n => { for (const f of [dataF(n), noteF(n)]) try { fs.rmSync(f, { force: true }); } catch (e) {} };
  const kept = () => { try { return fs.readdirSync(dir).map(f => /^(\d+)\.json$/.exec(f)).filter(Boolean).map(m => +m[1]).sort((a, b) => b - a); } catch (e) { return []; } };
  function keep() { const t = JSON.stringify(st); try { put(STATE, t + '\n' + sha(t)); return true; } catch (e) { log('state not kept', e.code); return false; } }

  // o = {m: text of the note, s: signature}. The note names number, name, file, size, sha256 and the bridge that the page needs
  function note(o) {
    if (!o || typeof o.m !== 'string' || typeof o.s !== 'string' || o.m.length > 20000) return null;
    let m, by; const by_ = k => { try { return crypto.verify('sha256', Buffer.from(o.m, 'utf8'), { key: keys[k], dsaEncoding: 'der' }, Buffer.from(o.s, 'base64')); } catch (e) { return false; } };
    by = by_('spare') ? 'spare' : st.first !== 'off' && by_('update') ? 'update' : null; if (!by) return null;
    try { m = JSON.parse(o.m); } catch (e) { return null; }
    const whole = (x, most) => Number.isInteger(x) && x > 0 && x <= most;
    return m && m.app === 'boq' && whole(m.n, 2147483647) && typeof m.name === 'string' && m.name.length < 41 && /^[a-z0-9.-]{8,80}$/.test(m.file) && whole(m.bytes, MOST) && /^[0-9a-f]{64}$/.test(m.sha256) && (m.bridge === undefined || whole(m.bridge, 1e6)) ? { m, by } : null;
  }
  const open = (d, m) => { if (d.length !== m.bytes || sha(d) !== m.sha256) return null; try { const p = zlib.gunzipSync(d, { maxOutputLength: MOST_OPEN }); return p.length ? p : null; } catch (e) { return null; } };
  // a kept page is looked at again at every start (disk, power cut, somebody's hand)
  function sound(n) { try { const k = note(JSON.parse(fs.readFileSync(noteF(n), 'utf8'))), d = k && k.m.n === n && open(fs.readFileSync(dataF(n)), k.m); return d ? { n, name: k.m.name, data: d, own: false } : null; } catch (e) { return null; } }
  function lost(n) { log('damaged', n); if (st.seen === n) st.seen = n - 1; for (const k of ['next', 'good', 'before']) if (st[k] === n) st[k] = 0; drop(n); }   // it may be fetched again

  let st = FRESH(), now = null;
  try { fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(dir)) if (/\.tmp$/.test(f)) fs.rmSync(path.join(dir, f), { force: true }); } catch (e) { log('no folder', e.code); }
  { let ok = false; try { const [t, h] = fs.readFileSync(STATE, 'utf8').split('\n'); if (sha(t) === h) { st = Object.assign(FRESH(), JSON.parse(t)); ok = true; } } catch (e) {}
    try { const k = note(JSON.parse(fs.readFileSync(SPARE, 'utf8'))); if (k && k.by === 'spare') st.first = 'off'; } catch (e) {}
    if (!ok) { const L = kept().filter(sound); st.next = st.seen = L[0] || 0; st.before = L[1] || 0; if (L.length) log('state lost, kept pages', L.join(' ')); } }

  // A good note of the spare key: the update key counts no more, nor does anything that it has signed
  function switchOff(o) { log('the update key is off'); st = Object.assign(FRESH(), { first: 'off' }); try { put(SPARE, JSON.stringify({ m: o.m, s: o.s })); } catch (e) {} for (const n of kept()) if (!sound(n)) drop(n); keep(); }

  function pick() {
    for (const n of [...new Set([st.next, st.good, st.before])]) {
      if (n <= builtIn.n || st.bad.includes(n)) continue;
      const p = sound(n); if (!p) { lost(n); continue; }
      const old = st.tried, t = Object.assign(NONE(n), old.n === n ? old : {});
      // the last start ended without a word: power cut, task manager, or the page took the whole program down. With little time it counts half
      if (t.open) { t.times += t.ran < startMs / 2 ? 0.5 : 1; t.open = false; t.ran = 0; }
      if (t.times >= TRIES) { log('bad', n); st.bad.push(n); st.tried = NONE(0); continue; }
      const ran = n === st.good || n === st.before;
      st.tried = ran ? t : { ...t, open: true, ran: 0 };                           // a page that never ran here is on trial until it says "started"
      if (!keep() && !ran) { st.tried = old; if (st.seen === n) st.seen = n - 1; continue; }   // what cannot be noted could fail for ever; it may be fetched again
      if (n !== st.next) { st.next = st.good = n; if (st.before === n) st.before = 0; keep(); }
      return now = Object.assign(p, { left: Math.max(startMs - t.ms, 5000) });
    }
    st.next = st.good = st.before = 0; keep(); return now = { n: builtIn.n, name: builtIn.name, data: fs.readFileSync(builtIn.file), own: true, left: 0 };
  }
  function tidy() { const worst = Math.max(0, ...st.bad); for (const n of kept()) if (![st.next, st.good, st.before].includes(n) && !(n === worst && n > st.good)) drop(n); }
  const mine = () => now && !now.own && sound(now.n);                                        // still ours (the key may be off since)

  function started() { if (!mine()) return tidy(); if (now.n !== st.good) { st.before = st.good; st.good = now.n; st.tried = NONE(now.n); keep(); } tidy(); }
  function stayed() { if (now && !now.own && st.tried.n === now.n && st.tried.times) { st.tried = NONE(now.n); keep(); } }
  const trial = () => now && !now.own && now.n !== st.good && st.tried.n === now.n && st.tried.open;
  // its process has ended or was ended
  function fell() { if (now && !now.own && (now.n === st.good || trial())) { const t = st.tried.n === now.n ? st.tried : NONE(now.n); st.tried = { ...NONE(now.n), times: t.times + 1 }; keep(); } }
  // told every few seconds until "started": so much time in the foreground it had. After a power cut this is known
  function stands(ms) { if (trial()) { st.tried.ran = Math.round(ms); keep(); } }
  // the person closed it before it said "started": no failure, but the time it had is kept, or a dead page would live for ever
  function left(ms) { if (!trial()) return; const t = st.tried; t.open = false; t.ran = 0; t.ms += Math.round(ms); if (t.ms >= startMs) { t.ms = 0; t.times++; } keep(); }

  const waiting = () => { const n = st.next; if (!(n > builtIn.n) || now && n <= now.n || st.bad.includes(n)) return null; const p = sound(n); return p && { n, name: p.name }; };
  async function take(o, net) {
    const k = note(o); if (!k) return { state: 'wrong' }; const m = k.m, r = { n: m.n, name: m.name };
    if (k.by === 'spare' && st.first !== 'off') switchOff(o);
    if (st.bad.includes(m.n)) return { state: 'bad', ...r };
    if (now && !now.own && m.n === now.n) return { state: 'same', ...r };
    if (m.n > builtIn.n && m.n === st.next) { if (sound(m.n)) return { state: 'ready', ...r }; lost(m.n); }
    if (m.n <= Math.max(builtIn.n, st.next, st.good, st.seen)) return { state: 'same', ...r };   // to go back on purpose the older page comes under a higher number
    if ((m.bridge || 1) > bridge) return { state: 'program', ...r };
    let d; try { d = await net.file(m.file, m.bytes); } catch (e) { log('file', e.message); return { state: 'net', ...r }; }
    if (!open(d, m)) return { state: 'wrong', ...r };
    const was = st; try { put(dataF(m.n), d); put(noteF(m.n), JSON.stringify({ m: o.m, s: o.s })); st = { ...st, next: m.n, seen: m.n, tried: NONE(0) }; if (!keep()) throw new Error('state'); }
    catch (e) { log('not kept', e.message); st = was; drop(m.n); return { state: 'net', ...r }; }
    return { state: 'ready', ...r };
  }
  // net = {latest() -> note or null, file(name, bytes) -> Buffer}. Answers: same | ready | wrong (signature, size, sha) | program (the page needs a newer program) | bad (did not run here) | net
  async function look({ note: o } = {}, net) {
    let r; try { if (o === undefined || o === null) o = await net.latest(); r = o ? await take(o, net) : { state: 'same' }; } catch (e) { log('look', e.message); r = { state: 'net' }; }
    const w = r.state !== 'ready' && waiting(); return w && (['same', 'net'].includes(r.state) || r.n < w.n) ? { state: 'ready', ...w } : r;   // a bad one does not hide the newer one that waits
  }
  async function again(net) {
    const n = Math.max(0, ...st.bad); if (n > Math.max(builtIn.n, st.good) && !(st.next > n && waiting())) { st.bad = st.bad.filter(x => x !== n); st.tried = NONE(0); if (sound(n)) st.next = n; else if (st.seen === n) st.seen = n - 1; keep(); }
    return look({}, net);
  }
  return { pick, started, stayed, fell, left, stands, look, again, get now() { return now; }, get state() { return st; } };
};
