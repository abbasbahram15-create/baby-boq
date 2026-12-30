/* ============================================================
   v3.2 — IMPORT FROM REVIT (IFC). Building & rooms → Import from Revit (IFC). The file is read in the background (a Worker
   running the app's own IFC reader, so the page keeps working); a preview lists each level's rooms, walls, doors and
   windows and everything that is not imported; Import makes a floor per level with its walls (fitted to Revit's rooms:
   room separation lines, walls that are not room-bounding), doors and windows, and the rooms on it (number + name).
   Nothing is saved before Import; one Undo takes the whole import back.
   ============================================================ */
// read an IFC text in a Worker built from the reader's own code; where a page may not start one, read it here
// opt.unit: the answer when the file names no unit of length
function ifcRead(text,onProgress,opt){ return new Promise((res,rej)=>{
  let w=null, url=null;
  // the reader's own copy for the Worker: the page's text block (scrambled on its own in the published build, so it runs by itself)
  const blk=document.getElementById("ifc-core-src"), core=blk&&/ifcCoreFactory/.test(blk.textContent)?blk.textContent:"("+ifcCoreFactory.toString()+")(self)";
  try{ const src=core+";self.onmessage=function(e){try{var r=self.ifcParse(e.data.text,function(f){self.postMessage({p:f});},e.data.opt);self.postMessage({r:r});}catch(x){self.postMessage({err:String((x&&x.message)||x)});}};";
    url=URL.createObjectURL(new Blob([src],{type:"text/javascript"})); w=new Worker(url); }catch(e){ w=null; }
  const here=()=>setTimeout(()=>{ try{ res(ifcParse(text,onProgress,opt)); }catch(e){ rej(e); } },40);
  if(!w){ here(); return; }
  let done=false; const end=()=>{ done=true; try{ w.terminate(); }catch(x){} try{ URL.revokeObjectURL(url); }catch(x){} };
  w.onmessage=e=>{ const d=e.data||{}; if(d.p!=null){ if(onProgress) onProgress(d.p); return; } end(); if(d.err) rej(new Error(d.err)); else res(d.r); };
  w.onerror=e=>{ if(done) return; e.preventDefault&&e.preventDefault(); end(); here(); };
  w.postMessage({text,opt}); }); }
// the levels worth importing, and a fingerprint to find identical ones
const ifcLevels=m=>(m&&m.storeys||[]).filter(s=>s.spaces.length||s.walls.length);
const ifcSig=s=>JSON.stringify([s.walls.length,s.openings.length,s.spaces.map(x=>[x.number,x.name,Math.round(x.area*10)]).sort()]);
const ifcRoomName=sp=>(sp.number?sp.number+" ":"")+sp.name;
const IFC_SKIP={"curtain wall":"Curtain wall",wall:"Wall",room:"Room",door:"Door",window:"Window"};
const IFC_WHY={"below the floor (foundation)":"below the floor (foundation)","starts above the floor (header or bulkhead)":"starts above the floor (header or bulkhead)","unknown shape":"shape not understood","in a curtain wall":"in a curtain wall","not in a wall":"not in a wall"};
// what the reader itself says about a file it does not take
const IFC_SAY=["This is not an IFC file. In Revit: File → Export → IFC.","The file is not complete. Export or download it again."];
// a level with its walls fitted to its rooms, as the import makes it: walls, their spaces, each room's point and space, and bare: the rooms with a straight side of more than 1.5 m that has no wall in the file and no room behind it
const ifcFits=new WeakMap();
function ifcFit(s){ if(ifcFits.has(s)) return ifcFits.get(s); const fit=wcFitRooms(s.walls,s.spaces,{tall:s.tall}).walls;
  const walls=fit.map(w=>{ const o={id:w.id,a:w.a.slice(),b:w.b.slice(),t:w.t}; if(w.c) o.c=1; if(w.sep) o.sep=1; if(w.tall) o.tall=1; if(w.nb) o.nb=1; if(w.h>0) o.h=Math.round(w.h*1e4)/1e4; if(w.name) o.name=String(w.name).slice(0,120); return o; });
  const faces=wcFaces(walls), at=s.spaces.map(sp=>{ const pt=wcInsidePoint(sp.outline); return {sp,pt,f:wcRoomAt(walls,pt,faces)}; }), used=new Set(at.map(x=>x.f)), open=f=>wcOpen(f,faces,used);
  const x={walls,faces,at,open,bare:at.filter(x=>x.f).map(x=>({sp:x.sp,m:wcBare(x.f,faces,used,1.5)})).filter(x=>x.m>0)}; ifcFits.set(s,x); return x; }
