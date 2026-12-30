/* ============================================================
   B.A.B.Y BOQ, online edition — what this device keeps, so that the app opens without internet (design 6.4 "Start without internet")
   · a store of the page itself (IndexedDB); keys begin with the number of the account, so the next person never sees the store of the one before
   · it holds what the server said and what the server took. What still waits to be sent stands in the waiting list (oq_core.js) and is laid over it by whoever reads (features13.js)
   · the lists of one project are written together or not at all: a page closed in the middle leaves the older state, never a mixture
   · without a store, or when it fails, the page works as before, online only, and claims nothing (ok, whole)
   Records:  <account>|l|<list>          the list as the server sent it, {at, a:[{id,data}]}
             <account>|o|<list>|<id>     what happened to one record since: {n: place among the new ones} and d = the record, g = gone, p = changes to lay over the one in the list
             <account>|r|<project>       this project is here as a whole: {at, d: its record, lists: what opening it reads, born: made on this device, a list that is not here is empty}
             <account>|s|                the last answer of my_state  ·  <account>|n|<name>  notes of the page (steps of Undo)
   Nothing here touches the page: the store, the clock and the messages come in through env (tests/web_dev.test.js)
   ============================================================ */
const DEV_DAY=864e5, DEV_DAYS=14, DEV_FORM=1;   // DEV_FORM: the form of these records. A page with a higher one starts with an empty store; one with a lower one leaves it alone
/* May the app still be opened without internet? k = {last: the server's time at the last look, spent, sure, n}, t = that time now, work = something unsent is here.
   spent: the time since the last answer, added up from start to start. A clock that was set back counts as one day each time, and every start counts as ten minutes at least, so it never stays open for ever.
   sure: the same, but no step counts for more than a day. A clock that runs ahead does not lock him out while his work is here; without work only the internet helps */
function devDays(k,t,work){ const step=t-(+k.last||0), back=step<-3e5, n=(+k.n||0)+1, add=back?DEV_DAY:Math.max(0,step), spent=(+k.spent||0)+add, sure=(+k.sure||0)+Math.min(add,DEV_DAY), max=DEV_DAYS*DEV_DAY;
  return Object.assign({},k,{last:back?t:Math.max(t,+k.last||0),spent,sure,n,open:n*6e5<=max&&(spent<=max||!!work&&sure<=max)}); }

