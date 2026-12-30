/* ============================================================
   v27 — works on poor internet
   · every save is tried; if the connection is down or too slow it is
     kept on this device and sent automatically when the signal returns
   · new records get their id on the device, so a save can be retried
     safely without making duplicates
   · the rules of the waiting list are in oq_core.js; here are its ties
     to the page: network, badge, messages, the Connection window
   · the site data last loaded stays readable while offline
   ============================================================ */
const oqId=()=>{ const a=new Uint8Array(16); crypto.getRandomValues(a); const c="abcdefghijkmnpqrstuvwxyz23456789"; return "o"+Array.from(a,b=>c[b%c.length]).join(""); };
const netErr=e=>saveErr(e)==="net";   // rules_core.js: how the answers are told apart
const readErr=e=>netErr(e)||saveErr(e)==="signin";   // nothing can be read now, but the copy on this device can
const askNow=f=>netOnline?Promise.race([f().catch(()=>null),new Promise(r=>setTimeout(()=>r(null),4000))]):Promise.resolve(null);
const withTO=(p,ms,late)=>new Promise((res,rej)=>{ const t=setTimeout(()=>{ rej(new Error("timeout")); if(late) late(); },ms); p.then(v=>{ clearTimeout(t); res(v); },e=>{ clearTimeout(t); rej(e); }); });
// For questions: a weak line is slow, not dead. While answers to the other questions keep coming in, this one is not given up (45 seconds at the most): twenty lists share the line when a project is opened
let heardAt=0; const withLine=(p,ms/*w:,most:w*/)=>new Promise((res,rej)=>{ const t0=Date.now(); let t=0; const look=()=>{ const now=Date.now(), left=Math.min(Math.max(heardAt,t0)+ms,t0+Math.max(ms,/*w:most||:w*/45000))-now; if(left>0) t=setTimeout(look,left); else rej(new Error("timeout")); }; look(); p.then(v=>{ clearTimeout(t); heardAt=Date.now(); res(v); },e=>{ clearTimeout(t); rej(e); }); });
const CACHE_OK=p=>/^w\/(?![^/]+\/x\/c)/.test(p)||(uid&&(p==="u/"+uid||p==="u/"+uid+"/p"));
function cPut(path,val){ if(!CACHE_OK(path)) return; try{ const s=JSON.stringify(val); if(s.length<1500000) localStorage.setItem("babyC_"+path,s); }catch(e){} }
function cGet(path){ try{ const s=localStorage.getItem("babyC_"+path); return s?JSON.parse(s):null; }catch(e){ return null; } }
//@{full
// the last whole copy of a site, in one piece (wkRead in features3.js): {at: the time in its door, parts: their names, "" = numbered as before 3.2.3, s: the text}
function copyPut(base,at,parts,s){ const n="babyC_"+base; try{ localStorage.setItem(n+"copy",[at,parts,s].join("|")); Object.keys(localStorage).forEach(k=>{ if(k.indexOf(n+"c")===0&&k!==n+"copy") localStorage.removeItem(k); }); }catch(e){} }
function copyGet(base){ let t=null; try{ t=localStorage.getItem("babyC_"+base+"copy"); }catch(e){} if(!t) return null; const a=t.indexOf("|"), b=t.indexOf("|",a+1); return {at:+t.slice(0,a),parts:t.slice(a+1,b),s:t.slice(b+1)}; }
//@}
const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
function docSnap(exists,data){ return {exists,data:()=>clone(data)}; }
function colSnap(list){ return {docs:list.map(x=>({id:x.id,exists:true,data:()=>clone(x.data)}))}; }
// ---------- what the server held last ----------
// The stored copies follow every change the server took (also one from the list): without signal the person sees what he sent. The records of the open project are remembered while it is open: Undo needs them without signal
const seen={root:null,m:new Map(),cols:new Set()}, tookLog=[]/*w:, seenLate=new Set():w*/; let tookN=0;
const seenOk=p=>{ if(!projRoot) return false; if(seen.root!==projRoot){ seen.root=projRoot; seen.m.clear(); seen.cols.clear(); } return p===projRoot||p.indexOf(projRoot+"/")===0&&!/^\/(log|versions)(\/|$)/.test(p.slice(projRoot.length)); };
function tookIn(o){ /*w:DEV.took(o); if(o.add) placeNew(o.path); seenLate.add(o.path); :w*/const n=o.path.lastIndexOf("/"), col=o.path.slice(0,n), id=o.path.slice(n+1), gone=o.op==="delete";
  if(CACHE_OK(o.path)){ const c=cGet(o.path); if(c) cPut(o.path,{exists:!gone,data:OQ.over(o,c.data)}); }
  if(CACHE_OK(col)){ const L=cGet(col), i=Array.isArray(L)?L.findIndex(x=>x.id===id):-1; if(i>=0){ if(gone) L.splice(i,1); else L[i].data=OQ.over(o,L[i].data); cPut(col,L); } else if(Array.isArray(L)&&o.op==="set"){ L.push({id,data:o.data}); cPut(col,L); } }
  if(seenOk(o.path)){ if(o.op!=="update") seen.m.set(o.path,JSON.stringify(gone?null:o.data)); else if(seen.m.has(o.path)) seen.m.set(o.path,JSON.stringify(OQ.over(o,JSON.parse(seen.m.get(o.path))))); } }
// an answer of the server; what it took after the question was asked is put on top (n0 = tookN at that moment)
function heard(path,val,n0){ /*w:DEV.put(path,val); if(seenLate.size) (Array.isArray(val)?val.map(x=>path+"/"+x.id):[path]).forEach(p=>seenLate.delete(p)); :w*/cPut(path,val); if(Array.isArray(val)){ if(seenOk(path+"/x")){ seen.cols.add(path); val.forEach(x=>seen.m.set(path+"/"+x.id,JSON.stringify(x.data))); } } else if(seenOk(path)) seen.m.set(path,JSON.stringify(val.exists?val.data:null));
  tookLog.forEach(x=>{ if(x.n>=n0&&(x.o.path===path||x.o.path.slice(0,x.o.path.lastIndexOf("/"))===path)) tookIn(x.o); }); }
/*@{web
// … also on top of a list that the page is given: what went out while the list was on its way would be undone on the screen, and the totals with it
const tookSince=(col,n0)=>tookLog.filter(x=>x.n>=n0&&x.o.path.slice(0,x.o.path.lastIndexOf("/"))===col).map(x=>x.stand?Object.assign({},x.o,{data:x.stand}):x.o);
//@}*/
function lastSeen(path){ if(!seenOk(path)) return null; const s=seen.m.get(path); if(s!==undefined){ const d=JSON.parse(s); return {exists:d!==null,data:d}; } return seen.cols.has(path.slice(0,path.lastIndexOf("/")))?{exists:false,data:null}:null; }
// ---------- the list ----------
// is the site link of this phone closed (true), or is the person not in the team any more ("out")? Asked for at most once a minute, before something is written; without an answer it counts as open
const linkAt=new Map(); const linkSeen=(k,shut)=>linkAt.set(k,{at:Date.now(),shut});
async function linkGone(k){ const l=linkAt.get(k); if(l&&Math.abs(Date.now()-l.at)<60000) return l.shut; if(!rawDb||!navigator.onLine||!netOnline) return false; try{ const [s,b]=await withTO(Promise.all(["meta","b/"+uid].map(x=>rawDb.doc("w/"+k+"/x/"+x).get())),4000), shut=!s.exists||!b.exists&&"out"; linkSeen(k,shut); return shut; }catch(e){ linkSeen(k,false); return false; } }
let rawDb=null, nfT=0, oqOwe=null, freedAt=0;
/* ---------- the pair of currencies of a change ----------
   "IQD" and "USD" in a record are the first and the second currency of its project, and another device may have changed these since this page read the project. So a change that holds money says for which pair
   it was entered: cu = [the project, the pair, 1 = a new record, what the list "Not saved" has to know beside the data]. Before it is sent the project is asked, once in five seconds for all changes.
   Whoever changes the currencies waits longer than that before the first amount is converted (convGo in features21.js). */
