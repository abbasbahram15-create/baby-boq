/* ============================================================
   B.A.B.Y BOQ, online edition — two devices in one project (web build only)
   A page shows the project as it was read. Meanwhile the same person may have changed it on another device. Whatever is saved here says
   only what was typed here; the rest stays as the server has it.
   · SHOWN: every record as this page showed it last. slimOf compares a save with it: most forms send all their boxes
   · a list that both may change goes out entry by entry: options, doors and windows (each has a name of its own), walls (oqDeep)
   · what comes back joined with the other device's part goes into the page (joinIn)
   · a room with everything on it is deleted in one step · Undo takes a change that is still waiting out of the list
   · every answer of the server names the number of the record before it: is it another one than this page knows, somebody else has saved (news)
   ============================================================ */
// ---------- the names of doors and windows ----------
// The doors and windows of a room are a list; two devices may each add one. So every entry has a name (id): of the plan "w_" + the name it has there, a typed one a new one, given once
const isRec=o=>!!o&&typeof o==="object"&&!Array.isArray(o);
// written into the entries themselves, so the page has them too. was: the list as it was shown: an entry that stood there keeps its name
function opNames(list,was,newId){ if(!Array.isArray(list)) return list; const used=new Set(), open=[], bare=o=>{ const x=Object.assign({},o); delete x.id; return oqMark(x); };
  list.forEach(o=>{ if(!isRec(o)) return; if(o.id==null||used.has(o.id)||/^w_/.test(o.id)&&!o.wl) open.push(o); else used.add(o.id); });
  const left=(Array.isArray(was)?was:[]).filter(o=>isRec(o)&&o.id!=null&&!used.has(o.id)).map(o=>[bare(o),o.id]);
  open.forEach(o=>{ let id="w_"+o.wl; if(o.wl) for(let n=1;used.has(id);n++) id="w_"+o.wl+"."+n; else { const i=left.findIndex(x=>x[0]===bare(o)); id=i<0?newId():left.splice(i,1)[0][1]; } o.id=id; used.add(id); });
  return list; }
// a record that was made without names (a copy from the claude.ai app): every device reads the same ones, made from the entry itself
function opRead(d){ const L=d&&d.openings; if(!Array.isArray(L)||L.every(o=>!isRec(o)||o.id!=null)) return d; const n=new Map();
  return Object.assign({},d,{openings:L.map(o=>{ if(!isRec(o)||o.id!=null) return o; const c=o.wl?"w_"+o.wl:"n"+oqHash([o.kind,o.widthM,o.heightM,o.sillM].join("|")), k=n.get(c)||0; n.set(c,k+1); return Object.assign({},o,{id:c+(k?"."+k:"")}); })}); }
const opsSame=(a,b)=>{ const m=L=>(Array.isArray(L)?L:[]).map(oqMark).sort().join(); return m(a)===m(b); };   // the order of the list says nothing

