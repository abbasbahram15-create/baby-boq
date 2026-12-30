// A pretended disk for the tests of web_dev.js: the store of the page (IndexedDB) and its small storage (localStorage), as a browser keeps them, and what can go wrong with them
//   const d=new Disk();  d.api() = window.indexedDB of a page · d.kill() = every page that has it open is ended by force · d.take() = the system deletes the store while the page is open
//   d.refuse = 'throw' | 'error' | 'never' (opening it) · d.full = true (nothing more fits) · d.writes = how many records were written · d.keys(), d.at(key), d.set(key,value)
// One request after the other, each in its own step; what a transaction wrote is there when all of it is done, or not at all
const wait=ms=>new Promise(r=>setTimeout(r,ms)), err=(name,m)=>Object.assign(new Error(m||name),{name});
const inside=(k,r)=>typeof r==='string'?k===r:k>=r.lower&&k<=r.upper;
class Disk{
  constructor(){ this.db=new Map(); this.open=new Set(); this.line=[]; this.busy=false; this.refuse=null; this.full=false; this.writes=0; }
  store(name){ const d=this.db.get(name||'babyDev'); return d&&d.stores.get('k')||new Map(); }
  keys(name){ return [...this.store(name).keys()].sort(); }
  at(k,name){ return this.store(name).get(k); }
  set(k,v,name){ this.store(name).set(k,v); }
  // the page is gone: its unfinished transactions are lost, and it hears nothing any more
  kill(){ this.open.forEach(c=>{ c.dead=true; }); this.open.clear(); }
  // the system took it away: all of it is gone, and the page is told
  take(){ const L=[...this.open]; this.open.clear(); this.db.clear(); L.forEach(c=>{ c.closed=true; }); return new Promise(r=>setImmediate(()=>{ L.forEach(c=>{ if(c.onclose) c.onclose(); }); r(); })); }
  api(){ return {open:(name,version)=>{ if(this.refuse==='throw') throw err('SecurityError'); const q={result:undefined,error:null}; if(this.refuse==='never') return q;
    setImmediate(()=>{ if(this.refuse==='error'){ q.error=err('UnknownError'); return void(q.onerror&&q.onerror()); } const was=this.db.get(name);
      if(was&&version<was.version){ q.error=err('VersionError'); return void(q.onerror&&q.onerror()); }
      const go=()=>{ const d=this.db.get(name)||{version:0,stores:new Map()}, c=this.page(name); q.result=c; if(d.version<version){ d.version=version; this.db.set(name,d); if(q.onupgradeneeded) q.onupgradeneeded(); } this.open.add(c); setImmediate(()=>{ if(!c.dead&&q.onsuccess) q.onsuccess(); }); };
      // a newer page wants another form: the older ones are asked to close it first
      if(was&&version>was.version){ const L=[...this.open].filter(c=>c.name===name); L.forEach(c=>c.onversionchange&&c.onversionchange()); if(L.some(c=>!c.closed)) return; } go(); }); return q; }}; }
  page(name){ const disk=this, stores=()=>disk.db.get(name).stores; return {name,dead:false,closed:false,onclose:null,onversionchange:null, objectStoreNames:{contains:n=>stores().has(n)}, createObjectStore(n){ stores().set(n,new Map()); }, deleteObjectStore(n){ stores().delete(n); }, close(){ this.closed=true; disk.open.delete(this); },
    transaction(n,mode){ if(this.closed) throw err('InvalidStateError'); if(!stores().has(n)) throw err('NotFoundError'); const c=this, t={error:null,oncomplete:null,onabort:null,L:[],mode,over:false,c,name,n}; const ask=(write,f)=>{ if(t.over) throw err('TransactionInactiveError'); if(write&&mode!=='readwrite') throw err('ReadOnlyError'); const q={result:undefined,error:null}; t.L.push({q,write,f}); return q; };
      t.objectStore=()=>({ get:k=>ask(false,m=>structuredClone(m.get(k))), getAllKeys:r=>ask(false,m=>[...m.keys()].filter(k=>inside(k,r)).sort()), getAll:r=>ask(false,m=>[...m.keys()].filter(k=>inside(k,r)).sort().map(k=>structuredClone(m.get(k)))),
        put:(v,k)=>{ const x=structuredClone(v); return ask(true,m=>{ if(disk.full) throw err('QuotaExceededError'); disk.writes++; m.set(k,x); }); }, delete:r=>ask(true,m=>{ [...m.keys()].filter(k=>inside(k,r)).forEach(k=>m.delete(k)); }) });
      t.stop=e=>{ if(t.over) return; t.over=true; t.error=e||null; setImmediate(()=>{ if(!c.dead&&t.onabort) t.onabort(); }); }; t.abort=()=>t.stop(); disk.line.push(t); disk.run(); return t; }}; }
  async run(){ if(this.busy) return; this.busy=true; const step=()=>new Promise(setImmediate);
    while(this.line.length){ const t=this.line.shift(); await step(); const d=this.db.get(t.name), m=new Map(d&&d.stores.get(t.n)); while(!t.over&&!t.c.dead&&t.L.length){ const x=t.L.shift(); try{ x.q.result=x.f(m); }catch(e){ x.q.error=e; if(x.q.onerror) x.q.onerror(); t.stop(e); break; } if(x.q.onsuccess) x.q.onsuccess(); await step(); }
      if(t.c.dead) continue; if(t.c.closed&&!this.db.has(t.name)) t.stop(err('AbortError')); if(t.over) continue; t.over=true; if(t.mode==='readwrite') this.db.get(t.name).stores.set(t.n,m); if(t.oncomplete) t.oncomplete(); }
    this.busy=false; }
}
// localStorage. full: nothing more fits
class Store{ constructor(){ this.m=new Map(); this.full=false; } get length(){ return this.m.size; } key(i){ return [...this.m.keys()][i]===undefined?null:[...this.m.keys()][i]; } getItem(k){ return this.m.has(k)?this.m.get(k):null; } setItem(k,v){ if(this.full) throw err('QuotaExceededError'); this.m.set(k,String(v)); } removeItem(k){ this.m.delete(k); } }
module.exports={Disk,Store,wait};
