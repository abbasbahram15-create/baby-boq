// The front of Supabase on this computer: one address for the sign-in service, the data API and the file store. Behind it stand the real
// sign-in service and the real PostgREST; only this door and the file store are made after the real ones.
// Switches (all may be changed while a page runs), see README.md:
//   down      true = no line at all; "text" = no line for addresses that hold the text
//   slow      300 = every answer comes this many ms later; {on:"text", ms:300} = only addresses that hold the text
//   answer    {on:"text", status:503, body:{…}, write:true, times:1} = this answer instead of the real one
//   lost      {on:"text", times:1} = the request is done, but its answer never arrives (true = every one)
//   readonly  true = the database takes no writing (set through stack.js, which switches the real database)
//   skew      the server's clock is this many ms ahead of the clock of this computer, as seen from outside
//   log       the requests so far: "POST /rest/v1/rpc/doc_save"
const http=require('http'), https=require('https'), fs=require('fs'), path=require('path'), crypto=require('crypto');

const CORS={'access-control-allow-origin':'*','access-control-expose-headers':'Content-Encoding, Content-Location, Content-Range, Content-Type, Date, Location, Server, Transfer-Encoding, Range-Unit, X-Supabase-Api-Version, X-Total-Count, Link'};
const ASK={'access-control-allow-headers':'apikey, authorization, content-type, x-client-info, x-supabase-api-version, accept-profile, content-profile, x-retry-count, prefer, range, x-upsert, cache-control','access-control-allow-methods':'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS','access-control-max-age':'3600'};
const HOP=/^(connection|keep-alive|transfer-encoding|upgrade|host|content-length)$/i;

