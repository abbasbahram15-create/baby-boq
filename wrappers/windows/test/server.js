// Stand-in for the server: what the program itself asks for. Only on this computer.
'use strict';
const http = require('http');
module.exports = port => new Promise(done => {
  const S = { latest: null, files: {}, seen: [], mode: '', wait: 0, close: () => new Promise(r => { s.closeAllConnections(); s.close(r); }) };
  const s = http.createServer((q, r) => { const L = []; q.on('data', d => L.push(d)); q.on('end', () => {
    const p = q.url.split('?')[0]; S.seen.push({ m: q.method, p, key: q.headers.apikey || '', auth: q.headers.authorization || '', body: Buffer.concat(L).toString(), cookie: !!q.headers.cookie }); const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    setTimeout(() => {
      if (S.mode === 'dead') return q.socket.destroy(); if (S.mode === 'silent') return; if (S.mode === '503') { r.writeHead(503, H); return r.end('busy'); } if (S.mode === 'captive') { r.writeHead(200, { ...H, 'content-type': 'text/html' }); return r.end('<html>Please sign in to the hotel</html>'); }
      if (S.mode === 'moved') { r.writeHead(302, { ...H, location: '/elsewhere' }); return r.end(); }
      if (p === '/rest/v1/rpc/app_now') { r.writeHead(200, { ...H, 'content-type': 'application/json' }); return r.end(JSON.stringify({ now: new Date().toISOString(), page: S.latest })); }
      const m = /^\/storage\/v1\/object\/public\/app\/([\w.-]+)$/.exec(p), d = m && S.files[m[1]]; if (!d) { r.writeHead(404, H); return r.end('{}'); }
      if (S.mode === 'cut') { r.writeHead(200, { ...H, 'content-length': d.length }); r.write(d.subarray(0, d.length >> 1)); return setTimeout(() => q.socket.destroy(), 50); }
      if (S.mode === 'endless') { r.writeHead(200, H); const t = setInterval(() => { if (!r.write(Buffer.alloc(1e6))) S.sent = (S.sent || 0) + 1; }, 5); return q.socket.on('close', () => clearInterval(t)); }
      if (S.mode === 'slow') { r.writeHead(200, { ...H, 'content-length': d.length }); let i = 0; const t = setInterval(() => { r.write(d.subarray(i, i += Math.ceil(d.length / 10))); if (i >= d.length) { clearInterval(t); r.end(); } }, 150); return; }
      r.writeHead(200, { ...H, 'content-type': 'application/octet-stream', 'content-length': d.length }); r.end(d);
    }, S.wait); }); });
  s.listen(port || 0, '127.0.0.1', () => { S.url = 'http://127.0.0.1:' + s.address().port; done(S); });
});