// ---------- only what was typed ----------
// shown = the record as this page showed it, bare = what it shows for fields the record does not have. -> {data, how} for the waiting list (oq_core.js), or null = nothing was changed
function slimOf(path,data,how,shown,bare,newId){ const col=path.split("/").slice(-2)[0], proj=col==="p"; if(col==="rooms"&&data&&data.openings) opNames(data.openings,shown&&shown.openings,newId); if(!data||!shown||how&&(how.once||how.saw)) return {data,how};
  const has=k=>shown[k]!=null?shown[k]:bare&&bare[k]!==undefined?bare[k]:shown[k], none=v=>v==null||v==="", given=how&&how.lines||{}, other=col==="lineItems"&&data.itemId!=null&&!ugSame(data.itemId,shown.itemId), calc=how&&how.calc?()=>false:oqCalc({path,data},shown);
  const out={}, typed=[], lines=Object.assign({},given), deep=Object.assign({},how&&how.deep), had={}, along=(how&&how.along||[]).slice(); let real=false;
  Object.keys(data).forEach(k=>{ const v=data[k], old=shown[k]; if(v===undefined) return; if(oqHas(given,k)){ out[k]=v; real=true; return; }
    if(/^updated(At|By)$/.test(k)||proj&&OQ_SUMS.has(k)){ out[k]=v; real=real||proj; return; }   // the stamp of the project tells the other devices that there is something new
    if(ugSame(v,has(k))||none(v)&&none(has(k))) return;
    if(k==="plan"&&(col==="floors"||col==="units")){ const x=oqDeep(old,v); if(x.lines){ if(!Object.keys(x.lines.plan).length) return; lines.plan=x.lines.plan; if(x.deep) deep.plan=x.deep.plan; } }
    else if(k==="openings"&&col==="rooms"&&Array.isArray(v)&&v.every(isRec)&&(old==null||Array.isArray(old))||k==="opts"&&col==="lineItems"&&!other&&isRec(v)&&(old==null||isRec(old))){ const l=oqLines(old,v); if(!Object.keys(l).length) return; lines[k]=l; if(Array.isArray(v)) had[k]=Object.keys(l).reduce((m,i)=>{ m[i]=oqSeen((old||[]).find(e=>e.id===i)); return m; },{}); }
    out[k]=v; typed.push(k); if(col!=="lineItems"||!calc(k)) real=true; });   // the quantity and the total that the app has measured again are no change of the line
  if(!real) return null;
  // what belongs together goes out together, as he saw it: a price with its currency (oqSet)
  typed.forEach(k=>{ if(oqHas(lines,k)) return; oqSet({path,data:out},k).forEach(m=>{ if(m in out||proj&&OQ_SUMS.has(m)) return; const v=data[m]!==undefined?data[m]:has(m); out[m]=v===undefined?null:v; along.push(m); }); });
  const h=Object.assign({},how,Object.keys(lines).length?{lines}:null,Object.keys(deep).length?{deep}:null,Object.keys(had).length?{had}:null,along.length?{along}:null); return {data:out,how:Object.keys(h).length?h:undefined}; }
// the answer of a save that was joined with what the other device has in the same list: r.data goes into the record, field by field, while it still holds what was sent. -> the fields that are new
function joinIn(rec,sent,r){ if(!rec||!r||!r.data) return []; return Object.keys(r.data).filter(k=>{ if(!(k in sent)||!ugSame(rec[k],sent[k])||ugSame(rec[k],r.data[k])) return false; rec[k]=oqCopy(r.data[k]); return true; }); }

// ---------- the questions of "Not saved" ----------
// one for what belongs together: {key: its name, keys: the fields in it}
function openAsk(o){ const G=new Map(); Object.keys(o.ask).forEach(k=>{ const g=k.includes("/")?k:oqSet(o,k)[0]; G.has(g)?G.get(g).push(k):G.set(g,[k]); }); return [...G].map(([key,keys])=>({key,keys})); }

// ---------- the page ----------
const sameOf=p=>!!projRoot&&(p===projRoot||p.indexOf(projRoot+"/")===0&&/^\/(floors|units|rooms|lineItems)\/[^/]+$/.test(p.slice(projRoot.length)));
// the record in the memory of the page
const memOf=p=>{ if(!P||!sameOf(p)) return null; if(p===projRoot) return P; const [c,id]=p.slice(projRoot.length+1).split("/"); return {floors,units,rooms,lineItems:items}[c].find(x=>x.id===id)||null; };
const bareRec=x=>{ const d={}; Object.keys(x).forEach(k=>{ if(k!=="id"&&k!=="teamKey"&&k.slice(0,2)!=="__") d[k]=x[k]; }); return d; };
// what the page shows: address -> the record as text. A reading fills it; every save of this page goes on in it at once, and goes back when the server refuses it
const SHOWN={root:"",m:new Map()}, shownAt=p=>{ const s=SHOWN.root===projRoot?SHOWN.m.get(p):undefined; return s===undefined?null:JSON.parse(s); }, shownPut=(p,d)=>{ if(SHOWN.root===projRoot&&sameOf(p)) SHOWN.m.set(p,JSON.stringify(d)); };
const shownIs=(p,patch)=>{ const d=shownAt(p); if(d) shownPut(p,Object.assign(d,patch)); };
function shownP(snap){ if(SHOWN.root!==projRoot){ SHOWN.root=projRoot; SHOWN.m.clear(); LINKS.clear(); ownRev=childRev=0; } P.__rev=snap.rev; SHOWN.m.set(projRoot,JSON.stringify(bareRec(P))); }
// the four lists have been read. The text of the reading itself is taken where the page shows just that: nothing of this device waits for the record, and nothing was sent for it since the question
function shownAll(){ if(!P||SHOWN.root!==projRoot) return; const own=SHOWN.m.get(projRoot), waits=new Set([].concat(...OQ.all.map(o=>o.paths||[o.path]))), read=seen.root===projRoot; SHOWN.m.clear(); if(own!==undefined) SHOWN.m.set(projRoot,own);
  [["floors",floors],["units",units],["rooms",rooms],["lineItems",items]].forEach(([c,L])=>L.forEach(x=>{ const p=projRoot+"/"+c+"/"+x.id, s=read&&!waits.has(p)&&!seenLate.has(p)?seen.m.get(p):undefined; SHOWN.m.set(p,s!==undefined&&s!=="null"?s:JSON.stringify(bareRec(x))); })); }