function ifcPreview(m){
  const lv=m.storeys||[], use=ifcLevels(m), some=use.some(x=>x.spaces.length);   // a level without rooms (a roof) is not ticked, unless no level has any
  let s="<div class='ifc-preview'><p class='small muted'>"+h(m.schema||"IFC")+" · "+h(T("units"))+": "+h(m.unitName||"")+"</p>";
  s+="<div class='tbl-wrap'><table><thead><tr><th>"+h(T("Level"))+"</th><th class='r'>"+h(T("Rooms"))+"</th><th class='r'>"+h(T("Walls"))+"</th><th class='r'>"+h(T("Doors"))+"</th><th class='r'>"+h(T("Windows"))+"</th></tr></thead><tbody>";
  lv.forEach(x=>{ const d=x.openings.filter(o=>o.kind==="door").length, wn=x.openings.filter(o=>o.kind==="window").length, on=use.includes(x);
    s+="<tr class='ifc-lvl"+(on?"":" muted")+"' data-level='"+h(x.name)+"' data-rooms='"+x.spaces.length+"' data-walls='"+x.walls.length+"' data-doors='"+d+"' data-windows='"+wn+"'><td>"+(on?"<label class='chk'><input type='checkbox' data-ifc-lv='"+h(x.id)+"'"+(x.spaces.length||!some?" checked":"")+"> <b>"+h(x.name)+"</b></label>":"<b>"+h(x.name)+"</b> <span class='small'>("+h(T("nothing to import"))+")</span>")+"</td>"+
      "<td class='r num'>"+x.spaces.length+"</td><td class='r num'>"+x.walls.length+"</td><td class='r num'>"+d+"</td><td class='r num'>"+wn+"</td></tr>"; });
  s+="</tbody></table></div>";
  const sk=[]; lv.forEach(x=>{ const by={}; x.skipped.forEach(k=>{ const key=T(IFC_SKIP[k.kind]||k.kind)+(k.reason?" — "+T(IFC_WHY[k.reason]||k.reason):""); by[key]=(by[key]||0)+1; });
    Object.keys(by).forEach(k=>sk.push(x.name+": "+k+" × "+by[k])); (x.approx||[]).forEach(a=>sk.push(x.name+": "+T("Curved wall, made of straight pieces")+" — "+a.name));
    (x.over||[]).forEach(o=>sk.push((o.n===1?T("{0}: 1 wall runs up through {1}. It is drawn on {2} only."):T("{0}: {1} walls run up through {2}. They are drawn on {3} only.").replace("{1}",o.n).replace("{2}","{1}").replace("{3}","{2}")).replace(/\{(0|1|2)\}/g,(m,i)=>i==="1"?o.names.join(", "):x.name)));
    x.spaces.forEach(r=>{ if(r.hole) sk.push(T("{0}: shaft of {1} m² inside, not taken off").replace("{0}",()=>x.name+" › "+ifcRoomName(r)).replace("{1}",()=>fmt(r.hole,2))); });
    if(use.includes(x)&&x.spaces.length) ifcFit(x).bare.forEach(b=>sk.push({html:h(T("{0}: {1} m of the edge has no wall in this file. It is counted as a wall.")).replace(/\{(0|1)\}/g,(m,i)=>i==="1"?h(fmt(b.m,2)):"<bdi class='notr'>"+h(x.name+" › "+ifcRoomName(b.sp))+"</bdi>")})); });
  const nl={}; (m.unplaced||[]).forEach(k=>{ const key=T(IFC_SKIP[k.kind]||k.kind); nl[key]=(nl[key]||0)+1; }); Object.keys(nl).forEach(k=>sk.push(T("On no level")+": "+k+" × "+nl[k]));
  s+="<div class='ifc-skipped'><b>"+h(T("Not imported"))+"</b>"+(sk.length?"<ul class='small'>"+sk.map(x=>"<li>"+(x.html||h(x))+"</li>").join("")+"</ul>":"<p class='small muted'>"+h(T("Nothing — everything on these levels is imported."))+"</p>")+"</div>";
  const zones=[].concat(...use.map(x=>x.zones||[])); if(zones.length) s+="<p class='hint'>"+h(T("Zones found (apartments in Revit): their rooms go on the floor; group them into apartments afterwards."))+" "+h(zones.map(z=>z.name).join(", "))+"</p>";
  const same=use.some((x,i)=>i>0&&ifcSig(use[i-1])===ifcSig(x));
  if(same) s+="<label class='chk'><input type='checkbox' data-ifc-join> "+h(T("Join identical levels into one typical floor"))+"</label>";
  s+="<label class='chk'><input type='checkbox' data-ifc-typ> "+h(T("Add the typical items for each room's type"))+"</label>";
  const sp=[].concat(...use.map(x=>x.spaces.map(r=>({r,l:x}))));
  if(sp.length){ s+="<details class='ifc-rooms'><summary>"+h(T("Rooms and their types"))+" ("+sp.length+")</summary><div class='tbl-wrap'><table><tbody>";
    sp.forEach(({r,l})=>{ const g=guessRoomType(r.name); s+="<tr><td>"+h(l.name)+"</td><td>"+h(ifcRoomName(r))+"</td><td class='r num'>"+fmt(r.area,2)+" m²</td><td><select data-ifc-type='"+h(r.id)+"' aria-label='"+h(T("Room type"))+"'>"+
      Object.keys(ROOM_TYPES).map(k=>"<option value='"+k+"'"+(k===g?" selected":"")+">"+h(T(ROOM_TYPES[k].label))+"</option>").join("")+"</select></td></tr>"; });
    s+="</tbody></table></div></details>"; }
  return s+"</div>"; }
