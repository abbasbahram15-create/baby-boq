// The Windows program itself (the Linux build of the same Electron), with a stand-in page and a stand-in server.
//   LIBS=<boq/lib> xvfb-run -a node test/app.js ["part of a name" …]
'use strict';
const { world, run, ok, same, until, nap, page } = require('./drv.js'), fs = require('fs'), path = require('path'), cp = require('child_process');
const FAST = { BABY_START_MS: '3000', BABY_CALM_MS: '1500' };
const get = (L, u) => L.w.evaluate(async u => { try { const r = await fetch(u); return [r.status, r.headers.get('content-type'), (await r.text()).length]; } catch (e) { return ['refused']; } }, u);
const box = (L, ms) => until(() => L.box(), ms, 'a question'), noBox = async (L, ms) => { await nap(ms); return !(await L.box()); };
const alive = L => L.alive();
const copyAt = w => path.join(w.docs, 'Documents/B.A.B.Y BOQ/Copies/Azad 3f9a2c');

run({
  'first start': async () => {
    const w = await world(), L = await w.launch(); await L.up(1);
    same(await L.w.url(), 'baby://boq/', 'the fixed inner address'); same(await L.say('hello').then(h => [h.bridge, h.kind, h.program, h.programName, h.page, !!h.system, !!h.device]), [1, 'windows', 100, '1.0.0', { n: 1, name: '1.0.0', own: true }, true, true], 'hello');
    same(await L.cmd('[w.getTitle(), w.isMenuBarVisible(), BrowserWindow.getAllWindows().length]'), ['B.A.B.Y BOQ', false, 1], 'title, no menu bar, one window');
    same(await L.w.evaluate(() => [typeof require, typeof process, typeof module, Object.keys(window.BabyWin).join(), isSecureContext, location.origin, document.compatMode]), ['undefined', 'undefined', 'undefined', 'ask', true, 'baby://boq', 'CSS1Compat'], 'the page has nothing but ask(), in a secure place');
    same(await L.w.evaluate(async () => { localStorage.x = 1; const d = await new Promise((y, n) => { const q = indexedDB.open('t'); q.onsuccess = () => y(q.result.name); q.onerror = n; }); return [localStorage.x, d, !!(crypto.subtle), await navigator.storage.persist()]; }), ['1', 't', true, true], 'storage, database, keys, kept for good');
    same(await get(L, '/lib/xlsx-0.20.3.js').then(r => [r[0], r[1], r[2] > 500000]), [200, 'text/javascript', true], 'a library'); same((await get(L, '/lib/pdf-4.10.38.mjs'))[1], 'text/javascript', 'a module'); same((await get(L, '/lib/fonts.css'))[1], 'text/css', 'the font sheet'); same((await get(L, '/lib/fonts/NotoSansArabic-arabic-400.woff2'))[1], 'font/woff2', 'a font');
    for (const u of ['/page.json', '/update.pub', '/lib/../page.json', '/lib/%2e%2e/page.json', '/lib/..%2fpage.json', '/lib/fonts/../../page.json', '/main.js', '/lib/', '/lib/nothing.js', '/paper/1', '//other/x.js', 'baby://other/', 'file:///etc/passwd']) ok((await get(L, u))[0] !== 200, 'not given out: ' + u, await get(L, u));
    ok(await L.w.evaluate(() => fetch('/', { method: 'POST' }).then(r => r.status, () => 0)) !== 200, 'only reading');
    const csp = await L.w.evaluate(() => fetch('/').then(r => r.headers.get('content-security-policy'))); ok(/^default-src 'none'; script-src 'self'.*frame-ancestors 'none'$/.test(csp), 'the content rule is sent along', csp);
    same(await L.w.evaluate(() => new Promise(r => { addEventListener('securitypolicyviolation', e => r(e.violatedDirective), { once: true }); fetch('https://evil.example.com/').catch(() => {}); })), 'connect-src', 'and it holds');
    same(await L.t('asked'), [], 'nothing is asked from the internet at the start (no word lists either)'); same((await L.t('errors')).filter(e => !/evil|Content Security|Failed to|404|405|Not allowed|CORS|URL scheme/i.test(e)), [], 'no error on the page'); await L.close();
  },
  'words that are refused': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); const t = (a, b) => L.w.evaluate(([a, b]) => BabyWin.ask(a, b).then(() => 'taken', e => /refused|JSON|Unexpected|Expected/.test(e.message) ? 'refused' : e.message), [a, b]);
    for (const [a, b] of [['format', '{}'], ['constructor', '{}'], ['__proto__', '{}'], ['toString', '{}'], ['hello', 'x'], ['hello', '[]'], ['hello', 'null'], ['hello', '7'], ['', '{}']]) same(await t(a, b), 'refused', a + ' ' + b); same(await t('hello', ''), 'taken', 'hello without anything');
    same(await L.w.evaluate(() => new Promise(r => { const f = document.createElement('iframe'); f.srcdoc = '<p>x</p>'; f.onload = () => r(f.contentWindow ? typeof f.contentWindow.BabyWin : 'none'); document.body.appendChild(f); setTimeout(() => r('none'), 2000); })).then(x => x !== 'object'), true, 'a frame inside the page has no door'); await L.close();
  },
  'a newer page': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); await L.w.evaluate(() => localStorage.setItem('mine', 'typed')); w.version(2);
    const R = await Promise.all([L.say('look'), L.say('look'), L.say('look')]); same(R, Array(3).fill({ state: 'ready', n: 2, name: '1.0.1' }), 'three looks at once: one answer'); same(w.S.seen.map(x => x.p.split('/').pop().slice(0, 7)), ['app_now', 'boq-2-' + w.S.seen[1].p.split('boq-2-')[1][0]], 'asked once');
    same([w.S.seen[0].m, w.S.seen[0].key, w.S.seen[0].auth, w.S.seen[0].body, w.S.seen[0].cookie], ['POST', 'sb_publishable_test', 'Bearer sb_publishable_test', '{}', false], 'as the server expects it'); same(await L.w.evaluate(() => PAGE), 1, 'he goes on working on the old one');
    await L.say('restart'); await L.up(2); same((await L.say('hello')).page, { n: 2, name: '1.0.1', own: false }, 'after Restart the new one'); same(await L.w.evaluate(() => localStorage.mine), 'typed', 'what he typed is there'); same(await L.w.url(), 'baby://boq/', 'the same address'); await L.close();
    w.S.mode = 'dead'; const M = await w.launch(); await M.up(2); same(await M.say('look'), { state: 'net' }, 'without a line'); w.S.mode = ''; same(await M.say('look'), { state: 'same', n: 2, name: '1.0.1' }, 'nothing newer'); await M.close();
  },
  'looks by itself': async () => {
    const w = await world(); w.version(2); w.S.mode = 'dead'; const L = await w.launch({ BABY_LOOK_MS: '1500' }); await L.up(1); await until(() => w.S.seen.length); await nap(500); const n = w.S.seen.length; ok(n >= 1 && n < 4, 'looks after the start, not again and again', n);
    await L.close(); w.S.mode = ''; w.S.seen.length = 0; const M = await w.launch({ BABY_LOOK_MS: '1500' }); await M.up(1); await until(() => fs.existsSync(path.join(w.user, 'pages/2.bin'))); await nap(300); same(await M.w.evaluate(() => PAGE), 1, 'the page is not changed under his hands'); await M.close(); const N = await w.launch(); await N.up(2); ok(true, 'the next start shows it'); await N.close();
  },
  'bad lines': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); w.version(2);
    for (const m of ['503', 'captive', 'moved', 'cut']) { w.S.mode = m; const r = await L.say('look'); ok(r.state === 'net', m, r); } w.S.mode = 'endless'; const r = await L.say('look'); ok(r.state === 'net', 'an endless answer is given up', r); same(fs.readdirSync(path.join(w.user, 'pages')).filter(f => /^2/.test(f)), [], 'nothing half is kept');
    w.S.mode = 'slow'; same((await L.say('look')).state, 'ready', 'a slow line is no fault'); await L.close();
  },
  'notes for one person': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); const v = w.version(3, {}, { quiet: true }), bad = { m: v.m.replace('1.0.2', '1.0.3'), s: v.s }; same(await L.say('look', { note: bad }), { state: 'wrong' }, 'a changed note'); same((await L.say('look', { note: v })).n, 3, 'the note of the sign-in'); same(await L.say('look'), { state: 'ready', n: 3, name: '1.0.2' }, 'and it stays named');
    w.S.mode = 'slow'; const a = w.version(4, {}, { quiet: true }), b = w.version(5, {}, { quiet: true }), R = await Promise.all([L.say('look', { note: a }), L.say('look', { note: b }), L.say('look')]); same(R.map(r => r.n), [4, 5, 5], 'different notes wait for each other'); await L.close();
  },
  'a page that does not run': async () => {
    for (const [k, p] of [['says nothing', { started: null }], ['hangs at once', { hang: 'at once' }], ['ends at once', { crash: 'at once' }]]) {
      const w = await world(), L = await w.launch(FAST); await L.up(1); w.version(2, p); await L.say('look'); await L.say('restart'); await until(() => (w.said().match(/page 1 own/g) || []).length === 2, 40000, k + ': back to the page inside'); await L.up(1);
      same((w.said().match(/^page 2 kept$/gm) || []).length, 2, k + ': tried twice, then the old one'); same((await L.say('look')).state, 'bad', 'and it is called bad'); same(await L.t('boxes').then(b => b.length), 0, 'no question to him'); await L.close();
      const M = await w.launch(FAST); await M.up(1); ok(true, 'the next start too'); w.version(3); same((await M.say('look')).state, 'ready', 'a higher one is taken'); await M.say('restart'); await M.up(3); await M.close();
    }
  },
  'again': async () => {
    const w = await world(), L = await w.launch(FAST); await L.up(1); w.version(2, { started: null }); await L.say('look'); await L.say('restart'); await until(() => (w.said().match(/page 1 own/g) || []).length === 2, 40000); await L.up(1);
    same(await L.say('again'), { state: 'ready', n: 2, name: '1.0.1' }, 'the bad one once more'); const v = w.version(3); await L.say('look'); same(await L.say('again'), { state: 'ready', n: 3, name: '1.0.2' }, 'not in the place of a newer one'); await L.close();
  },
  'a page that starts and then hangs or ends': async () => {
    const w = await world(), L = await w.launch(FAST); await L.up(1); w.version(2, { crash: 'after' }); await L.say('look'); await L.say('restart'); await until(() => (w.said().match(/page 1 own/g) || []).length === 2, 40000); await L.up(1); same((w.said().match(/^started 2$/gm) || []).length, 2, 'said started, ended twice: the one before'); await L.close();
    const v = await world(), M = await v.launch(FAST); await M.up(1); v.version(2, { hang: 'after' }); await M.say('look'); await M.say('restart'); await until(() => /started 2/.test(v.said())); await nap(800);
    await M.cmd('w.webContents.sendInputEvent({type:"keyDown",keyCode:"a"})'); const b = await box(M, 60000); same(b, { text: 'B.A.B.Y BOQ does not answer.', buttons: ['Wait', 'Start again'], title: 'B.A.B.Y BOQ' }, 'it hangs: he is asked'); await M.press(1); await until(() => /ended 2 hangs/.test(v.said())); ok(alive(M), 'the program lives'); await M.kill();
  },
  'the page inside ends again and again': async () => {
    const w = await world({ page: { crash: 'after' } }), L = await w.launch(FAST); const b = await box(L, 40000); same([b.text, b.buttons], ['B.A.B.Y BOQ has stopped.', ['Start again', 'Close']], 'after three times he is asked'); await L.press(1); same(await Promise.race([L.over, nap(8000).then(() => 'lives')]), 0, 'Close ends the program');
  },
  'Restart and F5 while a copy is written': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); let whole = 0; const wrong = [], f = path.join(copyAt(w), '2026-12-26 Villa.json');
    for (let i = 0; i < 40; i++) {
      await until(() => L.w.evaluate(() => { if (!window.H) return false; window.old = 1; const c = (text, x) => say('copy', Object.assign({ who: 'Azad 3f9a2c', name: 'Villa', day: '2026-12-26', text, more: true }, x)).catch(() => {}); c('[old]', { first: true }); (async () => { for (let k = 0; k < 2000; k++) { c('y'.repeat(5000)); await new Promise(r => setTimeout(r)); } })(); return true; }));
      const was = w.said().length; await (i < 30 ? L.say('restart').catch(() => {}) : L.cmd('w.webContents.reload()')); await until(() => L.w.evaluate(() => !!window.H && !window.old), 15000, 'the new page');
      const r = await until(() => L.w.evaluate(i => say('copy', { who: 'Azad 3f9a2c', name: 'Villa', day: '2026-12-26', text: '{"whole":' + i + '}' }).catch(e => ({ error: e.message })), i)), t = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; if (r.file && t === '{"whole":' + i + '}') whole++; else wrong.push([i, r.error, t.slice(0, 20), t.length]);
    }
    same(whole, 40, 'forty copies of the new page are whole ' + JSON.stringify(wrong.slice(0, 4))); await nap(300); same(fs.readdirSync(copyAt(w)), ['2026-12-26 Villa.json'], 'nothing half is left'); await L.close();
  },
  'a word of the page before': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); w.version(2, { started: null }); await L.say('look');
    await L.w.evaluate(() => { say('restart'); const t = setInterval(() => say('started').catch(() => {}), 1); setTimeout(() => clearInterval(t), 5000); }); await L.on(2); await nap(700); ok(!/^started 2$/m.test(w.said()), 'its "started" does not count for the new page'); await L.close();
  },
  'Restart pressed several times': async () => {
    for (const [k, gap, n] of [['three times within 50 ms', 10, 3], ['four times, 20 ms apart', 20, 4], ['ten times, 60 ms apart', 60, 10]]) {
      const w = await world(), L = await w.launch(); await L.up(1); w.version(2, { started: 1200 }); await L.say('look'); await L.w.evaluate(([gap, n]) => { for (let i = 0; i < n; i++) setTimeout(() => say('restart').catch(() => {}), i * gap); }, [gap, n]); await L.up(2); same((await L.say('look')).state, 'same', k + ': the new version is not called bad'); await L.close(); const M = await w.launch(); await M.up(2); await M.close();
    }
  },
  'Stay and Leave': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); const type = () => L.w.evaluate(() => { dirty = true; }); await L.w.click('#t'); await L.w.keyboard.type('x'); await type();
    await L.cmd('w.close()'); let b = await box(L); same([b.text, b.buttons], ['Something is not saved yet. Leave anyway?', ['Stay', 'Leave']], 'asked before closing'); await L.press(0); await nap(1500); ok(alive(L), 'Stay: it stays'); same(await L.w.evaluate(() => document.getElementById('t').value), 'x', 'with what is typed');
    await L.cmd('w.webContents.reload()'); await box(L); await L.press(0); await nap(300); same(await L.w.evaluate(() => dirty), true, 'the same for reload'); await L.cmd('w.webContents.reload()'); await box(L); await L.press(1); await until(() => L.w.evaluate(() => dirty === false)); ok(true, 'Leave loads the page again');
    await L.w.click('#t'); await L.w.keyboard.type('x'); await type(); await L.cmd('w.close()'); await box(L); await L.press(1); same(await Promise.race([L.over, nap(8000).then(() => 'lives')]), 0, 'Leave closes the program');
  },
  'Stay, while something asks to close again': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); await L.w.click('#t'); await L.w.keyboard.type('x'); await L.w.evaluate(() => { dirty = true; });
    await L.cmd('w.close()'); await box(L); await L.cmd('w.close()'); await nap(400); same((await L.t('boxes')).length, 1, 'one question, not two'); await L.press(0); await nap(400); await L.cmd('w.webContents.forcefullyCrashRenderer()'); await until(() => (w.said().match(/^page 1/gm) || []).length === 2, 8000, 'the page is loaded again').then(() => ok(true, 'later the page dies: it is started again, the program does not vanish'), () => ok(false, 'later the page dies: it is started again, the program does not vanish')); if (alive(L)) { await L.up(1);
      await L.w.click('#t'); await L.w.keyboard.type('x'); await L.w.evaluate(() => { dirty = true; }); await L.cmd('w.webContents.reload()'); await box(L); await L.cmd('w.close()'); await nap(300); await L.press(1); same(await Promise.race([L.over, nap(8000).then(() => 'lives')]), 0, 'a question of F5, a wish to close came meanwhile: Leave closes'); }
  },
  'closing a page that hangs': async () => {
    const w = await world({ page: { hang: 'after' } }), L = await w.launch(); await until(() => /started 1/.test(w.said())); await nap(600); await L.cmd('w.close()'); const b = await box(L, 30000); same(b.buttons, ['Wait', 'Close'], 'Wait or Close'); await L.press(1); same(await Promise.race([L.over, nap(10000).then(() => 'lives')]), 0, 'Close ends it');
  },
  'it answers again': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); L.w.evaluate(() => { const t = Date.now(); while (Date.now() - t < 45000); }, null, 60000).catch(() => {}); await nap(300); await L.cmd('w.webContents.sendInputEvent({type:"keyDown",keyCode:"a"})'); await L.cmd('w.close()'); await box(L, 20000); await until(async () => (await L.t('boxes'))[0].gone, 60000, 'the question goes away by itself').then(() => ok(true, 'the question goes away by itself'), e => ok(false, e.message)); await nap(300); ok(alive(L), 'and the program stays');
    await L.cmd('w.webContents.forcefullyCrashRenderer()').catch(() => {}); await until(() => (w.said().match(/^page 1/gm) || []).length === 2, 8000).then(() => ok(true, 'the wish to close is forgotten: later the page is started again'), () => ok(false, 'the wish to close is forgotten: later the page is started again')); await L.kill();
  },
  'Windows goes down': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); await L.w.click('#t'); await L.w.keyboard.type('x'); await L.w.evaluate(() => { dirty = true; }); await L.cmd('w.close()'); await box(L); await L.cmd('w.emit("query-session-end",{preventDefault(){}}), w.close(), 1'); same(await Promise.race([L.over, nap(8000).then(() => 'lives')]), 0, 'no question stands in its way');
  },
  'his language': async () => {
    for (const [l, t] of [['ar', 'هناك شيء لم يُحفظ بعد. هل تريد الخروج على أي حال؟'], ['ckb', 'هێشتا شتێک پاشەکەوت نەکراوە. بە هەر حاڵ دەڕۆیت؟'], ['tr', 'Henüz kaydedilmemiş bir şey var. Yine de çıkılsın mı?'], ['xx', 'Something is not saved yet. Leave anyway?']]) {
      const w = await world(), L = await w.launch(); await L.up(1); await L.w.click('#t'); await L.w.keyboard.type('x'); await L.w.evaluate(l => { localStorage.setItem('bios_lang', l); dirty = true; }, l); await L.cmd('w.close()'); same((await box(L)).text, t, l); await L.press(0); if (l === 'ckb') { await L.w.evaluate(() => { localStorage.removeItem('bios_lang'); }); same(JSON.parse(fs.readFileSync(path.join(w.user, 'wrapper.json'))).lang, 'ckb', 'remembered for the next start'); } await L.w.evaluate(() => { dirty = false; }); await L.close();
    }
  },
  'language of Windows': async () => {
    for (const [l, first] of [['ckb_IQ', 'هێشتا'], ['ku_IQ', 'هێشتا'], ['ar_IQ', 'هناك'], ['tr_TR', 'Henüz'], ['en_GB', 'Something'], ['fr_FR:tr', 'Henüz'], ['fr_FR', 'Something']]) { const w = await world(), L = await w.launch({ LANGUAGE: l, LANG: 'en_US.UTF-8' }); await L.up(1); await L.w.click('#t'); await L.w.keyboard.type('x'); await L.w.evaluate(() => { dirty = true; }); await L.cmd('w.close()'); const b = await box(L); ok(b.text.startsWith(first), l, b.text); await L.press(1); await L.over; }
  },
  'a second start': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); await L.cmd('w.minimize()'); const p = await w.launch({}, { plain: true }); same(await Promise.race([p.over, nap(15000).then(() => 'lives')]), 0, 'the second one ends by itself'); await until(() => /second start/.test(w.said())); same(await L.cmd('w.isMinimized()'), false, 'the window comes forward'); await L.close();
    const v = await world(), P = await Promise.all([1, 2, 3].map(() => v.launch({}, { plain: true }))); await until(() => /started 1/.test(v.said()), 30000); await nap(2500); same(P.filter(p => p.exitCode === null).length, 1, 'three starts at the same moment: one stays');
  },
  'a second start while only a paper is being made': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); await L.w.evaluate(() => { say('paper', { name: 'Long', html: '<!doctype html><meta charset=utf-8>' + '<p>line of a long paper</p>'.repeat(60000) }).catch(() => {}); }); await until(() => L.main(({ BrowserWindow }) => BrowserWindow.getAllWindows().length === 2)); await L.cmd('w.close()'); await nap(400); ok(alive(L), 'the paper is still being made');
    const p = await w.launch({}, { plain: true }); await p.over; await until(() => (w.said().match(/^page 1/gm) || []).length === 2, 6000, 'a new window').then(() => ok(true, 'there is a new window at once'), () => ok(false, 'there is a new window at once'));
    if (alive(L)) { await L.up(1); same((await L.say('hello')).page.n, 1, 'and it works'); await until(() => fs.existsSync(path.join(w.docs, 'Downloads/Long.pdf')), 90000, 'the paper'); ok(true, 'the paper is finished too'); await nap(800); ok(alive(L), 'and the program goes on'); await L.kill(); }
  },
  'papers': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); const html = '<!doctype html><html lang="ckb" dir="rtl"><head><meta charset="utf-8"><link rel="stylesheet" href="/lib/fonts.css"><style>@page{size:A4;margin:12mm}body{font-family:"Noto Sans Arabic"}.p{break-after:page}</style></head><body><div class="p">پێشنیاری نرخ — ڤیلای ئازاد</div><div>عرض السعر ١٢٣</div><script>document.title="ran";document.body.innerHTML=""</script><img src="http://127.0.0.1:9/x.png"></body></html>';
    const r = await L.say('paper', { name: 'پێشنیار: ڤیلا/1', html }), f = path.join(w.docs, 'Downloads', 'پێشنیار_ ڤیلا_1.pdf'); same(r, { file: f }, 'in Downloads, with a name that Windows takes'); same(await L.t('opened'), [['path', f]], 'it is opened');
    const i = cp.spawnSync('pdfinfo', [f], { encoding: 'utf8' }).stdout, t = cp.spawnSync('pdftotext', [f, '-'], { encoding: 'utf8' }).stdout; if (i) { ok(/Pages:\s+2/.test(i), 'two pages', i); ok(/59[45](\.\d+)? x 84[12]/.test(i), 'A4', i.split('Page size')[1]); ok(t.replace(/\s/g, '').length > 20, 'no script ran in it', t); }
    const h = cp.spawnSync('pdffonts', [f], { encoding: 'utf8' }).stdout; if (h) ok(/NotoSansArabic/.test(h), 'the font of the page lies in it', h);
    same(path.basename((await L.say('paper', { name: 'پێشنیار: ڤیلا/1', html })).file), 'پێشنیار_ ڤیلا_1 (2).pdf', 'never over another one'); ok(!(await L.t('asked')).some(u => /x\.png/.test(u)), 'a paper asks for nothing outside'); await until(() => L.main(({ BrowserWindow }) => BrowserWindow.getAllWindows().length === 1)); ok(true, 'its window is gone');
    fs.renameSync(path.join(w.docs, 'Downloads'), path.join(w.docs, 'D2')); fs.writeFileSync(path.join(w.docs, 'Downloads'), ''); same((await L.say('paper', { name: 'A', html: '<p>x' })).file, path.join(w.docs, 'Documents/B.A.B.Y BOQ/A.pdf'), 'Downloads refuses: Documents'); await L.close();
  },
  'copies': async () => {
    const w = await world({ name: 'محمد ئازاد' }), L = await w.launch(); await L.up(1); const o = { who: 'Azad 3f9a2c', name: 'ڤیلا.json', day: '2026-12-26' }; same(await L.say('copy', { ...o, text: '{"a":', first: true, more: true }), { more: true, folder: copyAt(w) }, 'a piece, under a user name in Arabic letters'); const r = await L.say('copy', { ...o, text: '"😀"}' }); same(r, { file: path.join(copyAt(w), '2026-12-26 ڤیلا.json'), folder: copyAt(w) }, 'the end'); same(fs.readFileSync(r.file, 'utf8'), '{"a":"😀"}', 'whole');
    const l = await L.say('copies', { who: o.who, do: 'list' }); same([l.files, l.folder, l.last > Date.now() - 60000], [[{ name: '2026-12-26 ڤیلا.json', bytes: 12, day: '2026-12-26' }], copyAt(w), true], 'list'); same(await L.say('copies', { who: o.who, do: 'read', name: l.files[0].name, from: 0, bytes: 1000 }), { text: '{"a":"😀"}', end: true, next: 12 }, 'read'); same((await L.say('copies', { who: o.who, do: 'drop', names: [l.files[0].name] })).files, [], 'drop'); await L.close();
    const v = await world(); fs.writeFileSync(path.join(v.docs, 'Documents'), ''); const M = await v.launch(); await M.up(1); same(await M.say('copy', { ...o, text: 'x', first: true }).then(r => [r.own, r.folder]), [true, path.join(v.user, 'Files/Copies/Azad 3f9a2c')], 'Documents refuses: the own folder, and that is said'); await M.close();
  },
  'links': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); const out = async () => (await L.t('opened')).splice(0).filter(x => x[0] === 'out').map(x => x[1]); await L.w.click('#wa'); await until(async () => (await out()).length); same(await out(), ['https://wa.me/9647500000000?text=hi'], 'WhatsApp goes to Windows');
    for (const [u, yes] of [['mailto:a@b.c', 1], ['tel:+964750', 1], ['https://api.whatsapp.com/send?text=x', 1], ['https://supabase.com/docs/guides', 1], ['https://supabase.com/dashboard', 0], ['https://example.com/', 0], ['http://wa.me/1', 0], ['https://wa.me.evil.com/1', 0], ['https://user@wa.me/1', 0], ['https://wa.me:444/1', 0], ['file:///etc/passwd', 0], ['ms-settings:x', 0], ['javascript:void(document.title="ran")', 0], ['baby://boq/x', 0]]) {
      await L.set('opened', []); await L.w.evaluate(u => { window.open(u, '_blank'); }, u).catch(() => {}); await nap(120); const a = await out(); await L.set('opened', []); await L.w.evaluate(u => { const a = document.createElement('a'); a.href = u; document.body.appendChild(a); a.click(); a.remove(); }, u).catch(() => {}); await nap(150); const b = await out(); ok(a.length === yes && b.length === yes, (yes ? 'goes out: ' : 'refused: ') + u, [a, b]);
    }
    same([await L.cmd('BrowserWindow.getAllWindows().length'), await L.w.evaluate(() => PAGE), await L.w.url()], [1, 1, 'baby://boq/'], 'one window, the page stands'); await L.close();
  },
  'files the page hands over': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); const give = (name, href) => L.w.evaluate(([n, h]) => { const a = document.createElement('a'); a.download = n; a.href = h || URL.createObjectURL(new Blob(['a;b\n'], { type: 'text/csv' })); document.body.appendChild(a); a.click(); a.remove(); }, [name, href]);
    await give('نرخ 1.csv'); const f = path.join(w.docs, 'Downloads/نرخ 1.csv'); await until(() => fs.existsSync(f)); await nap(200); same(fs.readFileSync(f, 'utf8'), 'a;b\n', 'saved with its name'); await give('x.exe', w.S.url + '/storage/v1/object/public/app/x.exe'); await nap(600); ok(!fs.existsSync(path.join(w.docs, 'Downloads/x.exe')), 'nothing from an address'); await L.close();
  },
  'a file that cannot be saved': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); fs.mkdirSync(path.join(w.docs, 'Downloads/a.csv/x'), { recursive: true }); await L.w.evaluate(() => { const a = document.createElement('a'); a.download = 'a.csv'; a.href = URL.createObjectURL(new Blob(['x'])); document.body.appendChild(a); a.click(); }); same((await box(L)).text, 'The file was not saved. Check the folder and the free space.', 'he is told'); await L.press(0); await L.close();
  },
  'the window "Save as" bears the name of the program': async () => {
    const w = await world(), home = path.join(w.dir, 'home'); fs.mkdirSync(home + '/Downloads', { recursive: true }); const L = await w.launch({ BABY_DOCS: '', HOME: home, XDG_CONFIG_HOME: home }), titles = () => cp.spawnSync('python3', [path.join(__dirname, 'titles.py')], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean); await L.up(1); const was = titles();
    await L.w.evaluate(() => { const a = document.createElement('a'); a.download = 'Villa BOQ.xlsx'; a.href = URL.createObjectURL(new Blob([new Uint8Array(1e5)])); document.body.appendChild(a); a.click(); }); await until(() => titles().length > was.length, 15000, 'the window'); await nap(300); const now = titles(); ok(!now.some(t => /blob:|baby:/.test(t)), 'no address stands there', now); same(now.filter(t => t === 'B.A.B.Y BOQ').length, was.filter(t => t === 'B.A.B.Y BOQ').length + 1, 'its name does'); await L.kill();
  },
  'a paper that wants to go outside': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); const u = w.S.url, html = '<meta http-equiv=refresh content="0;url=' + u + '/gone"><iframe src="' + u + '/frame"></iframe><link rel=stylesheet href="' + u + '/c.css"><style>@import url(' + u + '/i.css);body{background:url(' + u + '/b.png)}</style><object data="' + u + '/o"></object><p>text';
    same(path.basename((await L.say('paper', { name: 'COM1. ', html })).file), '_COM1.pdf', 'the paper is made'); await nap(500); same((await L.t('asked')).filter(x => /gone|frame|css|png|\/o$/.test(x)), [], 'and nothing outside is asked'); await L.close();
  },
  'the folder of the program cannot be written': async () => {
    const w = await world(); fs.mkdirSync(path.join(w.user, 'wrapper.json'), { recursive: true }); for (const f of ['pages', 'Files']) fs.writeFileSync(path.join(w.user, f), ''); const L = await w.launch(); await L.up(1); w.version(2); same((await L.say('look')).state, 'net', 'a new version cannot be kept, and that is no "wrong" and no "ready"'); await L.w.evaluate(() => { window.old = 1; say('restart'); }); await until(() => L.w.evaluate(() => window.up === true && !window.old)); await L.up(1); ok(true, 'the page inside stands, also after Restart'); await L.close();
  },
  'permissions': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); same(await L.w.evaluate(async () => { const q = n => navigator.permissions.query({ name: n }).then(r => r.state, () => 'none'); return [await Notification.requestPermission(), await q('geolocation'), await q('camera'), await q('microphone'), await navigator.mediaDevices.getUserMedia({ video: true }).then(() => 'given', () => 'refused'), await new Promise(r => navigator.geolocation.getCurrentPosition(() => r('given'), () => r('refused')))]; }), ['denied', 'denied', 'denied', 'denied', 'refused', 'refused'], 'camera, place, messages: no');
    same(await L.w.evaluate(() => navigator.clipboard.writeText('x').then(() => navigator.clipboard.readText())), 'x', 'copy and paste: yes'); await L.close();
  },
  'keys and the right button': async () => {
    const w = await world(), L = await w.launch(); await L.up(1); const key = (k, m) => L.cmd('w.webContents.sendInputEvent({type:"keyDown",keyCode:"' + k + '",modifiers:' + JSON.stringify(m || []) + '})'); await L.w.click('#t');
    await key('=', ['control']); same(await L.cmd('w.webContents.getZoomLevel()'), 0.5, 'Ctrl +'); await key('0', ['control']); same(await L.cmd('w.webContents.getZoomLevel()'), 0, 'Ctrl 0'); await key('-', ['control']); same(await L.cmd('w.webContents.getZoomLevel()'), -0.5, 'Ctrl -'); await key('0', ['control']); const n = await L.w.evaluate(() => localStorage.starts); await key('F5'); await until(async () => await L.w.evaluate(() => localStorage.starts) > n); ok(true, 'F5 loads again'); await L.up(1);
    await L.w.click('#t', { button: 'right' }); await until(async () => (await L.t('menus')).length); same((await L.t('menus'))[0].map(x => x.label), ['Cut', 'Copy', 'Paste', 'Select all'], 'menu in a field'); await L.w.evaluate(() => localStorage.setItem('bios_lang', 'tr')); await L.w.click('#wa', { button: 'right' }); await until(async () => (await L.t('menus')).length === 2); same((await L.t('menus'))[1].map(x => x.label).pop(), 'Bağlantıyı aç', 'menu on a link, in his language'); await L.close();
  },
  'power cut': async () => {
    const w = await world(); let L = await w.launch(); await L.up(1); await L.w.evaluate(() => { for (let i = 0; i < 20; i++) localStorage.setItem('a' + i, 'x'.repeat(2000)); }); await nap(2500); await L.w.evaluate(() => localStorage.setItem('last', 'typed')); await nap(1600); await L.kill(); L = await w.launch(); await L.up(1); same(await L.w.evaluate(() => localStorage.last), 'typed', 'what was typed 1.6 seconds before is there'); w.version(2, { started: 6000 }); await L.say('look'); await L.close();
    for (let i = 0; i < 2; i++) { L = await w.launch(); await L.on(2); await nap(900); await L.kill(); } L = await w.launch(); await L.up(2, 20000); same((await L.say('look')).state, 'same', 'two power cuts in the first seconds: the good new page stays'); await L.close();
    const v = await world(); L = await v.launch({ BABY_START_MS: '9000' }); await L.up(1); v.version(2, { started: null }); await L.say('look'); await L.close(); for (let i = 0; i < 2; i++) { L = await v.launch({ BABY_START_MS: '9000' }); await L.on(2); await until(() => v.state().tried.ran >= 4500, 15000, 'its time is written'); await L.kill(); } L = await v.launch({ BABY_START_MS: '9000' }); await L.up(1); ok(true, 'it had time enough twice and said nothing: the page before'); await L.close();
  },
  'a page that ends the whole program': async () => {
    const w = await world(); let L = await w.launch(); await L.up(1); w.version(2, { end: 'at once' }); await L.say('look'); await L.close(); let n = 0; for (; n < 8; n++) { const was = w.said().length, p = await w.launch({}, { plain: true }); if (await Promise.race([p.over, until(() => /page 1 own\nstarted 1/.test(w.said().slice(was)), 15000).then(() => 'stands')]) === 'stands') { p.kill('SIGKILL'); break; } } same(n, 4, 'four starts, then the page before stands');
  },
  'closed before it says started': async () => {
    const w = await world(); let L = await w.launch(); await L.up(1); w.version(2, { started: 1500 }); await L.say('look'); await L.close(); for (let i = 0; i < 4; i++) { L = await w.launch(); await L.on(2); await L.close(); } same(w.state().tried.times, 0, 'no failure is counted'); L = await w.launch(); await L.up(2); await L.close();
  },
  'only time in front counts': async () => {
    const w = await world(), L = await w.launch({ BABY_START_MS: '2500' }); await L.up(1); w.version(2, { started: 6000 }); await L.say('look'); await L.set('focus', false); await L.say('restart'); await L.up(2, 15000); ok(!/ended/.test(w.said()), 'behind other windows it is not ended'); await L.close();
  },
  'a part of the program is missing': async () => {
    const w = await world(); fs.rmSync(path.join(w.app, 'page.json')); const p = await w.launch({ HOOK_AUTO: '0' }, { plain: true }); same(await Promise.race([p.over, nap(15000).then(() => 'lives')]), 1, 'it ends'); ok(/Please install the file again/.test(fs.readFileSync(w.hook, 'utf8')), 'and says what to do');
    const v = await world(); fs.rmSync(path.join(v.app, 'page.html')); const q = await v.launch({ HOOK_AUTO: '0' }, { plain: true }); same(await Promise.race([q.over, nap(15000).then(() => 'lives')]), 1, 'the page is missing'); ok(/Please install the file again/.test(fs.readFileSync(v.hook, 'utf8')), 'the same words'); fs.writeFileSync(v.log, '');
  },
  'the spare key': async () => { const w = await world(), L = await w.launch(); await L.up(1); w.version(2, {}, { key: 'spare' }); same((await L.say('look')).state, 'ready', 'taken'); await L.say('restart'); await L.up(2); w.version(3); same((await L.say('look')).state, 'wrong', 'the update key counts no more'); await L.close(); },
});
