// Shared helpers for the v30 material-request end-to-end tests.
// Uses the same window.claude mock as the older tests, plus a record of uploads and downloads.
const {chromium}=require('playwright'); const fs=require('fs'); const {lib}=require('./libs.js'), {moneyUnknown}=require('../boq/money_core.js'), {formAt,fit,formUnknown}=require('../boq/form_core.js');
const SP=process.env.MR_SP||require('path').resolve(__dirname,'..');   // the work folder this copy of the tests belongs to
const base=fs.readFileSync(SP+'/test13.js','utf8').match(/const mock=`([\s\S]*?)`;/)[1];
// uploads and downloads are kept in localStorage so they survive page reloads
const mock=base.replace("name==='assets'?{upload:async b=>({id:'a1',url:'data:image/gif;base64,R0lGODlhAQABAAAAACw=' })}",
  "name==='assets'?{upload:async b=>{if(!navigator.onLine)throw new Error('Failed to fetch');const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));const L=JSON.parse(localStorage.getItem('__up')||'[]');L.push({type:b.type,size:b.size,b64:btoa(s)});localStorage.setItem('__up',JSON.stringify(L));return {id:'a'+L.length,url:'/_blob/a'+L.length};}}")
  .replace("name==='downloads'?{save:async()=>{}}","name==='downloads'?{save:async o=>{let b64='';try{const u=new Uint8Array(await o.data.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));b64=btoa(s);}catch(e){}const L=JSON.parse(localStorage.getItem('__dl')||'[]');L.push({filename:o.filename,type:o.data&&o.data.type,size:o.data&&o.data.size,b64});localStorage.setItem('__dl',JSON.stringify(L));}}")
  // two tabs have one server: what the other tab saved is seen here too (as it stands now: the word of a save can come after this tab has saved again)
  .replace("const save=()=>{","addEventListener('storage',e=>{if(e.key==='__db'&&e.newValue){__v=null;newest();}});let __v=localStorage.getItem('__v');const newest=()=>{const v=localStorage.getItem('__v');if(v===__v)return;__v=v;for(const k in store)delete store[k];Object.assign(store,JSON.parse(localStorage.getItem('__db')||'{}'));n=Math.max(n,+(localStorage.getItem('__n')||0));};const save=()=>{")
  // each tab holds the whole store and writes it back whole: without a look at the number of the last save (__v) it would take back what the other tab saved a moment before
  .replace("localStorage.setItem('__n',String(n));};","localStorage.setItem('__n',String(n));__v=String(+(localStorage.getItem('__v')||0)+1);localStorage.setItem('__v',__v);};")
  .replace("function docs(path){","function docs(path){newest();").replace("add:async d=>{","add:async d=>{newest();").replace("{get:async()=>({exists:","{get:async()=>(newest(),{exists:").replace("set:async d=>{","set:async d=>{newest();").replace("update:async d=>{","update:async d=>{newest();").replace("delete:async()=>{","delete:async()=>{newest();");
if((mock.match(/newest\(\)/g)||[]).length!==7||!mock.includes("setItem('__v'")) throw new Error('the store for two tabs did not apply');
if(mock===base) throw new Error('mock patch did not apply');
const URL=process.env.MR_URL||'http://127.0.0.1:8765/page.html';
function assert(c,msg){ if(!c) throw new Error('ASSERT FAILED: '+msg); }
function eq(a,b,msg){ if(JSON.stringify(a)!==JSON.stringify(b)) throw new Error('ASSERT FAILED: '+msg+' — expected '+JSON.stringify(b)+', got '+JSON.stringify(a)); }
function loadState(name){ const st=JSON.parse(fs.readFileSync(SP+'/guide/state/'+name+'.json','utf8')); const db=JSON.parse(st.__db);
  for(const k in db) if(/^u\/[^/]+$/.test(k)) db[k].termsVersion=2; st.__db=JSON.stringify(db); return st; }