function ifcImportOpen(){
  if(!plCanEdit()) return;
  const body="<p>"+h(T("In Revit: File → Export → IFC. Choose IFC 2x3 or IFC4 and, in the export settings, turn on “Export rooms” (and base quantities). Then choose the .ifc file here. Nothing is saved until you press Import."))+"</p>"+
    "<label class='fld'><span>"+h(T("IFC file"))+"</span><input type='file' accept='.ifc,.IFC' data-ifc></label>"+
    "<div class='ifc-prog' hidden><div class='bar-t'><i style='width:0'></i></div><span class='small muted' role='status'></span></div><div class='ifc-out'></div>";
  const m=modalShell(T("Import from Revit (IFC)"),body,{ok:T("Import"),wide:true}), ok=m.box.querySelector("[data-ok]"), prog=m.box.querySelector(".ifc-prog"), out=m.box.querySelector(".ifc-out");
  let model=null, n=0, saving=false; const file=m.box.querySelector("[data-ifc]"), xs=m.box.querySelectorAll("[data-x]"), warn=t=>"<p class='hint ifc-warn' role='alert'>"+h(t)+"</p>"; ok.disabled=true;
  const shut=()=>{ if(saving) return; n++; m.close(); }; xs.forEach(b=>b.onclick=shut); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") shut(); });
  const bar=prog.querySelector("i"), lab=prog.querySelector("span"), setP=(x,t)=>{ bar.style.width=Math.round(x*100)+"%"; lab.textContent=t; };
  const read=async(f,unit)=>{ const me=++n, setR=x=>{ if(me===n) setP(x,T("Reading the model…")+" "+Math.round(x*100)+" %"); }; model=null; ok.disabled=true; out.innerHTML=""; prog.hidden=false; setR(0); let r;
    try{ r=await ifcRead(await f.text(),setR,{unit}); }catch(err){ if(me!==n) return; prog.hidden=true; const t=String(err&&err.message||err), own=IFC_SAY.includes(t); if(!own) logError(err,"ifc"); out.innerHTML=warn(T("Couldn't read this file.")+(own?" "+T(t):"")); return; }
    if(me!==n) return; prog.hidden=true;
    const ask=r.noUnit||unit?"<label class='fld'><span>"+h(T("The file does not say its unit of length. What are its numbers in?"))+"</span><select data-ifc-unit>"+(r.noUnit?"<option value=''></option>":"")+[["mm","Millimetres"],["m","Metres"]].map(u=>"<option value='"+u[0]+"'"+(u[0]===unit?" selected":"")+">"+h(T(u[1]))+"</option>").join("")+"</select></label>":"";
    out.innerHTML=ask+(r.noUnit?"":ifcPreview(r)); if(ask) out.querySelector("[data-ifc-unit]").onchange=e=>{ if(e.target.value) read(f,e.target.value); }; if(r.noUnit) return;
    if(!ifcLevels(r).length){ out.innerHTML+=warn(T("No rooms or walls were found in this file. In Revit's IFC export settings, turn on “Export rooms”.")); return; }
    model=r; ok.disabled=false; };
  file.onchange=()=>{ const f=file.files&&file.files[0]; if(!f) return; if(f.size<=(byFinger()?40:150)*1e6) return read(f);
    const me=++n; model=null; ok.disabled=true; prog.hidden=true; out.innerHTML=warn(T("This file is large ({0} MB). It can close the page on this device. Continue?").replace("{0}",fmt(f.size/1e6,0)))+"<button type='button' class='btn small' data-ifc-go>"+h(T("Continue"))+"</button>"; out.querySelector("[data-ifc-go]").onclick=()=>{ if(me===n) read(f); }; };
  ok.onclick=()=>{ if(!model||saving) return; const types={}, skip=new Set([...m.box.querySelectorAll("[data-ifc-lv]")].filter(c=>!c.checked).map(c=>c.dataset.ifcLv));
    if(!ifcLevels(model).some(x=>!skip.has(x.id))){ toast(T("Tick at least one level to import.")); return; } m.box.querySelectorAll("[data-ifc-type]").forEach(s=>{ types[s.dataset.ifcType]=s.value; });
    const join=m.box.querySelector("[data-ifc-join]"), typ=m.box.querySelector("[data-ifc-typ]"), opts={types,skip,join:!!(join&&join.checked),typical:!!(typ&&typ.checked)}, md=model;
    guard(async()=>{ const hold=on=>{ saving=on; [ok,file,...xs].forEach(b=>{ b.disabled=on; }); out.inert=on; prog.hidden=!on; }; hold(true); out.querySelectorAll(".ifc-fail").forEach(x=>x.remove()); prog.scrollIntoView({block:"nearest"});
      try{ await ifcImport(md,opts,(i,k,x)=>setP((i-1+x)/k,T("Saving level {0} of {1}").replace("{0}",i).replace("{1}",k))); m.close(); }
      catch(e){ hold(false); const s=errSentence(e), left=e&&e.ifcLeft||[]; if(left.length){ model=null; ok.disabled=true; } if(s) console.error(e); else{ logError(e,"ifc"); errToast(e); }
        out.insertAdjacentHTML("afterbegin","<div class='ifc-fail'>"+warn((left.length?T("The import stopped. These floors are not complete: {0}. Delete them.").replace("{0}",()=>left.join(", ")):T("Nothing was imported."))+(s?" "+T(s[1]):""))+"</div>"); out.firstChild.scrollIntoView({block:"nearest"}); render(); } }); };
}
// the import: a floor per level (identical levels joined when asked), its walls, doors and windows, and its rooms
// all or nothing: when it is refused on the way, the floors and rooms made so far go again (e.ifcLeft: those that could not be taken back). step(level, levels, part of it) shows how far it is
async function ifcImport(model,opts,step){ const mine=[], bad=new Set(OQ.bad.map(b=>b.id)); try{ await ifcMake(model,opts||{},step||(()=>{}),mine); }catch(e){ e=e&&typeof e==="object"?e:new Error(String(e)); e.ifcLeft=await ifcTakeBack(mine,bad); throw e; } }
async function ifcTakeBack(mine,bad){ const left=[];
  for(const id of mine){ const f=F(id), rs=rooms.filter(r=>r.floorId===id); try{ for(const r of rs) await deleteRoom(r.id,true); await pdoc("floors",id).delete(); floors=floors.filter(x=>x!==f); }catch(e){ left.push(f.name); } }
  OQ.bad.filter(b=>!bad.has(b.id)&&b.op==="set"&&b.path.startsWith(projRoot+"/")&&/\/(floors|rooms|lineItems)\/[^/]+$/.test(b.path)).forEach(b=>OQ.remove(b.id));   // a new record the full storage kept under "Not saved"
  return left; }
