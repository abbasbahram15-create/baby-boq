// B.A.B.Y BOQ for Windows: a thin window that shows the page inside the program (or a newer signed one) from a fixed inner address.
// The page asks the program eight words through one opening (preload.js); the same words exist in the Android program.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
'use strict';
const { app, BrowserWindow, Menu, shell, session, net, protocol, ipcMain, dialog } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os');
const T = app.isPackaged ? {} : process.env;                                   // switches for the tests, never in the finished program
const LOG = (...a) => { if (T.BABY_DEBUG) try { fs.appendFileSync(T.BABY_DEBUG, a.join(' ') + '\n'); } catch (e) {} };
const HOME = 'baby://boq/', INSIDE = T.BABY_INSIDE || path.join(__dirname, 'app'), WORDS = require('./words.js'), BRIDGE = 1;   // HOME never changes: storage and sign-in hang on it
const START_MS = +T.BABY_START_MS || 45000, CALM_MS = +T.BABY_CALM_MS || 60000, LOOK_MS = +T.BABY_LOOK_MS || 10000, AGAIN_MS = 6 * 3600e3, RETRY_MS = 600e3, MB = 1024 * 1024;
if (T.BABY_USER) app.setPath('userData', T.BABY_USER);
if (T.BABY_DOCS) { app.setPath('documents', path.join(T.BABY_DOCS, 'Documents')); app.setPath('downloads', path.join(T.BABY_DOCS, 'Downloads')); }
for (const s of ['remote-debugging-port', 'remote-debugging-pipe', 'remote-debugging-address', 'js-flags']) if (app.isPackaged) app.commandLine.removeSwitch(s);
process.on('uncaughtException', e => LOG('ERROR', e.stack));
process.on('unhandledRejection', e => LOG('ERROR', e && e.stack || e));
protocol.registerSchemesAsPrivileged([{ scheme: 'baby', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, codeCache: true } }]);

app.on('session-created', x => { x.setSpellCheckerLanguages([]); x.setSpellCheckerEnabled(false); });   // or Chromium fetches a word list from Google
let own, pages, files, win, rule = '';
const inside = u => typeof u === 'string' && (u === HOME || u.startsWith(HOME + '#') || u.startsWith(HOME + '?'));

// ---- links: WhatsApp, mail, telephone and the help pages of Supabase go to Windows, nothing else
function outside(u) {
  let a; try { a = new URL(u); } catch (e) { return false; }
  const ok = ['mailto:', 'tel:'].includes(a.protocol) || a.protocol === 'https:' && !a.port && !a.username && (['wa.me', 'api.whatsapp.com'].includes(a.hostname) || a.hostname === 'supabase.com' && a.pathname.startsWith('/docs/'));
  LOG('outside', ok ? 'opens' : 'refused', u); if (ok) Promise.resolve(shell.openExternal(a.href)).catch(() => {}); return ok;
}

// ---- his language: told by the page, remembered for the moments when the page cannot answer
const PREFS = () => path.join(app.getPath('userData'), 'wrapper.json');
let lang = '';
function firstLang() { try { lang = JSON.parse(fs.readFileSync(PREFS(), 'utf8')).lang; } catch (e) {}
  // getLocale() names only languages that Chromium has, and Kurdish is none of them: the list of Windows is asked, the first one that we have
  if (!WORDS[lang]) lang = app.getPreferredSystemLanguages().concat(app.getLocale() || '').map(s => /^(ckb|ku)\b/i.test(s) ? 'ckb' : s.slice(0, 2).toLowerCase()).find(s => WORDS[s]) || 'en';
}
async function askLang() {
  if (!win || win.isDestroyed() || !now.shown || now.hung) return;
  const l = await Promise.race([win.webContents.executeJavaScript('localStorage.getItem("bios_lang")').catch(() => ''), new Promise(r => setTimeout(r, 500))]);
  if (WORDS[l] && l !== lang) { lang = l; try { fs.writeFileSync(PREFS(), JSON.stringify({ lang })); } catch (e) {} }
}
const say = k => WORDS[lang][k];
const box = (type, text, buttons, o) => { const q = Object.assign({ type, title: 'B.A.B.Y BOQ', message: say(text), buttons: buttons.map(say), defaultId: 0, cancelId: 0, noLink: true }, o); return (win && !win.isDestroyed() ? dialog.showMessageBox(win, q) : dialog.showMessageBox(q)).then(r => r.response, () => 0); };

