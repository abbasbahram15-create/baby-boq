/* ============================================================
   v27 — daily summary for the project manager, across all projects:
   work reported, people on site, money in and out, quality, safety,
   store requests, RFIs and late tasks — on one page, ready to send.
   ============================================================ */
const ldate=ts=>siteDay(ts);   // the day in Iraq, as in every record; the clock of the phone may stand on another country
async function dayData(p,date){
  // lost: a part of the day got no answer. Then nothing is said to be missing ("No daily report"), and the first line says that something could not be read
  const root=rootOf(p); let payBad=false, lost=false; const bad=e=>{ if(readErr(e)) lost=true; }, ans=s=>{ if(noReply(s)) lost=true; return s; };
  const g=async path=>{ try{ const s=ans(await db.collection(path).get()); return s.docs.map(d=>Object.assign({id:d.id},d.data())); }catch(e){ bad(e); if(/\/(certs|receipts|expenses|purchases|supPays|wagePays|advances|subPays|equipLog|equip|actuals|labourPay)$/.test(path)) payBad=true; return []; } };
  let meta={}; try{ const m=ans(await db.doc(root).get()); meta=Object.assign({},m.queueOnly?p:null,m.exists?m.data():{}); }catch(e){ bad(e); if(lost) meta=p; }
  let perms=new Set(PK), me=null;   // me: his record in the team; the owner has none. Whoever is not in the team (any more) gets nothing of the project
  if(p.kind==="teamref"&&(meta.teamOwner||p.teamOwner)!==uid){ let mem; try{ const s=await db.collection(root+"/members").get(); if(noReply(s)) throw noAnswer(); mem=s.docs.map(d=>Object.assign({id:d.id},d.data())); }catch(e){ return {p,meta,date,unread:true}; } me=mem.find(x=>x.uid===uid); if(!me) return null; perms=new Set(permsOf(me)); }
  const has=k=>perms.has(k); const money=has("prices");
  const C={}; const want=[]; if(money&&(has("cash")||has("certs"))) want.push("receipts","expenses","purchases","supPays","invoices","wagePays","advances","subPays","equipLog","equip","actuals","labourPay","certs","guar"); if(has("payroll")) want.push("workers"); want.push("otasks","members","tasks");
  await Promise.all([...new Set(want)].map(async c=>{ C[c]=await g(root+"/"+c); }));
  const S={}; let att={};
  if(meta.siteKey){ const b="w/"+meta.siteKey+"/x/"; await Promise.all(["r","df","sf","s","rfi","sub","qc"].concat(me?["m"]:[]).map(async k=>{ S[k]=await g(b+k); })); try{ const a=ans(await db.doc(b+"att/"+date).get()); att=a.exists?a.data():{}; }catch(e){ bad(e); } }
  try{ const a=ans(await db.doc(root+"/att/"+date).get()); if(a.exists) att=Object.assign({},a.data(),att); }catch(e){ bad(e); }
  if(me) C.otasks=tasksOf(C.otasks,me.id,C.members.concat(S.m||[]));
  return {p,meta,perms,has,money,C,S,att,date,payBad,lost};
}
function daySummary(D){ return withCurs(projCurs(D.meta),()=>daySummary0(D)); }
function daySummary0(D){
  const d=D.date, out={name:D.meta.name||D.p.name,lines:[],flags:[]}; const L=(icon,txt,cls)=>out.lines.push({icon,txt,cls}); if(D.unread){ L("⚠",T("The team list could not be read. Check the internet and open the project again."),"warn"); return out; }
  if(D.lost) L("⚠",T("Part of this day could not be read. Check the internet and try again."),"warn");
  const S=D.S, C=D.C, may=v=>goFor({tab:"control",sc:v},D.has);   // a line of the site only for a person who may open the page where it stands
  // work
  const reps=(S.r||[]).filter(r=>r.status!=="rejected"&&repDay(r,Date.now())===d);
  if(!may("reports")){} else if(reps.length){ const prog=[]; reps.forEach(r=>(r.progress||[]).forEach(x=>{ if(num(x.pct)>0) prog.push(T(x.trade)+" "+fmt(x.pct,0)+"%"+((n=>n?" ("+n+")":"")(placeOf(r)))); }));
    const lab=reps.reduce((a,r)=>a+(r.labour||[]).reduce((s,l)=>s+num(l.workers),0),0); const ph=reps.reduce((a,r)=>a+(r.photos||[]).length,0);
    L("🏗",reps.length+" "+T(reps.length===1?"daily report":"daily reports")+" ("+[...new Set(reps.map(r=>"@"+r.by))].join(", ")+")"+(prog.length?": "+prog.slice(0,5).join(" · ")+(prog.length>5?" …":""):"")+(ph?" · "+ph+" "+T("photos"):""));
    if(lab) L("👷",T("Workers reported on site")+": "+lab); }
  else if(D.meta.siteKey&&!D.lost) { L("🏗",T("No daily report"),"warn"); out.flags.push("noreport"); }
  // attendance
  const marks=Object.keys(D.att).filter(k=>/^m_/.test(k)); if(marks.length&&D.has("payroll"))L("🗓",T("Attendance")+": "+attTx(marks.map(k=>D.att[k])));
  // money
  if(D.money&&D.payBad&&(D.has("cash")||D.has("certs"))) L("🧾",T(PAY_BAD),"warn"); else if(D.money&&C.receipts){ const un=certStOf(C.certs||[],C.receipts); const inP=pZ(), outP=pZ(), sum=p=>pZero(p)?moneyIn(D.meta.currency==="IQD"?"IQD":"USD",0).replace(/ /g,"\u00a0"):fmtPair(p); const addIn=(v,c)=>{ inP[normCur(c)]+=rSlot(num(v),c); }, addOut=(v,c)=>{ outP[normCur(c)]+=rSlot(num(v),c); };   // rounded as the cash book shows each row
    const back=(C.receipts||[]).filter(x=>x.date===d&&x.workerId).reduce((a,x)=>pAdd(a,pOf(rSlot(num(x.amount),x.cur),x.cur)),pZ()); (C.receipts||[]).filter(x=>x.date===d&&!x.workerId).forEach(x=>addIn(x.amount,x.cur)); (C.certs||[]).filter(c=>un.by[c.id]&&un.by[c.id].hand&&ldate(c.paidAt)===d).forEach(c=>{ addIn((c.payP||{}).IQD,"IQD"); addIn((c.payP||{}).USD,"USD"); });
    (C.purchases||[]).filter(x=>x.date===d&&x.pay!=="later").forEach(x=>addOut(x.total,x.cur)); (C.supPays||[]).filter(x=>x.date===d).forEach(x=>addOut(x.amount,x.cur)); (C.expenses||[]).filter(x=>x.date===d).forEach(x=>addOut(x.amount,x.cur)); (C.wagePays||[]).filter(x=>x.date===d).forEach(x=>addOut(x.net,x.cur));
    (C.advances||[]).filter(x=>x.date===d).forEach(x=>addOut(x.amount,x.cur)); (C.subPays||[]).filter(x=>x.date===d).forEach(x=>addOut(x.amount,x.cur)); (C.actuals||[]).filter(x=>x.date===d).forEach(x=>addOut(x.amount,x.cur));
    (C.labourPay||[]).filter(x=>x.date===d&&x.status!=="void").forEach(x=>addOut(x.amount,x.cur));
    (C.equipLog||[]).filter(x=>x.date===d).forEach(x=>{ const e=eqCost(x,C.equip||[]); addOut(e.IQD,"IQD"); addOut(e.USD,"USD"); });
    if(D.has("cash")&&(!pZero(inP)||!pZero(outP)||!pZero(back))) L("💵",(pZero(inP)&&pZero(outP)?[]:[T("Money in")+": "+sum(inP),T("Money out")+": "+sum(outP)]).concat(pZero(back)?[]:T("Advance paid back")+": "+fmtPair(back)).join(" · "));   // what a worker pays back is not money from the client
    if(un.n&&D.has("certs")) L("🧾",T("Unpaid certificates")+": "+un.n+" · "+fmtPair(un.p),"warn"); }
  // quality
  const dfNew=(S.df||[]).filter(x=>x.createdAt&&ldate(x.createdAt)===d), dfOpen=(S.df||[]).filter(x=>x.status!=="closed"), dfLate=dfOpen.filter(x=>x.status==="open"&&x.fixBy&&x.fixBy<d);
  const qcDay=(S.qc||[]).filter(x=>x.date===d);
  if(may("qc")&&(qcDay.length||dfNew.length||dfOpen.length)) L("✅",(qcDay.length?qcDay.length+" "+T("inspections")+" ("+qcDay.filter(x=>x.result==="ok").length+" "+T("approved")+") · ":"")+(dfNew.length?dfNew.length+" "+T("new defects")+" · ":"")+dfOpen.length+" "+T("open defects")+(dfLate.length?" · "+dfLate.length+" "+T("late"):""),dfLate.length?"warn":"");
  // safety
  const inc=(S.sf||[]).filter(x=>x.type==="incident"&&x.date===d), chk=(S.sf||[]).filter(x=>x.type==="check"&&x.date===d), openInc=(S.sf||[]).filter(x=>x.type==="incident"&&x.status!=="closed");
  if(!may("safety")) inc.length=chk.length=openInc.length=0;
  if(inc.length) inc.forEach(x=>L("⚠",T("Safety incident")+": "+T(x.kind)+" — "+x.text,x.sev==="high"?"bad":"warn"));
  if(chk.length||openInc.length) L("🦺",(chk.length?T("Safety checks")+": "+chk.length+" · ":"")+T("Open incidents")+": "+openInc.length,openInc.length?"warn":"");
  else if(D.meta.siteKey&&may("safety")&&!inc.length&&!D.lost) out.flags.push("nosafety");
  // store
  const req=(S.s||[]).filter(x=>x.type==="req"&&x.date===d), outs=(S.s||[]).filter(x=>x.type==="out"&&x.date===d);
  if(may("store")&&(req.length||outs.length)) L("📦",(req.length?req.length+" "+T("material requests")+" ("+req.slice(0,3).map(x=>T(x.mat)+" "+qtyOut(x.qty,x.unit)+" "+T(x.unit)).join(", ")+")":"")+(req.length&&outs.length?" · ":"")+(outs.length?outs.length+" "+T("handed out"):""));
  // RFIs and approvals
  const rf=(S.rfi||[]), sb=(S.sub||[]); const rfOpen=rf.filter(x=>x.status==="open"), sbOpen=sb.filter(x=>x.status==="submitted");
  const rfLate=rfOpen.filter(x=>x.due&&x.due<d), sbLate=sbOpen.filter(x=>x.due&&x.due<d);
  const onD=t=>t&&ldate(t)===d; const parts=[];
  const rNew=rf.filter(x=>onD(x.createdAt)).length+sb.filter(x=>onD(x.createdAt)).length, rAns=rf.filter(x=>onD(x.answeredAt)).length, sDec=sb.filter(x=>onD(x.respondedAt));
  if(rNew) parts.push(rNew+" "+T("new"));
  if(rAns) parts.push(rAns+" "+T("RFIs answered"));
  if(sDec.length) parts.push(sDec.length+" "+T("material decisions")+" ("+sDec.slice(0,3).map(x=>x.title+": "+T((SUB_ST[x.status]||SUB_ST.submitted)[1])).join(", ")+")");
  if(rfOpen.length) parts.push(T("RFIs open")+": "+rfOpen.length+(rfLate.length?" ("+rfLate.length+" "+T("late")+")":""));
  if(sbOpen.length) parts.push(T("Material approvals waiting")+": "+sbOpen.length+(sbLate.length?" ("+sbLate.length+" "+T("late")+")":""));
  if(parts.length&&may("rfi")) L("❓",T("RFIs & approvals")+" — "+parts.join(" · "),rfLate.length||sbLate.length?"warn":"");
  // tasks
  const tl=(C.tasks||[]).filter(t=>t.end&&t.end<d&&!t.done); const ot=(C.otasks||[]).filter(t=>t.status!=="done"&&t.due&&t.due<d);
  const gx=(C.guar||[]).filter(x=>x.status==="active"&&x.exp&&dayN(x.exp)-dayN(d)<=30);
  if(gx.length) L("🏦",T("Guarantees & deadlines")+": "+gx.slice(0,3).map(x=>T(GKL(x.kind)[1])+" "+(x.ref||"")+" — "+(x.exp<d?T("expired"):fmtDate(Date.parse(x.exp)))).join(" · "),gx.some(x=>x.exp<d)?"bad":"warn");
  if(ot.length) L("📌",T("Late office tasks")+": "+ot.length+" ("+ot.slice(0,3).map(t=>t.title).join(" · ")+")","warn");
  const al=homeAl(D.p); if(al&&(al.bad||al.warn)) L("🔔",T("Alerts")+": "+al.bad+" "+T("urgent")+" · "+al.warn+" "+T("to check"),al.bad?"bad":"");
  if(!out.lines.length) L("·",T("Nothing recorded on this day."),"muted");
  return out;
}
function dayText(list,date){ return ["*"+brandName()+" — "+T("Daily summary")+"*",fmtDate(Date.parse(date)),""].concat(list.flatMap(s=>["*"+s.name+"*"].concat(s.lines.map(l=>l.icon+" "+l.txt)).concat([""]))).join("\n").trim(); }
function dayDoc(list,date){ const rtl=isRTL();
  return "<!doctype html><html lang='"+(LANG==="ckb"?"ckb":LANG)+"' dir='"+(rtl?"rtl":"ltr")+"'><head><meta charset='utf-8'><title>"+h(T("Daily summary"))+" "+date+"</title><style>body{font-family:"+(rtl?"'Noto Sans Arabic',":"")+"'Segoe UI',Arial,sans-serif;color:#14202C;margin:0;padding:26px 32px}@page{size:A4;margin:14mm}"+LH_CSS+"h1{font-size:20px;margin:4px 0 14px}.p{border:1px solid #c9d2dc;border-radius:10px;padding:10px 14px;margin:0 0 12px;page-break-inside:avoid}.p h2{font-size:15px;margin:0 0 6px}.l{font-size:12.5px;margin:3px 0}.warn{color:#A15C00}.bad{color:#B42318;font-weight:600}.muted{color:#5A6878}</style></head><body>"+letterheadHtml()+
    "<h1>"+h(T("Daily summary"))+" — "+h(fmtDate(Date.parse(date)))+"</h1>"+list.map(s=>"<div class='p'><h2>"+h(s.name)+"</h2>"+s.lines.map(l=>"<div class='l "+(l.cls||"")+"'>"+h(l.icon)+" "+h(l.txt)+"</div>").join("")+"</div>").join("")+"</body></html>"; }