async function ifcMake(model,opts,step,mine){ const r4=v=>Math.round(v*1e4)/1e4, groups=[];
  ifcLevels(model).filter(s=>!(opts.skip&&opts.skip.has(s.id))).forEach(s=>{ const g=groups[groups.length-1]; if(opts.join&&g&&ifcSig(g[0])===ifcSig(s)) g.push(s); else groups.push([s]); });
  let first=null, nRooms=0, nLeft=0;
  for(const g of groups){ const s=g[0], at=groups.indexOf(g)+1, name=g.length>1?g[0].name+" – "+g[g.length-1].name:s.name;
    const fit=ifcFit(s), walls=fit.walls, faces=fit.faces, orig=new Map(s.walls.map(w=>[w.id,w])), byId=new Map(walls.map(w=>[w.id,w]));
    // doors and windows stay where they were: a wall end moved by the fitting moves the distance along it
    const ops=[]; s.openings.forEach(o=>{ const w=byId.get(o.wall), w0=orig.get(o.wall); if(!w||!w0) return;
      const L0=Math.hypot(w0.b[0]-w0.a[0],w0.b[1]-w0.a[1])||1, c=[w0.a[0]+(w0.b[0]-w0.a[0])/L0*o.s,w0.a[1]+(w0.b[1]-w0.a[1])/L0*o.s];
      const L=Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1])||1, sN=((c[0]-w.a[0])*(w.b[0]-w.a[0])+(c[1]-w.a[1])*(w.b[1]-w.a[1]))/L;
      ops.push({id:o.id,wall:w.id,s:r4(Math.max(0,Math.min(L,sN))),w:r4(o.w),h:r4(o.h),sill:r4(o.sill),kind:o.kind,owner:null}); });
    const fd={name,repeat:g.length,elev:g.map(x=>x.elev),sortOrder:floors.length,createdAt:Date.now(),source:"ifc",plan:{wl:walls,op:ops,v:32,hs:1}};
    step(at,groups.length,0); const ref=await pcol("floors").add(fd); floors.push(Object.assign({id:ref.id},fd)); mine.push(ref.id); if(!first) first=ref.id;
    const made=[], n0=rooms.length; let nMade=0;
    await atOnce(s.spaces,async(sp,k)=>{ const {pt,f}=fit.at[k], o=f?f.poly:sp.outline, bb=pcBBox(o);
      const per=f?wlPer({perim:f.perim,open:fit.open(f)}):o.reduce((a,p,i)=>{ const q=o[(i+1)%o.length]; return a+Math.hypot(q[0]-p[0],q[1]-p[1]); },0);
      made[k]=await createRoom(pickedType({name:ifcRoomName(sp),number:sp.number||"",type:(opts.types&&opts.types[sp.id])||guessRoomType(sp.name),floorId:ref.id,unitId:null,shape:"polygon",
        floorAreaM2:r4(f?f.area:sp.area),wallPerimeterM:r4(per),lengthM:r4(bb.x1-bb.x0),widthM:r4(bb.y1-bb.y0),wallHeightM:sp.h>=1.8&&sp.h<=12?Math.round(sp.h*100)/100:num(P.wallHeightDefault,2.8),
        polygon:o.map(p=>[pcR2(p[0]),pcR2(p[1])]),openings:[],source:"ifc",ifcAreaM2:r4(sp.area),...(sp.hole?{ifcHoleM2:r4(sp.hole)}:{}),plan:{x:pcR2(bb.x0),y:pcR2(bb.y0),rot:0,pt}}),n0+k);
      nRooms++; step(at,groups.length,++nMade/s.spaces.length*0.9); }); rooms.sort(bySort);
    const sc={kind:"floor",id:ref.id}, data=wlOf(sc); await wlSyncOpenings(sc,data,faces);   // each room's doors and windows, from its walls
    const has=wlListed(data); nLeft+=data.openings.filter(o=>!has.has(o.id)).length;
    if(opts.typical){ const L=[]; for(const id of made) await applyTemplate(id,true,L); await addItems(L); } }
  try{ await refreshTotals(); }catch(e){}
  if(first){ sel={type:"floor",id:first}; ACT.plOpen(); } else render();
  toast(T("Imported")+": "+nRooms+" "+T("rooms")+", "+groups.length+" "+T(groups.length===1?"floor":"floors")+(nLeft?". "+wlN(nLeft,"1 door or window belongs to no room and is not in the bill.","{0} doors or windows belong to no room and are not in the bill."):""),nLeft?8000:undefined);
}
// the button: next to "+ Add floor" (people who may edit the bill only)
{ const _pp=panelProject; panelProject=function(){ const s=_pp.apply(this,arguments); if(!plCanEdit()) return s;
    return s.replace("<button class='btn small' data-act='addFloor'>+ Add floor</button>","<div class='btn-row'><button class='btn small ghost' data-act='ifcImport'>"+h(T("Import from Revit (IFC)"))+"</button><button class='btn small' data-act='addFloor'>+ Add floor</button></div>"); }; }
