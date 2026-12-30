/* B.A.B.Y BOQ, online edition — sizes. Every length, width and height is kept in metres, but people here are used to centimetres: 420 x 360 would be a room 420 m long.
   The app asks, it never changes a number by itself. One place for the windows (SZ.win) and for the boxes of the page (the listener for "change" below).
   Also here: an emptied size, Esc in a box, and a box that was not finished when the page went out of sight or the program was closed. */
// when a value is doubted (from ask on), and what a size of that kind can be in metres. side = length or width, room = height of a room or floor, op = width or height of a door or window, and how high tiles or a wall go, low = the upturn of a waterproofing
const SZ_KIND={side:{ask:100,lo:0.3,hi:60},room:{ask:100,lo:1.5,hi:15},op:{ask:30,lo:0.2,hi:10},low:{ask:3,lo:0.03,hi:2},sill:{ask:30,lo:0,hi:10}};
// L: [{k: kind, v: number, typed: he typed it, no: he said that it is metres}] -> null = nothing to ask, else {said: the numbers that are spoken of, at: their places in L, ways: [{u: "cm"|"mm", v: the same numbers in metres}]}
function szRead(L){ const D=L.filter(x=>x.typed&&!x.no&&x.v>=SZ_KIND[x.k].ask); if(!D.length) return null;
  const at=L.map((x,i)=>i).filter(i=>L[i].v>=Math.min(30,SZ_KIND[L[i].k].ask)&&!L[i].no), to=(v,d)=>+(v/d).toFixed(4);   // one unit for the whole window: what is 30 or more goes with it, the 2.8 that stands there stays
  return {said:at.map(i=>L[i].v),at,ways:[["cm",100],["mm",1000]].filter(w=>D.every(x=>{ const m=to(x.v,w[1]); return m>=SZ_KIND[x.k].lo&&m<=SZ_KIND[x.k].hi; })).map(w=>({u:w[0],v:at.map(i=>to(L[i].v,w[1]))}))}; }
if(typeof module!=="undefined"&&module.exports) module.exports={szRead};
var SZ={on:false,leaving:false,no:new Set()};
if(typeof document!=="undefined"){
// gives back the way he chose, "no" = they are metres, null = closed: nothing is saved then
SZ.ask=q=>new Promise(res=>{ const S=q.said.map(String), last=S.pop(), list=S.length?T("{0} and {1}").replace("{0}",()=>S.join(isRTL()?"، ":", ")).replace("{1}",()=>last):last, had=document.activeElement;
  const m=modalShell(T("Check the sizes"),"<p class='sz-q'>"+h(T("You typed {0}. Sizes here are in metres.").replace("{0}",()=>list))+"</p>",{cancel:false}), foot=m.box.querySelector(".modal-f"), end=r=>{ if(!m.ov.isConnected) return; SZ.on=false; m.close(); res(r); };
  foot.innerHTML=q.ways.map((w,i)=>"<button class='btn"+(i?" ghost":"")+"' type='button' data-sz='"+i+"'>"+h(T(w.u==="cm"?"Centimetres":"Millimetres")+": "+w.v.map(v=>nf(v,2,3)).join(" × ")+" "+T("m"))+"</button>").join("")+(q.ways.length?"":"<button class='btn' type='button' data-x>"+h(T("Change it"))+"</button>")+"<button class='btn ghost' type='button' data-sz='no'>"+h(T("No, metres"))+"</button>";
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=()=>end(null)); foot.querySelectorAll("[data-sz]").forEach(b=>b.onclick=()=>end(b.dataset.sz==="no"?"no":q.ways[+b.dataset.sz]));
  m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape"){ e.stopPropagation(); end(null); } });
  SZ.on=true; const go=()=>{ if(m.ov.isConnected&&!m.ov.contains(document.activeElement)) foot.querySelector("button").focus(); }; go(); setTimeout(go,0); });   // Tab and the mouse set the cursor elsewhere after the box has handed on its value