// every save of the page comes by here before it goes out (docW in features4.js): a = what the page hands over. -> {a: what goes out, in(answer), back()}, or null = he has changed nothing.
// raw: written because of what the server holds just now (Undo, a room measured again), not because of what the page shows
function sameOut(path,k,a){ const idle={a,in:()=>{},back:()=>{}}; if(!sameOf(path)) return idle; const was=SHOWN.root===projRoot?SHOWN.m.get(path):undefined;
  if(k==="delete"&&DEL&&path!==projRoot){ DEL.add(path); return null; }   // it goes out at the end of the step, with all the others
  if(k==="delete"){ SHOWN.m.delete(path); return Object.assign(idle,{back:()=>{ if(was!==undefined&&SHOWN.root===projRoot) SHOWN.m.set(path,was); }}); }
  if(!isRec(a[0])) return idle; const i=a.findIndex((x,j)=>j>0&&isRec(x)&&x.how), h=i<0?undefined:Object.assign({},a[i].how), shown=was===undefined?null:JSON.parse(was); let data=a[0], how=h; if(h&&h.raw){ delete h.raw; how=Object.keys(h).length?h:undefined; }
  if(k==="set"){ if(/\/rooms\/[^/]+$/.test(path)) opNames(data.openings,shown&&shown.openings,oqId); shownPut(path,data); }
  else if(i<0||!a[i].how.raw){ const x=slimOf(path,data,how,shown,/\/lineItems\/[^/]+$/.test(path)&&shown?{cur:liCur(shown),labCur:liLabCur(shown),unitCost:0,labourRate:0}:null,oqId); if(!x) return null; data=x.data; how=x.how; }
  if(path===projRoot&&data.grandTotal!==undefined) ownSums=true; const old=shown&&ugPick(shown,Object.keys(data)), root=projRoot; if(k==="update"&&shown) shownPut(path,Object.assign(shown,data));
  const both=f=>{ if(projRoot!==root) return; const m=memOf(path), s=shownAt(path); if(m) f(m); if(s){ f(s); shownPut(path,s); } };
  return {a:[data].concat(how?[{how}]:[],a.filter((x,j)=>j>0&&typeof x==="function")),
    in:r=>{ if(r&&r.data) both(x=>joinIn(x,data,r)); },
    // refused: where the page still shows what he typed, it shows again what is saved. His own words stand under "Not saved"
    // The record, or the place it stands in, is not there any more: the page reads the project again
    back:e=>{ if(refusedWhy(e)==="gone") oweSoon(); if(k!=="update"||!old) return; both(x=>Object.keys(data).forEach(f=>{ if(!ugSame(x[f],data[f])||ugSame(x[f],old[f])) return; if(f in old) x[f]=oqCopy(old[f]); else delete x[f]; })); }}; }