Object.assign(ACT,{ ifcImport:()=>{ ifcImportOpen(); } });

/* ---------- 3.2.2: nothing typed is lost while the app saves ----------
   · the box that is being typed in stays as it is (text, cursor, the phone's keyboard) while the page is corrected around it: paint() in app.js
   · while a button is held down the redraw waits, else the click would have nowhere to land
   · changes that came during an action are carried out one after another when it ends, each as a step of its own for Undo */
let pressed=()=>false;
const boxKey=el=>el.tagName+"|"+el.type+"|"+el.id+"|"+JSON.stringify(el.dataset), boxesOf=(k,root)=>[...root.querySelectorAll(k.slice(0,k.indexOf("|")))].filter(x=>boxKey(x)===k);
{ const _r=render, _g=guard; let last="", press=false, due=false, pT=0;
  const at=()=>[view,P&&P.id,tab,sel&&sel.type,sel&&sel.id].join("|");
  const twin=(el,from,to)=>{ const k=boxKey(el); return boxesOf(k,to)[Math.max(0,boxesOf(k,from).indexOf(el))]; };
  const box=()=>{ const el=document.activeElement; return el&&el.closest("#main")&&/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)&&!/^(checkbox|radio|file|button)$/.test(el.type)?el:null; };
  // what is new on the same place is simply there: its entrance is taken away before it is seen (what is still coming in from before goes on)
  const calm=()=>{ const m=document.getElementById("main"); if(!m.getAnimations) return; m.getAnimations({subtree:true}).forEach(a=>{ if(a.animationName&&!a.currentTime&&a.effect&&a.effect.getTiming().iterations!==Infinity) a.cancel(); }); };
  render=function(){ if(suspended&&view!=="client") return suspCard(); const same=at()===last; if(staying||press&&same){ due=true; return; } due=false; if(!same) heldOff(); quantOnce(_r); last=at(); if(same) calm();
    kept.forEach(k=>{ const n=k.el.type!=="file"&&twin(k.el,document,document); if(!n||n===k.el) return; if(k.el.type==="checkbox") n.checked=k.el.checked; else n.value=k.el.value; }); };   // what waits stays on the screen
  pressed=()=>press;
  // 3.2.3: sentences put together from pieces ("Updated 3/12/2026 · Kawa") stand in no dictionary: only a page that is drawn again speaks the new language and has the other digits. A card in the place of a page (no signal, sign-up) stays
  const speak=f=>function(x){ const was=LANG+NUMS; f(x); if(LANG+NUMS===was) return; paintNet(); if(!ptTop||!ptTop.isConnected) return; if(busy) due=true; else render(); document.querySelectorAll(".hs").forEach(e=>e.__mid&&e.__mid()); };
  setLang=speak(setLang); setNums=speak(setNums);
  const down=()=>{ press=true; clearTimeout(pT); pT=setTimeout(free,10000); }, free=()=>{ if(!press) return; press=false; clearTimeout(pT); pT=setTimeout(()=>{ if(due&&!press) render(); },0); };
  ["pointerdown","mousedown"].forEach(t=>document.addEventListener(t,e=>{ if(e.target.closest&&e.target.closest("#main,#tbActions")) down(); },true));
  ["pointerup","mouseup","pointercancel","dragend"].forEach(t=>document.addEventListener(t,free,true)); window.addEventListener("blur",free);
  document.addEventListener("pointermove",e=>{ if(press&&e.pointerType==="mouse"&&!e.buttons) free(); },true);
  document.addEventListener("keydown",e=>{ if(e.key==="Tab"&&box()){ down(); setTimeout(free,0); } },true);   // the next box first, then the page
  document.addEventListener("change",e=>{ if(e.target.tagName==="SELECT"||/^(checkbox|radio|file)$/.test(e.target.type)){ press=false; clearTimeout(pT); pT=setTimeout(()=>{ if(due&&!press&&!busy) render(); },0); } },true);
  guard=async function(fn){ const r=await _g(fn); if(busy) return r; if(due&&!press) render();
    while(kept.length&&!busy){ const k=kept.shift(); await _g(async()=>{ try{ if(keptAt()!==k.place) throw new Error("the page was left"); await /*w:SZ.run(k):w*//*o:*/k.fn(k.el)/*:o*/; }catch(e){ if(!e.__op) e.__op="write"; throw e; } finally{ keptDone(k); } }); }   // its record is gone: "Not saved", in sight
    return r; }; }

