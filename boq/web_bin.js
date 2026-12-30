/* ============================================================
   B.A.B.Y BOQ, online edition — "Deleted in the last 30 days" (design 6.5). Runs after all app code.
   · one list for rooms, apartments, floors and projects, newest first. The server writes a line for each deletion (table bin) and brings it back in one step (bin_back)
   · a deletion carries its own address and where it stood in its step: <number>/rooms/<id>/units/<id>/floors/<id> (delAt in actions.js). So the list knows what stands there again
     (Undo wrote it back) and what has to come back first (its floor is deleted too), without reading the old records
   · the server notes the currencies the project counted in (curs in the table bin): the amounts of a deleted room are not converted with the project, so it does not come back with wrong ones
   · a project that is finished takes nothing: "Finished" and "Open again" stand on its card and on its page (FIN in app.js)
   ============================================================ */
// what a line of the server says. {kind: room|unit|floor|project|other, name, place, own: the address of the record itself, need: the places it stands on, n: how many records}
const binLine=r=>{ const whole=/^project:/.test(r.step), [k,name,place]=whole?["project",r.label]:String(r.label||"").split("|"), known=whole||/^(room|unit|floor)$/.test(k)&&name!==undefined, a=whole?[]:r.step.split("/").slice(1), at=[];
  for(let i=0;i+1<a.length;i+=2) at.push(a[i]+"/"+a[i+1]);
  return {step:r.step,kind:known?k:"other",name:known?name:r.label||"",place:known&&place||"",project:r.project||"",at:Date.parse(r.at),t:r.at,n:+r.n||0,own:at[0]||"",need:at.slice(1)}; };
/* what of it is shown. there = the addresses that stand on the server now, waits = the steps this device has not sent whole, seen = what newer lines hold already (goes on over several pages).
   first = the place that must come back before it: "project" | "floors" | "units" | "" */
const binShow=(L,o)=>L.filter(x=>{ const id=x.own&&x.project+"/"+x.own; if(o.waits.has(x.step)||id&&(o.there.has(id)||o.seen.has(id))) return false; if(id) o.seen.add(id); return true; })
  .map(x=>Object.assign(x,{first:x.kind==="project"?"":o.gone.has(x.project)?"project":(x.need.slice().reverse().find(n=>!o.there.has(x.project+"/"+n))||"").split("/")[0]}));
if(typeof module!=="undefined"&&module.exports) module.exports={binLine,binShow};