function devMake(env){
  const S=env.storage, FORM=env.form||DEV_FORM, QUIET=env.quiet||300, LIMIT=env.wait||4000, END="\uffff", sleep=ms=>new Promise(r=>setTimeout(r,ms)), obj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
  let me=null, db=null, bad=false, said=false, q=Promise.resolve(), pend=[], pendOn=false, seq=0, last=0, losses=0;
  const R=new Map(), HELD=new Set(), N=new Map(), G=new Map(), W=new Set(); let ST=null;   // of the store, in memory: the whole projects, the lists, the notes, the readings under way, the readings that wait to be written, the answer of the account
  const D={onEmpty:null};
  // ---------- names ----------
  const isDoc=p=>p.split("/").length%2===0, cut=p=>{ const i=p.lastIndexOf("/"); return [p.slice(0,i),p.slice(i+1)]; }, mine=p=>!!me&&(p==="u/"+me||p.indexOf("u/"+me+"/")===0), rootOf=p=>{ const m=/^u\/[^/]+\/p\/[^/]+/.exec(p); return m?m[0]:""; };
  const K=(k,p)=>me+"|"+k+"|"+(p||""), KO=p=>{ const [c,id]=cut(p); return K("o",c)+"|"+id; }, under=k=>env.range(k,k+END), get=(k,f)=>{ try{ return S.getItem(k); }catch(e){ return null; } }, del=k=>{ try{ S.removeItem(k); }catch(e){} };
  const names=p=>{ const out=[]; try{ for(let i=0;i<S.length;i++){ const n=S.key(i); if(n&&n.indexOf(p)===0) out.push(n); } }catch(e){} return out.sort(); };
  // ---------- the store ----------
  function openDb(){ return new Promise((res,rej)=>{ let q0, over=false; const end=(f,v)=>{ if(!over){ over=true; f(v); } }; setTimeout(()=>end(rej,new Error("no answer")),LIMIT);
    try{ const f=env.idb(); if(!f) throw new Error("no store"); q0=f.open("babyDev",FORM); }catch(e){ return end(rej,e); }
    q0.onupgradeneeded=()=>{ const b=q0.result; if(b.objectStoreNames.contains("k")) b.deleteObjectStore("k"); b.createObjectStore("k"); };
    q0.onerror=()=>end(rej,q0.error||new Error("refused")); q0.onsuccess=()=>{ const b=q0.result; if(over) return b.close(); b.onclose=()=>{ if(db===b) lost(); }; b.onversionchange=()=>{ b.close(); if(db===b) lost(); }; end(res,b); }; }); }
  // one transaction. f gets the store with answers as promises; whatever goes wrong in it, nothing of it is written
  function tx(mode,f){ return new Promise((res,rej)=>{ let t, out; try{ t=db.transaction("k",mode); }catch(e){ return rej(e); } const o=t.objectStore("k"), P=q=>new Promise((y,n)=>{ q.onsuccess=()=>y(q.result); q.onerror=()=>n(q.error); });
    t.oncomplete=()=>res(out); t.onabort=()=>rej(t.error||Object.assign(new Error("stopped"),{name:"AbortError"}));
    f({get:k=>P(o.get(k)),all:r=>P(o.getAll(r)),keys:r=>P(o.getAllKeys(r)),put:(k,v)=>{ o.put(v,k); },del:k=>{ o.delete(k); }}).then(v=>{ out=v; },e=>{ rej(e); try{ t.abort(); }catch(x){} }); }); }
  const forget=()=>{ R.clear(); HELD.clear(); G.forEach(g=>clearTimeout(g.t)); G.clear(); W.clear(); };
  // the system took the store away while the page is open: nothing is claimed any more; the next writing opens an empty one
  function lost(){ db=null; forget(); if(++losses>3) return fail(new Error("lost")); if(me&&D.onEmpty) D.onEmpty(); }
  // it cannot be written (full, refused): what is in it misses changes from now on, so it is not used again, also not by the next start
  function fail(e){ if(bad) return; const u=me, b=db; bad=true; forget(); pend=[]; if(u){ names("babyD_"+u+"|").forEach(del); try{ S.setItem("babyDx_"+u,"1"); }catch(x){} if(b) try{ b.transaction("k","readwrite").objectStore("k").delete(under(u+"|")); }catch(x){} } if(!said){ said=true; if(env.onBad) env.onBad(e); } }
  async function ready(){ if(db) return; db=await openDb(); if(ST) await tx("readwrite",async s=>{ s.put(K("s"),ST); N.forEach((v,k)=>s.put(K("n",k),v)); }); }
  // everything goes one after the other, in the order it happened
  function job(f){ const u=me, run=async()=>{ if(bad||!me||me!==u) return null; for(let i=0;;i++) try{ await ready(); return await f(); }catch(e){ if(bad||!me) return null; if(!db&&i<1) return null; if(e&&e.name==="InvalidStateError"&&db){ lost(); return null; } fail(e); return null; } }; return q=q.then(run,run); }
  D.ok=()=>!!me&&!!db&&!bad; D.failed=()=>bad;
  // -> true: there is a store, and what it holds of this account is known
  D.open=async function(u){ me=u; forget(); N.clear(); ST=null; if(bad) return false;
    q=q.then(async()=>{ try{ if(!db) db=await openDb(); const stale=get("babyDx_"+u)!=null; if(stale){ await tx("readwrite",async s=>s.del(under(u+"|"))); del("babyDx_"+u); names("babyD_"+u+"|").forEach(del); }
        await tx("readonly",async s=>{ const pre=u+"|", keys=await s.keys(under(pre)); keys.forEach(k=>{ if(/^[lo]\|/.test(k.slice(pre.length))) HELD.add(k); });
          const own=async(k,f)=>{ const L=keys.filter(x=>x.indexOf(pre+k+"|")===0); if(!L.length) return; const V=await s.all(under(pre+k+"|")); L.forEach((x,i)=>f(x.slice(pre.length+2),V[i])); };
          await own("r",(p,v)=>{ if(obj(v)&&obj(v.d)&&Array.isArray(v.lists)&&v.at>0) R.set(p,v); }); await own("n",(p,v)=>{ if(!N.has(p)) N.set(p,v); }); await own("s",(p,v)=>{ if(!ST&&obj(v)&&obj(v.r)&&typeof v.word==="string") ST=v; }); }); }catch(e){ if(me===u) fail(e); } });
    await q; if(bad||me!==u) return false;
    names("babyD_"+u+"|").forEach(n=>{ try{ const o=JSON.parse(get(n)); if(o&&o.path&&o.op) return void pend.push([n,o]); }catch(e){} del(n); }); if(pend.length) write(); await q; return D.ok(); };
  // ---------- reading ----------
  const listOk=v=>obj(v)&&Array.isArray(v.a)&&v.a.every(x=>obj(x)&&typeof x.id==="string"&&obj(x.data)), overOk=v=>obj(v)&&(v.g||obj(v.d)||Array.isArray(v.p)), alone=v=>!!v.p&&!!v.p[0]&&(v.p[0].op==="set"||!!v.p[0].data&&v.p[0].data.day===true), lay=(v,d)=>v.g?null:v.d?v.d:v.p.reduce((x,o)=>env.over(o,x),d);
  async function listAt(s,p){ const v=await s.get(K("l",p)), r=rootOf(p), born=!!r&&p!==r&&R.has(r)&&R.get(r).born; if(v===undefined?!born:!listOk(v)) return null;
    const pre=K("o",p)+"|", ks=(await s.keys(under(pre))), vs=ks.length?await s.all(under(pre)):[], a=v?v.a.map(x=>({id:x.id,data:x.data})):[], at=new Map(a.map((x,i)=>[x.id,i])), more=[]; if(!vs.every(overOk)) return null;
    ks.forEach((k,i)=>{ const id=k.slice(pre.length), n=at.get(id), x=vs[i]; if(n!==undefined) a[n].data=lay(x,a[n].data); else if(x.d||alone(x)) more.push({id,data:lay(x,null),n:x.n||0}); });
    return a.filter(x=>x.data!=null).concat(more.sort((x,y)=>x.n-y.n).map(x=>({id:x.id,data:x.data}))); }
  // a list: [{id,data}], a record: {exists,data}, null = this device does not know
  D.get=async function(p){ if(!me||bad||!mine(p)) return null; let out=null;
    await job(async()=>{ out=await tx("readonly",async s=>{ if(!isDoc(p)) return listAt(s,p); const r=rootOf(p)===p?await s.get(K("r",p)):null; if(r&&obj(r.d)) return {exists:true,data:r.d};
      const o=await s.get(KO(p)), [c,id]=cut(p); if(overOk(o)&&!o.p) return o.g?{exists:false,data:null}:{exists:true,data:o.d}; const L=await listAt(s,c), x=L&&L.find(x=>x.id===id); return L?x?{exists:true,data:x.data}:{exists:false,data:null}:overOk(o)&&alone(o)?{exists:true,data:lay(o,null)}:null; }); }); return out==null?null:out; };
  // may this project be opened from here? at = when this device last had it from the server
  D.whole=p=>{ const r=!bad&&me&&R.get(p); return r?{at:r.at}:null; };
  D.held=p=>!bad&&!!me&&HELD.has(isDoc(p)?KO(p):K("l",p));
  // ---------- writing ----------
  const newN=()=>last=Math.max(last+1,Date.now());
  // what the server took, laid over what is here. A change of a record that is not known here is kept as a change: it counts once its list is there
  async function lay1(s,ops){ const by=new Map(), roots=new Map(); ops.forEach(o=>{ if(!by.has(o.path)) by.set(o.path,[]); by.get(o.path).push(o); });
    const plain=o=>({op:o.op,path:o.path,data:o.data,lines:o.lines,fill:o.fill,saw:o.saw});
    for(const [p,L] of by){ const root=rootOf(p);
      if(root===p){ let r=await s.get(K("r",p)); r=obj(r)&&obj(r.d)?r:null; for(const o of L){ if(o.op==="delete"){ r=null; wipe(s,p); roots.set(p,null); } else if(r) r=Object.assign({},r,{at:env.now(),d:env.over(o,r.d)}); else if(o.op==="set"&&o.add) r={at:env.now(),d:o.data,lists:[],born:1}; } if(r){ s.put(K("r",p),r); roots.set(p,r); } }
      let v=await s.get(KO(p)); if(!overOk(v)) v=null; for(const o of L) v=o.op==="delete"?{g:1}:o.op==="set"&&!(o.lines||o.fill)?{n:v&&v.n||newN(),d:o.data}:o.op==="set"?v&&v.d?{n:v.n,d:env.over(o,v.d)}:{n:v&&v.n||newN(),p:(v&&v.p||[]).concat(plain(o))}:v&&v.g?v:v&&v.d?{n:v.n,d:env.over(o,v.d)}:{n:v&&v.n,p:(v&&v.p||[]).concat(plain(o))}; s.put(KO(p),v); }
    return roots; }
  const wipe=(s,root)=>{ s.del(K("r",root)); s.del(under(K("l",root)+"/")); s.del(under(K("o",root)+"/")); }, unhold=root=>{ R.delete(root); const a=K("l",root)+"/", b=K("o",root)+"/"; HELD.forEach(k=>{ if(k.indexOf(a)===0||k.indexOf(b)===0) HELD.delete(k); }); };
  const said1=roots=>roots.forEach((r,p)=>{ if(r) R.set(p,r); else unhold(p); });
  function write(){ if(pendOn) return; pendOn=true; job(async()=>{ await null; pendOn=false; const L=pend; pend=[]; if(!L.length) return; const roots=await tx("readwrite",s=>lay1(s,L.map(x=>x[1]))); L.forEach(x=>HELD.add(KO(x[1].path))); said1(roots); L.forEach(x=>{ if(x[0]) del(x[0]); }); }).then(()=>{ pendOn=false; if(bad) pend=[]; }); }
  // The server took this change. A note of it stands in the page's small storage at once and goes when it is written here: a page closed in between loses nothing
  D.took=function(o){ if(!mine(o.path)||bad) return; let n="babyD_"+me+"|"+String(env.now()).padStart(14,"0")+"."+String(++seq).padStart(5,"0"); const x={path:o.path,op:o.op,data:o.data==null?null:o.data}; ["lines","fill","saw","add"].forEach(k=>{ if(o[k]!=null) x[k]=o[k]; });
    let t; try{ t=JSON.stringify(x); S.setItem(n,t); }catch(e){ n=""; } const c=JSON.parse(t||JSON.stringify(x)); pend.push([n,c]); const later=g=>{ if(g.v.has(o.path)||g.v.has(cut(o.path)[0])) g.after.push(c); }; G.forEach(later); W.forEach(later); write(); };
  // A project is gone from the server: from here too
  D.drop=function(root){ if(!mine(root)) return; R.delete(root); D.took({path:root,op:"delete",data:null}); };
  /* The lists of a project that are read at the same time belong together: ask(path) says that one is under way and gives back what to call at its end (true = the server answered). They are written once none is under way any more,
     and only when none is missing. The log and the versions stand for themselves */
  const groupOf=p=>{ const r=rootOf(p); return r&&!/^\/(log|versions)(\/|$)/.test(p.slice(r.length))?r:p; };
  function group(p){ const k=groupOf(p); let g=G.get(k); if(!g) G.set(k,g={k,open:0,v:new Map(),after:[],miss:new Set(),mark:null,t:0}); return g; }
  function soon(g,ms){ clearTimeout(g.t); if(!g.open) g.t=setTimeout(commit,ms||(g.miss.size?QUIET*4:QUIET),g); }
  D.ask=function(p){ if(!mine(p)||bad) return ()=>{}; const g=group(p); g.open++; clearTimeout(g.t); let over=false; return ok=>{ if(over) return; over=true; g.open--; if(ok) g.miss.delete(p); else if(!g.v.has(p)) g.miss.add(p); if(G.get(g.k)===g) soon(g); }; };
  // the last answer about a record counts, whether it came alone or in its list: Undo reads every record first, and the lists again when it is done
  D.put=function(p,val){ if(!mine(p)||bad) return; const g=group(p); if(!isDoc(p)) [...g.v.keys()].forEach(k=>{ if(isDoc(k)&&cut(k)[0]===p) g.v.delete(k); }); g.v.set(p,val); g.miss.delete(p); g.after=g.after.filter(o=>o.path!==p&&cut(o.path)[0]!==p); soon(g); };
  // everything that opening this project reads came from the server: lists = these lists and records
  D.mark=function(root,lists){ if(!mine(root)||bad) return; const g=group(root); g.mark=[...new Set(lists)]; soon(g); };
  function commit(g){ clearTimeout(g.t); if(G.get(g.k)!==g||g.open) return; G.delete(g.k); if(g.miss.size||!g.v.size&&!g.mark) return; W.add(g); const go=()=>job(()=>store(g)); if(g.v.size>1&&env.idle) return void(q=q.then(()=>new Promise(r=>env.idle(r))),go()); go(); }
  async function store(g){ W.delete(g); const root=rootOf(g.k)===g.k?g.k:"", list="u/"+me+"/p", now=env.now(), docs=[], lists=[]; g.v.forEach((v,p)=>(isDoc(p)?docs:lists).push([p,v])); const own=root&&g.v.get(root), gone=[], roots=new Map();
    const out=await tx("readwrite",async s=>{ let r=root?await s.get(K("r",root)):null; r=obj(r)&&obj(r.d)?r:null; const held=[];
      // what was saved after these answers goes over them
      const over1=async(held,f)=>{ const L=g.after.filter(f); if(L.length){ (await lay1(s,L)).forEach((r,p)=>roots.set(p,r)); L.forEach(o=>held.push(KO(o.path))); } return held; };
      if(root){ const lay0=own&&own.exists?own.data:null, moved=!!(r&&lay0&&lay0.updatedAt!==r.d.updatedAt), need=(r&&r.lists||[]).filter(p=>p.indexOf(root+"/")===0);
        const alone=async([p,v])=>{ const o=await s.get(KO(p)); s.put(KO(p),v.exists?{n:o&&o.n||newN(),d:v.data}:{g:1}); held.push(KO(p)); };
        // the project has changed since, and not all of its lists were read: its record goes into the list of projects, but not over the older lists of its rooms and items. A record that was read alone is kept
        if(moved&&!need.every(p=>g.v.has(p))){ for(const x of docs) await alone(x); return {held:await over1(held,o=>g.v.has(o.path))}; }
        for(const [p,v] of lists){ s.del(under(K("o",p)+"|")); s.put(K("l",p),{at:now,a:v}); held.push(K("l",p)); }
        for(const x of docs) await alone(x);   // the record of the project stands in the list of projects too
        if(own&&!own.exists){ wipe(s,root); roots.set(root,null); return {held}; }
        const here=p=>p===root||g.v.has(p)||HELD.has(K("l",p))||HELD.has(KO(p)), all=g.mark||(r?r.lists:null), old=r?r.d:(x=>overOk(x)&&x.d||null)(await s.get(KO(root))), d=lay0||old;
        if(all&&d&&all.every(here)){ const x={at:lay0||!r?now:r.at,d,lists:all}; if(r&&r.born&&!g.mark) x.born=1; s.put(K("r",root),x); roots.set(root,x); } }
      else { for(const [p,v] of lists){ s.del(under(K("o",p)+"|")); s.put(K("l",p),{at:now,a:v}); held.push(K("l",p)); if(p===list){ const on=new Set(v.map(x=>x.id).concat(g.after.filter(o=>cut(o.path)[0]===list).map(o=>cut(o.path)[1]))); R.forEach((_,x)=>{ if(!on.has(cut(x)[1])){ wipe(s,x); gone.push(x); } }); } }
        for(const [p,v] of docs){ s.put(KO(p),v.exists?{n:newN(),d:v.data}:{g:1}); held.push(KO(p)); } }
      return {held:await over1(held,()=>true)}; });
    out.held.forEach(k=>HELD.add(k)); gone.forEach(unhold); said1(roots); }
  // ---------- the account and the notes ----------
  D.state=()=>ST;
  // the last answer of the account; without r: it does not hold any more (another password, another sign-in), so nothing opens from here before the next one
  D.keep=function(r,word){ if(!me||bad) return; if(!r){ ST=null; return void job(()=>tx("readwrite",async s=>s.del(K("s")))); } const t=env.now(); ST={r,word,at:t,last:t,spent:0,sure:0,n:0}; const x=ST; job(()=>tx("readwrite",async s=>s.put(K("s"),x))); };
  // a start without an answer of the server: may the app open? (devDays) The look itself is written down
  D.days=function(work){ if(!ST) return false; const x=devDays(ST,env.now(),work), open=x.open; delete x.open; ST=x; job(()=>tx("readwrite",async s=>s.put(K("s"),x))); return open; };
  D.note=function(k,v){ if(v===undefined) return N.has(k)?N.get(k):null; if(!me||bad) return; if(v===null) N.delete(k); else N.set(k,v); job(()=>tx("readwrite",async s=>v===null?s.del(K("n",k)):s.put(K("n",k),v))); };
  // ---------- the end ----------
  // signing out: nothing of this account stays, and an answer that still comes is not written
  D.clear=async function(u){ if(me===u){ me=null; forget(); N.clear(); ST=null; } pend=[]; names("babyD_"+u+"|").forEach(del); del("babyDx_"+u); q=q.then(async()=>{ try{ if(!db) db=await openDb(); await tx("readwrite",async s=>s.del(under(u+"|"))); }catch(e){ try{ S.setItem("babyDx_"+u,"1"); }catch(x){} } }); await Promise.race([q,sleep(LIMIT)]); };
  D.flush=()=>[...G.values()].forEach(g=>{ if(!g.open&&!g.miss.size) commit(g); });
  D.idle=async function(){ for(;;){ const w=q; await w; if([...G.values()].some(g=>!g.open)){ await sleep(QUIET); continue; } if(q===w&&!pend.length) return; } };
  return D; }
