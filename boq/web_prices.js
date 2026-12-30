/* ============================================================
   B.A.B.Y BOQ, online edition — what has no price yet, and the page "Prices for this project" (design 6.5). Runs after all app code.
   ============================================================ */
// A line has no price while its material rate and its labour rate are both 0 (or no number). One of the two is enough: demolition has no material
const bare=li=>{ const n=x=>{ x=+x; return x===x?x:0; }; return !n(li.unitCost)&&!n(li.labourRate); };
// The lines without a price, one row for each item of the library and its unit; own items by name and unit. In the order of the bill. q(line) = its quantity, what(line) = the work in words
function noPrice(items,o){
  const q=o&&o.q||(li=>+li.quantity||0), word=o&&o.what||(()=>""), rows=new Map(), rooms=new Map(), what=new Map();
  (items||[]).forEach(li=>{ if(!bare(li)) return; const own=!li.itemId||li.itemId==="custom", itemId=own?"":li.itemId, name=String(li.item||"").trim(), unit=li.unit||"", key=(own?"n|"+name.toLowerCase():"i|"+itemId)+"|"+unit;
    if(!rows.has(key)){ rows.set(key,{key,itemId,name,unit,ids:[],q:0,rooms:0}); rooms.set(key,new Set()); what.set(key,[]); }
    const r=rows.get(key), w=String(word(li)||""); r.ids.push(li.id); r.q+=q(li); if(li.roomId) rooms.get(key).add(li.roomId); if(!what.get(key).includes(w)) what.get(key).push(w); });
  // works: what differs between the lines of one row ("50 mm thick" and "100 mm thick"), without what all of them have; [] = one and the same work
  return [...rows.values()].map(r=>{ const W=what.get(r.key).map(w=>w.split(", ").filter(Boolean)), all=x=>W.every(w=>w.includes(x)); r.rooms=rooms.get(r.key).size; r.works=W.length>1?W.map(w=>w.filter(x=>!all(x))).filter(w=>w.length):[]; return r; }); }