/* ---------- 3.2.2: what waits for its turn is on the device too ----------
   A value typed while another save runs is noted as babyK_<person>|<time>.<n>.<page>: place, box, new and former value. The note goes when the change was carried out.
   Notes of a page that was closed (or thrown away by the phone) are carried out when that project or site is opened again; what was changed since is asked about. */
const KEPT_PAGE=oqId().slice(1,9), KEPT_VIEW=new Set(["boqScope","boqGroup","rateSearch","cmpA","cmpB","wiFrom","wiTo","wiMat","wiLab","rfqPick","admFbSt","admNote","coCur","plWkSel","cashDir","cashMonth","wkAttDate","docQ","payOt","payDed"]); let keptN=0, keptT=0, keptOn=false;
const keptSame=(a,b)=>String(a)===String(b)||String(a).trim()!==""&&String(b).trim()!==""&&+a===+b, keptVal=el=>el.type==="checkbox"?el.checked:el.value;
// where the box stands, and the way back to it
//@{full
const keptMore=()=>({scView,certSel,smRoom,wt:wk&&wk.tab}), keptBack=s=>{ scView=s.scView; certSel=s.certSel; smRoom=s.smRoom; if(view==="worker"&&wk) wk.tab=s.wt; else view=s.view; };
//@}
//@{boq
const keptMore=()=>({}), keptBack=()=>{};
//@}
const keptSpot=()=>Object.assign({view,sel:Object.assign({},sel),boqScope,tab},keptMore());
function keptGo(s){ boqScope=s.boqScope; const L={room:rooms,unit:units,floor:floors}[s.sel.type]; sel=L&&!L.some(x=>x.id===s.sel.id)?{type:"project",id:null}:s.sel; keptBack(s); tab=s.tab; render(); }
function keptNote(k){ const el=k.el; if(!uid||!openPlace()||el.type==="file"||KEPT_VIEW.has(el.dataset.chg)) return k; const key=boxKey(el), o={place:k.place,spot:keptSpot(),key,n:Math.max(0,boxesOf(key,document).indexOf(el)),v:keptVal(el),was:el.__from,t:Date.now()};
  k.id="babyK_"+uid+"|"+String(o.t).padStart(14,"0")+"."+String(++keptN).padStart(5,"0")+"."+KEPT_PAGE; try{ /*w:TWICE:w*//*o:*/localStorage/*:o*/.setItem(k.id,JSON.stringify(o)); }catch(e){ k.id=null; } return k; }