// a new record of one of the four lists: -> what to do when it has its address
function sameNew(col,d){ const p=col+"/x"; if(!sameOf(p)||p===projRoot||!isRec(d)) return ()=>{}; if(/\/rooms$/.test(col)) opNames(d.openings,null,oqId); const s=JSON.stringify(d), root=projRoot; return id=>{ if(id&&projRoot===root&&SHOWN.root===root) SHOWN.m.set(col+"/"+id,s); }; }
// sizes that follow from the plan (how.calc). The other device may have deleted the room meanwhile: the others are measured all the same, and the page reads again
async function planSave(id,patch,how){ try{ await pdoc("rooms",id).update(patch,{how}); }catch(e){ if(refusedWhy(e)!=="gone") throw e; rooms=rooms.filter(x=>x.id!==id); oweSoon(); } }
// one line of many that are changed together (all prices by a percentage, a material replaced). A line that was deleted on the other device meanwhile does not stop the rest: it would have the change twice when he presses again. -> was it saved
async function lineSave(li,patch){ try{ const r=await pdoc("lineItems",li.id).update(patch); Object.assign(li,patch,r&&r.data); return true; }catch(e){ if(refusedWhy(e)!=="gone") throw e; return false; } }
function oweSoon(){ rlOwed=openPlace(); clearTimeout(rlTimer); rlTimer=setTimeout(payReload,300); }
// which entries of the waiting list belong to which step of Undo: the list says it at once when a save begins (wrote in features13.js)
let ugIds=null; const ugSent=(g,f)=>{ if(!g) return f(); const was=ugIds; ugIds=g.ids=g.ids||[]; try{ return f(); }finally{ ugIds=was; } }, ugWrote=o=>{ if(ugIds) ugIds.push(o.id); };
// "Use this one": what he has replaced with it is what Undo brings back
function ugYes(o,asked){ const k0=Object.keys(asked).filter(k=>!k.includes("/")); for(const L of [UNDO,REDO]) for(let i=L.length-1;i>=0;i--){ const op=L[i].ops.find(x=>x.path===o.path&&x.f&&k0.some(k=>x.f.includes(k)&&ugSame(x.now[k],asked[k][0]))); if(!op) continue;
    k0.forEach(k=>{ if(op.f.includes(k)&&ugSame(op.now[k],asked[k][0])){ if(asked[k][1]==null) delete op.old[k]; else op.old[k]=oqCopy(asked[k][1]); } }); return updUndoBtns(); } }
// the old value of a record for Undo, from what this page knows: what the server said last, with what waits here laid over it
const oldOf=p=>{ const c=lastSeen(p); if(!c) return shownAt(p); const q=OQ.pendDoc(p,c); return q.ex?q.d:null; };
const sameLevel=p=>{ const i=p===projRoot?0:["floors","units","rooms"].indexOf(p.split("/").slice(-2)[0])+1; return i>0||p===projRoot?i:4; }, topFirst=L=>L.map((p,i)=>[sameLevel(p),i,p]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);

// ---------- he has gone home ----------
// counts how often the open project was left. A project that was still being read at that moment does not come up any more: the last thing he pressed counts (openProject in actions.js)
let leftN=0;

// ---------- something is deleted ----------
// A room, an apartment or a floor goes with everything on it in one step (docs_delete): all of it or nothing. One line of "Deleted in the last 30 days", one entry while it waits, one question.
// Inside of fn the page only says what goes (sameOut notes it); at the end it is sent. The server takes along what stands in these places too, also what this page has not heard of yet.
// step = its number and its address (delAt in actions.js), label = kind|name|place, "" = the app itself puts something right: record by record, no line for it
let DEL=null;
// While another device is changing the currencies nothing goes into the 30 days: the list notes the currencies the project has at that moment, and some of the lines have the new amounts already. They would come back wrong, and the change would stop where they are missing.
// So a step carries its project like every amount (cu) and is asked about in the same way (pairNow in features13.js); back30 asks while he reads the question, so nobody waits for it
const stepCu=root=>[root,projCurs(P||{}).join(),0,{}];
async function delStep(label,fn,at){ if(DEL||!label) return fn(); const L=new Map(), mem=[floors,units,rooms,items], root=projRoot; DEL={add:p=>{ if(!L.has(p)) L.set(p,[oldOf(p),SHOWN.m.get(p)]); SHOWN.m.delete(p); }}; try{ await fn(); }finally{ DEL=null; }
  const paths=topFirst([...L.keys()]).slice(0,20000); if(!paths.length) return; const step=oqId()+(at||""), g=ugWatch(paths[0])?ugGroup():null, own=[];
  if(g) paths.forEach(p=>{ const old=L.get(p)[0]; if(!g.ops.has(p)){ if(!old) return; g.ops.set(p,old); own.push(p); } g.now.set(p,ugNow(null,"delete")); });
  savedV++; paths.forEach(aheadOff); if(busy) saveMark(true);
  try{ dataIn(await ugSent(g,()=>OQ.write(paths[0],"delete",null,null,{paths,step,label,cu:stepCu(root)}))); if(g) g.del={step,label,paths}; }
  catch(e){ if(g) own.forEach(p=>{ g.ops.delete(p); g.now.delete(p); }); if(projRoot===root){ [floors,units,rooms,items]=mem; L.forEach((x,p)=>{ if(x[1]!==undefined&&SHOWN.root===root) SHOWN.m.set(p,x[1]); }); } const x=e&&typeof e==="object"?e:new Error(String(e)); if(!x.__op) x.__op="write"; throw x; } }