if(typeof WEB_GATE!=="undefined"){ const G=WEB_GATE, DAY=864e5, PAGE=100, KIND={room:"A room",unit:"An apartment",floor:"A floor",project:"A project"};
  const FIRST={project:"The project is deleted too. Bring it back first.",floors:"The floor is deleted too. Bring it back first.",units:"The apartment is deleted too. Bring it back first."};
  const css=document.createElement("style"); css.id="binCss"; css.textContent=
    "#binW{display:flex;flex-direction:column;gap:10px;min-height:120px}#binW p{margin:0;line-height:1.55}.bin-list{list-style:none;margin:0;padding:0}.bin-row{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}"+
    ".bin-t{flex:1 1 180px;min-width:0;overflow-wrap:anywhere;line-height:1.5}.bin-n{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px;align-items:center;color:var(--warn);font-size:13px}.bin-foot{margin-top:10px}"+
    ".fin-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}.fin-bar span{flex:1 1 220px}.fin-bar .btn,.proj-card [data-act=projReopen]{min-height:44px;align-self:flex-start;justify-self:start}.first-room{text-align:center;padding:22px 16px;margin-bottom:12px}.first-room h2{margin:0 0 6px;font-size:22px;overflow-wrap:anywhere}.first-room p{margin:0 auto 14px;max-width:52ch;line-height:1.55}.first-room .btn.big{min-height:52px;font-size:17px;padding:12px 26px;margin-bottom:10px}.first-room .btn-row{justify-content:center;margin-top:8px}"+
    "#rpDone{font-size:16px;line-height:1.55}.rp-l{font-size:13px;line-height:1.7;padding-top:6px;overflow-wrap:anywhere}.rp-chk{min-height:44px}.rp-chk+.fb-det summary{padding:13px 0}"+
    "@media (max-width:640px),(pointer:coarse){.first-room .btn,.modal.tap .btn{min-height:44px}#binW .btn,.bin-foot .btn{min-height:44px}}";
  document.head.appendChild(css);
  const nam=s=>"<bdi class='notr'>"+h(s)+"</bdi>", own=(k,s)=>k==="project"?s:s.split(" · ").map(x=>T(x)).join(" · "), fill=(t,v)=>h(T(t)).replace("{0}",()=>v), net=e=>saveErr(e)==="net";
  const good=r=>{ if(!r.error) return r.data; throw Object.assign(new Error(r.error.message||"refused"),{code:r.error.code,status:r.status,details:r.error.details}); };
  const home=()=>{ const c=G.now.company(); if(!c) throw new Error({signin:"signed_out",choose:"choose_password"}[G.now.word]||"offline"); return c.id; }, mine=()=>{ const w=G.who(); if(w&&w!==uid) throw new Error("owner_mismatch"); };
  const read=async q=>{ mine(); const d=good(await withTO(Promise.resolve(q),20000)); mine(); return d; };
  const call=(f,a)=>read(G.sb.rpc(f,Object.assign({p_company:home(),p_person:uid,p_form:G.page.form},a)));
  // Undo of a deletion that has reached the server (web_same.js): 0 = there is no such line any more
  G.binBack=step=>call("bin_back",{p_step:step});
  // its amounts count in the currencies the project had when it was deleted. The rate they were changed with is not kept anywhere, so nothing is converted: he is told what to do
  G.binCurs=e=>{ let d=null; try{ d=JSON.parse(e.details); }catch(x){} const two=c=>projCurs({curs:c}).join(" + "); if(!d||!d.now) return T(CONV_WAIT); return T("It was deleted when this project counted in {0}. Now the project counts in {1}, so its amounts would be wrong. Change the currencies of the project back to {0}, then bring it back.").split("{0}").join(two(d.was)).replace("{1}",()=>two(d.now)); };
  // why there was no answer: the server is closed, asleep or has a fault, or there is no line. lost: what was asked for may be done all the same
  const why=(e,lost)=>{ const w=G.now.whyOf(e)||netWhy(), s=+(e&&e.status)||0; if(w==="maintenance") return "The app is closed for maintenance."; if(w==="resting") return "The server is resting. Please try again later."; if(s) return "The server does not answer at the moment. Please try again in a few minutes."; return noLine()?"This list needs the internet.":lost?"No answer from the server. Look at the list again.":"No connection to the server. Check the internet and try again."; };
  // the server refuses the person, not what he wants (his sign-in has ended, the owner blocked him, another person signed in on this device, this page is too old): the words of saving say it, and the account is asked at once, so that the window for it comes (web_late.js). "" = something else
  const whose=e=>{ const k=saveErr(e), st=/^(signin|choose|old|other)$/.test(k)?k:/account_closed/.test(e&&e.message||"")?"closed":""; if(!st) return ""; if(st==="other") setTimeout(G.stopped,0,st); else { G.now.doubt(); G.now.ask(12000).then(w=>{ if(/^(signin|choose)$/.test(w)) G.askIn(w); }); } return oqStateText(st); };
  const saysNo=e=>net(e)?why(e):whose(e)||G.errText(e)[0];
  const waits=()=>new Set(OQ.waiting.filter(o=>o.op==="delete"&&o.step).map(o=>o.step));
  let W=null;   // the open window: {m, only: a project or "", rows, last, seen, more, bad, run}

  async function page(w){ let q=G.sb.from("bin").select("step,label,project,at,n").eq("company",home()).is("back_at",null).gte("at",new Date(G.now.serverNow()-30*DAY).toISOString()); if(w.only) q=q.eq("project",w.only); if(w.last) q=q.lte("at",w.last);
    const got=await read(q.order("at",{ascending:false}).order("step").limit(PAGE)), L=got.map(binLine).filter(x=>!w.had.has(x.step)); L.forEach(x=>w.had.add(x.step)); w.more=got.length===PAGE&&L.length>0; if(got.length) w.last=got[got.length-1].at;
    const ids=[...new Set(L.map(x=>x.project).filter(Boolean))]; if(ids.some(id=>!w.known.has(id))) for(const p of await read(G.sb.from("projects").select("id,state").eq("company",home()))) w.known.set(p.id,p.state);
    const A=[...new Set(L.flatMap(x=>x.own?[x.own].concat(x.need).map(n=>"p/"+x.project+"/"+n):[]))], there=new Set(); for(let i=0;i<A.length;i+=40) (await read(G.sb.from("documents").select("path").eq("company",home()).in("path",A.slice(i,i+40)))).forEach(d=>there.add(d.path.slice(2)));
    w.rows.push(...binShow(L,{there,waits:waits(),seen:w.seen,gone:{has:id=>!!id&&(w.known.get(id)||"deleted")==="deleted"}})); }
  // the name of a project that is deleted stands in its own line
  const projName=id=>{ const p=projects.find(x=>x.id===id)||P&&P.id===id&&P||W.rows.find(x=>x.kind==="project"&&x.project===id); return p?p.name:""; };
  async function load(w){ if(w.run) return; w.run=true; Object.assign(w,{rows:[],had:new Set(),seen:new Set(),known:new Map(),last:"",more:false,bad:null,n:waits().size}); paint(w,true);
    try{ do await page(w); while(w.more&&!w.rows.length); }catch(e){ w.bad=e; w.no=saysNo(e); } w.run=false; paint(w); }
  async function more(w){ if(w.run) return; w.run=true; const n=w.rows.length; try{ do await page(w); while(w.more&&w.rows.length===n); }catch(e){ w.say=h(T(saysNo(e))); } w.run=false; paint(w); }
  const row=(x,i)=>"<li class='bin-row' data-i='"+i+"'><div class='bin-t'><b"+(x.kind==="other"?">"+h(T(x.name)):" class='notr' dir='auto'>"+h(own(x.kind,x.name)))+"</b><div class='muted small'>"+[KIND[x.kind]&&h(T(KIND[x.kind])),x.place&&nam(own("",x.place)),x.kind!=="project"&&x.project&&nam(projName(x.project)),h(fmtWhen(x.at))].filter(Boolean).join(" · ")+"</div></div>"+
    (x.first?"<div class='bin-n'>"+h(T(FIRST[x.first]))+"</div>":"<button type='button' class='btn ghost small' data-back='"+i+"'>"+h(T("Bring back"))+"</button>")+"</li>";
  function paint(w,busy_){ if(W!==w) return; const n=w.n;
    w.el.innerHTML=(n?"<p class='wg-note'>"+fill(n===1?"1 deletion is not sent yet.":"{0} deletions are not sent yet.",n)+"</p>":"")+(w.say?"<p class='wg-note bin-say' role='status'>"+w.say+"</p>":"")+
      (busy_?"<p class='loading'>"+h(T("Loading…"))+"</p>":w.bad?"<p>"+h(T(w.no))+"</p><div><button type='button' class='btn ghost' data-again>"+h(T("Try again"))+"</button></div>":
      w.rows.length?"<ul class='bin-list'>"+w.rows.map(row).join("")+"</ul>"+(w.more?"<div><button type='button' class='btn ghost' data-more>"+h(T("Show more"))+"</button></div>":""):n?"":"<p>"+h(T("Nothing was deleted in the last 30 days."))+"</p>");
    G.wire(w.el); }
  // a sentence under the line that was pressed: why it did not work, and what helps
  const said=html=>{ const d=document.createElement("div"); d.innerHTML=html; toast((d.querySelector("span,b")||d).textContent.trim(),6000); };
  const under=(w,i,html)=>{ if(W!==w) return said(html); const li=w.el.querySelector(".bin-row[data-i='"+i+"']"); if(!li) return; w.el.querySelectorAll("[data-note]").forEach(x=>x.remove()); li.insertAdjacentHTML("beforeend","<div class='bin-n' data-note role='alert'>"+html+"</div>"); G.wire(li); const o=li.querySelector("[data-open]"); if(o) o.onclick=()=>act(w,()=>reopen(w,i)); };
  const still=(w,on)=>w.el.querySelectorAll("button").forEach(b=>{ b.disabled=on; });
  async function act(w,f){ if(w.run) return; w.run=true; still(w,true); try{ await f(); }finally{ w.run=false; if(W===w) still(w,false); } }
  const may=()=>(G.now.company()||{}).may;
  const refused=async(w,i,e)=>{ const y=refusedWhy(e), t=String(e&&e.message||"");
    if(t==="currencies") return under(w,i,h(G.binCurs(e)));
    if(net(e)) return under(w,i,"<span>"+h(T(why(e,true)))+"</span><button type='button' class='btn small ghost' data-again>"+h(T("Look again"))+"</button>");
    if(y==="finished") return under(w,i,"<span>"+h(T("This project is finished. Open it again first."))+"</span><button type='button' class='btn small' data-open>"+h(T("Open again"))+"</button>");
    if(y==="limit") await G.now.ask(4000);   // how many he has by now
    if(y==="limit") return under(w,i,"<span>"+h(fullTx(may()))+"</span>"+G.waBtn("limit","small"));
    if(y==="space"||y==="big") return under(w,i,"<span>"+h(T("There is no room for it in your account. Delete something else, or write to us."))+"</span>"+G.waBtn("limit","small"));
    if(y==="gone") return under(w,i,h(T(/project/.test(t)?FIRST.project:"Part of it is not there any more, so it cannot be brought back.")));
    const o=whose(e), s=o?[o]:G.errText(e); under(w,i,h(T(s[0])+(s[1]?" ("+s[1]+")":""))); };
  async function reopen(w,i){ const x=w.rows[i]; try{ await call("project_set",{p_project:x.project,p_do:"reopen"}); FIN.delete(x.project); finCan(); }catch(e){ return refused(w,i,e); } await bring(w,i); }
  // nothing came back: is it there already (its line says so, or the thing itself stands there), or is its line gone? The server keeps 30 days, and of very much only the newest (trim_gone)
  const stands=async x=>{ if((await read(G.sb.from("bin").select("step").eq("company",home()).eq("step",x.step).limit(1))).length) return true;
    return !!(x.own&&x.project)&&(await read(G.sb.from("documents").select("path").eq("company",home()).eq("path","p/"+x.project+"/"+x.own))).length>0; };
  /* the server first, then this page reads again. A room, an apartment or a floor comes back into its open project, so that the sums are counted anew; a project comes back into the list.
     Has he closed the window meanwhile, he works somewhere else by now: it still comes back, but nothing is opened over his head; he is told, and the sums are counted when the project is opened (OWE) */
  async function bring(w,i){ const x=w.rows[i], whole=x.kind==="project", from=P&&view==="project"?P.id:"", here=()=>W===w, inIt=()=>!!P&&P.id===x.project&&view==="project"; let k, was=null, sc=null, state=null, before=null, lost=false; w.say="";
    try{ if(whole) before=(await read(G.sb.from("projects").select("finished_at").eq("company",home()).eq("id",x.project)))[0];
      else if(x.project){ const s=(await read(G.sb.from("projects").select("state").eq("company",home()).eq("id",x.project)))[0]; lost=!s; if(s&&s.state==="finished") throw Object.assign(new Error("project_finished"),{status:423,code:"PT423"});
        if(!lost&&here()&&!inIt()){ const show=()=>staying||render(); staying++; try{ await guard(async()=>{ if(!projects.some(p=>p.id===x.project)) await loadProjects(); await openProject(x.project); if(here()) return; if(from) await openProject(from); else await ACT.home(); }); }finally{ staying--; show(); } if(here()&&!inIt()) return; }
        if(inIt()&&x.kind==="room"&&x.need[0]){ const [c,id]=x.need[0].split("/"); sc={kind:c==="units"?"unit":"floor",id}; was=wlHas(sc)?wlRoomResults(sc):null; } }
      if(!whole&&x.project&&!lost) owe(x.project,1);
      k=lost?0:await call("bin_back",{p_step:x.step});
      if(whole) state=(await read(G.sb.from("projects").select("state").eq("company",home()).eq("id",x.project)))[0];
      if(!k&&!lost) lost=whole?!state||state.state==="deleted":!await stands(x);
    }catch(e){ if(whole&&refusedWhy(e)==="gone") lost=true; else { if(!net(e)&&!whole) owe(x.project); return refused(w,i,e); } }
    if(lost){ if(!whole&&x.project) owe(x.project); w.say=h(T("This is not kept any more. When very much is deleted, the oldest goes first.")); w.run=false; if(!here()) return said("<span>"+w.say+"</span>"); return load(w); }
    try{ if(whole||!x.project){ if(here()||view==="dashboard") await loadProjects(); if(whole) await G.now.ask(4000); else G.now.ask(4000);
        if(!whole){ PH=WATCH=null; brandOf=null; await Promise.all([loadLibrary(),loadCons(),loadBrand(),loadTemplates()]); }   // his own prices, templates and letterhead of before a copy was brought back
         if(!x.project&&P&&view==="project"&&here()) await readAgain(); else if(view==="dashboard") render(); } else if(inIt()) await again(sc,was); }
    catch(e){ if(!netErr(e)) throw e; if(P) gotNote(projRoot,false,visit); }   // it is back; the page reads it when the line is good again
    const finished=whole&&state&&state.state==="finished", ten=finished&&!(before&&before.finished_at), name=x.kind==="other"?h(T(x.name)):nam(own(x.kind,x.name));
    w.say=(k||whole?fill("{0} is back.",name):h(T("It is there already.")))+(finished?" "+(ten?fill("You have {0} running projects. This one is back as finished.",Math.max(runNow(),+may()||10)):h(T("It is finished, as before."))):"");
    w.run=false; if(!here()) return said("<div>"+w.say+"</div>"); await load(w); const b=w.el.querySelector("[data-back]")||w.m.box.querySelector("[data-ok]"); if(here()&&b) b.focus(); }
  // OWE: projects whose stored total does not hold yet what came back. It is counted as soon as this device has read the whole project; until then it is noted here
  const OWE="babyOwe_", owed=()=>{ try{ return JSON.parse(localStorage.getItem(OWE+uid)||"[]"); }catch(e){ return []; } }, owe=(id,on)=>{ const L=owed().filter(x=>x!==id); if(on) L.push(id); try{ if(L.length) localStorage.setItem(OWE+uid,JSON.stringify(L)); else localStorage.removeItem(OWE+uid); }catch(e){} };
  const payOwed=async()=>{ if(!P||sharedMode||adminViewing||!canWrite||P.convJob||noLine()||!owed().includes(P.id)||gapList().length) return; const p=P; ugMute++; try{ await refreshTotals(); }finally{ ugMute--; } if(P===p&&!OQ.length) owe(p.id); };
  { const _o=openProject; openProject=async function(){ const r=await _o.apply(this,arguments); paySoon(); return r; }; }
  { const _r=readAgain; readAgain=async function(){ const r=await _r.apply(this,arguments); if(r) paySoon(); return r; }; }
  let payT=0; const paySoon=n=>{ clearTimeout(payT); if(P&&uid&&owed().includes(P.id)) payT=setTimeout(()=>{ if(busy||W) return void((n||0)<60&&paySoon((n||0)+1)); guard(async()=>{ await payOwed(); if(P&&view==="project"&&quietView()) render(); }); },500); };
  const quietView=()=>!document.querySelector(".modal-ov")&&!halfTyped();
  // read again, the doors in its walls between it and the rooms beside it, then the sums. Nothing of it is a step for Undo
  async function again(sc,was){ ugMute++; try{ if(!await readAgain()) return gotNote(projRoot,false,visit); if(was){ await wlSyncOpenings(sc,wlOf(sc)); await wlBeside(sc,was); } await refreshTotals(); if(!OQ.length) owe(P.id); }finally{ ugMute--; } render(); }
  function open(only){ const m=modalShell(T("Deleted in the last 30 days"),"<div id='binW'></div>",{ok:T("Close"),cancel:false,wide:true}), w=W={m,only:only||"",el:m.box.querySelector("#binW"),say:""}, shut=()=>{ if(W===w) W=null; m.close(); paySoon(); }; m.box.classList.add("tap");
    m.box.querySelectorAll("[data-x],[data-ok]").forEach(b=>b.onclick=shut); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") shut(); }); m.box.querySelector("[data-ok]").focus();
    w.el.addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b||b.disabled) return; if("again" in b.dataset) load(w); else if("more" in b.dataset) more(w); else if(b.dataset.back) act(w,()=>bring(w,+b.dataset.back)).catch(errToast); }); return load(w); }
  // the line is back, he has signed in again, or a deletion went out while the window is open: the list is read again
  const look=()=>{ const w=W; if(!w) return; if(!w.m.ov.isConnected){ W=null; return; } if(w.run) return; const n=waits().size; if(n!==w.n||w.bad&&(net(w.bad)||G.now.word==="open"&&/^(signin|choose)$/.test(saveErr(w.bad)))&&!noLine()&&Date.now()-(w.tried||0)>5000){ w.tried=Date.now(); load(w); } };
  { const _p=paintNet; paintNet=function(){ _p.apply(this,arguments); look(); }; } G.heard.push(()=>setTimeout(look,300));
  ACT.binList=()=>{ open(P&&P.id); }; ["binList","projReopen"].forEach(x=>RO_ACTS.add(x));   // these two also in a finished project, where nothing else can be done
  /* Finished projects: the server says which they are. Their card and their page say so, nothing can be typed in them, and one button opens them again.
     The list is kept on this device for a start without internet (babyFin_<account>) */
  const FK="babyFin_", finSet=L=>{ const was=[...FIN].sort().join(); FIN.clear(); L.forEach(id=>FIN.add(id)); return was!==[...FIN].sort().join(); };
  const fins=async()=>{ if(!uid||adminViewing||!G.now.company()) return false; if(noLine()){ try{ return finSet(JSON.parse(localStorage.getItem(FK+uid)||"[]")); }catch(e){ return false; } }
    const L=(await read(G.sb.from("projects").select("id").eq("company",home()).eq("state","finished"))).map(x=>x.id); try{ if(L.length) localStorage.setItem(FK+uid,JSON.stringify(L)); else localStorage.removeItem(FK+uid); }catch(e){} return finSet(L); };
  const finCan=()=>{ if(P&&view==="project"&&!sharedMode&&!adminViewing) canWrite=baseCanWrite&&!P.convJob&&!FIN.has(P.id); }, finShow=ch=>{ if(!ch) return; finCan(); if((view==="project"||view==="dashboard")&&quietView()&&!busy) render(); }, finLook=()=>fins().then(finShow,()=>{});
  { const _l=loadProjects; loadProjects=async function(){ let there=false; const q=fins().then(ch=>there&&finShow(ch),()=>{}); const r=await _l.apply(this,arguments); await Promise.race([q,pause(3000)]); there=true; return r; }; }
  { const _e=errToast; errToast=function(e){ if(e&&typeof e==="object"&&refusedWhy(e)==="finished") finLook(); return _e.apply(this,arguments); }; }   // finished on another device while it was open here
  ACT.projReopen=async d=>{ const id=d.id, p=projects.find(x=>x.id===id)||P||{};
    try{ await call("project_set",{p_project:id,p_do:"reopen"}); }catch(e){ if(refusedWhy(e)==="limit"){ await G.now.ask(4000); const m=modalShell(T("No room for another project"),"<p id='finFull'>"+h(fullTx(may()))+"</p>"+G.waBtn("limit"),{ok:T("Close"),cancel:false}); G.wire(m.box); m.box.querySelectorAll("[data-x],[data-ok]").forEach(b=>b.onclick=m.close); m.box.querySelector("[data-ok]").focus(); return; }
      return void infoBox(T("Open again"),h(T(saysNo(e)))); }
    FIN.delete(id); G.now.ask(4000); if(P&&P.id===id&&view==="project"){ await readAgain(); finCan(); render(); } else { await loadProjects(); render(); } toast(T("{0} is open again.").replace("{0}",()=>p.name||"")); };
  { const _a=activityCard; activityCard=function(){ const s=_a.apply(this,arguments), i=s.lastIndexOf("</div>"); return s.slice(0,i)+"<div class='bin-foot'><button class='btn ghost small' data-act='binList'>"+h(T("Deleted"))+"</button></div>"+s.slice(i); }; }
  { const _om=openAccountMenu; openAccountMenu=function(btn){ _om(btn); const m=document.getElementById("accMenu"), sep=m&&m.querySelector(".am-sep"); if(!sep||!profile||!baseCanWrite) return;
      sep.insertAdjacentHTML("beforebegin","<button role='menuitem' data-am2='bin'><svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13'/><path d='M12 17v-6M9.5 13.5L12 11l2.5 2.5'/></svg>"+h(T("Deleted in the last 30 days"))+"</button>");
      m.querySelector("[data-am2=bin]").addEventListener("click",e=>{ e.stopPropagation(); closeAccountMenu(); open(""); }); }; }
}
