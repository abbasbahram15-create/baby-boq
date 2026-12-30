// The online edition in a real browser, against the real server on this computer (srv/stack.js: PostgreSQL, the real sign-in service, PostgREST).
//   const W=await require('./lib')();              the page as people get it, with window.__ev for the tests ({how:'closed'|'pub'}: without)
//   const a=await W.person('Azad'), d=await W.device(a); await d.home();     a device = a browser of its own, signed in by itself
//   await W.put(a,'p/P1',{…})                      a record straight into the server, as the page would write it (path as on the server)
//   await W.end()
const {chromium}=require('playwright'), cp=require('child_process'), path=require('path'), os=require('os'), fs=require('fs'), {serve}=require('./serve'), {start}=require('../srv/stack.js');
// the clock of a device that is wrong: ms = how much it is ahead. Can be moved later: window.__clock=…
const clock=ms=>{ const D=Date; window.__clock=ms; const N=()=>D.now()+window.__clock; class X extends D{ constructor(...a){ if(a.length) super(...a); else super(N()); } static now(){ return N(); } } window.Date=X; };
module.exports=async(o={})=>{ const t0=Date.now(), st=await start(Object.assign({https:false},o.stack)), dir=fs.mkdtempSync(path.join(os.tmpdir(),'t2a-')), W={st,sql:st.sql,door:st.door,dir,errs:[],good:0,bad:0};
  const file=path.join(dir,'page.html'); cp.execFileSync('bash',[path.join(__dirname,'page.sh'),st.url,st.key,file,o.how||process.env.HOW||'open'],{stdio:['ignore','ignore','inherit']});
  // another version of the page: 'n|name|form' -> its file. W.serve.show(file) puts it at the same address, as a program does
  W.build=(v,how)=>{ const f=path.join(dir,'page-'+v.split('|')[0]+'.html'); cp.execFileSync('bash',[path.join(__dirname,'page.sh'),st.url,st.key,f,how||o.how||process.env.HOW||'open'],{stdio:['ignore','ignore','inherit'],env:Object.assign({},process.env,{BOQ_VERSION:v})}); return f; };
  const s=await serve(file), b=await chromium.launch(o.launch||{}); W.file=file; W.b=b; W.url=s.url; W.serve=s;
  W.ok=(n,x,w)=>{ x?W.good++:W.bad++; console.log((x?'PASS ':'FAIL ')+n+(x?'':'\n     '+(typeof w==='string'?w:JSON.stringify(w)||'').slice(0,1500))); return !!x; };
  W.eq=(n,g,w)=>W.ok(n,JSON.stringify(g)===JSON.stringify(w),{got:g,want:w});
  W.wait=ms=>new Promise(r=>setTimeout(r,ms));
  // names of its own for every person; the app's record of the person is there already, so the app opens at once (q.raw: a new account, as it comes from the sign-up)
  W.person=async(name,q={})=>{ const p=await st.person(name,q); if(!q.raw&&(q.approved!==false||q.owner)) await W.put(p,'u/'+p.id,Object.assign({name,username:'u'+p.id.slice(0,8),age:35,termsAcceptedAt:Date.now(),termsVersion:99,lastSeenAt:Date.now(),createdAt:Date.now(),lang:'en'},q.record)); return p; };
  W.rpc=async(p,f,a)=>{ const r=await st.web('POST','/rest/v1/rpc/'+f,a||{},p.token); if(r.status>=300) throw Object.assign(new Error(f+': '+r.status+' '+JSON.stringify(r.body)),{status:r.status,body:r.body}); return r.body; };
  W.put=async(p,at,data,x)=>{ const r=await W.rpc(p,'doc_save',Object.assign({p_company:p.home,p_person:p.id,p_path:at,p_op:'set',p_data:data,p_rev:null,p_at:null,p_live:true,p_step:null,p_label:null,p_form:1},x)); if(r.no) throw new Error('put '+at+': '+JSON.stringify(r).slice(0,300)); return r; };
  W.many=async(L,f)=>{ let i=0; await Promise.all(Array.from({length:8},async()=>{ while(i<L.length) await f(L[i++]); })); };
  W.rec=async(p,at)=>{ const r=(await st.sql('select data,rev from public.documents where company=$1 and path=$2',[p.home,at]))[0]; return r?r.data:null; };
  W.recs=async(p,under)=>st.sql('select path,data,rev::int from public.documents where company=$1 and starts_with(path,$2) order by path',[p.home,under]);

  // a device of that person. skew: its clock is this many ms ahead (negative: behind)
  W.device=async(p,q={})=>{ const c=await b.newContext({viewport:q.phone?{width:390,height:844}:{width:1300,height:900},reducedMotion:'reduce',...(q.phone?{hasTouch:true,isMobile:true}:{})}), d={c,p:null,person:p,name:q.name||p&&p.name||'nobody'};
    if(q.skew) await c.addInitScript(clock,q.skew);
    if(p&&!q.out){ const x=q.session||(await st.again(p)).session; d.session=x; await c.addInitScript(([k,v])=>{ try{ if(!localStorage.getItem('__in')){ localStorage.setItem('__in','1'); localStorage.setItem(k,v); } }catch(e){} },['babyboq-auth',JSON.stringify(x)]); }
    await c.addInitScript(l=>{ try{ localStorage.setItem('babyVerSeen','99'); if(!localStorage.getItem('bios_lang')) localStorage.setItem('bios_lang',l); }catch(e){} },q.lang||'en');
    // q.prog = a pretended program round the page: {word: data => answer}, prog.said = [[word,data],…]; q.prog.android: with the door of the Android program
    if(q.prog){ const g=q.prog; g.said=[]; await c.exposeFunction('__prog',async(w,t)=>{ const x=JSON.parse(t); g.said.push([w,x]); if(!g[w]) throw new Error('refused'); return JSON.stringify(await g[w](x)||{}); });
      await c.addInitScript(a=>{ if(a) window.BabyAndroid={ask(id,w,t){ window.__prog(w,t).then(r=>window.__babyAnswer(id,true,r),e=>window.__babyAnswer(id,false,String(e.message).replace(/^Error: /,''))); }}; else window.BabyWin={ask:(w,t)=>window.__prog(w,t)}; },!!g.android); }
    d.open=async()=>{ if(d.p) await d.p.close(); const g=d.p=await c.newPage(); g.on('pageerror',e=>W.errs.push(d.name+': '+e.message+(e.stack&&!/PROT/.test(e.stack)?' | '+e.stack.split('\n').slice(1,7).map(x=>x.trim().replace(/\(?http\S*?:(\d+):(\d+)\)?/,'$1:$2')).join(' < '):''))); g.on('console',m=>{ const t=m.text(); if(m.type()==='error'&&!/Failed to load resource|ERR_|net::/.test(t)) W.errs.push(d.name+' console: '+t.slice(0,300)); if(process.env.SAY) console.log('   ['+d.name+'] '+t.slice(0,300)); }); await g.goto(s.url); return g; };
    // code inside the app's own script; js: an expression, or statements in "(async()=>{ … })()"
    d.ev=(js)=>d.p.evaluate(t=>window.__ev(t),js);
    d.until=async(js,ms=20000,what)=>{ const t=Date.now(); let last; while(Date.now()-t<ms){ last=await d.ev('(()=>{ try{ return !!('+js+'); }catch(e){ return false; } })()').catch(e=>String(e.message)); if(last===true) return Date.now()-t; await W.wait(40); } if(what!==false) throw new Error(d.name+' waited in vain for: '+(what||js)+'\n     '+(await d.text()).slice(0,400)); return -1; };
    d.text=async sel=>((await d.p.evaluate(x=>{ const e=document.querySelector(x); return e?e.innerText:''; },sel||'body').catch(()=>''))||'').replace(/[ \t]+/g,' ').trim();
    d.home=async()=>{ if(!d.p) await d.open(); await d.until("WEB_GATE.mode==='app'&&view==='dashboard'&&!document.querySelector('.loading')",40000,'the first page'); return d; };
    d.project=async id=>{ await d.ev("void openProject("+JSON.stringify(id)+").catch(e=>{ window.__e=String(e&&e.stack||e); })"); await d.until("view==='project'&&P&&!P.__half&&P.id==="+JSON.stringify(id)+"&&!document.querySelector('.loading')",40000,'the project '+id); return d; };
    d.offline=v=>c.setOffline(v);
    // everything is sent
    d.sent=(ms)=>d.until("!OQ.all.length&&!OQ.state",ms||20000,'everything sent');
    // time passes: what waits on this device was typed ms earlier than it was
    d.earlier=async ms=>{ await d.p.evaluate(ms=>{ for(const k of Object.keys(localStorage)) if(/^babyQe_/.test(k)){ const o=JSON.parse(localStorage.getItem(k)); for(const f of ['t','h','y','yh']) if(o[f]) o[f]-=ms; localStorage.setItem(k,JSON.stringify(o)); } },ms); await d.ev('OQ.load()'); };
    d.asked=async()=>JSON.parse(await d.ev("JSON.stringify(OQ.bad.map(o=>({path:o.path.split('/').slice(4).join('/'),ask:o.ask,why:o.why})))"));
    // the button in "Not saved": yes | again | del | copy, for the n-th line
    d.press=async(q,n=0)=>{ await d.ev('netInfo()'); await d.p.waitForSelector('.nq-bad [data-q='+q+']'); await d.p.locator('.nq-bad [data-q='+q+']').nth(n).click(); await W.wait(400); };
    d.shut=async()=>{ for(let n=0;n<5;n++) if(!await d.p.evaluate(()=>{ const o=[...document.querySelectorAll('.modal-ov')].pop(), x=o&&o.querySelector('[data-x]'); if(x) x.click(); return !!x; })) break; };
    d.close=()=>c.close(); return d; };
  // time passes: what stands on the server under this path was typed and saved ms earlier
  W.earlier=async(p,at,ms)=>{ const a=[p.home,at,ms+' milliseconds']; await st.sql('update public.documents set updated_at=updated_at-$3::interval, created_at=created_at-$3::interval, typed=typed-$3::interval where company=$1 and path=$2',a);
    await st.sql("update public.history h set at=at-$3::interval, typed_at=typed_at-$3::interval, times=(select jsonb_object_agg(key,value::timestamptz-$3::interval) from jsonb_each_text(times)) where company=$1 and path=$2",a); };
  // the same for a whole project (or for all below an address)
  W.old=async(p,under,ms)=>{ const a=[p.home,under,ms+' milliseconds']; await st.sql('update public.documents set updated_at=updated_at-$3::interval, created_at=created_at-$3::interval, typed=typed-$3::interval where company=$1 and starts_with(path,$2)',a);
    await st.sql("update public.history h set at=at-$3::interval, typed_at=typed_at-$3::interval, times=(select jsonb_object_agg(key,value::timestamptz-$3::interval) from jsonb_each_text(times)) where company=$1 and starts_with(path,$2)",a); };
  // {name, floors:[…], …} as records: a project with rooms and lines, the same in every test
  W.big=(rooms,items)=>{ const t=1760000000000, KIND=['bedroom','living','kitchen','bathroom'], X=require('./lines.json'), L=[['',{kind:'project',name:'Villa Erbil',client:'Mr. Karwan',location:'Erbil',currency:'IQD',curs:['IQD','USD'],fx:1310,scope:'building',wallHeightDefault:2.8,ohPct:7,profitPct:10,createdAt:t,updatedAt:t}],
      ['/floors/F1',{name:'Ground Floor',repeat:1,sortOrder:0,createdAt:t}],['/floors/F2',{name:'First Floor',repeat:3,sortOrder:1,createdAt:t+1}]];
    for(let i=0;i<rooms;i++){ const a=+(3+i%5*0.35).toFixed(2), w=+(2.8+i%7*0.21).toFixed(2); L.push(['/rooms/R'+i,{name:'Room '+i,type:KIND[i%4],floorId:i%2?'F2':'F1',unitId:null,wallHeightM:2.8,source:'manual',openings:[{kind:'door',widthM:0.9,heightM:2.1,count:1},{kind:'window',widthM:1.2,heightM:1.2,sillM:0.9,count:1+i%2}],shape:'rect',lengthM:a,widthM:w,floorAreaM2:+(a*w).toFixed(4),wallPerimeterM:+(2*(a+w)).toFixed(4),sortOrder:i,createdAt:t+i}]); }
    for(let i=0;i<items;i++) L.push(['/lineItems/L'+i,Object.assign({},X[(i+(i/rooms|0))%X.length],{roomId:'R'+i%rooms,unitId:null,floorId:null,createdAt:t+i})]);
    return L; };
  W.load=async(p,id,L)=>{ await W.put(p,'p/'+id,L[0][1]); await W.many(L.slice(1),x=>W.put(p,'p/'+id+x[0],x[1])); };
  W.end=async()=>{ if(W.errs.length){ W.bad++; console.log('FAIL errors on the page:\n     '+[...new Set(W.errs)].slice(0,8).join('\n     ')); } await b.close().catch(()=>{}); await s.stop(); await st.stop(); fs.rmSync(dir,{recursive:true,force:true}); console.log('\n'+W.good+' pass, '+W.bad+' fail ('+Math.round((Date.now()-t0)/1000)+' s)'); process.exit(W.bad?1:0); };
  return W; };
// a test that stops in the middle is a failure
module.exports.go=(f,o)=>{ let W; (async()=>{ W=await module.exports(o); await f(W); await W.end(); })().catch(async e=>{ console.log('STOP '+(e.stack||e)); if(W){ W.bad++; console.log([...new Set(W.errs)].slice(0,8).join('\n')); await W.b.close().catch(()=>{}); await W.st.stop(); } process.exit(2); }); };