module.exports=function door(o){   // {auth, rest: ports, key, secret, pool, dir, readonly(bool), tls:{key,cert}|null, port, bind}
  const D={down:false,slow:0,answer:null,lost:null,skew:0,log:[]}; let ro=false; const socks=new Set(), back=new http.Agent({keepAlive:true});
  Object.defineProperty(D,'readonly',{enumerable:true,get:()=>ro,set:v=>{ ro=!!v; D.ready=o.readonly(ro); }}); D.ready=Promise.resolve();
  const anon=()=>{ const b=x=>Buffer.from(JSON.stringify(x)).toString('base64url'), h=b({alg:'HS256',typ:'JWT'})+'.'+b({role:'anon',exp:Math.floor(Date.now()/1000)+300}); return h+'.'+crypto.createHmac('sha256',o.secret).update(h).digest('base64url'); };
  const send=(q,r,s,b,h)=>{ if(q.lost) return q.socket.destroy(); const t=Buffer.isBuffer(b)?b:Buffer.from(b===undefined?'':typeof b==='string'?b:JSON.stringify(b)); r.writeHead(s,Object.assign({'content-type':'application/json; charset=utf-8'},CORS,h,s===204||s===304?null:{'content-length':t.length})); r.end(q.method==='HEAD'?undefined:t); };

  // the server's clock as somebody outside sees it: times in answers go forward by skew, times in questions back
  const move=(t,ms)=>{ const x=Date.parse(t); return isNaN(x)?t:new Date(x+ms).toISOString(); };
  const outward=(P,b)=>{ if(!D.skew||!/json/.test(b.type||'')) return b.data; let t=b.data.toString();
    if(P.startsWith('/rest/')) t=t.replace(/("now" ?: ?")([^"]+)"/g,(m,a,x)=>a+move(x,D.skew)+'"'); else if(P.startsWith('/auth/')) t=t.replace(/("expires_at" ?: ?)(\d+)/g,(m,a,x)=>a+(+x+Math.round(D.skew/1000))); return Buffer.from(t); };
  const inward=(P,b)=>{ if(!D.skew||!P.startsWith('/rest/')||!b.length) return b; return Buffer.from(b.toString().replace(/("(?:p_at|since)" ?: ?")([^"]+)"/g,(m,a,x)=>a+move(x,-D.skew)+'"')); };

  function pass(q,r,port,to,body,P){ const h={}; for(const k in q.headers) if(!HOP.test(k)) h[k]=q.headers[k]; delete h['accept-encoding']; delete h.origin; h['content-length']=body.length;   // without Origin: the services add no CORS lines of their own
    if(port===o.rest){ const t=(h.authorization||'').replace(/^Bearer /i,''); if(!t||t===o.key) h.authorization='Bearer '+anon(); }
    const f=http.request({host:'127.0.0.1',port,path:to,method:q.method,headers:h,agent:back},a=>{ const L=[]; a.on('data',d=>L.push(d)); a.on('error',()=>q.socket.destroy()); a.on('end',()=>{ const out={}; for(const k in a.headers) if(!HOP.test(k)&&!/^access-control-|^vary$/i.test(k)) out[k]=a.headers[k];
        const b=outward(P,{type:a.headers['content-type'],data:Buffer.concat(L)}); if(D.skew) out.date=new Date(Date.now()+D.skew).toUTCString(); if(a.statusCode===204) return send(q,r,204,'',out); send(q,r,a.statusCode,b,out); }); });
    f.on('error',e=>{ if(!r.headersSent) send(q,r,502,{message:'An invalid response was received from the upstream server',error:e.code}); }); f.end(body); }

  // ---------- the file store ----------
  const no=(q,r,status,code,error,message)=>send(q,r,status,{statusCode:String(code),error,message});
  const who=q=>{ const t=(q.headers.authorization||'').replace(/^Bearer /i,''); if(!t||t===o.key) return {role:'anon'}; const p=t.split('.'); if(p.length!==3||crypto.createHmac('sha256',o.secret).update(p[0]+'.'+p[1]).digest('base64url')!==p[2]) return null; const c=JSON.parse(Buffer.from(p[1],'base64url')); return c.exp*1000<Date.now()?null:c; };
  async function as(c,f){ const k=await o.pool.connect(); try{ await k.query(ro?'begin read only':'begin'); await k.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(c)]); await k.query('set local role '+(c.role==='authenticated'?'authenticated':'anon')); const x=await f(k); await k.query('commit'); return x; }catch(e){ await k.query('rollback'); throw e; } finally{ k.release(); } }
  const place=(b,n)=>path.join(o.dir,b,Buffer.from(n).toString('base64url')); D.fileOf=place;
  function form(type,body){ const m=/boundary="?([^";]+)"?/.exec(type), sep=Buffer.from('--'+m[1]); let i=body.indexOf(sep), best=null, cache=null;   // supabase-js sends a Blob as a form: cacheControl, then the file without a name
    while(i>=0){ const j=body.indexOf(sep,i+sep.length); if(j<0) break; const p=body.subarray(i+sep.length+2,j-2), k=p.indexOf('\r\n\r\n'), h=p.subarray(0,k).toString(), d=p.subarray(k+4); if(/filename=/i.test(h)) best={data:d,type:(/content-type: *([^\r\n]+)/i.exec(h)||[])[1]||'application/octet-stream'}; else if(/name="?cacheControl/i.test(h)) cache=d.toString(); i=j; }
    return best&&{...best,cache}; }
  async function files(q,r,P,body){ const c=who(q); let p=decodeURIComponent(P.slice('/storage/v1'.length)), m;
    const give=async(b,n,pub)=>{ const x=pub?(await o.pool.query('select o.* from storage.objects o join storage.buckets b on b.id=o.bucket_id where b.id=$1 and b.public and o.name=$2',[b,n])).rows[0]:await as(c,async k=>(await k.query('select * from storage.objects where bucket_id=$1 and name=$2',[b,n])).rows[0]);
      if(!x||!fs.existsSync(place(b,n))) return no(q,r,400,404,'not_found','Object not found'); const d=fs.readFileSync(place(b,n)), h={'content-type':x.metadata&&x.metadata.mimetype||'application/octet-stream','cache-control':x.metadata&&x.metadata.cacheControl||'no-cache',etag:'"'+crypto.createHash('md5').update(d).digest('hex')+'"','accept-ranges':'bytes'};
      const g=/^bytes=(\d+)-(\d*)$/.exec(q.headers.range||''); if(g){ const a=+g[1], e=Math.min(g[2]?+g[2]:d.length-1,d.length-1); if(a>e) return send(q,r,416,''); return send(q,r,206,d.subarray(a,e+1),{...h,'content-range':`bytes ${a}-${e}/${d.length}`}); } return send(q,r,200,d,h); };
    if((m=/^\/object\/public\/([^/]+)\/(.+)$/.exec(p))&&/GET|HEAD/.test(q.method)) return give(m[1],m[2],true);
    if(!c) return no(q,r,400,403,'Unauthorized','jwt expired');
    if((m=/^\/object\/list\/([^/]+)$/.exec(p))&&q.method==='POST'){ const b=JSON.parse(body||'{}'), pre=b.prefix?b.prefix.replace(/\/?$/,'/'):''; const L=await as(c,async k=>(await k.query('select id,name,created_at,updated_at,metadata from storage.objects where bucket_id=$1 and starts_with(name,$2) order by name limit $3 offset $4',[m[1],pre,b.limit||100,b.offset||0])).rows); return send(q,r,200,L.map(x=>({...x,name:x.name.slice(pre.length)}))); }
    if((m=/^\/object\/([^/]+)$/.exec(p))&&q.method==='DELETE'){ const b=JSON.parse(body||'{}'); const L=await as(c,async k=>(await k.query('delete from storage.objects where bucket_id=$1 and name=any($2) returning *',[m[1],b.prefixes||[]])).rows); for(const x of L) fs.rmSync(place(m[1],x.name),{force:true}); return send(q,r,200,L); }
    if((m=/^\/object\/(?:authenticated\/)?([^/]+)\/(.+)$/.exec(p))&&/GET|HEAD/.test(q.method)) return give(m[1],m[2],false);
    if((m=/^\/object\/([^/]+)\/(.+)$/.exec(p))&&/POST|PUT/.test(q.method)){ const [,b,n]=m, bu=(await o.pool.query('select * from storage.buckets where id=$1',[b])).rows[0]; if(!bu) return no(q,r,400,404,'Bucket not found','Bucket not found');
      const type=q.headers['content-type']||'application/octet-stream', f=/^multipart\/form-data/.test(type)?form(type,body):{data:body,type,cache:(/max-age=(\d+)/.exec(q.headers['cache-control']||'')||[])[1]}; if(!f) return no(q,r,400,400,'invalid_request','no file');
      if(bu.file_size_limit&&f.data.length>+bu.file_size_limit) return no(q,r,400,413,'Payload too large','The object exceeded the maximum allowed size'); const mime=f.type.split(';')[0].trim(); if(bu.allowed_mime_types&&!bu.allowed_mime_types.includes(mime)) return no(q,r,400,415,'invalid_mime_type','mime type '+mime+' is not supported');
      const meta=JSON.stringify({size:f.data.length,mimetype:mime,cacheControl:f.cache?'max-age='+f.cache:'no-cache',eTag:'"'+crypto.createHash('md5').update(f.data).digest('hex')+'"'}), up=q.method==='PUT'||q.headers['x-upsert']==='true';
      try{ const id=await as(c,async k=>{ const a=[b,n,c.sub||null,meta], x=q.method==='PUT'?await k.query('update storage.objects set owner_id=$3,metadata=$4,updated_at=now() where bucket_id=$1 and name=$2 returning id',a):await k.query('insert into storage.objects(bucket_id,name,owner_id,metadata) values($1,$2,$3,$4)'+(up?' on conflict (bucket_id,name) do update set owner_id=excluded.owner_id,metadata=excluded.metadata,updated_at=now()':'')+' returning id',a); return x.rows[0]&&x.rows[0].id; });
        if(!id) return no(q,r,400,404,'not_found','Object not found'); fs.mkdirSync(path.join(o.dir,b),{recursive:true}); fs.writeFileSync(place(b,n),f.data); return send(q,r,200,{Key:b+'/'+n,Id:id});
      }catch(e){ if(e.code==='23505') return no(q,r,400,409,'Duplicate','The resource already exists'); throw e; } }
    return no(q,r,404,404,'not_found','Route '+q.method+':'+p+' not found'); }

  const wait=ms=>new Promise(z=>setTimeout(z,ms));
  const has=(on,q)=>on===true||on&&q.url.includes(on);
  function hear(q,r){ const L=[]; q.on('error',()=>{}); q.on('data',d=>L.push(d)); q.on('end',async()=>{ try{ const P=q.url.split('?')[0]; let body=Buffer.concat(L);
      if(q.method==='OPTIONS'){ if(has(D.down,q)) return q.socket.destroy(); r.writeHead(200,Object.assign({},CORS,ASK,{'content-length':0})); return r.end(); }
      D.log.push(q.method+' '+q.url.slice(0,300)); const ms=typeof D.slow==='number'?D.slow:D.slow&&has(D.slow.on||true,q)?D.slow.ms:0; if(ms) await wait(ms); if(has(D.down,q)) return q.socket.destroy();
      const a=D.answer; if(a&&has(a.on||true,q)&&(!a.write||!/GET|HEAD/.test(q.method))){ if(a.times&&!--a.times) D.answer=null; return send(q,r,a.status,a.body===undefined?{message:'answer of the test'}:a.body); }
      const pub=P.startsWith('/storage/v1/object/public/'); if(!pub&&!/^\/auth\/v1\/(health|\.well-known)/.test(P)){ const k=q.headers.apikey||new URL(q.url,'http://x').searchParams.get('apikey'); if(!k) return send(q,r,401,{message:'No API key found in request',hint:'No `apikey` request header or url param was found.'}); if(k!==o.key) return send(q,r,401,{message:'Invalid API key',hint:'Double check your Supabase `anon` or `service_role` API key.'}); }
      const l=D.lost; if(l&&has(l===true?true:typeof l==='string'?l:l.on||true,q)){ if(l.times&&!--l.times) D.lost=null; q.lost=true; }
      await D.ready; body=inward(P,body);
      if(P.startsWith('/auth/v1/')) return pass(q,r,o.auth,q.url.slice('/auth/v1'.length),body,P); if(P.startsWith('/rest/v1/')) return pass(q,r,o.rest,q.url.slice('/rest/v1'.length),body,P); if(P.startsWith('/storage/v1/')) return await files(q,r,P,body);
      send(q,r,404,{error:'requested path is invalid'}); }catch(e){ if(r.headersSent) return q.socket.destroy(); if(e.code==='42501') return no(q,r,400,403,'Unauthorized',e.message); if(e.code==='25006') return no(q,r,500,500,'DatabaseError',e.message); no(q,r,500,500,'Internal',e.message); } }); }

  const servers=[]; const open=(s,port,bind)=>new Promise((y,n)=>{ s.on('connection',k=>{ socks.add(k); k.on('close',()=>socks.delete(k)); }); s.on('tlsClientError',()=>{}); s.once('error',n); s.listen(port,bind,()=>{ servers.push(s); y(s.address().port); }); });
  return {D, open:async()=>{ if(o.tls) await open(https.createServer(o.tls,hear),o.port,o.bind); await open(http.createServer(hear),o.inner,o.tls?'127.0.0.1':o.bind); },
    close:()=>{ back.destroy(); for(const k of socks) k.destroy(); return Promise.all(servers.map(s=>new Promise(y=>s.close(y)))); }};
};
