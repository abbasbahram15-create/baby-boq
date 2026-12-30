// Stage C: the Android wrapper's page script (app/src/main/assets/inject.js) on the protected web app in Chromium,
// with a stand-in for the phone side (window.BabyAndroid). A file handed over the way the app's storage adapter
// does it (WEB_STORE browserDownload: blob link + download name + a.click()) must reach save() whole.
//   node test/inject_test.js   (local copy of the site on 127.0.0.1:8769, see the stage C log)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const URL = process.env.SITE || 'http://127.0.0.1:8769/baby-boq-only/app/';
const INJ = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'inject.js'), 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m); } };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ acceptDownloads: true }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let browserDl = 0; p.on('download', () => browserDl++);
  await p.addInitScript(() => { window.__saved = []; window.__printed = 0;
    window.BabyAndroid = { save: (n, t, b64) => window.__saved.push({ n, t, b64 }), failed: e => window.__saved.push({ err: e }), print: () => window.__printed++ }; });
  await p.goto(URL); await p.waitForSelector('#wgMail', { timeout: 30000 });
  await p.evaluate(INJ); await p.evaluate(INJ);   // twice: must stay installed once
  // the adapter's own download code path, as in boq/web_store.js
  await p.evaluate(() => { const data = new Blob([new Uint8Array([0, 1, 2, 250, 255]), 'ü€'], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(data), a = document.createElement('a'); a.href = url; a.download = 'Bill 1.xls'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); });
  await p.waitForFunction(() => window.__saved.length > 0, null, { timeout: 10000 });
  const s = await p.evaluate(() => window.__saved);
  const want = Buffer.concat([Buffer.from([0, 1, 2, 250, 255]), Buffer.from('ü€')]);
  ok(s.length === 1 && s[0].n === 'Bill 1.xls', 'save() called once with the file name');
  ok(s[0].t === 'application/vnd.ms-excel', 'file type passed');
  ok(Buffer.from(s[0].b64, 'base64').equals(want), 'file content arrives byte for byte');
  // a real tap on a download link
  await p.evaluate(() => { const a = document.createElement('a'); a.id = 'tl'; a.textContent = 'x'; a.href = URL.createObjectURL(new Blob(['hello'], { type: 'text/plain' })); a.download = 'n.txt'; document.body.appendChild(a); });
  await p.click('#tl'); await p.waitForFunction(() => window.__saved.length > 1, null, { timeout: 10000 });
  const s2 = await p.evaluate(() => window.__saved[1]);
  ok(s2.n === 'n.txt' && Buffer.from(s2.b64, 'base64').toString() === 'hello', 'tapped download link reaches save()');
  await p.waitForTimeout(500); ok(browserDl === 0, 'no second (browser) download');
  await p.evaluate(() => window.print()); ok(await p.evaluate(() => window.__printed) === 1, 'window.print goes to the phone print service');
  // ordinary links are not touched
  ok(await p.evaluate(() => { const a = document.createElement('a'); a.href = '#x'; document.body.appendChild(a); a.click(); return location.hash === '#x'; }), 'ordinary link click still works');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  console.log(fail ? 'FAIL inject ' + fail + ' failed, ' + pass + ' passed' : 'ALL PASS inject ' + pass); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL inject: ' + e.message); process.exit(1); });