// the sizes of a window: L = [{k, el, was}]. null = nothing to ask; else false = closed (all that was typed stays), true = the boxes hold what he meant, or he said that they are metres
SZ.win=(ov,L)=>{ const no=ov.__szNo=ov.__szNo||new Set(), key=(x,i)=>i+"|"+x.el.value, q=szRead(L.map((x,i)=>({k:x.k,v:num(x.el.value),typed:x.el.value!==String(x.was==null?"":x.was),no:no.has(key(x,i))}))); if(!q) return null;
  return SZ.ask(q).then(r=>{ if(!ov.isConnected) return false; if(!r){ L[q.at[0]].el.focus(); return false; } q.at.forEach((n,j)=>{ if(r==="no") no.add(key(L[n],n)); else L[n].el.value=String(r.v[j]); }); return true; }); };
SZ.fields=(ov,F)=>{ const L=F.map((f,i)=>f.sz&&{k:f.sz,el:ov.querySelector("[data-f='"+i+"']"),was:f.value}).filter(Boolean); return SZ.back(L.map(x=>[x.el,x.was]),"A size cannot be empty. The old number stands again.")?Promise.resolve(false):SZ.win(ov,L); };
/* ---------- the boxes of the page. This listener stands behind the one that reads the number (app.js) and before all that save ---------- */
const szKind=b=>b.id==="pWallH"?"room":b.dataset.chg==="roomDim"?{lengthM:"side",widthM:"side",wallHeightM:"room"}[b.dataset.field]:"", oldOf=b=>b.__was===undefined?b.defaultValue:b.__was, put=(b,v)=>{ nbText.set.call(b,v); b.__step=false; b.removeAttribute("aria-invalid"); if(typedBox===b) typedBox=null; };
const mine=b=>!!b&&/^(INPUT|TEXTAREA)$/.test(b.tagName)&&!/^(checkbox|radio|range|file|button|search)$/.test(b.type)&&!!b.dataset.chg&&!!b.closest("#main")&&!b.closest(".modal-ov"), may=()=>canWrite&&!convHalf(), hand=b=>b.dispatchEvent(new Event("change",{bubbles:true}));
const doubt=b=>{ const k=szKind(b); return k?szRead([{k,v:num(b.value),typed:b.value!==String(oldOf(b)),no:SZ.no.has(boxKey(b)+"|"+b.value)}]):null; }, isEmpty=b=>!nbRaw(b).trim();
// a box that the total hangs on and that was emptied: the old number comes back. A typed 0 counts for a mark-up and for an area or perimeter (a yard has no walls), not for a size and not for "identical floors"
const emptied=b=>{ const k=b.dataset.chg; return num(oldOf(b))>0&&(k==="markup"||k==="roomDim"&&!szKind(b)?isEmpty(b):(!!szKind(b)||k==="floorRepeat"||k==="unitRepeat")&&!(num(b.value)>=(szKind(b)?1e-9:1))); }, emptyText=b=>T(b.dataset.chg==="roomDim"||szKind(b)?"A size cannot be empty. The old number stands again.":"This box cannot be empty. The old number stands again.");
// the same in a window: L = [[box, the number that stood there]]. true = one was emptied: it has its number again, he is told, and the window stays
SZ.back=(L,text)=>{ const E=L.filter(([b,v])=>b&&isEmpty(b)&&num(v)>0); if(!E.length) return false; E.forEach(([b,v])=>{ b.value=String(v); b.removeAttribute("aria-invalid"); b.dispatchEvent(new Event("input",{bubbles:true})); }); E[0][0].focus(); toast(T(text||"This box cannot be empty. The old number stands again."),5000); return true; };
async function askBox(b,q){ const key=boxKey(b), n=boxesOf(key,document).indexOf(b), v=b.value, old=oldOf(b), r=await SZ.ask(q), at=b.isConnected?b:boxesOf(key,document)[Math.max(0,n)]; if(!at) return;
  if(!r){ put(at,old); if(!document.hidden) at.focus(); return; } if(r==="no") SZ.no.add(key+"|"+v); at.value=r==="no"?v:String(r.v[0]); hand(at); }