function dailyModal(){
  let date=ldate(Date.now()); let last=null;
  const m=modalShell(T("Daily summary"),"<div class='ds-bar'><input type='date' id='dsDate' value='"+date+"'><button type='button' class='btn small ghost' data-ds='0'>"+h(T("Today"))+"</button><button type='button' class='btn small ghost' data-ds='-1'>"+h(T("Yesterday"))+"</button><span class='grow'></span><button type='button' class='btn small ghost' id='dsPrint'>"+ICO.print+h(T("Print / PDF"))+"</button><button type='button' class='btn small ghost wa-b' id='dsWa'>"+ICO.wa+"WhatsApp</button><button type='button' class='btn small ghost' id='dsCopy'>"+h(T("Copy"))+"</button></div><div id='dsOut' class='ds-out'></div>",{ok:T("Close"),cancel:false,wide:true}); const $=q=>m.box.querySelector(q);
  const run=async()=>{ const list=projects.filter(p=>(p.kind==="project"||p.kind==="teamref")&&(!p.gone||p.off));
    $("#dsOut").innerHTML="<div class='loading'><div class='spinner'></div> "+h(T("Collecting the day from {0} projects…").replace("{0}",list.length))+"</div>";
    const res=[]; for(const p of list){ try{ const D=await dayData(p,date); if(D) res.push(daySummary(D)); }catch(e){ console.warn(e); } }
    res.sort((a,b)=>b.lines.filter(l=>l.cls==="bad").length-a.lines.filter(l=>l.cls==="bad").length||b.lines.filter(l=>l.cls==="warn").length-a.lines.filter(l=>l.cls==="warn").length);
    last=res; const noRep=res.filter(s=>s.flags.includes("noreport")).length;
    $("#dsOut").innerHTML=(res.length?"<p class='hint'>"+h(T("{0} projects").replace("{0}",res.length))+(noRep?" · <b class='warn-t'>"+h(T("{0} without a daily report").replace("{0}",noRep))+"</b>":"")+"</p>":"<p class='hint'>"+h(T("No projects yet."))+"</p>")+
      res.map(s=>"<div class='ds-p'><h4>"+h(s.name)+"</h4>"+s.lines.map(l=>"<div class='ds-l "+(l.cls||"")+"'><span>"+h(l.icon)+"</span><span>"+h(l.txt)+"</span></div>").join("")+"</div>").join(""); };
  $("#dsDate").onchange=e=>{ date=e.target.value||ldate(Date.now()); run(); };
  m.box.querySelectorAll("[data-ds]").forEach(b=>b.onclick=()=>{ date=ldate(Date.now()+(+b.dataset.ds)*864e5); $("#dsDate").value=date; run(); });
  $("#dsCopy").onclick=()=>{ if(last) copyText(latinDigits(dayText(last,date))); };
  $("#dsWa").onclick=()=>{ if(last) waModal(T("Daily summary"),dayText(last,date)); };
  $("#dsPrint").onclick=async()=>{ if(!last||!downloadsCap) return; try{ await downloadsCap.save({filename:safeFile(brandName())+" - "+T("Daily summary")+" "+date+".html",data:paper(dayDoc(last,date))}); toast(T("Ready. Open it and print to PDF.")); }catch(e){ dlFail(e); } };
  m.box.querySelectorAll("[data-x],[data-ok]").forEach(b=>b.onclick=m.close);
  run();
}
{ const _ov=overviewHtml; overviewHtml=function(){ const s=_ov(); if(!s) return s; return s.replace("</h2>","</h2><button class='btn small' data-act='dailySum'>📋 "+h(T("Daily summary"))+"</button>"); }; }
Object.assign(ACT,{ dailySum:()=>dailyModal() }); RO_ACTS.add("dailySum");