// ---- what the inner address answers
const TYPES = { js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2' }, HTML = 'text/html; charset=utf-8';
const papers = new Map(); let paperNo = 0;
const PAPER_RULE = "default-src 'none'; style-src 'unsafe-inline' baby://boq; font-src data: baby://boq; img-src data:";
const reply = (body, type, more) => new Response(body, { headers: Object.assign({ 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }, more) });
async function lib(p) { const m = /^\/lib\/((?:fonts\/)?[\w@-][\w.@-]*\.(js|mjs|css|woff2))$/.exec(p); if (m) try { return reply(await fs.promises.readFile(path.join(INSIDE, 'lib', m[1])), TYPES[m[2]], { 'cache-control': 'max-age=31536000' }); } catch (e) {} return new Response('', { status: 404 }); }
const answer = req => { const p = new URL(req.url).pathname; return req.method === 'GET' && p === '/' ? reply(pages.now.data, HTML, { 'content-security-policy': rule }) : lib(p); };
const answerPaper = req => { const p = new URL(req.url).pathname, d = papers.get(p); return d === undefined ? lib(p) : reply(d, HTML, { 'content-security-policy': PAPER_RULE }); };
// the page's own content rule is sent along as a header too
function ruleOf(d) { const m = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/i.exec(d.toString('utf8', 0, 30000)); return (m ? m[1].replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/[^\x20-\x7e]/g, '') + '; ' : '') + "frame-ancestors 'none'"; }

// ---- which page stands in the window, and how it is doing
let now = {}, falls = [], leaving = false, closing = false, dying = null, asking = false;
const front = () => win.isVisible() && !win.isMinimized() && win.isFocused();
function show() {
  if (!win || win.isDestroyed()) return; clearTimeout(dying); dying = null; pages.left(now.ms || 0);   // Restart before the page on trial said "started": no failure
  let p; try { p = pages.pick(); } catch (e) { LOG('ERROR', e.message); return void dialog.showMessageBox(win, { type: 'error', title: 'B.A.B.Y BOQ', message: say('install'), buttons: [say('close')] }).finally(() => app.exit(1)); }
  LOG('page', p.n, p.own ? 'own' : 'kept'); rule = ruleOf(p.data); leaving = true;
  let seen; const wait = new Promise(r => { seen = r; });
  now = { shown: false, wait, seen, started: false, calm: false, hung: false, ms: 0, told: 0, left: p.left, own: p.own }; win.loadURL(HOME).catch(e => LOG('load', e.message));
}
// a page that hangs cannot be left by loading another one: its process is ended, then the next choice is shown
function end(why) { if (dying || win.isDestroyed()) return; LOG('ended', pages.now.n, why); dying = setTimeout(gone, 3000); try { win.webContents.forcefullyCrashRenderer(); } catch (e) {} }
function gone() {
  if (win.isDestroyed()) return; clearTimeout(dying); dying = null; if (!now.calm) pages.fell(); if (hangBox) hangBox.abort();
  if (closing) return win.destroy();
  const t = performance.now(); falls = falls.filter(x => t - x < 600000).concat(t); const often = falls.length > 2;
  if (often && !now.own) { pages.fell(); pages.fell(); falls = []; }                // it runs for a minute and dies, again and again
  if (!often || !now.own) return void setTimeout(show, 300);
  box('error', 'stopped', ['again', 'close']).then(r => { falls = []; if (r) win.destroy(); else show(); });
}
let last = performance.now(), looked = 0, wait = LOOK_MS;
function tick() {
  const t = performance.now(), d = Math.min(t - last, 1500); last = t; if (!win || win.isDestroyed()) return;
  if (front()) now.ms += d;                                                        // only time in the foreground counts
  if (!now.started && !now.own && !dying && now.ms - now.told >= 5000) { now.told = now.ms; pages.stands(now.ms); }   // known after a power cut
  if (!now.started && !now.own && !dying && now.ms >= now.left) end('did not start');
  if (now.started && !now.calm && now.ms >= CALM_MS) { now.calm = true; pages.stayed(); LOG('calm'); }
  if (t - looked >= wait) { looked = t; wait = AGAIN_MS; look().then(r => { LOG('look', JSON.stringify(r)); if (r.state === 'net') wait = Math.min(RETRY_MS, AGAIN_MS); }); }
}
let hangBox = null;
const LEAVE = 'window.babyLeave ? window.babyLeave() : 1';                           // a number that stands in a box without Tab is put on the device first (web_size.js)
const answers = (js = '1') => Promise.race([win.webContents.executeJavaScript(js).then(() => true, () => true), new Promise(r => setTimeout(r, 3000))]);
async function hangs() {                                                             // Electron also says so 5 s after a "Stay": the page is asked first
  const p = now; if (await answers() || p !== now || win.isDestroyed()) return;
  now.hung = true; if (hangBox || dying || !now.started && !now.own) return;           // one that has not started yet is watched by tick()
  LOG('hangs'); const ac = hangBox = new AbortController(); const r = await box('warning', 'hang', ['wait', closing ? 'close' : 'again'], { signal: ac.signal }); hangBox = null;
  if (ac.signal.aborted) { LOG('question gone'); closing = false; } if (ac.signal.aborted || win.isDestroyed() || !now.hung) return; if (r) end('hangs'); else { closing = false; setTimeout(() => { if (now.hung) hangs(); }, 30000); }
}