function keptDone(k){ if(k.id) try{ /*w:TWICE:w*//*o:*/localStorage/*:o*/.removeItem(k.id); }catch(e){} }
const keptAll=()=>{ const out=[]; try{ for(let i=0;i<localStorage.length;i++){ const n=localStorage.key(i); if(uid&&n&&n.indexOf("babyK_"+uid+"|")===0){ const o=JSON.parse(localStorage.getItem(n)||"null"); if(o) out.push(Object.assign(o,{id:n})); } } }catch(e){} return out.sort((a,b)=>a.id<b.id?-1:1); };
// a page that says goodbye marks its notes; one that was thrown away without a word is believed gone after a minute/*w: (in the program at once: there is only one page):w*/
const keptMark=left=>keptAll().forEach(o=>{ if(!o.id.endsWith("."+KEPT_PAGE)) return; const id=o.id; delete o.id; if(left) o.left=1; else delete o.left; try{ /*w:TWICE:w*//*o:*/localStorage/*:o*/.setItem(id,JSON.stringify(o)); }catch(e){} });
window.addEventListener("pagehide",()=>keptMark(true)); window.addEventListener("pageshow",e=>{ if(e.persisted) keptMark(false); });
function keptLook(ms){ clearTimeout(keptT); keptT=setTimeout(keptRun,ms); }
async function keptRun(){ const at=openPlace(), place=keptAt(), L=at&&!convHalf()?keptAll().filter(o=>o.place.split("|")[0]===at&&!o.id.endsWith("."+KEPT_PAGE)):[]; if(!L.length||keptOn) return;
  const o=L.find(o=>/*w:HOST||:w*/o.left||Math.abs(Date.now()-o.t)>60000); if(!o) return keptLook(5000); if(busy||boxTyping()||document.querySelector(".modal-ov")) return keptLook(500);
  keptOn=true; try{ keptGo(o.spot); let el=null; for(let i=0;i<50&&!el;i++){ el=boxesOf(o.key,document.getElementById("main"))[o.n]; if(!el||el.disabled){ el=null; await new Promise(r=>setTimeout(r,200)); } if(keptAt()!==place) return; }
    while(busy) await new Promise(r=>setTimeout(r,200)); el=boxesOf(o.key,document.getElementById("main"))[o.n]; const said=x=>"<b class='notr' dir='auto'>"+h(x===true?"✓":x===false?"—":String(x))+"</b>", done=()=>keptDone(o), fn=el&&!el.disabled&&o.place===place&&CHG[el.dataset.chg];   // typed in currencies the project no longer has: he is told, nothing is stored
    if(!fn){ await infoBox(T("Not saved"),"<p>"+h(T("Something you typed just before the page was closed could not be put back. Please enter it again:"))+"</p><p>"+said(o.v)+"</p>"); done(); return; }
    const now=keptVal(el); if(keptSame(now,o.v)){ done(); return; }
    if(!keptSame(now,o.was)&&await openModal({title:T("This was changed later. Replace it?"),message:"<p>"+h(T("Your entry"))+": "+said(o.v)+"</p><p>"+h(T("Saved now"))+": "+said(now)+"</p>",ok:T("Replace it"),cancel:T("Keep what is saved")})===null){ done(); return; }
    let ok=false; await guard(async()=>{ el=boxesOf(o.key,document.getElementById("main"))[o.n]||el; if(el.type==="checkbox") el.checked=o.v; else el.value=o.v; el.__was=nbRaw(el); try{ await fn(el); ok=true; }finally{ done(); } }); if(ok) toast(T("What you typed just before the page was closed was put back."));
  }finally{ keptOn=false; keptLook(300); } }
// a room that was entered without a signal, in an apartment somebody else has deleted since: it counts in the bill and stands with the building. Nothing is moved, it is only said
async function roomsLost(){ const p=P, L=[]; for(const r of rooms.filter(r=>r.unitId&&!units.some(u=>u.id===r.unitId))){ const s=await pdoc("units",r.unitId).get(); if(P!==p) return; if(!s.exists&&!s.kept&&!s.queueOnly) L.push(r.name); }
  if(L.length) setTimeout(()=>toast(T("The apartment of this room was deleted on another device: {0}.").replace("{0}",()=>L.join(", ")),8000),2500); }   // after "Sent … saved changes"