// ---------- Undo ----------
// A step that still waits on this device goes out of the list again: nothing of it is sent, and nobody is asked about it later. false = something of it may have reached the server
async function ugTake(g,ops,plan,to,redo){ if(!g.ids||!g.ids.length||!OQ.take(g.ids)) return false; const back=plan.map(b=>b.act?b.redo:null).filter(Boolean); if(back.length) to.push({ops:back.reverse(),curs:g.curs,ids:[],del:g.del});
  ops.forEach((op,i)=>{ const b=plan[i]; if(op.path===projRoot&&b.act){ if(b.act==="update") Object.assign(P,oqCopy(b.data)); else P=Object.assign({},oqCopy(b.data),{id:P.id,__at:P.__at,__rev:P.__rev}); } if(b.act==="update") shownIs(op.path,b.data); else if(b.act==="set") shownPut(op.path,b.data); else if(b.act==="delete") SHOWN.m.delete(op.path); });
  ugNear(ops,plan); [floors,units,rooms].forEach(L=>L.sort(bySort)); items.sort((a,b)=>(+a.createdAt||0)-(+b.createdAt||0)); wlShared="";
  ugMute++; try{ await refreshTotals(); }finally{ ugMute--; } render(); const n=ops.filter((op,i)=>plan[i].act&&!ugSums(op)).length; toast(T(redo?"Redone":"Undone")+(n?" · "+n+" "+T(n===1?"change":"changes"):"")); updUndoBtns(); return true; }
// The step as it is written back: what was deleted in one step comes back from the 30 days in one step, with all that stood in it, and goes in one step when it is done again; for the rest the places come before what stands in them.
// back[i] = the way back of what is done. -> how many records went together
async function ugPut(g,ops,plan,back,near,sent,put){ const D=new Set(g.del?g.del.paths:[]), all=ops.map((op,i)=>i), of=act=>all.filter(i=>D.has(ops[i].path)&&plan[i].act===act), up=of("set"), down=of("delete"), done=new Set(), did=L=>L.forEach(i=>{ back[i]=plan[i].redo; done.add(i); }); sent.del=g.del;
  if(up.length&&!near){ let k=0; try{ k=await WEB_GATE.binBack(g.del.step); }catch(e){ if(refusedWhy(e)==="gone"||e.message==="currencies") throw Object.assign(new Error("moved"),{code:"moved"}); e.__op="write"; throw e; } if(k) did(up); }
  if(down.length){ const paths=topFirst(down.map(i=>ops[i].path)), step=oqId()+g.del.step.replace(/^[^/]*/,""); await ugSent(sent,()=>OQ.write(paths[0],"delete",null,null,{paths,step,label:g.del.label,cu:stepCu(projRoot)})); paths.forEach(p=>SHOWN.m.delete(p)); sent.del={step,label:g.del.label,paths}; did(down); }
  const one=i=>ugSent(sent,()=>put(ops[i],i)); for(let l=0;l<5;l++) await atOnce(all.filter(i=>!done.has(i)&&plan[i].act!=="delete"&&sameLevel(ops[i].path)===l),one); await atOnce(all.filter(i=>!done.has(i)&&plan[i].act==="delete"),one); return done.size; }