let CU_OWN=null, pairAt=null, pairT=0, pairRuns=false;   // pairAt = {root, t: asked at, q: the record of the project, null = gone, undefined = no answer} · pairRuns: the other device is still at it
const pairMoved=(home,pair)=>!home?"nogo":home.kind==="teamref"||home.convJob||projCurs(home).join()!==pair?"curs":"";
function cuOf(path,op,d,made,lines,saw){ const p=P, root=projRoot; if(op==="delete"||!d||!p||!p.id||!root||path!==root&&path.indexOf(root+"/")) return null; const own=path===root, col=own?"_project":path.slice(root.length+1).split("/")[0], more={};
  CU_OWN=CU_OWN||new Set(MONEY._project.flatMap(e=>e.slice(0,2)).filter(Boolean).map(f=>f.split(".")[0]).concat("fx","baseCur")); if(own?!Object.keys(d).some(k=>CU_OWN.has(k)):!MONEY[col]&&!(made&&(d.making||{}).hand)) return null;   // a copy made by hand: with its first record all of it is held back
  /*w:if(op==="update"&&!own&&MONEY[col]&&!MONEY[col].some(e=>e.slice(0,2).some(f=>f&&f!=="total"&&d[f.split(/[.[]/)[0]]!==undefined))) return null; :w*/const was=(lastSeen(path)||{}).data||{};
  if(own) more.prices=[["matPrices",k=>k.split("|")[0]],["wages",k=>k==="_default"?"Daily wage":k]].flatMap(([f,name])=>{ const a=saw&&saw.f===f&&saw.k!=null?Object.assign({},was[f],{[saw.k]:saw.v}):d[f]||was[f]||{}, c=d[f+"Cur"]||was[f+"Cur"]||{}, b=was[f]||{}, e=was[f+"Cur"]||{}, L=lines&&Object.assign({},lines[f],lines[f+"Cur"]); return d[f]||d[f+"Cur"]?Object.keys(a).filter(k=>(!L||oqHas(L,k))&&a[k]!=null&&(a[k]!==b[k]||c[k]!==e[k])).map(k=>[name(k),a[k],c[k]||baseCur()]):[]; }).concat(d.fuelPrice!=null?[["Fuel price per litre",d.fuelPrice,d.fuelCur||was.fuelCur||baseCur()]]:[]).slice(0,40);
  else (MONEY[col]||[]).forEach(([f,c])=>{ if(f&&c&&d[f]!==undefined&&d[c]===undefined) more[c]=was[c]||baseCur(); });
  if(navigator.onLine&&netOnline&&!OQ.waiting.length) pairAsk(root,true); return {cu:[root,projCurs(p).join(),made?1:0,more]}; }
// old: an answer of the last 5 seconds will do. Is it 2 seconds old, the next one is fetched meanwhile, so that copying a floor on a slow line does not stop every 5 seconds
function pairAsk(root,old){ if(!rawDb) return pairAt; const a=pairAt, age=x=>x&&x.root===root?Math.abs(Date.now()-x.t):1/0; if(old&&age(a)<5000){ if(age(a)>2000&&!a.next){ pairAt=null; a.next=pairAsk(root); pairAt=a; } return a; } if(old&&a&&age(a.next)<5000) return pairAt=a.next;
  const x=pairAt={root,t:Date.now()}, get=()=>withTO(rawDb.doc(root).get(),4000).then(s=>s.exists?s.data():null);
  x.q=get().then(async d=>d||(await pause(1500),get())).catch(()=>{ const n=Date.now(); x.no=n-x.t<3500?2:1; x.t=n; }); return x; }   // one answer "not there" is no proof
async function pairNow(o){ if(!rawDb||!navigator.onLine) return ""; const [root,pair]=o.cu/*w:, moved=d=>o.paths?d&&d.convJob?"curs":"":pairMoved(d,pair):w*/, x=pairAsk(root,true), no=x.no; let d=await x.q; if(no&&(no>1||o.st!=="now")) d=await pairAsk(root).q;   // there was no answer a moment ago, and the line is back
  if(d!==undefined&&/*o:*/pairMoved(d,pair)/*:o*//*w:moved(d):w*/&&(o.re||o.t>=x.t)) d=await pairAsk(root).q;   // entered after that answer: this page may have changed the currencies itself
  const why=d===undefined?"":/*o:*/pairMoved(d,pair)/*:o*//*w:moved(d):w*/; if(why){ pairRuns=!!(d&&d.convJob); clearTimeout(pairT); pairT=setTimeout(pairSee,300,root,d); } return why; }
// the page is behind: it reads the project again as soon as nothing is typed, open or saving (NEWS in actions.js). Is the project gone, it says so and goes Home
function pairSee(root,d){ const p=P, again=ms=>{ clearTimeout(pairT); pairT=setTimeout(pairSee,ms,root,d); }; if(!p||projRoot!==root||!openPlace()||d&&d.kind!=="teamref"&&projCurs(p).join()===projCurs(d).join()&&!p.convJob===!d.convJob) return;
  if(document.hidden||newsOn||OQ.waiting.length||!quiet()) return again(500); if(d) readNews(p,root).then(ok=>{ if(!ok) again(5000); }); else projGone(p,root).then(()=>{ if(!quiet()) again(500); }); }
// the server does not have the record of a change: is it the whole project that was deleted? Without an answer it counts as the record alone
async function homeGone(o,e){ const m=/^(t\/[^/]+\/x\/meta|u\/[^/]+\/p\/[^/]+)(\/|$)/.exec(o.path); if(refusedWhy(e)!=="gone"||!m||!rawDb) return false; const d=await pairAsk(m[1]).q; if(d===null){ clearTimeout(pairT); pairT=setTimeout(pairSee,300,m[1],d); } return d===null; }
const GATE=()=>typeof WEB_GATE==="undefined"?null:WEB_GATE;
/*@{web
// the online edition: every save names the revision it rests on and the moment it was typed (web_store.js); the account is asked before something goes out (web_state.js)
const STORE=WEB_STORE.forList({db:()=>{ if(!rawDb) throw new Error("offline"); return rawDb; }, typedAt:o=>GATE().typedAt(o), made:oqMade, fit:(p,d)=>/\/lib\/r_[^/]+$/.test(p)?libNow(d):d, wait:withTO, doubt:()=>GATE().doubt()});
//@}*/
const OQ=oqMake({ tab:oqId().slice(1,9), uid:()=>uid, now:()=>Date.now(), random:Math.random, wait:ms=>new Promise(r=>setTimeout(r,ms)), saveErr:e=>saveErr(e), full:e=>!copying&&/*w:!!(e.note="What you typed is kept. Tap the connection badge to see it."):w*//*o:*/refusedWhy(e)==="full"/*:o*/, online:()=>navigator.onLine/*w:&&(netOnline||lineShut()):w*/,
  storage:/*w:TWICE:w*//*o:*/{get length(){ return localStorage.length; },key:i=>localStorage.key(i),getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)}/*:o*/,
  locks:typeof navigator.locks==="object"&&navigator.locks&&navigator.locks.request?navigator.locks:null,
/*@{web
  send:(o,cur,live)=>STORE.send(o,cur,live), may:()=>GATE().may(), heard:()=>GATE().now.heard,
//@}*/
//@{old
  // the online store can give up a save that takes too long, so that it does not arrive after a later one
  send:o=>{ if(!rawDb) return Promise.reject(new Error("offline")); const ref=rawDb.doc(o.path), c=rawDb.abortable===true&&typeof AbortController!=="undefined"?new AbortController():null, a=o.op==="delete"?[]:[clone(o.data)]; if(c) a.push(c.signal);
    return withTO(oqPut(ref,o.op,o.path,a,{made:oqMade,net:netErr,wait:ms=>new Promise(r=>setTimeout(r,ms))}),15000,()=>{ if(c) c.abort(); }); },
//@}
  // what the server holds now, for "Try again"; what it has taken goes into the copies on this device
/*@{web
  // stand: the whole record as it stands there now, with what another device has changed in it
//@}*/
  peek:/*w:async o=>STORE.peek(o):w*//*o:*/async o=>{ if(!rawDb) throw new Error("offline"); const s=await withTO(rawDb.doc(o.path).get(),12000), d=s.exists?clone(s.data()):null; return /\/lib\/r_[^/]+$/.test(o.path)?libNow(d):d; }/*:o*/, near:async o=>{ if(!rawDb) throw new Error("offline"); const c=rawDb.collection(o.path.slice(0,o.path.lastIndexOf("/"))); let s=null;   // only the movements of this delivery or request: the store of a big site is a long list for a slow line
    try{ if(c.where) s=await withTO(c.where(o.near[0],"==",o.near[1]).get(),12000); }catch(e){ if(netErr(e)) throw e; } return (s||await withTO(c.get(),12000)).docs.map(d=>d.data()); }, took:/*o:*/o/*:o*//*w:(o,stand):w*/=>{ tookLog.push({n:tookN++,o/*w:,stand:w*/}); if(tookLog.length>300) tookLog.shift(); tookIn(o);/*w: if(stand) DEV.put(o.path,{exists:true,data:stand}); :w*/ },
  // who is signed in now (null = not known, "" = nobody)
  who:async direct=>{ if(GATE()) return GATE().who(); if(direct||!userCap) return uid; try{ return await withTO(userCap.id(),3000)||null; }catch(e){ return null; } },
  // what he wrote while he was in the team still goes out; what he writes afterwards does not
  shut:async(o,direct)=>{ const k=o.path.split("/")[1], gone=await linkGone(k); if(gone) siteGone(k,gone); return gone==="out"&&!direct?false:gone; },
  pair:pairNow, gone:homeGone,
  renew:async()=>GATE()?GATE().renew():"gone", account:async e=>GATE()?GATE().account(e,uid):"open",
  /*w:wrote:o=>{ ugWrote(o); askNote(o); }, mine:(o,seen)=>ugYes(o,seen), :w*/changed:()=>oqChanged(), soon:()=>netFlushSoon(), onFull:()=>{ if(!document.querySelector(".oq-msg.full")) oqMsg("full","This phone's storage is full. Your last changes are kept only while this page stays open. Do not close it until the signal returns."); },
  onFreed:()=>{ if(Date.now()-freedAt<60000) return; freedAt=Date.now(); toast(T("Offline copies of site data were removed from this phone to make room for your unsent work.")); },
  onState:(st,was)=>{ if(!st||st===was) return; if(GATE()) GATE().stopped(st); else oqMsg("state",oqStateText(st)); }, onDone:oqDone, onElsewhere:o=>{ if(oqHere(o)){ oqOwe=openPlace(); oqChanged(); } } });