// ---- newer pages
async function read(r, most) { if (!r.ok) throw new Error('HTTP ' + r.status); const L = []; let n = 0; for await (const c of r.body) { n += c.length; if (n > most) throw new Error('too long'); L.push(c); } return Buffer.concat(L); }
async function fetched(u, o, most, quiet) {                                          // given up when nothing comes for a while, not when the line is slow
  const ac = new AbortController(); let t; const wake = () => { clearTimeout(t); t = setTimeout(() => ac.abort(new Error('no answer')), quiet); }; wake();
  try { const r = await net.fetch(u, Object.assign({ signal: ac.signal, cache: 'no-store', credentials: 'omit', redirect: 'error' }, o)); return await read({ ok: r.ok, status: r.status, body: (async function* () { if (r.body) for await (const c of r.body) { wake(); yield c; } })() }, most); } finally { clearTimeout(t); }
}
const KEY = () => ({ apikey: own.key, authorization: 'Bearer ' + own.key });
const server = {
  latest: async () => (JSON.parse(await fetched(own.server + '/rest/v1/rpc/app_now', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, KEY()), body: '{}' }, MB, 30000)) || {}).page || null,
  file: (n, bytes) => fetched(own.server + '/storage/v1/object/public/app/' + n, {}, bytes, 60000),
};
// one look at a time. A second one joins the one that runs, unless it brings another note: then it waits for its turn
let running = null;
function line(note, f) { const k = JSON.stringify(note || null); if (running && (!note || running.k === k)) return running.p; const p = (running ? running.p.catch(() => {}) : Promise.resolve()).then(f), me = running = { k, p }; p.catch(() => {}).then(() => { if (running === me) running = null; }); return p; }
const look = note => line(note, () => pages.look({ note }, server));

// ---- the eight words
let soon = null;
async function paper(o) {
  const at = '/paper/' + ++paperNo, w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, javascript: false, partition: 'paper' } }); papers.set(at, String(o.html || ''));
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault());
  let t; try {
    const pdf = await Promise.race([w.loadURL('baby://boq' + at).then(() => w.webContents.printToPDF({ pageSize: 'A4', preferCSSPageSize: true, printBackground: true })), new Promise((y, n) => { t = setTimeout(() => n(new Error('paper: too slow')), 120000); })]);
    const f = await files.paper([() => app.getPath('downloads'), () => path.join(app.getPath('documents'), 'B.A.B.Y BOQ'), () => path.join(app.getPath('userData'), 'Files')].map(g => { try { return g(); } catch (e) { return null; } }).filter(Boolean), o.name, pdf);
    LOG('paper', f, pdf.length); const e = await shell.openPath(f); if (e) shell.showItemInFolder(f); return { file: f };
  } finally { clearTimeout(t); papers.delete(at); w.destroy(); }
}
const system = () => { const v = os.release().split('.'); return process.platform === 'win32' ? 'Windows ' + (+v[2] >= 22000 ? 11 : v[0]) + ' (' + os.release() + ')' : os.type() + ' ' + os.release(); };
const ask = {
  hello: () => ({ bridge: BRIDGE, kind: 'windows', program: own.program, programName: app.getVersion(), system: system(), device: os.hostname().slice(0, 60), page: { n: pages.now.n, name: pages.now.name, own: pages.now.own } }),
  started: () => { if (!now.started && !dying) { now.started = true; now.ms = 0; pages.started(); LOG('started', pages.now.n); } return {}; },
  look: o => look(o.note), again: () => line({ again: 1 }, () => pages.again(server)),
  restart: () => { if (!soon) soon = setTimeout(() => { soon = null; show(); }, 50); return {}; },   // pressed several times counts once
  paper, copy: o => files.copy(o), copies: o => files.copies(o),
};
ipcMain.handle('baby', async (e, word, text) => {
  const f = e.senderFrame, p = now; if (!win || win.isDestroyed() || e.sender !== win.webContents || !f || f !== win.webContents.mainFrame || !inside(f.url) || typeof word !== 'string' || !Object.hasOwn(ask, word) || typeof text !== 'string') throw new Error('refused');
  const o = JSON.parse(text || '{}'); if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('refused');
  // the page may have been changed while the word waited. Electron keeps the same mainFrame object over a change, so the numbers are compared
  await p.wait; if (p !== now || win.isDestroyed() || e.processId !== win.webContents.mainFrame.processId || e.frameId !== win.webContents.mainFrame.routingId) throw new Error('refused');
  return JSON.stringify(await ask[word](o) || {});
});