/* What waits to be sent stands in the page's small storage at once. But a system that ends the app by force (a phone does it all the time) or a power cut takes the last seconds or minutes of that storage along.
   So every waiting or refused entry, and every note of a box that is still being saved (babyK_, features31.js), is written a second time, into a store that is on the disk within milliseconds, and the start brings back what the small storage has lost.
   babyQg: what was removed last, so that nothing comes back that was sent just before the app was closed. The small storage can lose that too, so a note that was carried out leaves its name in the second store (babyKg|…): a start that still finds the note takes it away. Without this store everything works as before */
function twiceMake(env){
  const S=env.storage, WAITS=/^baby(Q[ex]|K)_/, NOTE=/^babyK_/, KG="babyKg|", LIMIT=env.wait||1500; let db=null, off=false, todo=new Map(), on=false, q=Promise.resolve();
  const sleep=ms=>new Promise(r=>setTimeout(r,ms)), gone=()=>{ try{ return JSON.parse(S.getItem("babyQg")||"[]"); }catch(e){ return []; } };
  function openDb(){ return new Promise((res,rej)=>{ setTimeout(()=>rej(new Error("no answer")),LIMIT*2); const o=env.idb().open("babyWait",1); o.onupgradeneeded=()=>o.result.createObjectStore("k"); o.onerror=()=>rej(o.error); o.onsuccess=()=>{ const b=o.result; b.onclose=()=>{ if(db===b) db=null; }; b.onversionchange=()=>{ b.close(); db=null; }; res(b); }; }); }
  function tx(mode,f){ return new Promise((res,rej)=>{ const t=db.transaction("k",mode,{durability:"strict"}); let out=null; t.oncomplete=()=>res(out); t.onabort=()=>rej(t.error||new Error("stopped")); f(t.objectStore("k"),v=>{ out=v; }); }); }
  const job=f=>q=q.then(async()=>{ if(off) return null; for(let i=0;i<2;i++) try{ if(!db) db=await openDb(); return await f(); }catch(e){ db=null; if(i) off=true; } return null; });
  function write(){ if(on) return; on=true; Promise.resolve().then(()=>job(()=>{ on=false; const L=[...todo]; todo=new Map(); return L.length?tx("readwrite",s=>L.forEach(([k,v])=>v==null?s.delete(k):s.put(v,k))):null; })).then(()=>{ on=false; if(off) todo.clear(); }); }
  const D={ get length(){ return S.length; }, key:i=>S.key(i), getItem:k=>S.getItem(k),
    setItem(k,v){ S.setItem(k,v); if(WAITS.test(k)&&!off){ todo.set(k,v); write(); } },
    removeItem(k){ S.removeItem(k); if(WAITS.test(k)&&!off){ try{ S.setItem("babyQg",JSON.stringify(gone().concat(k).slice(-120))); }catch(e){} todo.set(k,null); if(NOTE.test(k)) todo.set(KG+k,Date.now()); write(); } } };
  function room(k,v){ try{ S.setItem(k,v); return true; }catch(e){} for(let i=S.length-1;i>=0;i--){ const n=S.key(i); if(n&&n.indexOf("babyC_")===0) S.removeItem(n); } try{ S.setItem(k,v); return true; }catch(e){ return false; } }
  // -> how many entries of this account came back
  D.back=u=>{ const all=job(async()=>{ const L=[]; await tx("readonly",s=>["babyQe_","babyQx_","babyK_",KG+"babyK_"].forEach(p=>{ const r=env.range(p+u+"|",p+u+"|\uffff"), a=s.getAllKeys(r), b=s.getAll(r); b.onsuccess=()=>a.result.forEach((k,i)=>L.push([k,b.result[i]])); })); let n=0; const out=new Set(gone()), here=new Set(L.map(x=>x[0]));
      for(const [g,v] of L) if(g.indexOf(KG)===0){ const k=g.slice(KG.length); out.add(k); if(S.getItem(k)!=null) S.removeItem(k); else if(Date.now()-v>864e5) todo.set(g,null); }   // carried out: its name goes a day later, when the small storage has surely forgotten the note
      for(const [k,v] of L) if(k.indexOf(KG)&&S.getItem(k)==null){ if(out.has(k)) todo.set(k,null); else if(room(k,v)) n++; }
      for(let i=0;i<S.length;i++){ const k=S.key(i); if(WAITS.test(k||"")&&k.indexOf("_"+u+"|")===k.indexOf("_")&&!here.has(k)) todo.set(k,S.getItem(k)); } if(todo.size) write(); return n; }).then(n=>n||0,()=>0); return Promise.race([all,sleep(LIMIT).then(()=>0)]); };
  D.idle=async()=>{ for(;;){ const w=q; await w; await sleep(0); if(q===w&&!todo.size) return; } };
  return D; }
var TWICE=typeof window==="undefined"?null:twiceMake({idb:function(){ return window.indexedDB; },range:function(a,b){ return IDBKeyRange.bound(a,b); },storage:localStorage});
var DEV=typeof window==="undefined"?null:devMake({ idb:function(){ return window.indexedDB; }, range:function(a,b){ return IDBKeyRange.bound(a,b); }, now:function(){ return WEB_GATE.now.serverNow(); },
  storage:{get length(){ return localStorage.length; },key:function(i){ return localStorage.key(i); },getItem:function(k){ return localStorage.getItem(k); },setItem:function(k,v){ localStorage.setItem(k,v); },removeItem:function(k){ localStorage.removeItem(k); }},
  idle:function(f){ if(window.requestIdleCallback) requestIdleCallback(f,{timeout:1500}); else setTimeout(f,60); },
  over:function(o,d){ return DEV.over(o,d); }, onBad:function(e){ console.warn("this device keeps nothing",e); if(DEV.onBad) DEV.onBad(e); } });   // DEV.over, DEV.onBad: features13.js
if(typeof module!=="undefined"&&module.exports) module.exports={devMake,devDays,twiceMake};