/*@{web
const oqStateText=st=>({signin:"Your sign-in has run out. Your work is kept on this device and is sent after you sign in.",other:"Another person is signed in on this device now. Close the app and open it again.",choose:"Please choose a password first. Your work is kept on this device and is sent afterwards.",old:"This version is too old to save. Your work is kept on this device and is sent after the update."}[st]||"Your account cannot save at the moment. Your work is kept on this device. Contact the owner of the app.");
// why nothing is sent although this device has a signal: "resting" (the server sleeps, or takes nothing new), "maintenance" (closed by the owner), "" = it is simply the line
const netWhy=()=>{ const n=navigator.onLine&&GATE().now; return !n?"":n.word==="maintenance"?"maintenance":n.why||(saveNo>1&&OQ.all.length?"resting":""); };
const NET_WHY={resting:"The server is resting. Your work is kept on this device and is sent by itself when it is awake again.",maintenance:"The app is closed for maintenance. Your work is kept on this device and is sent afterwards."};
GATE().now.onWhy=()=>{ paintNet(); if(netWin) netWin(); };
// Every answer comes by here. A question without an answer: this device is offline. A save that failed says nothing about reading: when the server answered, only the sending rests (saveNo);
// when it did not, the account is asked first. saveNo: how often in a row, 2 at once for an answer that says "not now"
let saveNo=0; GATE().now.onSaid=(e,read)=>{ if(!e){ GATE().line(true); if(!uid||GATE().open) netOnline=true; if(!read&&saveNo){ saveNo=0; paintNet(); } return; } if(!netErr(e)) return; if(read||e.status===540||e.status===402) return goneOffline(e);
  if(e.status){ saveNo=2; return paintNet(); } saveNo++; GATE().now.ask(8000).then(w=>{ if(w===null) goneOffline(e); else paintNet(); }); };
// for the owner's page: how many changes wait on this device, and since when, by the server's clock
GATE().unsent=()=>{ const L=OQ.all; return {n:L.length,since:L.length?L.map(o=>GATE().typedAt(o)).sort()[0]:null}; };
//@}*/
//@{old
const oqStateText=st=>st==="signin"?(GATE()?"Your sign-in has run out. Your work is kept on this computer and is sent after you sign in.":"Please sign in to Claude again, then reload this page. Your work is kept on this device."):st==="other"?"Another person is signed in on this device now. Reload this page.":"Your account cannot save at the moment. Your work is kept on this device. Contact the owner of the app.";
//@}
// a red message under the top bar; the one about the full storage stays until everything is written down
function oqMsg(kind,text){ document.querySelectorAll(".oq-msg."+kind).forEach(x=>x.remove()); const el=document.createElement("div"); el.className="oq-msg "+kind; el.setAttribute("role","alert"); el.innerHTML="<span>"+h(T(text))+"</span>"; const x=document.createElement("button"); x.className="icon-btn"; x.setAttribute("aria-label",T("Close")); x.textContent="×"; x.onclick=()=>el.remove(); el.append(x); document.body.appendChild(el); if(kind!=="full") setTimeout(()=>el.remove(),15000); }
// does the change belong to the project or site that is open?
//@{full
const siteHere=p=>view==="worker"&&!!wk&&p.indexOf("w/"+wk.key+"/x/")===0, siteGone=(k,how)=>{ if(!siteHere("w/"+k+"/x/")) return; if(how==="out") wkOut(wk); else wk.shut=true; };
// an entry of a site link that was reset, on a phone that has joined the new one: the key of the new link
const siteNew=o=>view==="worker"&&wk&&o.ask==="link"&&(wk.was||[]).concat(wk.shut?[]:wk.key).includes(o.path.split("/")[1])?wk.key:"";
// a day of attendance: the names of the workers and their marks. Without the open site: the names of the last copy of that site on this phone
const oqAtt=o=>{ const d=o.data||{}; if(!/\/att\/[^/]+$/.test(o.path)) return []; const f=L=>(L||[]).reduce((m,w)=>m.set(w.id,w.name),new Map()); let N=f(view==="worker"&&wk?wk.data.workers:workers); const ks=Object.keys(d).filter(k=>/^m_/.test(k)); if(ks.some(k=>!N.has(k.slice(2)))) try{ const c=copyGet(o.path.replace(/att\/[^/]+$/,"")); if(c) N=new Map([...f(JSON.parse(c.s).workers),...N]); }catch(e){}
  return [fmtDate(d.date||o.path.split("/").pop())].concat(ks.map(k=>(N.get(k.slice(2))||T("Worker"))+": "+(d[k]?T({p:"Present",h:"Half day",a:"Absent"}[d[k]]||d[k]):"—"))); };