// ---------- news ----------
// The record of the project gets a new number with every save, and every answer names the number before it. So this page knows whether somebody else has saved: P.__rev is the number it has read, LINKS the way its own saves went on from there
const LINKS=new Map(); let ownRev=0, ownSums=false, newsT=0, sumsN=0;
const newsTip=()=>{ let t=P&&P.__rev; for(let n=0;LINKS.has(t)&&n<100000;n++) t=LINKS.get(t); return t; }, newsNone=(s,p)=>s.rev!=null&&p.__rev!=null?s.rev===newsTip():s.data().updatedAt===p.__at;
function newsSoon(){ clearTimeout(newsT); newsT=setTimeout(()=>{ if(!P||P.__rev==null||newsTip()>=ownRev) return; newsRead=0; newsLook(); },1200); }
/* What moves no figure (a name, a dimension on a plan, a saved version) goes without the record of the project, and the other device would take itself for the newest until it opens the project again. So that record gets a new stamp when
   something in the project was saved and nothing of its own went after it: two seconds after the last one, or when he leaves the project (sendWaiting in actions.js). The app's own act: no step for Undo, and not a word when it cannot go now, for the next change brings a new one */
let childRev=0; const AWAY=new Map(), inProj=/^(u\/[^/]+\/p\/[^/]+)(?:\/(?!log\/|lock\/)|$)/;
const stampLate=(root,rev)=>{ if(root===projRoot){ childRev=Math.max(childRev,rev); return sendLater("money",2000,async()=>{ if(P&&childRev>ownRev&&canWrite&&baseCanWrite&&!P.__half&&!P.restoring) await ugQuiet(()=>touch()).catch(()=>{}); }); }
  stampOff(root); AWAY.set(root,setTimeout(()=>{ AWAY.delete(root); ugQuiet(()=>db.doc(root).update({updatedAt:Date.now()})).catch(()=>{}); },2000)); };   // a project that does not stand open: typed without internet and sent after the next start, from the first page
const stampOff=root=>{ if(root!==projRoot){ clearTimeout(AWAY.get(root)); return AWAY.delete(root); } const w=LATER.get("money"); if(w&&ownRev>childRev){ clearTimeout(w.t); LATER.delete("money"); } };   // its own record went after it. While something waits to be sent this page does not look for news (newsLook)
function revSaved(path,rev,was){ const root=(inProj.exec(path)||[])[1]; if(!rev||!root) return; if(path!==root) return stampLate(root,rev); if(root!==projRoot) return stampOff(root); if(was!=null&&was!==rev) LINKS.set(was,rev); ownRev=Math.max(ownRev,rev); stampOff(root); if(P&&P.__rev!=null&&newsTip()!==rev) newsSoon(); }
/* The figures of the project on the first page are written by whoever saves, from what his page knows. Two devices that do not know of each other yet each write a figure without the other's change. So a project that is opened
   is counted once, and a page that has read news counts again when it had written the figures itself: then only one of the two writes. */
const allHere=()=>!(!P||view!=="project"||!canWrite||!baseCanWrite||sharedMode||adminViewing||P.__half||P.convJob||P.restoring||noLine()||OQ.all.length||shutParts().length||[].concat(floors,units,rooms).some(x=>x.making));   // the whole project is on this page, and nothing waits
function sumsLook(){ if(!allHere()) return;
  const gt=items.reduce((s,li)=>s+liTotal(li),0), off=(a,b,by)=>Math.abs(num(a)-num(b))>by, big=Math.max(0.01,Math.abs(gt)*1e-9); if(off(P.directTotal,gt,big)||off(P.grandTotal,tenderOf(gt).total,big)||off(P.totalArea,rooms.reduce((s,r)=>s+num(r.floorAreaM2)*roomMult(r),0),0.005)||off(P.floorCount,floors.length,0)||off(P.unitCount,units.length,0)||off(P.roomCount,rooms.reduce((a,r)=>a+roomMult(r),0),0)) ugQuiet(()=>refreshTotals()).catch(e=>{ if(!netErr(e)) console.warn("figures",e); }); }
{ const _op=openProject; openProject=async function(id){ const again=staying>0, was=ownSums, r=await _op.apply(this,arguments); ownSums=false;
    if(P&&P.id===id) setTimeout(async()=>{ let n=0; try{ n=await planLook(); }catch(e){ if(!netErr(e)) console.warn("rooms",e); } if(!(n||!again||was)) return; const me=++sumsN;
      while(P&&P.id===id&&me===sumsN&&(OQ.all.length||busy||noLine())) await pause(300);   // what waits to be sent comes first, however long it takes: the program may have been closed after a price was saved and before the total was. Also the day of the exchange rate, which opening writes when it is missing
      if(P&&P.id===id&&me===sumsN) sumsLook(); },0); return r; }; }
