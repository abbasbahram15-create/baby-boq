// The packed program (the same package, for Linux), as he gets it: no hook, no switches. The page itself tells the stand-in server what it sees.
//   LIBS=<boq/lib> xvfb-run -a node test/packed.js        (build.sh is run with a stand-in page; electron-builder fetches Electron once)
'use strict';
const { run, ok, same, until, nap, env, DIR, TOP, LIBS, page, world } = require('./drv.js'), fs = require('fs'), path = require('path'), cp = require('child_process'), net = require('net');
const open = port => new Promise(r => { const s = net.connect(port, '127.0.0.1', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
const tell = `<script>(async()=>{ const tell=x=>fetch(document.querySelector('meta[http-equiv]').content.match(/http:\\/\\/127[^ ]*/)[0]+'/tell',{method:'POST',body:JSON.stringify(x)}).catch(()=>{});
 while(!window.up) await new Promise(r=>setTimeout(r,50)); const seen=localStorage.typed||''; localStorage.typed='page '+PAGE;
 try{ const c=await say('copy',{who:'A 1',name:'Villa',day:'2026-12-26',text:'{"n":'+PAGE+'}',first:true}), l=PAGE===1?await say('look'):{}, p=PAGE===2?await say('paper',{name:'Offer',html:'<p>x'}):{}; await tell({page:H.page,kind:H.kind,program:H.program,seen,copy:c.file,look:l.state,paper:p.file,url:location.href}); if(l.state==='ready') say('restart'); }catch(e){ tell({error:e.message,page:PAGE}); } })()</script></body>`;
run({
  'the packed program': async () => {
    const w = await world(), html = (n) => page(n, { started: 0 }, w.S.url).replace('</body>', tell), f = path.join(w.dir, 'packed.html'); fs.writeFileSync(f, html(1)); w.said = () => '';
    const E = Object.assign({}, env, { LINUX: '1' }); for (const k of Object.keys(process.env)) if (/proxy/i.test(k)) E[k] = process.env[k];      // only the build may fetch Electron
    const b = cp.spawnSync(path.join(DIR, 'build.sh'), [f, LIBS, '--test', w.S.url, '--anon', 'sb_publishable_test'], { env: E, encoding: 'utf8' }); if (!ok(b.status === 0 && /looked inside/.test(b.stdout), 'built and looked inside', (b.stdout + b.stderr).slice(-800))) return;
    const home = path.join(w.dir, 'home'); fs.mkdirSync(home + '/.config', { recursive: true }); fs.writeFileSync(home + '/.config/user-dirs.dirs', 'XDG_DOCUMENTS_DIR="$HOME/Documents"\nXDG_DOWNLOAD_DIR="$HOME/Downloads"\n'); fs.mkdirSync(home + '/Documents'); fs.mkdirSync(home + '/Downloads');
    w.version(2, {}, { html: html(2) }); const port = 20000 + process.pid % 20000, dbg = path.join(w.dir, 'debug.txt'), P = Object.assign({}, env, { HOME: home, XDG_CONFIG_HOME: home + '/.config', BABY_DEBUG: dbg, BABY_INSIDE: '/nowhere', BABY_USER: w.dir + '/other', BABY_DOCS: w.dir + '/other', BABY_START_MS: '1' });
    const p = cp.spawn(path.join(DIR, 'dist/linux-unpacked/BABY-BOQ'), ['--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--remote-debugging-port=' + port], { env: P, stdio: 'ignore' }); w.lives.push(p); const T = () => w.S.seen.filter(x => x.p === '/tell').map(x => JSON.parse(x.body));
    await until(() => T().length === 2, 60000, 'both pages'); const [a, c] = T(), A = home + '/Documents/B.A.B.Y BOQ/Copies/A 1/2026-12-26 Villa.json';
    same([a.page, a.kind, a.program, a.url, a.look], [{ n: 1, name: '1.0.0', own: true }, 'windows', 100, 'baby://boq/', 'ready'], 'the page inside'); same(a.copy, A, 'the copy in Documents'); same([c.page, c.seen], [{ n: 2, name: '1.0.1', own: false }, 'page 1'], 'the newer page, with what was typed before');
    same(c.paper, home + '/Downloads/Offer.pdf', 'the paper in Downloads'); same(fs.readFileSync(A, 'utf8'), '{"n":2}', 'whole'); ok(!fs.existsSync(dbg) && !fs.existsSync(w.dir + '/other'), 'the switches of the tests do nothing'); ok(!await open(port), 'nobody can look in from outside');
    p.kill('SIGTERM'); await Promise.race([new Promise(r => p.on('exit', r)), nap(5000)]); fs.rmSync(path.join(DIR, 'dist/linux-unpacked'), { recursive: true, force: true });
  },
});