// what waits to be sent belongs to the project that is left: it goes first, while its lists still stand. From then on late answers for it are dropped (visit in app.js)
{ const _l=loadProjectData; loadProjectData=async function(){ const doors=seeDoors(P); try{ return await _l.apply(this,arguments); } finally{ await doors.catch(()=>{}); aheadEnd(); } }; }   // the doors before the lists (NEWS in actions.js); what was asked for ahead and not taken is dropped (features4.js)
{ const _op=openProject; openProject=async function(id){ const was=P, root=projRoot, old=rooms, other=P&&P.id!==id?1:0; if(!P||other) READS.clear(); going+=other; let r;
  try{ if(other) await sendWaiting(); if(other||!was){ visit++; gapN=newsFail=newsWait=0; lateTry.clear(); } opening++;
    try{ if(was&&!other/*w:&&!(noLine()&&canOpen(root)):w*/){ await wholeAhead(); visit++; } GOT.clear(); r=await _op.apply(this,arguments); }   // read again: what is still under way for the page counts until the new project is really there
    catch(e){ aheadEnd(); if(staying){ if(rooms===old) P=was; else gotNote(projRoot,false,visit); } else if(P&&(P!==was||!openPlace())){ P=null; if(view!=="admin") view="dashboard"; render(); } throw e; }   // half a project never stands open: its record would stand over the lists of the one before
    finally{ opening--; if(P&&P===was) projRoot=root; } } finally{ going-=other; }
  if(P&&sentTo===projRoot){ sentTo=""; if(view==="project") roomsLost().catch(()=>{}); }
  keptLook(400); if(newsLate&&P&&view==="project"&&!newsOn){ newsLate=false; scheduleShareSync(); } return r; }; }   // a copy that was sent in a hurry (late) is made whole
{ const _h=ACT.home; ACT.home=async function(){ going++; try{ return await _h.apply(this,arguments); } finally{ going--; } }; }
//@{full
Object.assign(PUB,{siteKey:["site",()=>publishSite(),()=>hasPerm("team")||hasPerm("planEdit")],clientKey:["client",()=>publishClient(),()=>canManage()]});
//@}
//@{full
{ const _ow=openWorker; openWorker=async function(){ let r; try{ r=await _ow.apply(this,arguments); } finally{ aheadEnd(); } keptLook(400); return r; }; }
//@}

/* ---------- 3.2.2: a link opened without signal ----------
   A card with "Try again" in place of a turning wheel; as soon as the signal is back the same link is opened by itself.
   A link leaves what stood here, as on the way Home: the copies that wait to be sent go first, then the project with its buttons, the rights of a view-only link and the owner's look into the project of another person. */
let linkGo=null, linkKey="";
const linkCard=()=>document.querySelector("#main [data-act=linkAgain]"),
  letGo=()=>{ sharedMode=null; adminViewing=null; viewUid=null; consOverride=consKnown()?Object.assign({},consMine.v):{}; canWrite=canExport=baseCanWrite; P=null; view="dashboard"; tracer=null; if(canWrite) document.body.classList.remove("ro"); document.getElementById("tbCrumb").textContent=""; document.getElementById("tbActions").innerHTML=""; paintBell();
    document.getElementById("main").innerHTML="<div class='loading'><div class='spinner'></div> Opening…</div>"; },
  viaLink=(fn,all)=>async function(){ const a=arguments, here=()=>siteHere("w/"+a[0]+"/x/"), go=async()=>{ if(suspended&&!all) return suspCard(); linkGo=null; linkKey=a[0]; going++; try{ await sendWaiting(); if(!here()) letGo(); const r=await fn.apply(null,a); if(document.querySelector("#main>.loading")) render(); return r; }catch(e){ if(rlReading) throw e; if(here()){ render(); throw e; } const net=saveErr(e)==="net";
    linkGo=go; document.getElementById("main").innerHTML="<div class='empty-card'><h3>"+(net?"No connection":"Something went wrong")+"</h3><p>"+(net?"This could not be opened. Try again when the signal returns.":"This could not be opened.")+"</p><div class='btn-row'><button class='btn' data-act='linkAgain'>Try again</button>"+(baseCanWrite&&profile&&!suspended?"<button class='btn ghost' data-act='home'>Go to my projects</button>":"")+"</div></div>"; throw e; } finally{ going--; } }; return go(); };
openShared=viaLink(openShared);
//@{full
joinTeam=viaLink(joinTeam); openWorker=viaLink(openWorker); openClient=viaLink(openClient,true);
//@}
Object.assign(ACT,{linkAgain:()=>linkGo&&linkGo()}); RO_ACTS.add("linkAgain");
window.addEventListener("online",()=>setTimeout(()=>{ if(linkGo&&linkCard()&&!busy) guard(linkGo); },300));
