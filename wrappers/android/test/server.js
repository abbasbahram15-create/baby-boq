// The server of the phone tests: which page is the newest (app_now), its file, and a list of what was asked. Only on this computer.
// node server.js PORT DIR     control: POST /_set {page, phone, code, slow}, GET /_log
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const [port, dir] = process.argv.slice(2); let S = { page: null, phone: '', code: 200, slow: 0 }, log = [];
http.createServer((q, r) => {
  let b = ''; q.on('data', d => b += d); q.on('end', () => {
    const send = (c, d, t) => { r.writeHead(c, { 'Content-Type': t || 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }); r.end(d); };
    if (q.url === '/_set') { S = { ...S, ...JSON.parse(b) }; return send(200, '{}'); } if (q.url === '/_log') { const l = log; log = []; return send(200, JSON.stringify(l)); }
    log.push(q.method + ' ' + q.url + ' ' + (q.headers.apikey || '-')); if (q.method === 'OPTIONS') return send(200, '');
    setTimeout(() => {
      if (S.code !== 200) return send(S.code, '<html>busy</html>', 'text/html');
      if (q.url === '/rest/v1/rpc/app_now' && q.method === 'POST') return send(200, JSON.stringify({ now: new Date().toISOString(), maintenance: false, message: null, phone: S.phone, page: S.page, oldest: {} }));
      const m = /^\/storage\/v1\/object\/public\/app\/([a-z0-9.-]+)$/.exec(q.url), f = m && path.join(dir, m[1]); if (f && fs.existsSync(f)) return send(200, fs.readFileSync(f), 'application/octet-stream');
      send(404, '{}');
    }, S.slow);
  });
}).listen(+port, '127.0.0.1', () => console.log('server on ' + port));