/* A plan that was drawn on two devices: its walls are joined one by one, but the sizes of the rooms were worked out by each device from its own walls. A room that got a new wall from both has the size of neither.
   So a floor or apartment whose walls were changed here is written down, and when the project is read again and nothing waits any more its rooms are measured from the walls that stand there now.
   {address: {t: rooms that had another size than the plan before that (typed, from before the walls): they keep it, at: when it was drawn}} */
const plNote=()=>"babyPl_"+(uid||""), plNotes=()=>{ try{ const x=JSON.parse(localStorage.getItem(plNote())||"{}"); return isRec(x)?x:{}; }catch(e){ return {}; } }, plKeep=x=>{ try{ const L=Object.entries(x).sort((a,b)=>b[1].at-a[1].at).slice(0,60); if(L.length) localStorage.setItem(plNote(),JSON.stringify(Object.fromEntries(L))); else localStorage.removeItem(plNote()); }catch(e){} };
const planOff=(r,a)=>{ const p=wlPatch(r,a), at=r.plan||{}, far=(x,y,by)=>Math.abs(num(x)-num(y))>by; return far(p.floorAreaM2,r.floorAreaM2,0.02)||far(p.wallPerimeterM,r.wallPerimeterM,0.02)&&!wlOldPer(r,a)||[[p.lengthM,r.lengthM],[p.widthM,r.widthM],[p.plan.x,at.x],[p.plan.y,at.y]].some(([x,y])=>far(x,y,0.015)); };
function planDrawn(scope,before){ const d=plDoc(scope); if(!d||!sameOf(projRoot)) return; const x=plNotes(), k=projRoot+"/"+(scope.kind==="unit"?"units":"floors")+"/"+d.id; x[k]={t:x[k]?x[k].t:wlRoomsOf(scope).filter(r=>before[r.id]&&before[r.id].enclosed&&planOff(r,before[r.id])).map(r=>r.id),at:Date.now()}; plKeep(x); }
async function planLook(){ const root=projRoot, L=Object.keys(plNotes()).filter(k=>k.startsWith(root+"/")); if(!L.length||!allHere()) return 0; let n=0;
  await ugQuiet(async()=>{ for(const k of L){ const [col,id]=k.split("/").slice(-2), scope={kind:col==="units"?"unit":"floor",id}, note=plNotes()[k]; if(!note) continue;
    if(wlHas(scope)){ const W=wlOf(scope), res=wlRoomResults(scope,W); for(const x of W.rooms){ const r=x.ctx?null:R(x.id), a=res[x.id]; if(!r||!a||!a.enclosed||(note.t||[]).includes(r.id)||!planOff(r,a)) continue; await updateRoom(r.id,wlPatch(r,a),{calc:1}); n++; if(projRoot!==root) return; }
      await wlSyncOpenings(scope,W); if(projRoot!==root) return; }
    if(Date.now()-note.at>120000){ const x=plNotes(); if(x[k]&&x[k].at===note.at){ delete x[k]; plKeep(x); } } } });   // the other device may be drawing just now: what was drawn here in the last two minutes is looked at once more
  if(n&&projRoot===root) render(); return n; }
if(typeof WEB_GATE!=="undefined"){
  WEB_GATE.onSaved=revSaved;
  WEB_GATE.fit=(path,d)=>/\/rooms\/[^/]+$/.test(path)?opRead(d):d;
  wcMark.is="x"+oqId().slice(1,4);
}
