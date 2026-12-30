// Helpers for the "nothing gets lost" tests (part A of 3.2.2): a gate around the mock database, and the last saved file.
//   const {startGate,lastFile}=require('./s_lib.js'); const h=await startGate({phone:true});
//   h.slow(ms)            every database call takes ms longer (0 = off)
//   h.slowly(re,ms)       only the calls whose path matches re take ms longer (null = off)
//   h.down(true|false)    the server cannot be reached, while the phone still says it is connected
//   h.refuse(re,msg)      the server refuses writes whose path matches re (null = off); msg default: no permission
//                         h.gate({refuse:{re,msg,ks:['set','update']}}) refuses only these kinds: a full storage still deletes
//   h.refuseRead(re,msg)  the same for reads
//   h.calls(re,kinds)     the calls made since h.clearCalls(): [{k:'get|list|set|update|add|delete',p:path,t:ms}]
//   startGate({server:true})  one server for several devices: the records live in here (h.M, a Map), not in the storage of the browser. h.device2(hash,user) opens the app on a second device:
//                         a browser of its own, with its own waiting list and its own copies. h.tab2() is a second tab on the SAME device
// The settings live in sessionStorage, so they hold over a reload of the page. For "no signal at all" use h.ctx.setOffline(true).
const lib=require('./mr_lib.js'); const {start,SP}=lib;
const DENIED='PERMISSION_DENIED: Missing or insufficient permissions.';
const GATE=`(()=>{ if(!window.claude||window.__gate) return; const use=window.claude.use.bind(window.claude); window.__calls=[];
 const G=window.__gate=()=>{ try{ return JSON.parse(sessionStorage.getItem('__gate')||'{}'); }catch(e){ return {}; } };
 const pass=async(k,p,write)=>{ const g=G(); window.__calls.push({k,p,t:Math.round(performance.now())}); const ms=(g.slow||0)+(g.slowRe&&new RegExp(g.slowRe.re).test(p)?g.slowRe.ms:0); if(ms) await new Promise(r=>setTimeout(r,ms));
  const n=G(); if(n.down||!navigator.onLine) throw new TypeError('Failed to fetch'); const r=write?n.refuse:n.refuseRead; if(r&&(!r.ks||r.ks.includes(k))&&new RegExp(r.re).test(p)) throw new Error(r.msg); };
 const D=(d,p)=>({get:async()=>{await pass('get',p);return d.get();},set:async x=>{await pass('set',p,1);return d.set(x);},update:async x=>{await pass('update',p,1);return d.update(x);},delete:async()=>{await pass('delete',p,1);return d.delete();}});
 const C=(c,p)=>{ const part=(f,v)=>({get:async()=>{await pass('query',p);const r=await c.get();return {docs:r.docs.filter(d=>d.data()[f]===v)};}}), q={get:async()=>{await pass('list',p);return c.get();},add:async x=>{await pass('add',p,1);return c.add(x);},doc:id=>D(c.doc(id),p+'/'+id),orderBy:()=>q,limit:()=>q,where:(f,op,v)=>part(f,v)}; return q; };
 window.claude.use=async(n,...a)=>{ const v=await use(n,...a); return n==='db'?{collection:p=>C(v.collection(p),p),doc:p=>D(v.doc(p),p)}:v; }; })();`;
const SERVER=()=>{ if(!window.claude) return; const u=window.claude.use.bind(window.claude), go=async(op,p,d)=>JSON.parse(await window.__srv(op,p,d===undefined?'':JSON.stringify(d))), snap=(id,v)=>({id,exists:v!=null,data:()=>JSON.parse(JSON.stringify(v||{}))});
 const D=p=>({get:async()=>snap(p.split('/').pop(),(await go('get',p)).v),set:async x=>{await go('set',p,x);},update:async x=>{await go('update',p,x);},delete:async()=>{await go('delete',p);}});
 const C=p=>{ const q={get:async()=>({docs:(await go('list',p)).map(([id,v])=>snap(id,v))}),add:async x=>({id:(await go('add',p,x)).id}),doc:id=>D(p+'/'+id),orderBy:()=>q,limit:()=>q,where:()=>q}; return q; }; window.claude.use=async(n,...a)=>n==='db'?{collection:C,doc:D}:u(n,...a); };
const serve=M=>{ let n=0; const copy=x=>JSON.parse(JSON.stringify(x)); return (src,op,p,d)=>{ const v=d?JSON.parse(d):null; if(op==='get') return JSON.stringify({v:M.has(p)?M.get(p):null}); if(op==='set') M.set(p,v); else if(op==='update'){ if(!M.has(p)) throw new Error('NOT_FOUND: no document to update: '+p); M.set(p,Object.assign(copy(M.get(p)),v)); } else if(op==='delete') M.delete(p);
  else if(op==='add'){ const id='sv'+(1e6+ ++n); M.set(p+'/'+id,v); return JSON.stringify({id}); } else if(op==='list'){ const k=p.split('/').length+1; return JSON.stringify([...M].filter(([q])=>q.startsWith(p+'/')&&q.split('/').length===k).map(([q,x])=>[q.split('/').pop(),x])); } return '{}'; }; };