async function start(o={}){
  const b=await chromium.launch(); const ctx=await b.newContext({reducedMotion:o.motion?'no-preference':'reduce',viewport:o.phone||o.touch?{width:390,height:844}:{width:1300,height:900},...(o.touch?{hasTouch:true,isMobile:true}:{}),...(o.locale?{locale:o.locale}:{}),...(o.tz?{timezoneId:o.tz}:{})});
  // an uploaded file has the address the real storage gives (/_blob/<id>, an address of the page itself); every such picture is one point
  const asked=[]; await ctx.route(/^https?:\/\/127\.0\.0\.1(:\d+)?\/_blob\//,r=>{ asked.push(new (require('url').URL)(r.request().url()).pathname); r.fulfill({contentType:'image/gif',body:Buffer.from('R0lGODlhAQABAAAAACw=','base64')}).catch(()=>{}); });
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>{ if(!/Access is denied/.test(e.message)) errs.push(e.message); });
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>{ if(!lib(r)) r.abort(); }); /* the libraries are served from local copies: libs.js */ await p.addInitScript(mock);
  await p.addInitScript(()=>{ try{ localStorage.setItem('bios_theme','light'); localStorage.setItem('babyVerSeen','99'); if(!localStorage.getItem('bios_lang')) localStorage.setItem('bios_lang','en'); }catch(e){} });
  // 3.2.3 asks before a plan of rooms becomes walls whether a door typed in both rooms is one or two: the older tests answer "Two doors", which is what 3.2.2 made of it (o.ask: the test answers itself)
  if(!o.ask) await ctx.addInitScript(()=>new MutationObserver(()=>{ const t=document.querySelector('.modal select option[value=two]'); if(!t||t.__d) return; t.__d=1; t.parentElement.value='two'; setTimeout(()=>t.closest('.modal').querySelector('[data-ok]').click(),50); }).observe(document,{childList:true,subtree:true}));
  // MR_SHADOW=1: every corrected page is compared with the same page drawn from nothing (shadow.js)
  const shade=[]; if(process.env.MR_SHADOW){ await ctx.addInitScript(require('./shadow.js')); }
  if(process.env.MR_BELL){ await ctx.addInitScript(require('./bellwatch.js')); const seen=new Set(); ctx.on('console',m=>{ const t=m.text(); if(t.startsWith('BELLBAD')&&!seen.has(t)){ seen.add(t); fs.appendFileSync(process.env.MR_BELL,(process.argv[1]||'').split('/').pop()+' '+(process.env.MR_ONLY||'')+'\n'+t+'\n\n'); } }); }
  const h={b,ctx,p,errs,asked}; const U=o.url||URL; /* o.url: test another build, e.g. the v29 page */
  // mut(db) may add records to the saved state before it is loaded (test set-up)
  h.restore=async(name,extra,mut)=>{ const st=loadState(name); if(mut){ const db=JSON.parse(st.__db); mut(db); st.__db=JSON.stringify(db); } await p.goto(U); await p.evaluate(([s,x])=>{ localStorage.clear(); for(const k in s) localStorage.setItem(k,s[k]); for(const k in (x||{})) localStorage.setItem(k,x[k]); },[st,extra||{}]); };
  h.as=async(u,hash,wait)=>{ await p.evaluate(u=>localStorage.setItem('__uid',u),u); await p.goto('about:blank'); await p.goto(U+(hash||'')); await p.waitForTimeout(wait||1800); };
  const calm=()=>p.waitForFunction(()=>!document.body.classList.contains('busy'),null,{timeout:20000}).catch(()=>{});
  h.idle=async()=>{ await calm(); await p.evaluate(()=>new Promise(r=>setTimeout(r,30))).catch(()=>{}); await calm(); };   // the page redraws a moment after the key: a fast machine would read before that
  // before a test writes a record by hand: the app sends first what it would send later, else it overwrites the record when the page is left
  // everything the page still has to send goes out now. The protected page has no __ev: there the person looks at another window for a moment, and the app sends what waits
  h.sent=async()=>{ await h.idle(); const ev=await p.evaluate(()=>{ if(window.__ev) return Promise.resolve(window.__ev('typeof sendWaiting==="function"?sendWaiting():0')).then(()=>true); for(const away of [true,false]){ Object.defineProperty(document,'hidden',{configurable:true,get:()=>away}); document.dispatchEvent(new Event('visibilitychange')); } delete document.hidden; return false; }); if(!ev) await p.waitForTimeout(1200); await h.idle(); };
  h.store=()=>p.evaluate(()=>{ const d=JSON.parse(localStorage.getItem('__db')||'{}'); for(const k of Object.keys(d)) if(/\/log\/[^/]+$/.test(k)&&d[k].day===true){ for(const f in d[k]) if(f[0]==='e'&&d[k][f].at) d[k+'~'+f]=d[k][f]; delete d[k]; } return d; });   // a day of the activity log is one record since 3.2.3: the tests see its entries one by one
  h.find=async(re,pred)=>{ const db=await h.store(); return Object.keys(db).filter(k=>re.test(k)&&(!pred||pred(db[k]))).map(k=>Object.assign({_k:k},db[k])); };
  h.uploads=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('__up')||'[]'));
  h.downloads=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('__dl')||'[]'));
  h.text=async sel=>(await p.textContent(sel||'#main').catch(()=>'')||'').replace(/\s+/g,' ').trim();
  h.openProject=async()=>{ await p.click('.proj-card'); await p.waitForTimeout(1800); await h.idle(); };
  h.tab=async k=>{ await p.click(`.tab[data-tab="${k}"]`); await p.waitForTimeout(900); await h.idle(); };
  h.wkTab=async v=>{ await p.click(`[data-act=wkTab][data-v="${v}"]`); await p.waitForTimeout(800); await h.idle(); };
  h.modalOk=async()=>{ await p.click('.modal [data-ok]'); await p.waitForTimeout(700); await h.idle(); };
  h.closeModals=async()=>{ for(let i=0;i<4&&await p.locator('.modal [data-x]').count();i++){ await p.locator('.modal [data-x]').first().click(); await p.waitForTimeout(250);} };
  h.toast=async()=>(await p.locator('.toast').last().textContent().catch(()=>''))||'';
  // the wall lengths the bill remembers (features29.js plLenMemo) are the ones a fresh measuring gives, whatever this test did to the plans
  const measured=()=>p.evaluate(()=>{ try{ return window.__ev?window.__ev("(()=>{ if(typeof plLenMemo==='undefined'||!P) return ''; const K=['all','outside','inside','party'], C=[{}].concat(floors.map(f=>({floorId:f.id})),units.map(u=>({unitId:u.id}))), g=()=>JSON.stringify(C.map(c=>K.map(k=>plPlanLength(c,k)))); const a=g(); plLenMemo.clear(); const b=g(); return a===b?'':'the remembered wall lengths are old: '+a.slice(0,300)+' but fresh '+b.slice(0,300); })()"):''; }catch(e){ return ''; } }).catch(()=>'');
  // every number and currency that this test left in a project is one that a change of the currencies knows (boq/money_core.js): a new money field goes into
  // MONEY, a new number that is no money into PLAIN. h.moneyOk=true: the test planted an unknown field on purpose
  // every record that other people write too is in the list of forms, and a good one comes through it unchanged
  h.form=async()=>{ const db=await h.store().catch(()=>({})), bad=new Set(); for(const k in db){ const f=db[k]&&formAt(k); if(!f) continue; formUnknown(k,db[k]).forEach(x=>bad.add(x)); const y=fit(f,db[k]); for(const n in y) if(JSON.stringify(y[n])!==JSON.stringify(db[k][n])) bad.add(f.name+'.'+n+' '+JSON.stringify(db[k][n])+' -> '+JSON.stringify(y[n])); }
    return bad.size?'form_core.js does not know: '+[...bad].join(', ').slice(0,700):''; };
  h.money=async()=>{ if(h.moneyOk||h.moneySeen) return ''; const db=await h.store().catch(()=>({})), bad=new Set(); for(const k in db){ const m=/^(?:t\/[^/]+\/x\/meta|u\/[^/]+\/p\/[^/]+)(?:\/([A-Za-z]+)\/[^/]+)?$/.exec(k); if(m&&db[k]) moneyUnknown(m[1]||'_project',db[k],true).forEach(f=>bad.add((m[1]||'project')+'.'+f)); }
    return bad.size?'money_core.js does not know: '+[...bad].slice(0,20).join(', '):''; };
  h.shadow=async()=>{ if(!process.env.MR_SHADOW) return ''; for(const q of ctx.pages()) shade.push(...await q.evaluate(()=>{ const x=window.__shadow||[]; window.__shadow=[]; return x; }).catch(()=>[])); return shade.length?'the corrected page is not the page drawn anew: '+shade.join(' || '):''; };
  { const g=p.goto.bind(p); p.goto=async(...a)=>{ await h.shadow(); return g(...a); }; }   // read before the page is left
  { const close=b.close.bind(b); b.close=async()=>{ const sh=await h.shadow().catch(()=>''); if(sh&&!h.shadeSeen){ console.log('FAIL shadow: '+sh.slice(0,900)); process.exitCode=1; const ex=process.exit.bind(process); process.exit=c=>ex(c||1); } const m=await h.money().catch(()=>''); if(m){ console.log('FAIL money guard: '+m); process.exitCode=1; const ex=process.exit.bind(process); process.exit=c=>ex(c||1); } return close(); }; }
  // 3.2.3: the bell and Home remember what they worked out until something is read or saved. At the end of every test the bell's list must be what a fresh look gives (the percent "planned by today" moves with the clock, the bell follows at least once an hour)
  h.bell=()=>p.evaluate(()=>{ try{ return window.__ev?window.__ev('typeof alertsNow==="function"&&typeof P!=="undefined"&&P&&view==="project"&&!busy?(()=>{ const w=T("planned by today"), f=L=>JSON.stringify(L.map(a=>[a.lvl,a.t,String(a.d||"").endsWith(w)?String(a.d).replace(/[^ ]+(?=% [^%]*$)/,""):a.d])), a=f(alertsNow()), b=f(quantOnce(computeAlerts)); return a===b?"":"the bell is out of date: "+a+" / fresh: "+b; })():""'):''; }catch(e){ return ''; } }).catch(()=>'');
  h.done=async name=>{ const bl=await h.bell(); assert(!bl,bl.slice(0,900)); const sh=await h.shadow(); h.shadeSeen=true; assert(!sh,sh.slice(0,900)); const seen=h.moneySeen, m=await h.money(); h.moneySeen=true; assert(!m,m); if(!seen){ const f=await h.form(); assert(!f,f); } const old=await measured(); assert(!old,old); assert(!errs.length,'page errors: '+errs.join(' | ')); console.log('PASS '+name); await b.close(); };
  return h;
}
const TEAM='t/ezzc42c43qpg8iud29c7/x/meta', SITE='w/jgqvirqq5u74m5f9xjpi/x';
// the copy behind a link: the names of its parts in their order (up to 3.2.2 they were numbered), and the data of the copy for the phones. base = 'w/<key>/x/' or 'sh/<key>/x/'
const partsOf=(d,base)=>{ const m=d[base+'meta']; return !m?[]:(m.parts||(m.kind==='site'?[['c',m.n]]:[['r',m.rc],['i',m.ic]]).flatMap(([c,n])=>Array.from({length:n||1},(_,i)=>c+i))).map(x=>base+x); };
const siteCopy=(d,base)=>JSON.parse(partsOf(d,base).map(k=>d[k].s).join(''));
module.exports={partsOf,siteCopy,start,assert,eq,SP,URL,TEAM,SITE,loadState,mock};
