// Starts the program for a test: its own folders, throwaway keys, a stand-in page and a stand-in server. No way out of this computer.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), crypto = require('crypto'), zlib = require('zlib');
const DIR = path.join(__dirname, '..'), TOP = fs.mkdtempSync(path.join(os.tmpdir(), 'babywin-')), KEYS = path.join(TOP, 'keys'), LIBS = process.env.LIBS || path.join(DIR, '../../boq/lib'), server = require('./server.js');
const LIVE = path.join(TOP, 'live.txt'); fs.writeFileSync(LIVE, 'https://live-of-this-test.supabase.co\nsb_publishable_live\n');
const env = Object.assign({}, process.env, { BOQ_LIVE_FILE: LIVE, BOQ_PUB_DIR: KEYS }); for (const k of Object.keys(env)) if (/_proxy$/i.test(k)) delete env[k];
const py = (...a) => { const r = cp.spawnSync('python3', a, { env, encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); return r.stdout; };
py(path.join(DIR, '../release/release.py'), 'keys', KEYS); const PEM = { update: fs.readFileSync(KEYS + '/update.pem', 'utf8'), spare: fs.readFileSync(KEYS + '/spare.pem', 'utf8') };
const nap = ms => new Promise(r => setTimeout(r, ms));
async function until(f, ms = 15000, what = '') { const t = Date.now(); for (;;) { let r; try { r = await f(); } catch (e) { r = null; } if (r) return r; if (Date.now() - t > ms) throw new Error('waited in vain: ' + (what || String(f).slice(0, 120))); await nap(40); } }

// the stand-in page. o: started (ms, or null = never says it), hang: 'at once' | 'after', crash: the same, end: the whole program ends
const page = (n, o, url) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="boq-page" content="${n}|1.0.${n - 1}|1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline' 'self'; font-src data: 'self'; img-src 'self' data: blob:; connect-src 'self' ${url} blob: data:; worker-src blob:; base-uri 'none'">
<title>Stand-in ${n}</title></head><body><h1>Page ${n}</h1><textarea id="t"></textarea><p id="p">some words</p>
<a id="wa" href="https://wa.me/9647500000000?text=hi">WhatsApp</a>
<script>
const O=${JSON.stringify(o)}; window.PAGE=${n}; window.say=(w,x)=>BabyWin.ask(w,JSON.stringify(x||{})).then(JSON.parse); window.dirty=false;
localStorage.setItem('starts',(+localStorage.getItem('starts')||0)+1);
const bad=k=>{ if(O.hang===k) for(;;); if(O.crash===k) console.log('please crash'); if(O.end===k) console.log('please end the program'); };
bad('at once'); addEventListener('beforeunload',e=>{ if(window.dirty){ e.preventDefault(); e.returnValue='x'; } });
say('hello').then(h=>{ window.H=h; if(O.started!==null) setTimeout(()=>say('started').then(()=>{ window.up=true; setTimeout(()=>bad('after'),O.later||200); }),O.started||0); });
</script></body></html>`;

let made = 0; const worlds = [];
// {page: what the page inside does, docs: 'refused'}
async function world(o = {}) {
  const dir = path.join(TOP, o.name || 'w' + ++made), S = await server(o.port), w = { dir, S, user: path.join(dir, 'user'), docs: path.join(dir, 'docs'), app: path.join(dir, 'app'), log: path.join(dir, 'log.txt'), hook: path.join(dir, 'hook.txt'), lives: [] }; worlds.push(w);
  fs.mkdirSync(w.docs, { recursive: true }); const f = path.join(dir, 'page.html'); fs.writeFileSync(f, o.html || page(1, Object.assign({ started: 0 }, o.page), S.url));
  py(path.join(DIR, 'stage.py'), f, LIBS, w.app, '--test', S.url, '--anon', 'sb_publishable_test');
  // a new version on the server
  w.version = (n, p = {}, x = {}) => {
    const d = x.data || zlib.gzipSync(Buffer.from(x.html || page(n, Object.assign({ started: 0 }, p), S.url))), h = crypto.createHash('sha256').update(d).digest('hex'), file = 'boq-' + n + '-' + h.slice(0, 8) + '.bin';
    const m = JSON.stringify(Object.assign({ app: 'boq', n, name: '1.0.' + (n - 1), file, bytes: d.length, sha256: h, bridge: 1, back: false, form: 1 }, x.m)), v = { m, s: crypto.sign('sha256', Buffer.from(m), PEM[x.key || 'update']).toString('base64') };
    S.files[file] = d; if (!x.quiet) S.latest = v; return v;
  };
  w.launch = async (e = {}, x = {}) => {
    const E = Object.assign({}, env, { BABY_INSIDE: w.app, BABY_USER: w.user, BABY_DOCS: w.docs, BABY_DEBUG: w.log, HOOK_LOG: w.hook, BABY_LOOK_MS: '600000', LANG: 'C.UTF-8' }, e), args = ['-r', path.join(__dirname, 'hook.js'), DIR, '--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'].concat(x.args || []);
    const bin = require(path.join(DIR, 'node_modules', 'electron')); if (x.plain) { const p = cp.spawn(bin, args, { env: E, stdio: 'ignore' }); p.over = new Promise(r => p.on('exit', (c, s) => r(c ?? s))); w.lives.push(p); return p; }
    const p = cp.spawn(bin, args, { env: E, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] }), wait = new Map(); let no = 0; w.lives.push(p); p.stderr.on('data', d => { L.stderr = (L.stderr + d).slice(-20000); });
    const L = { p, stderr: '' }; L.over = new Promise(r => p.on('exit', (c, s) => { r(c ?? s); for (const f of wait.values()) f.n(new Error('the program has ended')); wait.clear(); })); L.alive = () => p.exitCode === null && p.signalCode === null;
    const ready = new Promise(r => p.on('message', m => { if (m.up) return r(); const f = wait.get(m.id); if (f) { wait.delete(m.id); if (m.error) f.n(new Error(m.error)); else f.y(m.value); } })); await Promise.race([ready, L.over.then(c => { throw new Error('ended at the start: ' + c + ' ' + L.stderr.slice(-600)); }), nap(60000).then(() => { throw new Error('does not start'); })]);
    // code runs inside the program (test/hook.js); a stands for the value given along
    L.in = (code, a, ms = 30000) => new Promise((y, n) => { const id = ++no, t = setTimeout(() => { wait.delete(id); n(new Error('no answer')); }, ms); wait.set(id, { y: v => { clearTimeout(t); y(v); }, n: e => { clearTimeout(t); n(e); } }); if (p.connected) p.send({ id, code, a }); else n(new Error('the program has ended')); });
    L.main = (f, a) => L.in('(' + f + ')(electron, a)', a); L.t = k => L.in('t[a]', k); L.press = i => L.in('t.press(a)', i); L.set = (k, v) => L.in('void (t[a[0]] = a[1])', [k, v]); L.box = () => L.in('(b => b ? { text: b.text, buttons: b.buttons, title: b.title } : null)(t.boxes.find(b => b.open))');
    const win = "BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && w.webContents.getURL() === 'baby://boq/')"; L.cmd = s => L.in('(w => (' + s + '))(' + win + ' || BrowserWindow.getAllWindows()[0])');
    L.w = {
      evaluate: (f, a, ms) => L.in(win + '.webContents.executeJavaScript(a, true)', '(' + f + ')(' + (a === undefined ? '' : JSON.stringify(a)) + ')', ms), url: () => L.in(win + '.webContents.getURL()'),
      click: async (sel, o = {}) => { const [px, py] = await L.w.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left + Math.min(20, r.width / 2)), Math.round(r.top + r.height / 2)]; }, sel); for (const type of ['mouseDown', 'mouseUp']) await L.in(win + '.webContents.sendInputEvent(a)', { type, x: px, y: py, button: o.button || 'left', clickCount: 1 }); await nap(80); },
      keyboard: { type: async t => { for (const keyCode of t) await L.in(win + '.webContents.sendInputEvent(a)', { type: 'char', keyCode }); await nap(80); } },
    };
    if (x.bare) return L;
    L.on = (n, ms) => until(() => L.w.evaluate(n => window.PAGE === n && !!window.H, n, 1500), ms, 'page ' + n); L.up = (n, ms) => until(() => L.w.evaluate(n => window.PAGE === n && window.up === true, n, 1500), ms, 'page ' + n + ' says started');
    L.say = (word, o) => L.w.evaluate(([a, b]) => say(a, b), [word, o]); L.kill = async () => { p.kill('SIGKILL'); await L.over; await nap(150); };
    L.close = async () => { L.in('void setTimeout(() => app.quit())').catch(() => {}); if (await Promise.race([L.over.then(() => 1), nap(12000)]) !== 1) { ok(false, 'the program closes'); await L.kill(); } };
    return L;
  };
  w.said = () => { try { return fs.readFileSync(w.log, 'utf8'); } catch (e) { return ''; } }; w.asked = () => { try { return fs.readFileSync(w.hook, 'utf8').split('\n').filter(Boolean).map(JSON.parse).filter(x => x[0] === 'net').map(x => x[1]); } catch (e) { return []; } };
  w.state = () => JSON.parse(fs.readFileSync(path.join(w.user, 'pages/state.json'), 'utf8').split('\n')[0]);
  w.end = async () => { for (const p of w.lives) if (p.exitCode === null && p.signalCode === null) p.kill('SIGKILL'); await S.close(); };
  return w;
}
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '   … ' + (typeof x === 'string' ? x : JSON.stringify(x)))); return c; };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, { is: a, wanted: b });
// each case in a world of its own; the words of the command line choose
async function run(cases) {
  const want = process.argv.slice(2);
  for (const [name, f] of Object.entries(cases)) { if (want.length && !want.some(x => name.includes(x))) continue; console.log('\n== ' + name); const t = Date.now(), was = fail; try { await f(); } catch (e) { ok(false, name + ' broke off: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | ')); } for (const w of worlds.splice(0)) { const E = !w.said ? [] : w.said().split('\n').filter(x => /^ERROR/.test(x)); ok(!E.length, 'no error in the program', E.slice(0, 2)); if (w.end) await w.end(); else await w.S.close(); if (fail > was && w.said) console.log('   log: ' + w.said().slice(-900).replace(/\n/g, ' | ')); } console.log('   ' + ((Date.now() - t) / 1000).toFixed(1) + ' s'); }
  await nap(300); try { fs.rmSync(TOP, { recursive: true, force: true, maxRetries: 9, retryDelay: 200 }); } catch (e) { console.log('left behind: ' + TOP); } console.log('\n' + pass + ' pass, ' + fail + ' fail'); process.exit(fail ? 1 : 0);
}
module.exports = { world, py, page, run, ok, same, until, nap, env, DIR, TOP, KEYS, LIBS };