async function startGate(o){ const h=await start(o); const two=!!(o&&o.server);
  if(two){ const M=h.M=new Map(), srv=serve(M); await h.ctx.exposeBinding('__srv',srv); await h.p.addInitScript(SERVER); const r0=h.restore; h.restore=async(...a)=>{ await r0(...a); const d=JSON.parse(await h.p.evaluate(()=>localStorage.getItem('__db'))); M.clear(); for(const k in d) M.set(k,d[k]); };
    h.store=async()=>{ const d={}; for(const [k,v] of M){ if(/\/log\/[^/]+$/.test(k)&&v.day===true){ for(const f in v) if(f[0]==='e'&&v[f].at) d[k+'~'+f]=v[f]; } else d[k]=JSON.parse(JSON.stringify(v)); } return d; };
    h.device2=async(hash,user)=>{ const ctx=await h.b.newContext({reducedMotion:'reduce',viewport:{width:1300,height:900}}); await ctx.exposeBinding('__srv',srv); await ctx.route(/^https?:\/\/127\.0\.0\.1(:\d+)?\/_blob\//,r=>r.fulfill({contentType:'image/gif',body:Buffer.from('R0lGODlhAQABAAAAACw=','base64')}).catch(()=>{})); const p=await ctx.newPage(); p.on('pageerror',e=>{ if(!/Access is denied/.test(e.message)) h.errs.push('device 2: '+e.message); });
      await p.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>{ if(!require('./libs.js').lib(r)) r.abort(); }); const ls=h.p.isClosed()?Object.assign({},h.ls2):await h.p.evaluate(()=>({bios_theme:'light',babyVerSeen:'99',bios_lang:localStorage.getItem('bios_lang')||'en',__uid:localStorage.getItem('__uid')||'u_owner'})); h.ls2=Object.assign({},ls); if(user) ls.__uid=user; await p.addInitScript(ls=>{ try{ for(const k in ls) if(!localStorage.getItem(k)) localStorage.setItem(k,ls[k]); }catch(e){} },ls); for(const f of [h.mock||lib.mock,SERVER,GATE]) await p.addInitScript(f); await p.goto((o.url||lib.URL)+(hash||'')); return p; }; }
  await h.p.addInitScript(GATE);
  const set=(p,x)=>p.evaluate(x=>{ const g=JSON.parse(sessionStorage.getItem('__gate')||'{}'); sessionStorage.setItem('__gate',JSON.stringify(Object.assign(g,x))); },x);
  h.gate=(x,page)=>set(page||h.p,x); h.slow=(ms,page)=>set(page||h.p,{slow:ms||0}); h.down=(on,page)=>set(page||h.p,{down:!!on}); h.slowly=(re,ms,page)=>set(page||h.p,{slowRe:re?{re:re.source||re,ms}:null});
  h.refuse=(re,msg,page)=>set(page||h.p,{refuse:re?{re:re.source||re,msg:msg||DENIED}:null}); h.refuseRead=(re,msg,page)=>set(page||h.p,{refuseRead:re?{re:re.source||re,msg:msg||DENIED}:null});
  h.calls=(re,kinds,page)=>(page||h.p).evaluate(([re,ks])=>window.__calls.filter(c=>(!re||new RegExp(re).test(c.p))&&(!ks||ks.includes(c.k))),[re?(re.source||re):'',kinds||null]);
  h.clearCalls=page=>(page||h.p).evaluate(()=>{ window.__calls.length=0; });
  // a second tab of the same person on the same phone (same storage)
  h.tab2=async hash=>{ const own=!h.p.isClosed(), [p]=own?await Promise.all([h.ctx.waitForEvent('page'),h.p.evaluate(()=>{ window.open('about:blank'); })]):[await h.ctx.newPage()];   // opened by the first tab: both live in one process and see each other's saves at once, like two devices that ask one server
    p.on('pageerror',e=>{ if(!/Access is denied/.test(e.message)) h.errs.push('tab 2: '+e.message); });
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>{ if(!require('./libs.js').lib(r)) r.abort(); }); await p.addInitScript(h.mock||require('./mr_lib.js').mock); await p.addInitScript(GATE); await p.goto((o&&o.url||lib.URL)+(hash||'')); return p; };
  return h; }
// the newest file the app saved: {filename,type,text} and, for Excel, wb + rows(sheet)
async function lastFile(h,re){ const L=(await h.downloads()).filter(d=>!re||re.test(d.filename)); const d=L[L.length-1]; if(!d) return null; const buf=Buffer.from(d.b64,'base64'); const f={filename:d.filename,type:d.type,buf};
  if(/\.xlsx?$/i.test(d.filename)){ const X=require(SP+'/xlsx.full.min.js'); f.wb=X.read(buf,{type:'buffer'}); f.rows=n=>X.utils.sheet_to_json(f.wb.Sheets[n||f.wb.SheetNames[0]],{header:1,raw:true,defval:null}); } else f.text=buf.toString('utf8'); return f; }
module.exports=Object.assign({},lib,{startGate,lastFile,DENIED});