window.addEventListener("change",e=>{ const b=e.target; if(!mine(b)) return;
  if(b.__esc||SZ.on) return e.stopImmediatePropagation();   // the question takes the cursor out of the box: the browser hands the same value on once more
  if(b.__left&&e.isTrusted){ b.__left=false; if(!boxDirty(b)) return e.stopImmediatePropagation(); }   // it was handed on when the page went out of sight
  if(!may()) return;
  if(emptied(b)){ e.stopImmediatePropagation(); put(b,oldOf(b)); return toast(emptyText(b),5000); }
  if(!szKind(b)) return;
  const q=doubt(b); if(q){ e.stopImmediatePropagation(); askBox(b,q); } },true);
// Esc: the old number again, out of the box, nothing is saved
window.addEventListener("keydown",e=>{ const b=e.target; if(e.key!=="Escape"||e.isComposing||!mine(b)) return; e.stopImmediatePropagation(); e.preventDefault(); if(nbRaw(b)!==oldOf(b)) put(b,oldOf(b)); b.__step=false; b.__esc=true; try{ b.blur(); }finally{ b.__esc=false; } },true);
/* ---------- the page goes out of sight, or the program is closed: the box with the cursor is taken as entered ----------
   A note of it is on the device at once (keptNote, features31.js), before the server is asked: when the page is gone in the middle, it is carried out when the project is opened again. */
window.addEventListener("focusout",e=>{ const b=e.target; if(!b.__left) return; setTimeout(()=>{ if(b.__left&&b.isConnected&&boxDirty(b)){ b.__left=false; hand(b); } b.__left=false; },0); },true);   // typed on, back to the number that stood there when the cursor came: the browser says nothing about that
// how: "hide" = he may come back, "quit" = the program is being closed, "gone" = the page is going now, only the note is written. Gives back a promise, or null when nothing stands there
SZ.leave=how=>{ const b=document.activeElement; if(!mine(b)||SZ.on||!boxDirty(b)||!may()||KEPT_VIEW.has(b.dataset.chg)||!CHG[b.dataset.chg]||isNb(b)&&nbBad(b)||emptied(b)) return null;
  if(doubt(b)){ if(how!=="gone") hand(b); return null; }   // the question waits for him; when he does not come back the old number stands
  b.__from=oldOf(b); const k=keptNote({fn:CHG[b.dataset.chg],el:b,place:keptAt()}); if(how==="gone"){ keptMark(true); return null; }
  b.__left=true; b.__note=k; hand(b); return (async()=>{ do await pause(20); while(busy||kept.length); if(b.__note===k){ b.__note=null; keptDone(k); } })(); };
/* ---------- a box he has left ----------
   Its note stands on the device until the saving is finished, so closing the program in that time loses nothing and asks nothing: what did not get through is carried out at the next start.
   The exchange rate and a price of the rate library go into several records, one after the other: there the question before closing stays. SZ.leaving = the running action is held on the device in full */
const LONG=new Set(["projFx","libSet"]);
SZ.note=(fn,b)=>{ const k=b.__note; b.__note=null; return k||keptNote({fn,el:b,place:keptAt()}); };
SZ.run=async k=>{ SZ.leaving=!!k.id&&!LONG.has(k.el.dataset.chg); try{ return await k.fn(k.el); } finally{ SZ.leaving=false; } };
SZ.save=async(fn,b)=>{ const k=b.__note||!LONG.has(b.dataset.chg)?SZ.note(fn,b):{fn,el:b}; try{ return await SZ.run(k); } finally{ keptDone(k); } };
// one record from a window (a price in the bill): the waiting list holds it from the first moment on
SZ.one=async(is,f)=>{ SZ.leaving=!!is; try{ return await f(); } finally{ SZ.leaving=false; } };
// is something only in this page, so that closing it needs a question?
SZ.risk=()=>SZ.on||kept.some(k=>!k.id)||saving&&!SZ.leaving||okSaid&&!(saving&&SZ.leaving);
window.addEventListener("visibilitychange",()=>{ if(document.hidden) SZ.leave("hide"); },true); window.addEventListener("pagehide",()=>SZ.leave("gone"),true);
// the Windows program asks before it closes its window. The note stands already, so a slow server does not hold it
window.babyLeave=()=>Promise.race([SZ.leave("quit"),pause(1500)]).then(()=>1,()=>1);
}