// ---- the window
async function maybeLeave() {                                                        // the page has something half typed
  if (asking) return; asking = true; let close = closing; closing = false;
  try { await askLang(); const r = await box('question', 'ask', ['stay', 'leave']); if (win.isDestroyed()) return;
    close = close || closing; closing = false; if (r !== 1) return; leaving = true;    // Stay also answers every wish to close that came meanwhile (the installer asks again and again)
    if (close) win.close(); else win.webContents.reload(); } finally { asking = false; }
}
function createWindow() {
  win = new BrowserWindow({ width: 1280, height: 860, minWidth: 360, minHeight: 500, show: false, title: 'B.A.B.Y BOQ', icon: path.join(__dirname, 'build', 'icon.png'), backgroundColor: '#EDF0F3', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: false, devTools: !app.isPackaged, preload: path.join(__dirname, 'preload.js') } });
  const wc = win.webContents, first = () => { clearTimeout(late); if (!win.isDestroyed() && !win.isVisible()) win.show(); }, late = setTimeout(first, 3000);   // also when the page draws nothing
  win.once('ready-to-show', first); win.on('page-title-updated', e => e.preventDefault());
  wc.setWindowOpenHandler(({ url: u }) => { outside(u); return { action: 'deny' }; });
  wc.on('will-navigate', (e, u) => { if (inside(u)) return; e.preventDefault(); outside(u); });
  wc.on('will-redirect', (e, u) => { if (!inside(u)) e.preventDefault(); }); wc.on('will-attach-webview', e => e.preventDefault());
  wc.on('did-navigate', () => { files.forget(); now.shown = true; now.seen(); now.hung = false; leaving = false; });
  wc.on('did-finish-load', askLang); win.on('blur', askLang);
  wc.on('did-fail-load', (e, code, text, u, main) => { if (main && code !== -3 && !dying) { LOG('fail', code, u); gone(); } });
  wc.on('render-process-gone', (e, d) => { LOG('gone', d.reason); if (!quitting) gone(); });
  win.on('unresponsive', hangs); win.on('responsive', () => { now.hung = false; if (hangBox) hangBox.abort(); });
  // Chromium closes a busy page after one second without its question: the page is asked for a sign first
  let sure = false; win.on('close', async e => {
    closing = true; if (leaving || sure) return void (sure = false); e.preventDefault(); if (hangBox || asking) return; const ok = await answers(LEAVE);
    if (win.isDestroyed() || !closing) return; if (ok) { sure = true; win.close(); } else if (now.started) hangs(); else win.destroy();
  });
  wc.on('will-prevent-unload', e => { LOG('asks before leaving', leaving ? 'leaves' : ''); if (leaving) e.preventDefault(); else maybeLeave(); });
  win.on('closed', () => { if (!now.started && !quitting) pages.left(now.ms); });
  // Windows is going down: no question may stand in its way
  win.on('query-session-end', () => { LOG('Windows is going down'); leaving = true; wc.executeJavaScript(LEAVE).then(() => session.defaultSession.flushStorageData(), () => {}); session.defaultSession.flushStorageData(); setTimeout(() => { leaving = false; }, 60000); });
  win.on('session-end', () => { session.defaultSession.flushStorageData(); if (!now.started) pages.left(now.ms); quitting = true; });
  // keyboard: F5 / Ctrl+R reload, Ctrl +/-/0 zoom, F11 full screen
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return; const k = i.key.toLowerCase(), c = i.control || i.meta, zoom = z => { e.preventDefault(); wc.setZoomLevel(Math.max(-3, Math.min(4, z))); };
    if (k === 'f5' || c && k === 'r') { e.preventDefault(); answers(LEAVE).then(() => { if (!win.isDestroyed()) wc.reload(); }); } else if (c && (k === '=' || k === '+')) zoom(wc.getZoomLevel() + 0.5); else if (c && k === '-') zoom(wc.getZoomLevel() - 0.5); else if (c && k === '0') zoom(0);
    else if (k === 'f11') { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
  });
  // right-click: a window without a menu has none
  wc.on('context-menu', async (e, p) => {
    await askLang(); const t = []; if (p.isEditable) t.push({ role: 'cut', label: say('cut'), enabled: p.editFlags.canCut }, { role: 'copy', label: say('copy'), enabled: p.editFlags.canCopy }, { role: 'paste', label: say('paste'), enabled: p.editFlags.canPaste }, { type: 'separator' }, { role: 'selectAll', label: say('all') });
    else if (p.selectionText) t.push({ role: 'copy', label: say('copy') }); if (/^(https|mailto|tel):/.test(p.linkURL)) t.push({ label: say('link'), click: () => outside(p.linkURL) });
    if (t.length && !win.isDestroyed()) Menu.buildFromTemplate(t).popup({ window: win });
  });
}

