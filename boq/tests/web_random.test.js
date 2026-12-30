// The long random test of the online edition: a PC and a phone of one person, the server in the middle (web_fake.js). Both type, with and without internet, answers get lost,
// one is asleep between typing and sending, the app is closed and opened again, the server refuses for a while, the other device saves in the middle of a save, rooms are deleted with everything in them.
// Under "Not saved" he presses "Use this one", "Remove", "Try again". At the end both have internet and nothing is refused any more:
//   nothing waits; every value he typed stands on the server, or a later one does (his decision counts from the moment he pressed), or it is listed under "Not saved" on the device where he typed it, or he removed it there;
//   no later value was written over without a question.
//   WR_SEEDS=2000 (how many), WR_SEED=17 (one of them, with its story)
const {test}=require('node:test'), A=require('node:assert'), {web}=require('./web_src.js'), {oqDeep,oqLines,oqAt}=web('oq_core.js'), {world,err,ROOT}=require('./web_two.js');
const rng=s=>()=>{ s|=0; s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const copy=x=>x==null?x:JSON.parse(JSON.stringify(x)), M=60000, H=60*M, RM=ROOT+'/rooms/r', L1=ROOT+'/lineItems/1', L2=ROOT+'/lineItems/2', FL=ROOT+'/floors/f';
const START={[ROOT]:{name:0,client:0,matPrices:{Cement:0,Steel:0}},[FL]:{name:0,plan:{wl:[{id:'a',x:0},{id:'b',x:0},{id:'c',x:0}],op:[{id:'d',wall:'a',s:0}],v:32}},[RM]:{name:0,floorId:'f',lengthM:0,widthM:0,openings:[{id:'o1',w:0},{id:'o2',w:0}]},[L1]:{item:'x',roomId:'r',unitCost:0,note:0,opts:{len:0,waste:0}},[L2]:{item:'y',roomId:'r',unitCost:0,cur:0,note:0,opts:{len:0,waste:0}}};
// what can be typed: [record, the way to the piece]. The price of the second line stands with its currency: he types one of the two and saves both as he sees them; v = 'price|currency' is one value
const PIECES=[[ROOT,['name']],[ROOT,['client']],[ROOT,['matPrices','Cement']],[ROOT,['matPrices','Steel']],[FL,['name']],[FL,['plan','wl','a']],[FL,['plan','wl','b']],[FL,['plan','wl','c']],[FL,['plan','op','d']],[RM,['name']],[RM,['lengthM']],[RM,['widthM']],[RM,['openings','o1']],[RM,['openings','o2']],[L1,['unitCost']],[L1,['note']],[L1,['opts','len']],[L1,['opts','waste']],[L2,['unitCost']],[L2,['opts','len']]];
const PRICE=PIECES.find(x=>x[0]===L2&&x[1][0]==='unitCost'), PAIR=PRICE[1];   // typed more often than the others
const PLACE=[RM,L1,L2];   // deleted together

async function life(seed,tell){ const R=rng(seed), pick=a=>a[Math.floor(R()*a.length)], chance=p=>R()<p, w=world(), story=[], say=s=>{ story.push(s); if(tell) console.log(seed+' '+s); };
  let n=0, bad=false; const typed=[], dels=[], D=[{},{}], T0=w.t, at=()=>Math.round((w.t-T0)/M)+'m', key=(p,k)=>p.split('/').pop()+'#'+k.join('/');
  w.srv.refuse=(p,op)=>{ const r=bad?err(...pick([[423,'PT423','project_finished'],[413,'PT413','storage limit reached']])):null; return r; };
  for(const i of [0,1]){ D[i]={i,name:i?'phone':'PC',d:w.dev({wrong:pick([0,0,5*H,-26*H,9000])}),view:{}}; await D[i].d.S.ask(); }
  for(const p in START) await D[0].d.type(p,'set',copy(START[p]));
  const see=async o=>{ for(const p in START){ if(o.d.off) return; const x=w.srv.get(p), r=o.d.q.pendDoc(p,{exists:!!x,data:x}); o.view[p]=r.ex?r.d:null; } };   // the project is opened: what the server has, with his own waiting changes on top
  await see(D[0]); await see(D[1]);
  const type=async o=>{ const [p,k]=chance(.2)?PRICE:pick(PIECES), v=o.view[p]; if(!v) return; const now=++n, was=copy(v), nu=copy(v), inPlan=k[0]==='plan', cur=k===PAIR&&chance(.4); const put=(L,id)=>{ const e=L.find(x=>x.id===id); if(e) Object.assign(e,'x' in e?{x:now}:'s' in e?{s:now}:{w:now}); else L.push(k[1]==='op'?{id,wall:'a',s:now}:k[0]==='openings'?{id,w:now}:{id,x:now}); };
    if(inPlan) put(nu.plan[k[1]],k[2]); else if(k[0]==='openings') put(nu.openings,k[1]); else if(k.length>1) nu[k[0]][k[1]]=now; else nu[cur?'cur':k[0]]=now; o.view[p]=nu;
    const how=inPlan?oqDeep(was.plan,nu.plan):k.length>1?{lines:{[k[0]]:oqLines(was[k[0]],nu[k[0]])}}:k===PAIR?{along:[cur?'unitCost':'cur']}:{}, t={n:now,v:k===PAIR?nu.unitCost+'|'+nu.cur:now,o,p,k,at:w.t,ids:[]}; typed.push(t); say(at()+' '+o.name+(o.d.off?' (no line)':'')+' types '+now+' '+key(p,k)); o.d.ids.length=0; await o.d.type(p,'update',Object.assign({[k[0]]:nu[k[0]]},k===PAIR?{cur:nu.cur}:null),how).catch(e=>say('   told: '+e.message)); t.ids=o.d.ids.slice(); };
  const del=async o=>{ const x=PLACE.filter(p=>o.view[p]); if(!o.view[RM]) return; const step='s'+(++n); dels.push({o,at:w.t,step}); say(at()+' '+o.name+(o.d.off?' (no line)':'')+' deletes the room, '+step); x.forEach(p=>{ o.view[p]=null; }); await o.d.del(x,step,'room|r|').catch(e=>{ dels[dels.length-1].told=1; say('   told: '+e.message); }); };
  // which typed values an entry of the list holds
  const inEntry=b=>typed.filter(t=>t.o.d.st===b.st0&&t.p===b.path&&b.data&&read(b.data,t.k)===t.v&&holds(b,t.k)), read=(x,k)=>k===PAIR?x.unitCost+'|'+x.cur:valOf(oqAt(x,k)), valOf=x=>x&&typeof x==='object'?'x' in x?x.x:'s' in x?x.s:x.w:x;
  const holds=(b,k)=>{ if(!(k[0] in b.data)) return false; const L=(b.lines||{})[k[0]]; if(!L) return true; if(k.length>1&&!(k[1] in L)) return false; const P=((b.deep||{})[k[0]]||{})[k[1]]; return !P||k[2] in P; };
  const listed=o=>{ o.d.q.load(); return o.d.q.bad.map(b=>Object.assign({},b,{st0:o.d.st})); };
  // (about a record he has just deleted himself he does not press)
  const press=async o=>{ const L=listed(o); if(!L.length) return; if(!o.d.off) await o.d.q.fresh(); const b=listed(o).find(x=>x.id===pick(L).id); if(!b||b.op!=='delete'&&!o.view[b.path]&&o.d.q.onDoc(b.path).some(x=>x.op==='delete')) return; const mine=inEntry(b), a=R();
    if(b.ask&&typeof b.ask==='object'){ const ks=Object.keys(b.ask), one=ks.length&&chance(.6)?pick(ks):undefined, hit=one===undefined?mine:mine.filter(t=>t.k.join('/')===one||t.k===PAIR&&one==='cur'||t.k.length>1&&one===t.k[0]); if(a<.6){ hit.forEach(t=>{ t.at=w.t; t.y=1; }); const g=b.op==='delete'&&dels.find(x=>x.step===b.step); if(g) g.at=w.t; say(at()+' '+o.name+' "Use this one" '+(one||'all')+' of '+b.op+' '+b.path.split('/').pop()+' '+hit.map(t=>t.n)); await o.d.q.retry(b.id,true,one); } else { hit.forEach(t=>{ t.out=1; }); if(b.op==='delete'){ const g=dels.find(x=>x.step===b.step); if(g) g.out=1; } say(at()+' '+o.name+' removes '+(one||'all')+' of '+b.op+' '+b.path.split('/').pop()+' '+hit.map(t=>t.n)); o.d.q.remove(b.id,one); } }
    else if(b.ask==='gone'&&a<.7) return;   // there is only "Copy" and "Remove"
    else if(a<.7){ say(at()+' '+o.name+' "Try again" '+b.op+' '+b.path.split('/').pop()+' '+mine.map(t=>t.n)); if(chance(.5)) await o.d.q.retryAll(listed(o).map(x=>x.id)); else await o.d.q.retry(b.id); }
    else { mine.forEach(t=>{ t.out=1; }); if(b.op==='delete'){ const g=dels.find(x=>x.step===b.step); if(g) g.out=1; } say(at()+' '+o.name+' removes '+b.op+' '+b.path.split('/').pop()+' '+mine.map(t=>t.n)); o.d.q.remove(b.id); } };
  const hooks=o=>{ const other=D[1-o.i]; o.d.lost=()=>o.loses&&chance(.5); o.d.before=async()=>{ if(o.busy||!chance(.1)||other.d.off||other.busy) return; o.busy=true; try{ await type(other); }finally{ o.busy=false; } }; }; D.forEach(hooks);
  for(let i=0;i<70;i++){ const o=pick(D), a=R(); w.go(pick([1000,1000,20000,3*M,40*M,3*H]));
    if(a<.52) await type(o); else if(a<.56) await del(o); else if(a<.68){ if(o.d.off){ say(at()+' '+o.name+' has a line again'); await o.d.back(); if(chance(.7)) await see(o); } else { o.d.off=true; say(at()+' '+o.name+' loses the line'); } }
    else if(a<.72){ o.loses=!o.loses; say(at()+' '+o.name+' answers '+(o.loses?'get lost':'arrive')); } else if(a<.76){ bad=!bad; say(at()+' the server '+(bad?'refuses':'takes everything')); }
    else if(a<.82){ say(at()+' '+o.name+' is closed and opened again'); const off=o.d.off; o.d=w.dev({st:o.d.st,wrong:o.d.wrong,off}); if(!off) await o.d.S.ask(); o.d.q.load(); hooks(o); if(!off){ await o.d.q.flush(); await see(o); } }
    else if(a<.92) await press(o); else if(!o.d.off){ await o.d.q.flush(); await see(o); } }
  say('--- all good again'); bad=false; for(const o of D){ o.loses=false; o.busy=true; } for(let r=0;r<3;r++) for(const o of D){ w.go(H); await o.d.back(); await o.d.q.flush(); }
  const fail=m=>A.fail('seed '+seed+': '+m+'\n'+story.slice(-45).join('\n'));
  for(const o of D){ if(o.d.q.all.length) fail(o.name+' still waits: '+JSON.stringify(o.d.q.all[0]).slice(0,300)); }
  const L=listed(D[0]).concat(listed(D[1])), known=new Set([].concat(...L.map(inEntry)).map(t=>t.n)); let asks=0; const again=t=>typed.some(u=>u!==t&&u.o===t.o&&u.p===t.p&&u.k===t.k&&(u.n>t.n||u.y&&u.at>=t.at)&&(u.out||known.has(u.n)))||PLACE.includes(t.p)&&dels.some(d=>d.o===t.o&&d.at>=t.at);   // on the same device he typed it once more, pressed "Use this one" on another one, or deleted the record: only that counts, wherever it stands
  for(const [p,k] of PIECES){ const x=w.srv.get(p), T=typed.filter(t=>t.p===p&&t.k===k&&!t.out).sort((a,b)=>a.at-b.at); if(!x){ const g=w.srv.gone.get(p); if(!g||!dels.some(d=>d.step===g.step)) fail(p+' is gone and nobody deleted it'); const last=g.at;
      T.forEach(t=>{ if(t.at>last&&!known.has(t.n)&&!again(t)) fail(key(p,k)+': '+t.n+' was typed after the deletion and is nowhere'); }); continue; }
    const v=read(x,k), here=typed.find(t=>t.p===p&&t.k===k&&t.v===v), free=T.filter(t=>!known.has(t.n)); if(v!==0&&v!=='0|0'&&!here) fail(key(p,k)+' holds '+v+', which nobody typed there');
    T.forEach(t=>{ if(t.v===v||known.has(t.n)||again(t)) return; if(!here||here.at<t.at) fail(key(p,k)+' holds '+v+(here?' (typed '+Math.round((here.at-T0)/M)+'m)':'')+', but '+t.n+' (typed '+Math.round((t.at-T0)/M)+'m on the '+t.o.name+') is nowhere'); }); asks+=T.length-free.length; }
  return {typed:typed.length,asks,dels:dels.length,out:typed.filter(t=>t.out).length}; }
const only=process.env.WR_SEED, N=+process.env.WR_SEEDS||150;
test('a PC and a phone at the same time, '+N+' lives: nothing typed gets lost, nothing later is written over without a question',async()=>{ const sum={lives:0,typed:0,asks:0,dels:0,out:0}; for(let s=0;s<N;s++){ if(only&&+only!==s) continue; const r=await life(s,only); sum.lives++; for(const k in r) sum[k]+=r[k]; } if(!only){ console.log(JSON.stringify(sum)); A.ok(sum.typed>sum.lives*15&&sum.asks>0,JSON.stringify(sum)); } });
