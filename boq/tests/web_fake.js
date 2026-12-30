// The server of the online edition for the tests of the page's own rules: revisions, the moment each field (and each line of a list) was typed, the answers "changed" and "later".
// It follows doc_save of supabase/migrations/…_boq_test_time.sql; the same cases run on the real one in tests_2a/.
const SUM=new Set(['grandPair','grandTotal','directTotal','totalArea','roomCount','floorCount','unitCount','updatedAt','updatedBy','moneyAt','progressPct','lastSeenAt','lang']);
const same=(a,b)=>JSON.stringify(sort(a))===JSON.stringify(sort(b)), sort=x=>x&&typeof x==='object'?Array.isArray(x)?x.map(sort):Object.keys(x).sort().reduce((a,k)=>{ a[k]=sort(x[k]); return a; },{}):x===undefined?null:x;
const isMap=x=>x&&typeof x==='object'&&!Array.isArray(x), named=x=>Array.isArray(x)&&x.every(e=>typeof e==='string'||isMap(e)&&typeof e.id==='string')&&new Set(x.map(e=>e.id||e)).size===x.length;
// where two values differ: [] = as a whole, otherwise the names of the lines
function parts(a,b){ if(same(a,b)) return null; const M=x=>isMap(x)?x:x.reduce((m,e)=>{ m[e.id||e]=e; return m; },{}); if(isMap(a)&&isMap(b)||named(a)&&named(b)){ const x=M(a), y=M(b); return [...new Set(Object.keys(x).concat(Object.keys(y)))].filter(k=>!same(x[k],y[k])); } return []; }
const err=(status,code,message,x)=>Object.assign(new Error(message),{status,code},x);
class Rev { constructor(clock){ this.clock=clock; this.db=new Map(); this.sent=new Set(); this.n=100; this.log=[]; this.before=null; this.down=false; this.refuse=null; this.gone=new Map(); }   // gone: the deletion that really took a record away
  get(p){ const r=this.db.get(p); return r?JSON.parse(JSON.stringify(r.data)):null; }
  rev(p){ const r=this.db.get(p); return r?r.rev:0; }
  live(how,at){ return !!how.live&&at>this.clock.now()-120000; }   // "typed while online" counts for two minutes (is_live)
  save(p,op,data,how){ const now=this.clock.now(), at=Math.min(now,how.at==null?now:Date.parse(how.at)), r=this.db.get(p); how=Object.assign({},how,{live:this.live(how,at)}); this.log.push({p,op,data:data&&JSON.parse(JSON.stringify(data)),rev:how.rev,live:!!how.live,at});
    const what=how.change&&JSON.stringify([p,op,sort(data),how.change]); if(what&&this.sent.has(what)&&r) return r.rev; const v=this.put(p,op,data,how,now,at,r); if(what) this.sent.add(what); return v; }
  put(p,op,data,how,now,at,r){
    if(!r){ if(op==='delete') return 0; if(op==='update'||how.rev) throw err(404,'PT404','NOT_FOUND: no such record'); this.db.set(p,{data:JSON.parse(JSON.stringify(data)),rev:++this.n,made:at,t:{}}); return this.n; }
    const stands=()=>JSON.parse(JSON.stringify(r.data)), no=(c,x)=>{ throw err(409,c,'not saved: '+c,Object.assign({stands:stands(),rev:r.rev},x)); };
    if(how.rev!=null&&how.rev!==r.rev) no('changed');
    const nu=op==='delete'?null:op==='set'?data:Object.assign({},r.data,data), keys=op==='delete'?[]:[...new Set(Object.keys(r.data).concat(Object.keys(nu)))], names=[]; keys.forEach(k=>{ if(SUM.has(k)) return; const L=parts(r.data[k],nu[k]); if(!L) return; L.length?L.forEach(l=>names.push([k,l])):names.push([k]); });
    const has=(v,l)=>l===undefined||v==null?v!=null:Array.isArray(v)?v.some(e=>(e.id||e)===l):v[l]!=null, own=([k,l])=>l===undefined||(r.t[k+'\u001f'+l]||0)>=(r.t[k]||0);   // own: the moment is that of this very line
    const when=([k,l])=>Math.max(r.t[k]||0,l===undefined?Math.max(0,...Object.keys(r.t).filter(x=>x.indexOf(k+'\u001f')===0).map(x=>r.t[x])):r.t[k+'\u001f'+l]||0);
    // what does not stand there and never stood there was not typed later. r.was = the list before it was written as a whole: one without names tells nothing
    const later=n=>{ const [k,l]=n, t=when(n), old=(r.was||{})[k]; return t?t>at&&(own(n)||has(r.data[k],l)||old!=null&&(!isMap(old)&&!named(old)||has(old,l))):r.made>at&&has(r.data[k],l); };
    if(!how.live){ if(op==='delete'){ if(Math.max(r.made,0,...Object.values(r.t))>at) no('later',{fields:[]}); } else { const L=names.filter(later).map(n=>own(n)?n:[n[0]]); if(L.length) no('later',{fields:L.filter((n,i)=>L.findIndex(m=>same(m,n))===i)}); } }
    if(op==='delete'){ this.db.delete(p); this.gone.set(p,{at}); return ++this.n; } if(same(nu,r.data)) return r.rev;
    names.forEach(([k,l])=>{ if(l===undefined) (r.was=r.was||{})[k]=JSON.parse(JSON.stringify(r.data[k]===undefined?null:r.data[k])); const x=l===undefined?k:k+'\u001f'+l; r.t[x]=Math.max(r.t[x]||0,at); }); r.data=JSON.parse(JSON.stringify(nu)); return r.rev=++this.n; }
  // docs_delete: all of it or nothing
  delMany(paths,how){ const now=this.clock.now(), at=Math.min(now,how.at==null?now:Date.parse(how.at)), live=this.live(how,at), L=paths.filter(p=>this.db.has(p)); this.log.push({p:paths[0],op:'delMany',n:paths.length,live,at,step:how.step,label:how.label});
    if(!live&&L.some(p=>{ const r=this.db.get(p); return Math.max(r.made,0,...Object.values(r.t))>at; })) throw err(409,'later','not saved: later',{fields:[]}); L.forEach(p=>{ this.db.delete(p); this.gone.set(p,{at,step:how.step}); }); this.n+=L.length; return L.length; } }
module.exports={Rev,parts,err};