const oqHere=o=>{ const w=view==="worker"&&wk?wk.key:P&&P.siteKey, r=view==="worker"?"":P&&projRoot; return !!openPlace()&&!!(r&&(o.path===r||o.path.indexOf(r+"/")===0)||w&&o.path.indexOf("w/"+w+"/")===0); };
// a list of this site that was never read on this phone is not an empty list: siteMiss notes it, the page says so (renderWorker) and asks for it again by itself (wkGapSoon in features20.js). siteRead: it came. In the office the lists of the site stand in GOT (features4.js)
const siteMiss=path=>{ if(!path||!siteHere(path)||wk.got&&wk.got.has(path)) return; (wk.miss=wk.miss||new Set()).add(path); wkGapSoon(); }, siteRead=path=>{ if(!siteHere(path)) return; (wk.got=wk.got||new Set()).add(path); if(wk.miss) wk.miss.delete(path); }, siteUnread=path=>view==="worker"?!!(wk&&wk.miss&&wk.miss.has(path)):GOT.get(path)===false;
//@}
//@{boq
const siteHere=()=>false, siteGone=()=>{}, siteNew=()=>"", oqAtt=()=>[], siteMiss=()=>{}, siteRead=()=>{};
const oqHere=o=>!!openPlace()&&(o.path===projRoot||o.path.indexOf(projRoot+"/")===0);
//@}
// the waiting list lives in the browser's own store. The first time something waits, the browser is asked to keep it (it may say no)
let keepAsked=false; const askKeep=()=>{ if(keepAsked||!OQ.all.length) return; keepAsked=true; try{ const p=navigator.storage&&navigator.storage.persist&&navigator.storage.persist(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} };
const onApple=()=>/iP(hone|ad|od)/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1;
function oqChanged(){ askKeep(); if(!OQ.unkept) document.querySelectorAll(".oq-msg.full").forEach(x=>x.remove()); if(!OQ.state) document.querySelectorAll(".oq-msg.state").forEach(x=>x.remove()); paintNet(); if(netWin) netWin();
  if(oqOwe&&!OQ.waiting.length){ rlOwed=oqOwe; oqOwe=null; payReload(); } }   // the screen shows again what is saved, once the list is through
let sentTo="";   // what waited here was sent for this project: it is read once more, also when nobody else has stamped it later, and rooms are looked for whose apartment is gone (roomsLost)
function oqDone(r){ if(r.sent){ toast(T("Sent {0} saved changes").replace("{0}",r.sent)); netOnline=true; }
//@{full
  if(r.sent&&!OQ.length) restClear();
  if(r.set.length) rsLate(r.set.map(o=>r.up.some(u=>u.path===o.path&&u.data.to==="client")?Object.assign({},o,{data:Object.assign({},o.data,{to:"client"})}):o)).catch(()=>{});   // asked and sent on to the client while there was no signal: he sees it for the first time now
  if(r.out.length) setTimeout(()=>toast(T(VO_ELSE),4000),r.sent?2300:0);   // only the full app has boxes that save a currency alone
//@}
  if(r.sent&&!OQ.length&&P){ sentTo=projRoot; newsRead=0; }
  if(r.sent&&!OQ.length){ [...emptied].forEach(b=>emptyCopy(b).catch(()=>{})); if(P&&view!=="worker"&&!sharedMode) scheduleShareSync(); }   // copies that have waited are older than what another device sent meanwhile: they go out once more, as the project stands now
  /*w:if(!OQ.length&&!noLine()) ugKeep(true); :w*/r.up.filter(isDims).forEach(o=>dimSent.add(o.path)); if(!OQ.length){ dimSent.forEach(p=>dimLook(p).catch(()=>{})); dimSent.clear(); }   // a size typed without a signal: the other side may be another one by now (actions.js)
  if(r.bad.length) setTimeout(()=>toast(T(r.bad.length===1?"1 change could not be saved. Tap the connection badge to see it.":"{0} changes could not be saved. Tap the connection badge to see them.").replace("{0}",r.bad.length)),r.sent?2300:0);
  if(r.ask.length&&!netWin&&!(r.ask[0].ask==="nogo"&&goneSaid())){ const a=r.ask[0].ask; toast(T(a.twin?SHUT.twin:a==="link"||a==="out"||oqPair(a)?a==="curs"&&pairRuns?CONV_WAIT:SHUT[a]:"A change was not sent because the record was changed later. Tap the connection badge to see it."),6000); }
  if(r.bad.concat(r.re,r.ask).some(oqHere)) oqOwe=openPlace(); oqChanged(); }
// no answer: the stored copy with the waiting changes over it. Without a stored copy the answer holds only what waits here and says so (queueOnly); an answer from the stored copy says so too (kept);
// a list of the site is then not answered at all: the site app keeps the list it shows (siteKept)
function wrapQueue(raw){
  if(!raw||raw.__q) return raw;
  const pass=(t,k)=>{ const v=t[k]; return typeof v==="function"?v.bind(t):v; };
  let oldSaw=null;   // asked twice in a row, by the handler and then by Undo: one answer is enough
  const onPhone=p=>siteHere(p)?{site:1}:null, mayBeLate=p=>/^w\/[^/]+\/x\/[rs]\//.test(p)?{late:1}:null;   // reports and movements of the store say when they had to wait (oqLateMark)
  const docW=path=>{ const ref=raw.doc(path); return new Proxy({},{get(_,k){
    // after the data {how:{…}} may follow (write in oq_core.js) and, last, the question of Undo for the old value. delete({draft:1}): only while it is a draft (oqPaper)
    if(k==="set"||k==="update"||k==="delete") return (...a)=>{ const is=x=>x&&typeof x==="object", how=(k==="delete"?a:a.slice(1)).find(x=>is(x)&&x.how); return OQ.write(path,k,k==="delete"?a.find(x=>is(x)&&x!==how)||null:a[0],a.find(x=>typeof x==="function"),Object.assign({},how&&how.how,onPhone(path),mayBeLate(path),cuOf(path,k,a[0],false,how&&how.how.lines,how&&how.how.saw))); };
    // the record as it is before the change "till" (or now), for Undo: null = there is none, undefined = not known. near: only from what this page knows. how.server: the server said so, just now
    if(k==="old") return async(till,near,how)=>{ let c=oldSaw&&oldSaw.path===path&&oldSaw.n===tookN&&Date.now()-oldSaw.at<1000&&navigator.onLine&&netOnline?oldSaw.c:null; if(!c&&!near&&navigator.onLine&&netOnline) try{ const n=tookN, s=await withTO(ref.get(),12000); c={exists:!!s.exists,data:s.exists?s.data():null/*w:,rev:s.rev:w*/}; heard(path,c,n); oldSaw={path,n,at:Date.now(),c}; }catch(e){ if(!netErr(e)) throw e; goneOffline(); }
      if(c&&how) how.server=true; if(!c) c=lastSeen(path); if(!c&&!OQ.onDoc(path).some(o=>o.op!=="update"&&(!till||o.id<till))) return undefined; const p=OQ.pendDoc(path,c,till); /*w:if(p.ex&&c&&c.rev!=null&&!OQ.onDoc(path).some(o=>!till||o.id<till)) return STORE.sure(p.d,c.rev); :w*/return p.ex?p.d:null; };
    if(k==="get") return async()=>{ /*w:let end=()=>{}; :w*/try{ /*w:if(noLine()) throw new Error("offline"); end=DEV.ask(path); :w*/const n=tookN, s=await withLine(ref.get(),/*o:*/12000/*:o*//*w:lineMs(path,12000):w*/); heard(path,{exists:!!s.exists,data:s.exists?s.data():null},n);/*w: end(true);:w*/ if(!OQ.onDoc(path).length) return s; const p=OQ.pendDoc(path,{exists:!!s.exists,data:s.exists?s.data():null}); return /*o:*/docSnap(p.ex,p.d)/*:o*//*w:Object.assign(docSnap(p.ex,p.d),{rev:s.rev}):w*/; }
      catch(e){ /*w:end(false); :w*/if(!readErr(e)) throw e; /*w:{ if(netErr(e)) goneOffline(e); const d=await devDoc(path); if(d) return d; } :w*/const c=cGet(path), L=OQ.onDoc(path); if(!c&&(!L.length||/^w\//.test(path)&&!L.some(o=>o.op==="set"))) throw e; const p=OQ.pendDoc(path,c); if(netErr(e)) goneOffline(); return Object.assign(docSnap(p.ex,p.d),c?{kept:true}:{queueOnly:true}); } };
    return pass(ref,k); }}); };
  const colW=path=>{ const ref=raw.collection(path); return new Proxy({},{get(_,k){
    if(k==="add") return async d=>{ /*w:if(noLine()&&path==="u/"+uid+"/p") placeLeft(); :w*/const id=oqId(); await OQ.write(path+"/"+id,"set",d,null,Object.assign({add:1},onPhone(path+"/"+id),mayBeLate(path+"/"+id),copyPart(),cuOf(path+"/"+id,"set",d,true))); return {id}; };
    if(k==="doc") return id=>docW(path+"/"+id);
    if(k==="get") return async()=>{ /*w:let end=()=>{}; :w*/try{ /*w:if(noLine()) throw new Error("offline"); end=DEV.ask(path); :w*/const n=tookN, s=await withLine(ref.get(),/*o:*/15000/*:o*//*w:lineMs(path,15000):w*/); const list=s.docs.map(x=>({id:x.id,data:x.data()})); heard(path,list,n);/*w: end(true); const late=tookSince(path,n);:w*/ if(!OQ.onCol(path).length/*w:&&!late.length:w*/) return s; return colSnap(OQ.pendCol(path,list/*w:,late:w*/)); }
      catch(e){ /*w:end(false); :w*/if(!readErr(e)) throw e; /*w:{ if(netErr(e)) goneOffline(e); const d=await devCol(path); if(d) return d; } :w*/const c=cGet(path); if(!c&&(!OQ.onCol(path).length||/^w\//.test(path))) throw e; if(netErr(e)) goneOffline(); return Object.assign(colSnap(OQ.pendCol(path,c||[])),c?{kept:true}:{queueOnly:true}); } };
    return pass(ref,k); }}); };
  const w=new Proxy({},{get(_,k){ if(k==="__q") return true; if(k==="__raw") return raw; if(k==="doc") return docW; if(k==="collection") return colW; return pass(raw,k); }});
  return w;
}
/*@{web
// ---------- without internet (design 6.4) ----------
// What this device keeps stands in DEV (web_dev.js): what the server said and what it took. The waiting changes are laid over it here, so the page reads the same as it would from the server.
//   · while there is no line the device answers at once and the server is not asked: only lineTry looks whether it is back
//   · it is back when my_state has answered (GATE().heard). Then the waiting changes go out, then the project and the list of projects are read again, and the screen changes when nothing is typed (lineBack)
//   · a project opens from here only as a whole: every list that opening it reads was read from the server on this device (DEV.mark), or the project was made here and is not sent yet
// what the device says of its line (navigator.onLine) can be wrong. It is a reason to ask the server at once, but only the server's answer counts, and then the page is told so too (GATE().line)
const noLine=()=>!netOnline;
// one part of a long list is here (web_store.js): the line works, though the list itself is not whole yet
WEB_GATE.got=()=>{ heardAt=Date.now(); };
// the server answers, but it does not let him in (sign in again, new password, too old): the device goes on answering, and the waiting list says why it waits
const lineShut=()=>/^(signin|choose|old)$/.test(GATE().now.word);
let devSaid=0, offAt=0, offSaid=0, lineAsk=null, backT=0, backOwe=false, devT=0;   // devSaid: how many answers came from this device · offAt, offSaid: since when there is no line, and devSaid at that moment
DEV.over=(o,d)=>OQ.over(o,d);
const madeHere=p=>{ const m=/^u\/[^/]+\/p\/[^/]+/.exec(p); return !!m&&OQ.all.some(o=>o.path===m[0]&&o.op==="set"&&o.add); }, canOpen=root=>!!DEV.whole(root)||madeHere(root);
// Undo and the pair of currencies look at what the page has read last (lastSeen)
const seenDev=(path,v)=>{ if(Array.isArray(v)){ if(seenOk(path+"/x")){ seen.cols.add(path); v.forEach(x=>seen.m.set(path+"/"+x.id,JSON.stringify(x.data))); } } else if(seenOk(path)) seen.m.set(path,JSON.stringify(v.exists?v.data:null)); };
async function devDoc(path){ const v=await DEV.get(path); if(!v&&!OQ.onDoc(path).some(o=>o.op==="set"&&o.add)) return null; if(v) seenDev(path,v); devSaid++; const p=OQ.pendDoc(path,v); return Object.assign(docSnap(p.ex,p.d),{kept:true}); }
async function devCol(path){ let v=await DEV.get(path); if(!v&&madeHere(path)) v=[]; if(!v) return null; seenDev(path,v); devSaid++; return Object.assign(colSnap(OQ.pendCol(path,v)),{kept:true}); }
// Without a line the server cannot say that he has as many running projects as he may. The page counts from the last answer and says it before he works a day in a project that would be refused
function placeLeft(){ const x=GATE().now.places(runNow()); if(x&&!x.left) throw Object.assign(new Error("plan_limit"),{status:402,code:"PT402",__op:"write"}); }
let placeT=0; const placeNew=p=>{ if(!/^u\/[^/]+\/p\/[^/]+$/.test(p)) return; clearTimeout(placeT); placeT=setTimeout(()=>{ if(!noLine()&&!GATE().open) GATE().now.ask(12000).catch(()=>{}); },800); };   // one more is running: the number is asked again
const DEV_NEVER="This project was never opened on this device. It needs the internet the first time.";
const DEV_SLOW="The connection is too slow at the moment, so the project did not arrive. Try again.", DEV_REST="This project was never opened on this device. It can be opened when the server answers again."; let lineSlow=false;
const neverErr=()=>Object.assign(new Error("offline"),{code:"never",__op:"read",say:netWhy()?["Server resting",DEV_REST]:lineSlow?["Slow connection",DEV_SLOW]:["No connection",DEV_NEVER]});
// a list that this device cannot answer for is waited for longer
const lineMs=(p,ms)=>DEV.ok()&&!DEV.held(p)&&!madeHere(p)?30000:ms;
// the start of the app for this person (loadProfile): opened from the device it begins without a line
let devDb=null; function devStart(){ devDb=db; if(GATE().fromDevice&&netOnline){ netOnline=false; lineGone(); }
  const pr=rawDb.project; if(pr) rawDb.project=async(id,what)=>{ const r=await pr(id,what); if(what==="delete"){ DEV.drop("u/"+uid+"/p/"+id); GATE().now.ask(12000).catch(()=>{}); } return r; };
  DEV.onBad=()=>oqMsg("dev","This device cannot keep a copy of your projects. Without internet the app cannot be opened here."); if(DEV.failed()) DEV.onBad();
  // the system has deleted the store: what stands open here is read once more, so that it is here again
  DEV.onEmpty=()=>{ if(!noLine()){ backOwe=true; clearTimeout(backT); backT=setTimeout(lineBack,2000); } }; }
// ---------- the line ----------
function lineGone(){ GATE().doubt(); offAt=Date.now(); offSaid=devSaid; clearTimeout(devT); devT=setTimeout(lineTry,2500); if(view==="dashboard"&&!P&&uid&&profile) setTimeout(()=>{ if(noLine()&&view==="dashboard"&&!P&&quiet()) render(); },50); }
// my_state is the first question. Its answer comes in through GATE().heard, also when nobody waits for it any more
function lineTry(){ if(!uid||GATE().open) return Promise.resolve(); return lineAsk=lineAsk||GATE().now.ask(20000).catch(()=>{}).then(()=>{ lineAsk=null; paintNet(); }); }
setInterval(()=>{ if(noLine()&&navigator.onLine&&!document.hidden&&!netWhy()) lineTry(); },8000);   // a device that says it has no line asks every 20 seconds only
document.addEventListener("visibilitychange",()=>{ if(!document.hidden&&noLine()) lineTry(); });
GATE().heard.push((w,was)=>{ if(!uid||GATE().open) return;
  if(w==="open"){ if(!noLine()) return; const long=!!GATE().fromDevice||devSaid!==offSaid||gapList().length||Date.now()-offAt>60000; netOnline=true; lineSlow=false; GATE().fromDevice=null; backOwe=backOwe||long; newsRead=0; clearTimeout(backT); backT=setTimeout(lineBack,0); }
  else if(w!=="maintenance"&&w!==was) setTimeout(()=>{ GATE().stopped({waiting:"closed",blocked:"closed"}[w]||w); if(lineShut()&&OQ.waiting.length&&!OQ.state) netFlush(); },0);
  paintNet(); });
async function lineBack(){ clearTimeout(backT); const again=ms=>{ clearTimeout(backT); backT=setTimeout(lineBack,ms); }; if(noLine()||GATE().open) return;
  await (OQ.state?OQ.resume():netFlush()); if(noLine()) return; if(P&&versions.failed){ versions.failed=P.__vloaded=false; if(view==="project"&&tab==="versions"&&quiet()) render(); }
  if(!backOwe){ if(!OQ.waiting.length) ugKeep(true); return void newsLook(); }
  if(OQ.waiting.length&&!netWhy()||newsOn||document.hidden||!quiet()) return again(1500);
  try{ const p=P; if(p&&openPlace()){ if(!await readNews(p,projRoot,true)&&P===p) return again(4000); } if(!quiet()) return again(1500); await loadBrand(); PH=null; WATCH=null; await loadProjects(); if(noLine()) return; if(view==="dashboard"&&!P) render(); backOwe=false; if(!OQ.waiting.length) ugKeep(true); devPaint(); }
  catch(e){ if(!readErr(e)) logError(e,"line"); if(!noLine()) again(4000); } }
// ---------- a project opens ----------
// put on last (web_late.js), around everything else that opening does
function devOpens(){ SHUT.never=DEV_NEVER; const _op=openProject; openProject=async function(id){ const root="u/"+uid+"/p/"+id, same=!!P&&P.id===id, a=arguments, go=()=>_op.apply(this,a); if(noLine()&&!same&&!canOpen(root)) await Promise.race([lineTry(),pause(4000)]);   // it may be back by now
    const from=noLine(); let r; if(from&&!same&&!canOpen(root)) throw neverErr(); const back=from&&!same?ugBackAt(root):null;
    const n=devSaid; try{ r=await go(); }catch(e){ if(from||!readErr(e)||!noLine()&&!netErr(e)) throw e; if(noLine()&&!canOpen(root)) throw same?e:neverErr(); r=await go(); }   // the line broke in the middle: once more, all of it from here; or from the server, when it is back already
    if(!from&&!same&&devSaid!==n&&noLine()&&canOpen(root)) r=await go();
    if(!P||P.id!==id) return r; if(back){ UNDO.push(...back.undo); REDO.push(...back.redo); updUndoBtns(); }
    if(devSaid===n&&!noLine()&&projRoot===root){ ugKeep(true); DEV.mark(root,[...READS].filter(x=>x[1]==="").map(x=>x[0].slice(2)).filter(p=>p.indexOf("u/"+uid+"/")===0&&!/^\/(log|versions)(\/|$)/.test(p.slice(root.length)))); devAhead(root); }
    devPaint(); return r; }; }
// What the other sheets read is fetched once behind the screen, so that they are here too
const aheadDone=new Set(); function devAhead(root){ if(aheadDone.has(root)||!DEV.ok()) return; aheadDone.add(root); setTimeout(async()=>{ for(const p of [root+"/versions",root+"/log","u/"+uid+"/ph","u/"+uid+"/tpl","u/"+uid+"/s/watch","u/"+uid+"/s/brand"]){ if(noLine()||!uid) return void aheadDone.delete(root); if(p.indexOf(root)&&DEV.held(p)) continue; try{ await (p.split("/").length%2?devDb.collection(p):devDb.doc(p)).get(); }catch(e){} } },1500); }
// The steps of Undo are in the memory of the page. While something of them waits here they are kept too, and come back when the project is opened here again without internet
let ugMine=""; function ugKeep(off){ if(off){ if(DEV.note("undo")) DEV.note("undo",null); ugMine=""; return; } if(!P||opening||!noLine()||!DEV.ok()) return; const v={root:projRoot,undo:UNDO,redo:REDO}, s=JSON.stringify(v); if(s===ugMine||s.length>3e6) return; ugMine=s; DEV.note("undo",JSON.parse(s)); }
const ugBackAt=root=>{ const n=DEV.note("undo"); return n&&n.root===root&&Array.isArray(n.undo)&&Array.isArray(n.redo)&&(n.undo.length||n.redo.length)?JSON.parse(JSON.stringify(n)):null; };
{ const _u=updUndoBtns; updUndoBtns=function(){ _u(); ugKeep(); }; }
window.addEventListener("pagehide",()=>{ if(uid&&!GATE().open){ if(UG&&noLine()) ugFlush(); DEV.flush(); } });
// ---------- what the page says ----------
// in the list of projects: without a line a project that cannot be opened here is marked
const devChip=p=>noLine()&&uid&&!canOpen("u/"+uid+"/p/"+p.id)?"<span class='chip warn' data-dev='no'>"+h(T("Not on this device"))+"</span>":"";
const DEV_LINE={"":"No internet. You see what this device had on {0}.",resting:"The server is resting. You see what this device had on {0}.",maintenance:"The app is closed for maintenance. You see what this device had on {0}."};
const devWhen=t=>dayMark(dFmt(t,{month:"short",day:"numeric"})+(LANG==="ar"||LANG==="ckb"?"، ":", ")+dFmt(t,{hour:"2-digit",minute:"2-digit"}));
// the fixed line under the top bar: from when it is what he sees, and how many changes are only on this device. Something that waits for a moment only is not worth a word
let dlT=0; function devPaint(){ let el=document.getElementById("devLine"); const L=[], on=!!uid&&!!profile&&!GATE().open; clearTimeout(dlT);
  if(on&&noLine()&&DEV.ok()){ const w=P&&DEV.whole(projRoot), at=w?w.at:(DEV.state()||{}).at; if(at) L.push(T(DEV_LINE[netWhy()]).replace("{0}",()=>devWhen(at))); }
  if(on&&OQ.waiting.length){ const wait=4000-Math.abs(Date.now()-Math.min(...OQ.waiting.map(o=>o.t))), n=OQ.waiting.length; if(wait>0) dlT=setTimeout(devPaint,wait+50); else L.push(T(n===1?"1 change is only on this device. Keep the app until it is sent.":"{0} changes are only on this device. Keep the app until they are sent.").replace("{0}",n)); }
  if(!L.length){ if(el){ el.remove(); document.body.style.removeProperty("--dl"); } return; }
  if(!el){ const bar=document.querySelector("header.topbar"); if(!bar) return; el=document.createElement("div"); el.id="devLine"; el.className="dev-line"; el.setAttribute("role","status"); bar.appendChild(el); }
  const html=L.map(t=>"<span>"+h(t)+"</span>").join(" "); if(el.__html!==html){ el.__html=html; el.innerHTML=html; } document.body.style.setProperty("--dl",el.offsetHeight+"px"); }
//@}*/
// a read that got no answer from the server and that nothing on the device can answer
const noAnswer=()=>Object.assign(new Error("offline"),{__op:"read"});
// the open project after something was added to it: without an answer the lists in memory, with the waiting changes over them
async function loadChanged(){ try{ await loadProjectData(); }catch(e){ if(!netErr(e)) throw e; listsNear(); } }
function listsNear(){ [floors,units,rooms,items]=[["floors",floors],["units",units],["rooms",rooms],["lineItems",items]].map(([n,L])=>OQ.pendCol(projRoot+"/"+n,L.map(x=>({id:x.id,data:x}))).map(x=>Object.assign({id:x.id},x.data)).sort(bySort)); }
async function netFlush(){ if(rawDb&&uid) await OQ.flush(); }
function netFlushSoon(){ clearTimeout(nfT); nfT=setTimeout(netFlush,4000); }
// a list of the site could not be read: what is on the screen stays, and the person is told
let missAt=0; function siteKept(e,old,path){ if(readErr(e)) siteMiss(path); if(view==="worker"&&netErr(e)&&Date.now()-missAt>4000){ missAt=Date.now(); errToast(e); } return old||[]; }
let netOnline=navigator.onLine; function goneOffline(/*w:e:w*/){ /*w:GATE().line(false); :w*/if(netOnline){ netOnline=false; /*w:saveNo=0; lineSlow=!!e&&e.message==="timeout"; lineGone(); :w*/paintNet(); } }
const num0=(t,n)=>h(T(t)).replace("{0}","<b class='num'>"+n+"</b>");
function paintNet(){ /*w:devPaint(); :w*/let b=document.getElementById("netBtn"); const /*w:why=netWhy(), :w*/off=!navigator.onLine||!netOnline, n=OQ.waiting.length, bad=OQ.bad.length, st=OQ.state, show=/*w:!!why||:w*/off||n>0||bad>0||OQ.unkept>0||!!st; if(!b){ if(!show) return; const acc=document.querySelector("[data-act=account]"); if(!acc) return; b=document.createElement("button"); b.id="netBtn"; b.className="net-b"; b.setAttribute("data-act","netInfo"); acc.parentNode.insertBefore(b,acc); }
  b.hidden=!show; if(!show) return; const red=bad||st||OQ.unkept, part=[];
  if(st==="signin") part.push(h(T("Sign in again")));/*w: else if(st) part.push(h(T({choose:"Choose a password",old:"New version needed",other:"Another person is signed in"}[st]||"Account closed")));:w*/ else if(OQ.unkept); /*w:else if(why) part.push("<span class='nb-dot'></span>"+h(T(why==="resting"?"Server resting":"Maintenance"))); :w*/else if(off) part.push("<span class='nb-dot'></span>"+h(T("Offline"))); else if(n) part.push("<span class='nb-spin'></span>"+h(T("Sending")));
  if(n&&!OQ.unkept) part.push("<b class='num'>"+n+"</b> "+h(T("waiting"))); if(OQ.unkept) part.push(h(T("not kept on this phone"))); if(bad) part.push(num0("{0} not saved",bad));
  b.className="net-b"+(red?" bad":(off/*w:||why:w*/?" off":"")+(n?" wait":"")); b.innerHTML="<span class='nb-t'>"+part.join(" · ")+"</span>";
  b.title=T(st?oqStateText(st):bad?"Some changes were not saved. Tap to see them.":/*w:why?NET_WHY[why]::w*/off?"No connection. Your work is kept on this device and sent when the signal returns.":"Sending your saved changes…"); }
/*@{web
// the lists of this edition: a record of the person's own (u/<person>/s/…) or of a project
const OQ_OWN={"s/cons":"Consumption rates","s/mymats":"My materials","s/watch":"Price tracker","s/brand":"Company letterhead",lib:"Rate library",tpl:"Template",p:"Project",floors:"Floor",units:"Apartment",versions:"Version"};
//@}*/
const oqLabel=p=>{ const seg=p.split("/"); const col=seg[seg.length-2]||""; return T(/*w:OQ_OWN[seg.slice(2).join("/")]||OQ_OWN[col]||:w*/{r:"Daily report",s:"Store",att:"Attendance",qc:"Inspection",df:"Defect",sf:"Safety",bq:"Request to add to the bill",rfi:"RFI",sub:"Material approval",receipts:"Money received",expenses:"Expense",purchases:"Purchase",lineItems:"Bill item",rooms:"Room",wagePays:"Wage payment",workers:"Worker",tasks:"Task",log:"Activity"}[col]||"Change"); };
const oqTime=t=>{ const hm=dFmt(t,{hour:"2-digit",minute:"2-digit"}); return new Date(t).toDateString()===new Date().toDateString()?hm:fmtDate(t)+" "+hm; };
const oqWords=o=>{ const d=o.data||{}, k=["name","title","item","mat","subject","text","desc","description","work","note","notes","reason"].find(k=>typeof d[k]==="string"&&d[k].trim()); return k?d[k].trim().replace(/\s+/g," ").slice(0,90):""; };
// numbers, with the names of the form they were typed in
const OQ_NAMES={lengthM:"Length (m)",widthM:"Width (m)",wallHeightM:"Wall height (m)",heightM:"Height (m)",floorAreaM2:"Floor area (m²)",wallPerimeterM:"Perimeter (m)",qty:"Quantity",quantity:"Quantity",vol:"Quantity",price:"Price",unitCost:"Price",labourRate:"Labour rate",wastagePct:"Waste %",amount:"Amount",total:"Amount",rate:"Rate",wage:"Daily wage",pct:"Progress",progress:"Progress",days:"Days",workers:"Workers",date:"Date"};
// an amount in the currency it was typed in, also when the project has other ones by now
const oqCur=(o,k)=>{ const e=o.cu&&(MONEY[o.path.split("/").slice(-2)[0]]||[]).find(e=>e[0]===k&&e[1]); return e?Object.assign({},o.cu[3],o.data)[e[1]]||"":""; }, oqSum=(o,v,c)=>{ const i=CUR_INFO[o.cu[1].split(",")[c==="USD"?1:0]]||CUR_INFO.USD; return i.sym+" "+fmt(v,Math.max(i.dec,num(v)%1?rateDec(v):0)); };
const oqPrices=o=>o.cu&&o.cu[3]&&o.cu[3].prices||[];
const oqVals=o=>oqPrices(o).slice(0,4).map(([n,v,c])=>T(n)+": "+oqSum(o,v,c)).join(" · ")||Object.entries(oqTyped(o)).filter(([k,v])=>(OQ_NAMES[k]||k==="net"&&oqCur(o,k))&&v!==""&&v!=null&&(typeof v==="number"||typeof v==="string"&&v.length<40)).slice(0,4).map(([k,v])=>T(OQ_NAMES[k]||"Net to pay")+": "+(typeof v==="number"&&oqCur(o,k)?oqSum(o,v,oqCur(o,k)):oqSaid(v))).join(" · ");
// what the person wrote, for Copy: the values with their names, without marks of the app
const oqText=o=>oqLabel(o.path)+" · "+oqTime(o.t)+"\n"+(oqAtt(o).join("\n")||oqPrices(o).map(([n,v,c])=>T(n)+": "+oqSum(o,v,c)).join("\n")||Object.entries(oqTyped(o)).filter(([k,v])=>v!=null&&v!==""&&!/^(id|uid|by|key|sortOrder)$|(Id|At|Key|Hash)$/.test(k)&&!(o.cu&&/^([a-zA-Z]*Cur|cur)$/.test(k))).map(([k,v])=>(OQ_NAMES[k]?T(OQ_NAMES[k]):k)+": "+(typeof v==="number"&&oqCur(o,k)?oqSum(o,v,oqCur(o,k)):typeof v==="object"?JSON.stringify(v):v)).join("\n"));
let netWin=null;
// the record was changed after this change was entered: what the person typed, and what is saved now
const oqSaid=v=>Array.isArray(v)?v.length&&v.every(p=>p&&p.trade&&p.pct!=null)?v.map(p=>T(p.trade)+" "+fmt(num(p.pct),0)+"%").join(", ").slice(0,300):null:typeof v==="number"||typeof v==="string"&&v.length<200&&!/^(data:|https?:)/.test(v)?T({p:"Present",h:"Half day",a:"Absent"}[v]||String(v)):typeof v==="boolean"?T(v?"Yes":"No"):null;
//@{old
function oqAskHtml(o){ if(siteNew(o)) return h(T("This link was changed. You can send this entry to the new link.")); if(SHUT[o.ask]) return h(T(SHUT[o.ask])); if(o.ask==="gone") return h(T("This record is not there any more, so the change cannot be saved. Copy it if you need it."));
  if(o.ask.twin){ const [by,q]=o.ask.twin, n=x=>()=>fmt(num(x),2)+" "+T(o.data.unit||""); return h(T(o.data.type==="out"?"Already handed out by {0}: {1}. Is this another {2}?":"Already received by {0}: {1}. Is this another {2}?").replace("{0}",()=>by?"@"+by:"—").replace("{1}",n(q)).replace("{2}",n(o.data.qty))); } const L=Object.keys(o.ask).map(k=>o.ask[k].map(v=>v===""||v==null?"—":oqSaid(v))).filter(x=>x[0]!=null&&x[1]!=null).slice(0,6), b=v=>"<b class='notr' dir='auto'>"+h(v)+"</b>";
  return h(T(o.op==="delete"?"This was changed after you deleted it. Delete it anyway?":"This was changed later. Replace it?"))+L.map(x=>"<div>"+h(T("Your entry"))+": "+b(x[0])+" · "+h(T("Saved now"))+": "+b(x[1])+"</div>").join(""); }
//@}
function netInfo(){ const m=modalShell(T("Connection"),"<div class='nq-w'></div>",{ok:T("Send now"),cancel:T("Close")}), w=m.box.querySelector(".nq-w"); let was=null, acted=false;
  const paint=()=>{ if(!w.isConnected){ netWin=null; return; } if(acted&&!OQ.bad.length&&!OQ.waiting.length&&!OQ.state){ netWin=null; return m.close(); } const /*w:why=netWhy(), said=why==="maintenance"&&(GATE().config||{}).message||"", :w*/off=!navigator.onLine||!netOnline, n=OQ.waiting, bad=OQ.bad, sig=[/*w:why,said,:w*/off,OQ.state,OQ.unkept,n.map(o=>o.id),bad.map(o=>o.id+(o.ask?/*o:*/"?"/*:o*//*w:JSON.stringify(o.ask):w*/:""))].join("|"); if(sig===was) return; was=sig;
    w.innerHTML="<p>"+h(T(/*w:why?NET_WHY[why]::w*/off?/*o:*/"You are offline or the signal is weak. Keep working: reports, attendance, inspections and other changes are kept on this device and sent automatically when the connection returns."/*:o*//*w:"No internet, or the signal is weak. Go on working: your changes are kept on this device and are sent by themselves when the connection is back.":w*/:"You are online."))+"</p>"+/*w:(said?"<p class='notr' dir='auto'><b>"+h(said)+"</b></p>":"")+:w*/
      (OQ.state?"<p class='nq-red'>"+h(T(oqStateText(OQ.state)))+"</p>":"")+(OQ.unkept?"<p class='nq-red'>"+h(T("This phone's storage is full. Your last changes are kept only while this page stays open. Do not close it until the signal returns."))+"</p>":"")+
      (bad.length?"<h4 class='sub-h nq-h'>"+h(T("Not saved ({0})").replace("{0}",bad.length))+"</h4><ul class='nq nq-bad'>"+/*o:*/bad.map(o=>"<li data-id='"+h(o.id)+"'><div><b>"+h(oqLabel(o.path))+"</b> <span class='muted small'>"+h(oqTime(o.t))+"</span></div>"+((w=>w?"<div class='notr' dir='auto'>"+h(w)+"</div>":"")(oqAtt(o).join(" · ")||(o.cu?[oqWords(o),oqVals(o)].filter(Boolean).join(" · "):oqWords(o)||oqVals(o))))+"<div class='small nq-why'>"+(o.ask?oqAskHtml(o):h(T(refusedText({message:o.why,code:o.code,status:o.status}))))+"</div>"+/*:o*//*w:askHtml(bad):w*/
/*o:*/        "<div class='btn-row'>"+(siteNew(o)?"<button type='button' class='btn small' data-q='move'>"+h(T("Send to the new link"))+"</button>":typeof o.ask==="string"&&!oqPair(o.ask)?"":"<button type='button' class='btn small' data-q='"+(o.ask&&!oqPair(o.ask)?"yes":"again")+"'>"+h(T(o.ask&&!oqPair(o.ask)?o.ask.twin?"Yes, save it too":o.op==="delete"?"Delete":"Replace it":"Try again"))+"</button>")+"<button type='button' class='btn small ghost' data-q='copy'>"+h(T("Copy"))+"</button><button type='button' class='btn small danger-ghost' data-q='del'>"+h(T(!o.ask||typeof o.ask==="string"?"Remove from this list":o.ask.twin?"No, remove it":"Keep what is saved"))+"</button></div></li>").join("")/*:o*/+"</ul>":"")+
      (n.length?"<h4 class='sub-h'>"+h(T("Waiting to send"))+" ("+n.length+")</h4><ul class='nq'>"+n.slice(0,40).map(o=>"<li><b>"+/*o:*/h(oqLabel(o.path))/*:o*//*w:askTitle(o):w*/+"</b> <span class='muted small'>"+h(oqTime(o.t))+"</span></li>").join("")+"</ul><p class='hint'>"+h(T(/*o:*/"Don't clear the browser data until these are sent. Photos need a connection to upload."/*:o*//*w:"Keep the app on this device until these are sent.":w*/))+"</p>"+(onApple()?"<p class='hint warn-t'>"+h(T("On an iPhone or iPad, open this page again with a signal within a few days. The phone can delete work that waits longer."))+"</p>":""):"<p class='hint'>"+h(T("Nothing waiting to send."))+"</p>");
    /*w:w.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>askPress(b,{done:()=>{ acted=true; },busy:()=>{ w.querySelectorAll("button").forEach(x=>x.disabled=true); was=null; },paint})); };:w*//*o:*/w.querySelectorAll("[data-q]").forEach(b=>b.onclick=async()=>{ const li=b.closest("li"), id=li.dataset.id, o=OQ.bad.find(x=>x.id===id); if(!o) return paint(); const q=b.dataset.q;/*:o*/
/*o:*/      if(q==="copy") return copyText(oqText(o),{select:()=>{ let ta=li.querySelector("textarea"); if(!ta){ ta=document.createElement("textarea"); ta.readOnly=true; ta.rows=4; ta.value=oqText(o); li.appendChild(ta); } ta.focus(); ta.select(); }});/*:o*/
/*o:*/      acted=true; if(q==="del") OQ.remove(id); else { w.querySelectorAll("button").forEach(x=>x.disabled=true); was=null; const k=q==="move"&&siteNew(o); await (k?OQ.move(id,k):OQ.retry(id,q==="yes")); paint(); } }); };/*:o*/
  netWin=paint; paint();/*w: document.querySelectorAll(".toast,.err-toast").forEach(x=>x.remove()); if(!noLine()&&OQ.bad.some(o=>isRec(o.ask))) OQ.fresh().catch(()=>{});:w*/
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close); m.box.querySelector("[data-ok]").onclick=async()=>{ m.close(); /*o:*/netOnline=true; paintNet();/*:o*//*w:await lineTry();:w*/ await netFlush(); /*w:if(netWhy()){ await GATE().now.ask(12000); await netFlush(); paintNet(); } if(netWhy()) return toast(T(NET_WHY[netWhy()])); :w*/if(OQ.waiting.length&&!OQ.state) toast(T("Still no connection. Will try again by itself.")); }; }
{ const _lp=loadProfile; loadProfile=async function(){ if(db&&!db.__q&&!db.__undoWrap){ rawDb=db; db=wrapQueue(db);/*w: devStart();:w*/ } OQ.load(); paintNet(); if(OQ.all.length) netFlushSoon(); await _lp();/*w: devPaint();:w*/ }; }
window.addEventListener("online",()=>{ /*o:*/netOnline=true; paintNet(); netFlush();/*:o*//*w:lineTry();:w*/ });
window.addEventListener("offline",()=>{ /*o:*/netOnline=false;/*:o*//*w:goneOffline();:w*/ paintNet(); });
window.addEventListener("storage",e=>OQ.onStorage(e));
// another tab has sent (or lost) a change: what this page remembers of that record is no longer sure
window.addEventListener("storage",e=>{ if(!e.key||e.newValue||!e.oldValue||e.key.indexOf("babyQe_")) return; try{ const p=JSON.parse(e.oldValue).path; seen.m.delete(p); seen.cols.delete(p.slice(0,p.lastIndexOf("/"))); }catch(x){} });
// asked before the page is left: a change that found no room on the device, one that waits for its turn, an action that is still saving, a window with something typed in it
window.addEventListener("beforeunload",e=>{ if(OQ.atRisk||/*w:SZ.risk():w*//*o:*/kept.length||saving||okSaid/*:o*/||winTyped()){ e.preventDefault(); e.returnValue=""; } });
setInterval(()=>{ /*w:if(noLine()) return void lineTry(); :w*/if(OQ.all.length) return netFlush(); /*o:*/if(!netOnline&&navigator.onLine) netOnline=true;/*:o*/ /*w:if(netWhy()) GATE().now.ask(12000).then(paintNet); :w*/paintNet(); },20000);
document.addEventListener("visibilitychange",()=>{ if(!document.hidden){ OQ.load(); if(OQ.all.length) netFlush(); } });
{ const _up=uploadPhotos; uploadPhotos=async function(files){ if(!navigator.onLine||!netOnline){ toast(T("Photos need a connection. The report is saved without them.")); return lostPh([],files.length,files.length); } return _up(files); }; }
Object.assign(ACT,{ netInfo:()=>netInfo() }); RO_ACTS.add("netInfo");

/* ---------------- tabs you can swipe / drag sideways ---------------- */
const CHEV=d=>"<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'><path d='"+(d<0?"M15 5l-7 7 7 7":"M9 5l7 7-7 7")+"'/></svg>";
let hsHinted=false; try{ hsHinted=sessionStorage.getItem("babyHs")==="1"; }catch(e){}
function makeScroller(el){
  if(el.dataset.hs) return; el.dataset.hs="1";
  const wrap=document.createElement("div"); wrap.className="hs-wrap"; el.parentNode.insertBefore(wrap,el); wrap.appendChild(el); el.classList.add("hs");
  const mk=(side,dir)=>{ const b=document.createElement("button"); b.type="button"; b.className="hs-b "+side; b.tabIndex=-1; b.setAttribute("aria-hidden","true"); b.innerHTML="<span>"+CHEV(dir)+"</span>"; b.onclick=e=>{ e.stopPropagation(); el.scrollBy({left:dir*Math.max(160,el.clientWidth*0.7),behavior:"smooth"}); }; wrap.appendChild(b); return b; };
  mk("l",-1); mk("r",1);
  const upd=()=>{ const max=el.scrollWidth-el.clientWidth; const sl=el.scrollLeft; const rtl=getComputedStyle(el).direction==="rtl";
    const canL=max>2&&(rtl?Math.abs(sl)<max-2:sl>2), canR=max>2&&(rtl?sl<-2:sl<max-2); wrap.classList.toggle("l",canL); wrap.classList.toggle("r",canR); };
  el.addEventListener("scroll",upd,{passive:true});
  try{ new ResizeObserver(upd).observe(el); }catch(e){ window.addEventListener("resize",upd); }
  // mouse wheel scrolls sideways
  el.addEventListener("wheel",e=>{ if(el.scrollWidth<=el.clientWidth+2||Math.abs(e.deltaX)>Math.abs(e.deltaY)) return; e.preventDefault(); el.scrollBy({left:e.deltaY,behavior:"auto"}); },{passive:false});
  // drag with the mouse (touch already swipes natively)
  let sx=0, ss=0, drag=false, down=false;
  el.addEventListener("pointerdown",e=>{ if(e.pointerType!=="mouse"||e.button!==0) return; down=true; drag=false; sx=e.clientX; ss=el.scrollLeft; window.addEventListener("pointermove",move); ENDS.forEach(t=>window.addEventListener(t,end)); });
  const ENDS=["pointerup","pointercancel"], move=e=>{ if(!down) return; const dx=e.clientX-sx; if(!drag&&Math.abs(dx)>6){ drag=true; el.classList.add("dragging"); } if(drag) el.scrollLeft=ss-dx; };
  const end=()=>{ window.removeEventListener("pointermove",move); ENDS.forEach(t=>window.removeEventListener(t,end)); down=false; if(drag){ setTimeout(()=>{ drag=false; el.classList.remove("dragging"); },0); } };
  el.addEventListener("click",e=>{ if(drag){ e.preventDefault(); e.stopPropagation(); } },true);
  // keep the open tab in view
  const center=()=>{ const on=el.querySelector(".on"); if(!on||!el.isConnected) return; const r=on.getBoundingClientRect(), c=el.getBoundingClientRect(); const d=(r.left+r.width/2)-(c.left+c.width/2); el.style.scrollBehavior="auto"; el.scrollLeft+=d; el.style.scrollBehavior=""; upd(); };
  center(); setTimeout(center,350); el.__mid=center;   // also after a change of language: right to left the strip starts on the other side
  upd();
  if(!hsHinted&&wrap.classList.contains("r")){ hsHinted=true; try{ sessionStorage.setItem("babyHs","1"); }catch(e){} wrap.classList.add("hint"); setTimeout(()=>wrap.classList.remove("hint"),2600); }
}
function enhanceScrollers(root){ (root||document).querySelectorAll("nav.tabs:not([data-hs]), .wk > .seg:not([data-hs])").forEach(makeScroller); }
{ let raf=0; new MutationObserver(()=>{ if(raf) return; raf=requestAnimationFrame(()=>{ raf=0; enhanceScrollers(document); }); }).observe(document.body,{childList:true,subtree:true}); }