let quitting = false;
app.setAppUserModelId('com.babyengineering.boq');
if (!app.requestSingleInstanceLock()) app.quit();                                    // also for two starts at the same moment
else {
  app.on('second-instance', () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); LOG('second start'); }
    else if (files && !quitting) { closing = leaving = false; LOG('second start, new window'); createWindow(); show(); } });   // only the hidden window of a paper was left
  app.on('window-all-closed', () => { quitting = true; try { session.defaultSession.flushStorageData(); } catch (e) {} app.quit(); });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null); firstLang(); const ses = session.defaultSession, text = f => fs.readFileSync(path.join(INSIDE, f), 'utf8');
    try { own = JSON.parse(text('page.json')); own.program = require('./package.json').programNumber; } catch (e) { dialog.showErrorBox('B.A.B.Y BOQ', say('install')); return app.exit(1); }
    protocol.handle('baby', answer); session.fromPartition('paper').protocol.handle('baby', answerPaper);
    pages = require('./pages.js')({ dir: path.join(app.getPath('userData'), 'pages'), builtIn: { n: own.n, name: own.name, file: path.join(INSIDE, 'page.html') }, keys: { update: text('update.pub'), spare: text('spare.pub') }, bridge: BRIDGE, startMs: START_MS, log: LOG });
    files = require('./files.js')({ documents: () => app.getPath('documents'), own: path.join(app.getPath('userData'), 'Files'), log: LOG });
    const may = p => ['clipboard-sanitized-write', 'clipboard-read', 'fullscreen', 'persistent-storage'].includes(p);
    ses.setPermissionRequestHandler((wc, p, cb) => { LOG('permission', p, may(p)); cb(may(p)); }); ses.setPermissionCheckHandler((wc, p) => may(p));
    // files that the page hands over (Excel, backup): "Save as" in Downloads, then the file is shown
    ses.on('will-download', (e, item) => {
      if (!/^(blob:baby:|data:)/.test(item.getURL())) { LOG('download refused', item.getURL()); return e.preventDefault(); }
      const f = path.join(app.getPath('downloads'), item.getFilename()); if (T.BABY_DOCS) { fs.mkdirSync(path.dirname(f), { recursive: true }); item.setSavePath(f); } else item.setSaveDialogOptions({ title: 'B.A.B.Y BOQ', defaultPath: f });   // without a title Windows writes the address of the file there
      item.once('done', (ev, s) => { LOG('download', s, item.getSavePath()); if (s === 'completed') { if (!T.BABY_DOCS) shell.showItemInFolder(item.getSavePath()); } else if (s === 'interrupted') box('error', 'nofile', ['close']); });
    });
    setInterval(() => ses.flushStorageData(), 1000);                                 // a crash or a power cut loses one second of typing at most
    createWindow(); show(); looked = last = performance.now(); setInterval(tick, 500);
  });
}