if(typeof module!=="undefined"&&module.exports) module.exports={bare:bare,noPrice:noPrice};
if(typeof WEB_GATE!=="undefined"){
var PRICES={}; { const st=document.createElement("style"); st.textContent=
".bare-line{display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:wrap}.tender .bare-line{margin:0 0 10px}"+
".bare-page{max-width:760px}.bare-page .modal-b{gap:10px}.bare-top{display:flex;flex-wrap:wrap;align-items:flex-end;gap:6px 14px}.bare-top .fld{flex:0 0 170px}.bare-top .hint{flex:1 1 240px;margin:0}"+
".bare-list{display:flex;flex-direction:column}.bare-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 14px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}.bare-n{min-width:0;overflow-wrap:anywhere}.bare-n b{display:block;font-weight:600}.bare-n span{display:block}"+
".bare-b{display:flex;gap:10px}.bare-b label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--muted)}.bare-in{display:flex;align-items:center;gap:5px}.bare-in input{color:var(--ink);width:104px;min-height:38px;text-align:end;font-size:14px}.bare-in input.grey{color:var(--muted);font-style:italic}.bare-in .cur-tag{min-width:28px}"+
".bare-foot{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:2px 18px;font-size:13.5px}.bare-foot b span{display:inline-block;white-space:nowrap}"+
".bare-use{position:sticky;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:8;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px;padding:10px 12px;background:var(--warn-bg);border:1px solid var(--mark);border-radius:8px;font-size:13px}.bare-use span{flex:1 1 220px}body:has(.bare-use) .toast{bottom:auto;top:calc(10px + env(safe-area-inset-top,0px) + var(--up,0px))}"+
"@media (max-width:640px){.bare-row{grid-template-columns:minmax(0,1fr)}.bare-b label{flex:1 1 0;min-width:0}.bare-in input{flex:1 1 0;min-width:0;width:0;min-height:44px;font-size:16px}.bare-top .fld{flex:1 1 100%}.bare-top select{min-height:44px}.bare-line .btn,.bare-use .btn,.bare-page .btn,.bare-ask .btn,.bare-page .icon-btn,.bare-ask .icon-btn{min-height:44px;min-width:44px}.bare-use .btn{flex:1 1 40%}}"; document.head.append(st);
  const G=WEB_GATE, many=(n,one,more)=>T(n===1?one:more).replace("{0}",()=>fmt(n)), KINDS=[["mat","Material"],["lab","Labour"]];
  // The finished projects of this account: the server takes nothing into them. Asked with the list of projects and once in every opened project, kept on this device for the time without internet
  let fin=null, askedFor=""; const finished=()=>fin&&fin.u===uid?fin.L:DEV.note("finished")||[];
  const look=async()=>{ const me=uid; if(!me||noLine()||!G.now.state||!G.now.state.home) return; try{ const r=await withTO(G.sb.from("projects").select("id").eq("company",G.now.state.home).eq("state","finished"),8000); if(r.error||uid!==me) return;
      const L=r.data.map(x=>x.id).sort(), was=finished().join(); fin={u:me,L}; if(L.join()===was) return; DEV.note("finished",L.length?L:null); if(P&&view==="project"&&!busy) render(); }catch(e){} };   // no answer: what is known stays
  { const _l=loadProjects; loadProjects=function(){ const r=_l.apply(this,arguments); look(); return r; }; }
  const list=PRICES.list=L=>noPrice(L||items), may=PRICES.may=()=>!!P&&view==="project"&&canWrite&&!sharedMode&&!adminViewing&&!P.convJob&&!finished().includes(P.id), inLib=g=>{ const it=CAT_BY_ID[g.itemId]; return !!it&&it.unit===g.unit; };
  const line=()=>{ if(!P||sharedMode||adminViewing) return ""; if(askedFor!==P.id){ askedFor=P.id; look(); } const n=list(items).length;
    return n?"<div class='ro-note bare-line'><span>"+h(many(n,"1 item has no price.","{0} items have no price."))+"</span>"+(may()?"<button class='btn small' data-act='prices'>"+h(T("Enter prices"))+"</button>":"")+"</div>":""; };
  { const _b=renderBOQ; renderBOQ=function(){ return line()+_b.apply(this,arguments); }; }
  { const _m=renderMarkups; renderMarkups=function(){ return _m.apply(this,arguments).replace("<div class='tender-grid'>",x=>line()+x); }; }
  ACT.prices=()=>PRICES.open();
  const total=L=>boqRows(L).reduce((a,x)=>pAdd(a,x.amtP),pZ());

  // ---------- the page "Prices for this project" ----------
  PRICES.open=async()=>{ const p=P, root=projRoot; if(!may()) return; try{ await libReady(); }catch(e){ if(!readErr(e)) throw e; } if(P!==p||projRoot!==root||!may()) return;   // without the library the boxes stay empty, that is all
    const L=noPrice(items,{q:li=>liQty(li)*liMult(li),what:li=>{ const it=CAT_BY_ID[li.itemId]; return it?optsDesc(it,mergedOpts(it,li.opts)):""; }}); if(!L.length) return;
    const by=new Map(items.map(li=>[li.id,li])), slots=[curCode(),curCode()==="IQD"?"USD":"IQD"], name=g=>inLib(g)?T(g.name):g.name, bdi=x=>"<bdi>"+h(x)+"</bdi>";
    let cur=slots[0], grey=false, before=null; const KEEP="typed:"+p.id, old=DEV.note(KEEP)||{};
    const m=modalShell(T("Prices for this project"),"<div class='bare-top'><label class='fld'><span>"+h(T("Currency"))+"</span><select id='bareCur'>"+optHtml(slots.map(c=>({value:c,label:curOptLabel(c)})),cur)+"</select></label><p class='hint'></p></div><div class='bare-list'>"+
      L.map((g,i)=>"<div class='bare-row' data-r='"+i+"'><div class='bare-n'><b"+(inLib(g)?"":" class='notr'")+">"+bdi(name(g))+"</b><span class='muted small'>"+bdi(fmt(g.q)+" "+T(g.unit))+(g.rooms?" · "+bdi(many(g.rooms,"1 room","{0} rooms")):"")+"</span>"+
        (g.works.length?"<span class='muted small'>"+h(T("One price for: {0}")).replace("{0}",()=>g.works.map(w=>bdi(w.map(T).join(" "))).join(", "))+"</span>":"")+"</div><div class='bare-b'>"+
        KINDS.map(([k,w])=>"<label><span>"+h(T(w))+"</span><span class='bare-in'><input class='num' "+NUMBOX+" min='0' step='any' data-k='"+k+"' aria-label='"+h(T(w)+" · "+name(g))+"'><span class='cur-tag notr'></span></span></label>").join("")+"</div></div>").join("")+"</div>",{ok:T("Save prices"),cancel:T("Cancel"),wide:true});
    m.box.classList.add("bare-page"); const $=q=>m.box.querySelector(q), foot=document.createElement("div"); foot.className="bare-foot"; $(".modal-f").prepend(foot);
    // own = he typed in this box; cur = the currency of what he typed. mine = what this window has saved already: line -> price
    const rows=L.map((g,i)=>{ const el=$("[data-r='"+i+"']"), b=k=>({el:el.querySelector("[data-k='"+k+"']"),own:false,cur:null}); return {g,el,lines:g.ids.map(id=>by.get(id)),mat:b("mat"),lab:b("lab"),mine:new Map(),sum:pZ()}; }), here=new Set(L.flatMap(g=>g.ids));
    before=total(items.filter(li=>!here.has(li.id)));
    // what the library proposes: its price in the chosen currency, else in the other one of this project
    const lent=(g,k)=>{ const e=inLib(g)&&lib[g.itemId], s=e&&e[k]&&[cur,cur==="IQD"?"USD":"IQD"].find(c=>num(e[k][curOf(c)])>0); return s?{v:num(e[k][curOf(s)]),cur:s}:{v:0,cur}; };
    const val=b=>{ const r=rows.find(x=>x.mat===b||x.lab===b); return b.own?{v:num(b.el.value),cur:b.cur||cur}:lent(r.g,b===r.mat?"mat":"lab"); };
    const fill=r=>KINDS.forEach(([k])=>{ const b=r[k], x=val(b); if(!b.own){ const t=x.v>0?String(x.v):""; if(b.el.value!==t) b.el.value=t; b.el.defaultValue=t; if(t) grey=true; } b.el.classList.toggle("grey",!b.own&&x.v>0); b.el.nextElementSibling.textContent=CUR_INFO[curOf(x.cur)].sym; });
    // only a half that has a price: an empty box writes nothing, so it never takes back what another device gives meanwhile
    const rates=r=>{ const a=val(r.mat), b=val(r.lab); return Object.assign({},a.v>0?{unitCost:a.v,cur:a.cur}:{},b.v>0?{labourRate:b.v,labCur:b.cur}:{}); }, typed=r=>KINDS.some(([k])=>val(r[k]).v>0);
    // the same sums as in the bill: what is typed goes on a copy of the lines
    const count=r=>{ const x=rates(r); r.sum=typed(r)?total(r.lines.map(li=>Object.assign({},li,x))):pZ(); };
    // what he typed and did not save yet stands on this device: a phone ends a program that lies in the background. It goes with the window, saved or not
    const hold=()=>{ const o={}; rows.forEach(r=>{ if(r.el.isConnected) KINDS.forEach(([k])=>{ const b=r[k], v=nbRaw(b.el).trim(); if(b.own&&v) (o[r.g.key]=o[r.g.key]||{})[k]=[v,curOf(b.cur||cur)]; }); }); DEV.note(KEEP,Object.keys(o).length?o:null); };
    // the note holds the real currency: "main" and "second" may be others by now. A price in one that the project does not have any more is left out, and he is told
    let back=false, gone=false; rows.forEach(r=>KINDS.forEach(([k])=>{ const x=(old[r.g.key]||{})[k], s=x&&slotOf(x[1]); if(s){ r[k].el.value=x[0]; r[k].own=true; r[k].cur=s; back=true; } else if(x) gone=true; }));
    { const c=m.close; m.close=function(){ DEV.note(KEEP,null); return c.apply(this,arguments); }; }
    const both=p=>fmtPair(p).split(" + ").map((x,i)=>"<span>"+(i?"+ ":"")+h(x)+"</span>").join(" ");   // a long sum breaks before the plus, never inside an amount
    const paint=()=>{ const t=rows.reduce((a,r)=>pAdd(a,r.sum),before), o={IQD:tenderOf(num(t.IQD)).total,USD:tenderOf(num(t.USD)).total}; foot.innerHTML="<span>"+h(T("Grand total"))+": <b class='num'>"+both(t)+"</b></span><span>"+h(T("Tender price"))+": <b class='num'>"+both(o)+"</b></span>"; };
    const again=()=>{ rows.forEach(r=>{ fill(r); count(r); }); $(".bare-top .hint").textContent=[gone?T("Prices you typed before were in a currency that this project does not have any more. Type them again."):"",back?T("The prices you typed before are here again. They are not saved yet."):"",grey?T("Prices in grey come from your rate library. They count if you leave them as they are."):"",rows.some(r=>KINDS.some(([k])=>r[k].own&&r[k].cur&&r[k].cur!==cur))?T("What you typed keeps its currency. The choice counts for the other boxes."):""].filter(Boolean).join(" "); paint(); };
    again(); $("#bareCur").onchange=e=>{ cur=e.target.value; again(); };
    $(".bare-list").addEventListener("input",e=>{ const el=e.target.closest("[data-k]"); if(!el) return; const r=rows[+el.closest("[data-r]").dataset.r]; const b=r[el.dataset.k]; b.cur=nbRaw(el).trim()?val(b).cur:null; b.own=true; fill(r); count(r); paint(); hold(); });
    // ×, Cancel, Escape and Back: what is typed is not lost without a question. __sure = Back has asked already (web_prog.js)
    const leave=()=>{ if(X[0].disabled) return; if(m.ov.__sure||!rows.some(r=>r.el.isConnected&&KINDS.some(([k])=>r[k].own&&nbRaw(r[k].el)!==r[k].el.defaultValue))) return m.close(); const a=document.activeElement; openModal({title:T("Close without saving?"),message:h(T("What you typed in this window is not saved.")),ok:"Close"}).then(y=>{ if(y) m.close(); else if(m.box.contains(a)) a.focus(); }); };   // he goes on where he was
    m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") return leave(); if(e.key!=="Enter"||!e.target.matches(".bare-list input")) return;
      e.preventDefault(); const L=[...m.box.querySelectorAll(".bare-list input")], x=L[L.indexOf(e.target)+1]; if(x){ x.focus(); x.select(); }else $("[data-ok]").focus(); });
    const X=[...m.box.querySelectorAll("[data-x]")]; X.forEach(x=>x.onclick=leave); if(!matchMedia("(pointer:coarse)").matches) rows[0].mat.el.focus();   // on a phone the keyboard would hide the list

    $("[data-ok]").onclick=()=>guard(async()=>{ const W=rows.filter(r=>r.el.isConnected&&typed(r)); if(!W.length) return toast(T("No price is typed yet.")); if(P!==p||projRoot!==root||!may()) return toast(T(P&&P.convJob?convText():finished().includes(p.id)?"This project is finished, so it does not change any more. Open it again first.":"Not saved"),6000);   // the window stays, he is told why
      // after a save that was refused the lists were read again: the prices go to the lines the page shows now, else its total would be counted without them
      { const now=new Map(items.map(li=>[li.id,li])); rows.forEach(r=>{ r.lines=r.lines.map(li=>now.get(li.id)||li); }); }
      const shut=y=>m.box.querySelectorAll("[data-x],.modal-b input,.modal-b select").forEach(x=>{ x.disabled=y; }); shut(true);   // a price typed while it saves would be lost with the window
      const go=$("[data-ok]"), word=go.textContent, news=[], left=new Set(), miss=new Set(), got=new Set(); let bad=null, n=0, all=0;
      try{ const now=await fresh(root); if(now) W.forEach(r=>r.lines.forEach(li=>{ const d=now.get(li.id); if(!d) miss.add(li.id); else if(!bare(d)&&!r.mine.has(li.id)){ Object.assign(li,d); left.add(r); miss.add(li.id); } }));   // priced or deleted on another device while this window was open
        // mine: what this window has written already, line by line. He may have typed another price since a save that stopped half-way
        const want=r=>JSON.stringify(rates(r)), jobs=W.flatMap(r=>r.lines.filter(li=>r.mine.get(li.id)!==want(r)&&!miss.has(li.id)).map(li=>({r,li,x:want(r),d:Object.assign(r.mine.has(li.id)?{unitCost:0,labourRate:0}:{},rates(r))})));
        const books=W.filter(r=>r.lines.some(li=>!miss.has(li.id))), say=()=>{ go.textContent=T("Saving {0} of {1}…").replace("{0}",all).replace("{1}",books.length+jobs.length); }; if(books.length) say();
        // the library first and four at a time: who closes the program in the middle finds the rest of his prices there. The price tracker comes after the window
        try{ await atOnce(books,async r=>{ const x=await keep(r.g,rates(r)); if(x) news.push(x); got.add(r); all++; say(); }); }catch(e){ bad=e; }
        try{ await atOnce(jobs,async j=>{ if(await lineSave(j.li,j.d)){ j.r.mine.set(j.li.id,j.x); n++; } else miss.add(j.li.id); all++; say(); }); }catch(e){ bad=bad||e; }
        const ready=W.filter(r=>r.lines.every(li=>r.mine.get(li.id)===want(r)||miss.has(li.id)));
        ready.forEach(r=>{ if(got.has(r)||r.lines.every(li=>miss.has(li.id))){ r.el.remove(); r.sum=pZ(); } });
        if(bad){ const here=new Set(rows.filter(r=>r.el.isConnected).flatMap(r=>r.g.ids)); before=total(items.filter(li=>!here.has(li.id))); paint(); }
        if(n){ await refreshTotals(); logAct("Prices entered",ready.length+" items"); } render();
      }finally{ shut(false); go.textContent=word; }
      (async()=>{ for(const x of news) await phAuto(...x,"lib"); })();
      if(bad){ look(); throw bad; }   // the project may be finished by now: asked again. What could not be saved stays typed in the window
      if(miss.size) newsRead=0;   // another device was here: the page looks for its news soon
      m.close(); const k=W.filter(r=>r.mine.size).length; toast(!k&&!left.size?T("These items were deleted on another device. Nothing was saved."):[k?many(k,"The price of 1 item is saved.","The prices of {0} items are saved."):"",left.size?many(left.size,"1 item has a price already. It was left as it is.","{0} items have a price already. They were left as they are."):""].filter(Boolean).join(" "),left.size?7000:undefined); }); };
  // the lines as they stand on the server now; null = no answer
  const fresh=async root=>{ if(noLine()||!netOnline) return null; try{ const s=await db.collection(root+"/lineItems").fresh(); return noReply(s)?null:new Map(s.docs.map(d=>[d.id,d.data()])); }catch(e){ if(readErr(e)) return null; throw e; } };
  // into the library: only what is new there, each price in its own currency. Gives back what the price tracker has to know
  const keep=async(g,x)=>{ if(!inLib(g)) return; const e=lib[g.itemId]||{}, m=num((e.mat||{})[curOf(x.cur||curCode())]), l=num((e.lab||{})[curOf(x.labCur||curCode())]), M=x.unitCost&&x.unitCost!==m, L=x.labourRate&&x.labourRate!==l; if(M||L) await __saveLib(g.itemId,x.unitCost||m,x.labourRate||l,x.cur||curCode(),x.labCur||curCode()); return M?[g.itemId,x.unitCost,curOf(x.cur)]:null; };

  // ---------- a template with prices in a currency that this project does not have: tplCur (features2.js) sets them to 0. When all is made he is told how many they were ----------
  { const _t=tplCur; let n=0, C=new Set(); tplCur=function(li,from){ const fc=projCurs({curs:from}), of=k=>fc[li[k]==="USD"?1:0], m=num(li.unitCost), l=num(li.labourRate), cm=of("cur"), cl=of(li.labCur?"labCur":"cur"), r=_t.apply(this,arguments); if(m&&!num(r.unitCost)){ n++; C.add(cm); } if(l&&!num(r.labourRate)){ n++; C.add(cl); } return r; };
    const tell=f=>async function(){ n=0; C=new Set(); const r=await f.apply(this,arguments); if(n){ const t=h(T("The template had prices in {0}: {1}. This project does not have that currency, so they stand at 0. Enter them in the bill.")).replace("{0}",()=>"<bdi class='notr'>"+h([...C].sort().join(isRTL()?"، ":", "))+"</bdi>").replace("{1}",()=>fmt(n)); (async()=>{ while(busy) await pause(50); infoBox("Prices are missing",t); })(); } return r; };
    applyProjectTemplate=tell(applyProjectTemplate); addUnitFromTemplate=tell(addUnitFromTemplate); }

  // ---------- a price typed in the rate library: also for the lines of this project that have none? Asked once, the answer holds until he leaves the project ----------
  // The question is a line at the bottom, no window: he may be typing the next price already. Until he answers, the items are kept in "wait"
  let use=null; const wait=new Set(), fed=new Set();   // fed: the lines that got a price this way; the half that is still empty is filled later too
  { const _o=openProject; openProject=function(id){ if(!(P&&P.id===id)){ use=null; wait.clear(); fed.clear(); } askedFor=""; return _o.apply(this,arguments); }; }   // Undo opens the same project again: the answer holds
  // only a price that is still 0 is filled in; what stands in the project is never changed or taken out from here
  const gaps=id=>{ const it=CAT_BY_ID[id], g=it&&libNative(id); return g?items.filter(li=>li.itemId===id&&li.unit===it.unit&&(bare(li)||fed.has(li.id))).map(li=>({li,d:Object.assign({},g.mat>0&&!num(li.unitCost)?{unitCost:g.mat,cur:g.cur}:{},g.lab>0&&!num(li.labourRate)?{labourRate:g.lab,labCur:g.labCur}:{})})).filter(x=>Object.keys(x.d).length):[]; };
  const feed=async ids=>{ const L=ids.flatMap(gaps); if(!L.length) return; try{ await atOnce(L,async({li,d})=>{ if(await lineSave(li,d)) fed.add(li.id); }); }finally{ await refreshTotals(); render(); } toast(T("The price stands in this project too.")); };
  { const _r=renderRates; renderRates=function(){ const s=_r.apply(this,arguments), n=P&&use===null&&rateView==="prices"&&may()&&[...wait].some(id=>gaps(id).length)?list(items).length:0;
      return s+(n?"<div class='bare-use' role='status'><span>"+h(many(n,"1 item in this project has no price yet. Use the price you type here for it?","{0} items in this project have no price yet. Use the prices you type here for them?"))+"</span><button type='button' class='btn small' data-use='yes'>"+h(T("Use them"))+"</button><button type='button' class='btn small ghost' data-use='no'>"+h(T("No"))+"</button></div>":""); }; }
  { const _s=CHG.libSet; CHG.libSet=async function(el){ const id=el.dataset.id, p=P; await _s.apply(this,arguments); if(!p||P!==p||view!=="project"||use===false||!may()||!gaps(id).length) return;
      if(use) await feed([id]); else { wait.add(id); render(); const a=document.activeElement, c=document.querySelector(".bare-use"); if(c&&a.matches("#main input")&&a.getBoundingClientRect().bottom>c.getBoundingClientRect().top) a.scrollIntoView({block:"center"}); } }; }   // the line never lies over the box he types in
  // the tap may come while the price he typed last is still being saved: it is not refused, it waits
  document.addEventListener("click",e=>{ const b=e.target.closest(".bare-use [data-use]"), p=P&&P.id; if(!b||use!==null) return; use=b.dataset.use==="yes"; b.parentNode.remove(); if(!use) return wait.clear();
    (async()=>{ while(busy||kept.length) await new Promise(r=>setTimeout(r,50)); if(!P||P.id!==p||!may()) return; const ids=[...wait]; wait.clear(); guard(()=>feed(ids)); })(); });

  // ---------- before a paper leaves with lines at 0 ----------
  PRICES.ask=(title,n)=>new Promise(res=>{ const m=modalShell(T(title),"<div class='modal-msg'>"+h(many(n,"1 item has no price. It stands at 0 in this paper.","{0} items have no price. They stand at 0 in this paper."))+"</div>",{ok:T(may()?"Enter prices":"Go on"),cancel:T("Go on")}), b=m.box.querySelector(".modal-f [data-x]"), end=v=>{ m.close(); res(v); };
    m.ov.dataset.ask=""; m.box.classList.add("bare-ask"); b.removeAttribute("data-x"); b.onclick=()=>end(true); if(!may()) b.remove();   // no [data-x]: Back on a phone means ×, not "Go on"
    m.box.querySelector("[data-x]").onclick=()=>end(false); m.box.querySelector("[data-ok]").onclick=()=>{ const go=!may(); end(go); if(!go) guard(()=>PRICES.open()); };
    m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") end(false); }); m.box.querySelector("[data-ok]").focus(); });
  // the question stands outside of guard: behind it the page of prices must be able to save. The purchase list has no prices, so nothing is asked there
  [["tender","Tender document",()=>items],["export","Export to Excel",()=>tab==="purchase"?[]:scopedItems()],["waBoq","Send bill summary",()=>items]].forEach(([act,title,of])=>{ const _a=ACT[act];
    ACT[act]=function(){ const x=arguments, p=P, n=P&&view==="project"&&!sharedMode&&!adminViewing?list(of()).length:0; if(!n) return _a.apply(this,x);
      PRICES.ask(title,n).then(go=>{ if(go&&P===p) guard(()=>_a.apply(this,x)); }); }; });
} }
