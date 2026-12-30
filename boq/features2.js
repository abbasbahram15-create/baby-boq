/* ============================================================
   v7 FEATURES
   ============================================================ */
let assetsCap=null;
(async()=>{ try{ if(typeof claude!=="undefined"&&claude.use) assetsCap=safeAssets(await claude.use("assets")); }catch(e){} })();

/* ---------- shared: chart tooltip ---------- */
(function(){
  const tip=document.createElement("div"); tip.className="ctip"; tip.hidden=true; document.body.appendChild(tip);
  document.addEventListener("pointermove",e=>{ const el=e.target.closest&&e.target.closest("[data-tip]"); if(!el){ tip.hidden=true; return; }
    tip.textContent=el.getAttribute("data-tip"); tip.hidden=false; const x=Math.min(window.innerWidth-tip.offsetWidth-8,e.clientX+12); tip.style.left=Math.max(8,x)+"px"; tip.style.top=(e.clientY+14)+"px"; });
  document.addEventListener("pointerleave",()=>{ tip.hidden=true; });
})();

/* ============================================================
   12. ACTIVITY LOG
   ============================================================ */
// may: a person who may do this one thing without the right to edit the bill (an accountant who pays) is logged too. "cash" / "payroll" = who may read it on the Building tab
function logAct(action, detail, may){
  if(!db||!uid||!(canWrite||may)||sharedMode||adminViewing) return;
  const e={at:Date.now(),by:profile?profile.username:"",action,detail:String(detail||"").slice(0,180),project:P?P.name:"",projectId:P?P.id:""}; if(typeof may==="string") e.need=may;
  if(P&&projRoot){ logAdd(projRoot+"/log",e); if(logSees(e)){ (P.__acts=P.__acts||[]).unshift(e); actLog=logNew(actLog); } }
  logAdd(SPACE()+"/log",e);
}
// 3.2.3: the storage counts records. What one person does on one day stands in one record, each entry in a field of its own, so two devices never write over each other. The first entry makes the record (oqMade). Older entries are records of their own
const logAdd=(col,e)=>db.doc(col+"/"+siteDay(e.at).replace(/-/g,"")+"_"+uid).update({day:true,["e"+e.at.toString(36)+Math.random().toString(36).slice(2,6)]:e}).catch(()=>{});
const logRows=d=>d.day===true?Object.keys(d).filter(k=>k[0]==="e"&&d[k]&&d[k].at).map(k=>d[k]):[d];
// wrap the main write paths so every change is recorded
{
  const _saveItem=saveItem; saveItem=async function(d,id){ const r=await _saveItem(d,id); logAct(id?"Edited item":"Added item",(d.item||"")+" · "+locLabel(Object.assign({},d))); return r; };
  const _delItem=delItem; delItem=async function(id){ const li=items.find(x=>x.id===id); const n=items.length; await _delItem(id); if(items.length<n&&li) logAct("Removed item",li.item+" · "+locLabel(li)); };
  const _createRoom=createRoom; createRoom=async function(d,...a){ const id=await _createRoom(d,...a); logAct("Added room",d.name); return id; };
//@{full
  const _issueCert=issueCert; issueCert=async function(id){ const c=certs.find(x=>x.id===id); const was=c&&c.status; await _issueCert(id); if(c&&was!=="issued"&&c.status==="issued") logAct("Issued certificate","IPC "+c.no+" · "+(c.payP?fmtPair(c.payP):money(c.payable!=null?c.payable:c.due))); };
//@}
  const _wiApply=wiApply; ACT.wiApply=async()=>{ const f=wiFrom,t=wiTo; await _wiApply(); if(wiFrom===t) logAct("Replaced material",(CAT_BY_ID[f]||{}).name+" → "+(CAT_BY_ID[t]||{}).name); };
  const _adj=adjustRates; ACT.adjustRates=async()=>{ await _adj(); logAct("Updated prices","%"); };
}
let actLog=[];
// money in it is read only by those who may open a page it stands on: "a|b" = one of the two rights, "a b" = both. Entries of earlier versions name no right: there the action tells it,
// and an action nobody knows any more that names a sum is for the cash book. LOG_OPEN: everybody in the office reads these, also when a name somebody typed holds a sum ("Safe box 500 USD")
const LOG_CASH=/^(Money received|Receipt deleted|Expense|Expense deleted|Supplier paid|Supplier payment deleted|Purchase corrected|Subcontractor payment deleted|Equipment entry deleted|Machine price changed|Recorded cost deleted|Supplier payment rate changed|Invoice checked|Invoice edited|Second invoice|(Added|Edited) subcontractor|Subcontractor payment( rate changed)?)$/, LOG_PAY=/^((Added|Edited) worker|Wage advance|Advance paid back|Advance rate changed|Worker account (closed|opened again)|Wages paid)$/;
const LOG_AT={"Imported sheet":"cash payroll","Undid import":"cash payroll","Labour payment":"plan|cash","Labour payment deleted":"plan|cash","Purchase":"plan|buy|cash","Purchase deleted":"plan|buy|cash","Price check":"buy|priceCheck","Issued certificate":"certs|cash","Payment received":"certs|cash","Updated variation":"certs"};
const LOG_OPEN=/^(Supplier quote|Price from quote|Exchange rate|Re-priced bill|Changed currencies|(Added|Edited|Removed) item|Added room|Saved template|Imported Excel BOQ|Replaced material|Updated prices|AI check of the bill|Added to bill from request|Added variation|Asked the client again|Gave a task|Task .+|(Added|Edited) task|Created tasks from the bill|(Added|Removed) team member|Changed access|RFI (raised|answered)|Material (submitted|decision|request)|(Approved|Rejected) material request|Price check answered|Invoice added|Delivery received|Received into store|Handed out from store|Stock count|Invoices received from the store|Ready to collect|Equipment log|(Added|Edited|Extended|Deleted) guarantee|Guarantee closed|(Edited|Deleted) meeting|Meeting minutes|Updated work status|Daily report|(Confirmed report time|(Corrected|Withdrew|Rejected|Restored) report)|Started site tracking|(Uploaded|Deleted) documents?|New document version|Plan repaired|Doors and windows added to the bill|Doors between rooms deducted on both sides|Open sides without a wall no longer counted|Wall lengths now .+|Apartments now counted in the wall lengths|Concrete: .+|Created client link|Client link returned to the original project)$/, LOG_SUM=/(IQD|USD|EUR|GBP|TRY|[$€£₺])[\s\u2066-\u2069]*\d|\d[\s\u2066-\u2069]*(IQD|USD|EUR|GBP|TRY|[$€£₺])/;
// the line is stored in English; the words the app itself put beside a number are read in the language of the person
const logTx=d=>daysIn(String(d||"").replace(/(\d) (items|records)\b/g,(m,n,w)=>n+" "+T(w)).replace(/ \/ (hour|day)\b/g,(m,w)=>" / "+T(w)));
const logNeed=a=>a.need||(LOG_CASH.test(a.action)?"cash":LOG_PAY.test(a.action)||a.action==="Payment undone"&&!/^IPC /.test(a.detail)?"payroll":LOG_AT[a.action]||(LOG_SUM.test(a.detail)&&!LOG_OPEN.test(a.action)?"cash":""));
//@{full
const logSees=a=>logNeed(a).split(" ").every(k=>!k||k.split("|").some(hasPerm));
//@}
//@{boq
const logSees=a=>!logNeed(a);   // no cash book and no wages in this app
//@}
// what this page has written itself since the project was opened stands in the list at once, whether the server has answered or not
const logNew=L=>{ const own=(P&&P.__acts||[]).filter(e=>!L.some(x=>x.at===e.at&&x.by===e.by&&x.action===e.action&&x.detail===e.detail)); return own.length?own.concat(L).sort((a,b)=>b.at-a.at).slice(0,40):L; };
async function loadActLog(){ const on=here(); let L=[]; try{ const s=await takeL(projRoot+"/log"); L=s.docs.flatMap(d=>logRows(d.data())); }catch(e){} if(on()) actLog=logNew(L.filter(logSees).sort((a,b)=>b.at-a.at).slice(0,40)); }
function activityCard(){
  if(!P.__aloaded){ P.__aloaded=true; loadActLog().then(()=>render()); }
  let s="<div class='card'><div class='card-h'><h3>Recent activity</h3></div>";
  if(!actLog.length) return s+"<p class='hint'>Changes to this project appear here: who did what, and when.</p></div>";
  s+="<ul class='act-list'>"+actLog.slice(0,15).map(a=>"<li><span class='act-dot' aria-hidden='true'></span><div><b>"+h(T(a.action))+"</b> <span>"+h(logTx(T(a.detail)))+"</span><div class='muted small'>/*o:*/@/*:o*/"+h(a.by)+" · "+h(fmtWhen(a.at))+"</div></div></li>").join("")+"</ul>";
  return s+"</div>";
}
function fmtWhen(ts){ return dayMark(dFmt(ts,{month:"short",day:"numeric"})+" "+dFmt(ts,{hour:"2-digit",minute:"2-digit"})); }

/* ============================================================
   1. AI CHECK OF THE BILL
   ============================================================ */
let aiCheck=null;
function boqDigest(){
  const L=[]; const c=curCode();
  L.push("Project: "+P.name+" | currency "+c+" | location "+(P.location||"Iraq")+" | built area "+fmt(rooms.reduce((s,r)=>s+num(r.floorAreaM2)*roomMult(r),0),1)+" m2 | floors "+floors.length+" | apartments "+units.length);
  rooms.forEach(r=>{ const g=geo(r); const its=items.filter(li=>li.roomId===r.id);
    L.push("ROOM \""+r.name+"\" type="+(r.type||"other")+" at "+locLabel({roomId:r.id})+" area="+fmt(g.A,2)+" perim="+fmt(g.P,2)+" h="+fmt(g.H,2)+" doors="+sumOp(g.doors,()=>1)+" windows="+sumOp(g.wins,()=>1)+" x"+roomMult(r));
    its.forEach(li=>L.push("  - "+li.item+" | "+fmt(liQty(li),2)+" "+li.unit+" | waste "+liWastePct(li)+"% | mat "+fmt(li.unitCost,2)+" "+liCur(li)+" lab "+fmt(li.labourRate,2)+" "+liLabCur(li))); });
  items.filter(li=>!li.roomId).forEach(li=>L.push("GENERAL "+locLabel(li)+": "+li.item+" | "+fmt(liQty(li),2)+" "+li.unit+" | mat "+fmt(li.unitCost,2)+" "+liCur(li)+" lab "+fmt(li.labourRate,2)+" "+liLabCur(li)));
  const t=tenderOf(items.reduce((a,li)=>a+liTotal(li),0));
  L.push("Markups: contingency "+t.cp+"% overhead "+t.op+"% profit "+t.pp+"% | direct "+fmt(t.direct,0)+" tender "+fmt(t.total,0));
  let s=L.join("\n"); if(s.length>60000) s=s.slice(0,60000)+"\n…(truncated)"; return s;
}
async function runAiCheck(){
  if(!sampleCap) return toast("AI isn't available in this view");
  const on=hereIn(); aiCheck={status:"loading"}; render();   // an answer that comes after another project was opened is dropped
  const lang={en:"English",ar:"Arabic (Iraqi construction terms)",ckb:"Sorani Kurdish",tr:"Turkish (construction terms used in Turkey)"}[LANG];
  const prompt="You are a senior quantity surveyor in Iraq reviewing a bill of quantities before it goes to tender. Check it for:\n"+
    "1. items normally needed but missing for each room type (e.g. bathroom without waterproofing, wet-area ceiling, floor drain; rooms without skirting, paint, electrical points; kitchens without cabinets/sink),\n"+
    "2. building items missing at floor/building level (structure, rebar, roof waterproofing, MEP networks) when the project is a floor or building,\n"+
    "3. quantities that do not fit the room size, duplicated items, wrong units,\n"+
    "4. rates that are zero, or clearly too low/high for the Iraqi market in "+curOf(curCode())+" (1 "+curOf("USD")+" = "+fxRate()+" "+curOf("IQD")+"),\n"+
    "5. missing contingency/overhead/profit.\n"+
    "Be specific: name the room or location. Do not invent problems; if something is fine, do not list it.\n"+
    "Return ONLY JSON: {\"score\":0-100 (quality of the bill), \"summary\":string, \"issues\":[{\"severity\":\"high\"|\"medium\"|\"low\",\"where\":string,\"problem\":string,\"fix\":string}]} with at most 25 issues, most important first. Write summary, where, problem and fix in "+lang+".\n\nBILL:\n"+boqDigest();
  try{
    const out=await sampleCap.json(prompt,{modelTier:"complex"}); if(!on()) return;
    const L=out&&out.issues, sc=out&&/^\d+(\.\d+)?$/.test(String(out.score))?Number(out.score):-1;   // a score and a list, and a text in what the list holds; everything else is no check
    if(sc<0||sc>100||!Array.isArray(L)||L.length&&!L.some(i=>i&&i.problem)) throw new Error("no check");
    aiCheck={status:"ready",score:sc,summary:String(out.summary||""),issues:L.filter(i=>i&&i.problem).slice(0,25),at:Date.now()};
    logAct("AI check of the bill",aiCheck.issues.length+" issues");
  }catch(e){ if(!on()) return; aiCheck={status:"error",msg:e&&e.code==="not_granted"?T("Access to Claude was declined for this page."):e&&e.code==="rate_limited"?T("Too many requests right now. Wait a minute and try again."):T("The AI check failed. Try again.")}; }
  render();
}
function aiCheckCard(){
  if(!aiCheck) return "";
  if(aiCheck.status==="loading") return "<div class='card ai-check'><div class='ai-load'><div class='spinner'></div> "+h(T("Claude is reviewing your bill…"))+"</div></div>";
  if(aiCheck.status==="error") return "<div class='card ai-check err'>"+h(aiCheck.msg)+" <button class='btn small ghost' data-act='aiCheckClose'>Dismiss</button></div>";
  const sc=Math.max(0,Math.min(100,aiCheck.score)); const cls=sc>=80?"ok":sc>=55?"warn":"bad";
  let s="<div class='card ai-check'><div class='card-h'><h3>AI check of the bill</h3><button class='icon-btn' aria-label='Close' data-act='aiCheckClose'>×</button></div>"+
    "<div class='ai-head'><div class='score "+cls+"'><b class='num'>"+sc+"</b><span>/100</span></div><p class='notr'>"+h(aiCheck.summary)+"</p></div>";
  if(!aiCheck.issues.length) s+="<p class='hint'>No problems found.</p>";
  else s+="<ul class='issues notr'>"+aiCheck.issues.map(i=>{ const sv=["high","medium","low"].includes(i.severity)?i.severity:"low";
      return "<li class='sev-"+sv+"'><span class='sev'>"+h(T({high:"High",medium:"Medium",low:"Low"}[sv]))+"</span><div><b>"+h(i.where||"")+"</b> — "+h(i.problem||"")+(i.fix?"<div class='fix'>→ "+h(i.fix)+"</div>":"")+"</div></li>"; }).join("")+"</ul>";
  return s+"<p class='hint'>AI review — check its suggestions before acting on them.</p></div>";
}

/* ============================================================
   2. IMPORT AN EXCEL BOQ (optional)
   ============================================================ */
// an error of Excel (#N/A) in a cell is a text for the reader: not clear, and shown
// 3.2.3: one stray cell far away (Excel keeps the size of a sheet that was once bigger) made millions of empty cells and the page stood still. The sheet ends at its last text or number; 200 columns are read. A mark without a letter or a digit (a full stop in the last row) more than 1,000 rows below everything else does not count. The sheet starts at A1, so rows and columns have the numbers that Excel shows
const cutSheet=ws=>{ if(!ws||!ws["!ref"]) return ws; const C=XLSX.utils, r=C.decode_range(ws["!ref"]), far=[]; let R=r.s.r, K=r.s.c; for(const k in ws){ if(k[0]==="!") continue; const v=ws[k].v; if(v==null||String(v).trim()==="") continue; const a=C.decode_cell(k); if(a.c>=200) continue; if(typeof v==="string"&&!/[\p{L}\d]/u.test(v)){ far.push(a); continue; } if(a.r>R) R=a.r; if(a.c>K) K=a.c; }
  far.sort((a,b)=>a.r-b.r).forEach(a=>{ if(a.r>R+1000) return; if(a.r>R) R=a.r; if(a.c>K) K=a.c; }); if(r.s.r<1000&&r.s.c<200) r.s={r:0,c:0}; r.e={r:R,c:K}; ws["!ref"]=C.encode_range(r); return ws; };
const errCells=wb=>{ for(const n of wb.SheetNames) for(const k in wb.Sheets[n]){ const c=wb.Sheets[n][k]; if(c&&c.t==="e") wb.Sheets[n][k]={t:"s",v:c.w||"#N/A"}; } return wb; };
// the currency stands only in the text of a row, or in the name of the sheet or of the file, and the amounts are read in another one (read): said in red, nothing is changed. other: from billRead and impPlan, read "" = every amount has its currency written
function otherCur(other,read,sheet,file){ const red=t=>"<p class='su-err' role='alert'>"+t+"</p>", of=t=>read?curWords(String(t||"").replace(/_/g," ")):[], q=t=>"<bdi class='notr'>"+h(String(t).slice(0,60))+"</bdi>", s=of(sheet), f=of(file);
  return (other?red(h(T(other.n===1?"1 row names another currency in the text: {1}. The amount is read as {2}.":"{0} rows name another currency in the text: {1}. The amounts are read as {2}.")).replace("{0}",h(other.n)).replace("{2}",h(other.cur)).replace("{1}",()=>other.ex.map(t=>q(t)).join(", ")+(other.n>other.ex.length?" …":""))):"")+
    (s.length?s.includes(read)?"":red(h(T("The sheet is called “{0}”. The amounts are read as {1}.")).replace("{1}",h(read)).replace("{0}",()=>q(sheet))):f.length&&!f.includes(read)?red(h(T("The file is called “{0}”. The amounts are read as {1}.")).replace("{1}",h(read)).replace("{0}",()=>q(file))):""); }
// more rows than one import takes (MANY_ROWS, rules_core.js)
function manyRows(n){ return T("{0} rows are too many for one import. The limit is {1}. Split the file into parts.").replace("{0}",fmt(n)).replace("{1}",fmt(MANY_ROWS)); }
async function onXlsImport(input){
  const file=input.files[0]; input.value=""; if(!file) return;
  if(!await xlsxLib()) return toast(/*o:*/"The Excel library didn't load. Check your connection and reload."/*:o*//*w:"Excel files cannot be opened or made at the moment. Close the app, open it again and try once more.":w*/);
  let wb, comma=false; try{ const u8=new Uint8Array(await file.arrayBuffer()), csv=/\.csv$/i.test(file.name); comma=csv; wb=errCells(XLSX.read(csv?new TextEncoder().encode(fileText(u8)):u8,Object.assign({type:"array",raw:true},csv?{codepage:65001}:{}))); }catch(e){ return infoBox("Couldn't read this file", h(T("Save it as .xlsx or .xls and try again."))); }
  const sheetRows=(n,shown)=>XLSX.utils.sheet_to_json(cutSheet(wb.Sheets[n]),{header:1,raw:!shown,defval:""});
  let sheet, rows, shown, map, cur, scale=false, own=true, seen="", above=[], out, take=[], again=null;   // shown: the rows as Excel shows them ($ in the format of a cell); own: a currency written in a row wins until the person chooses one
  const load=n=>{ sheet=n; rows=sheetRows(n); shown=sheetRows(n,true); map=billCols(rows); own=true; scale=false; again=null;/*w: ownSheet();:w*/ };
//@{web
  // a sheet that was made here ("BOQ by Trade", "BOQ by Location"): its net quantity, its waste and both amounts are read, so that the total stays the same. made = its columns, null = from somebody else, and nothing of this is used
  let made=null; const inAll=t=>[t].concat(["ar","ckb","tr"].map(l=>trTo(t,l,true))), ownSheet=()=>{ made=map?ownCols(billTitles(rows,map),inAll):null; if(made) map.qty=made.net; }, isMade=()=>!!made&&map.qty===made.net;
  const wasteOf=x=>1+(x.waste||0)/100, amountOf=x=>pAdd(pOf(x.qty*x.rate*wasteOf(x),x.cur),pOf(x.qty*x.lab,x.labCur)), tradeAs=()=>{ const m=new Map(); CATALOG.map(c=>c.trade).concat("Other","Imported bill").forEach(t=>m.set(t.toUpperCase(),t)); items.forEach(x=>{ if(x.category) m.set(String(x.category).toUpperCase(),x.category); }); return t=>m.get(cellText(t).split(" / ")[0].toUpperCase())||cellText(t).split(" / ")[0]; };
  // the rows are read as ever, with the quantity that counts (ownLine); then each gets its waste, its trade and the proof against the amounts of the sheet
  const readBill=o=>{ if(!isMade()) return billRead(rows,map,o); const first=billRead(rows,map,Object.assign({row:1},o)), price=new Map(first.items.map(x=>[x.row,{rate:x.rate,lab:x.lab,cur:curOf(x.cur),labCur:curOf(x.labCur)}])), got=new Map(), R=rows.map((r,i)=>{ if(i<=map.hr||cellText(r[map.desc])==="") return r; const p=price.get(i)||{rate:0,lab:0,cur:"",labCur:""}, y=ownLine(r,shown[i],made,p); if(!y) return r; got.set(i,y); return r.map((v,c)=>c===made.net?y.n:v); });
    const out=billRead(R,map,Object.assign({row:1},o)), name=tradeAs(), num2=(r,i)=>{ const v=sheetNum(r[i],{money:1}); return typeof v==="number"?v:0; }, sheetPair=r=>made.amt.reduce((a,[i,c])=>{ const s=slotOf(c); return s?pAdd(a,pOf(num2(r,i),s)):a; },pZ());
    out.items.forEach(x=>{ const r=rows[x.row], y=got.get(x.row); x.waste=y?y.w:0; if(made.trade>=0&&cellText(r[made.trade])!=="") x.trade=r[made.trade]; x.trade=name(x.trade); delete x.diff; if(ownAgrees(r,made,{rate:x.rate,lab:x.lab,cur:curOf(x.cur),labCur:curOf(x.labCur)},x.qty,x.waste)===false) x.diff=sheetPair(r); });
    // the two sums at the end of the sheet are no lines: the direct cost is the proof, the tender price has the mark-ups in it
    const is=(l,t)=>inAll(t).some(x=>cellText(rows[l-1][map.desc])===x), sums=out.left.filter(l=>is(l.line,"Direct cost (materials + labour)")||is(l.line,"Tender price")), dc=sums.find(l=>is(l.line,"Direct cost (materials + labour)")); out.left=out.left.filter(l=>!sums.includes(l)); out.totals+=sums.length; out.spare={side:[],cols:[],qty:false}; out.total=null;
    if(dc){ const s=sheetPair(rows[dc.line-1]), here=out.items.reduce((a,x)=>pAdd(a,amountOf(x)),pZ()), off=["IQD","USD"].some(k=>Math.abs(num(s[k])-num(here[k]))>Math.max(k==="USD"?.02:1,Math.abs(num(s[k]))*1e-6)); if(off) out.total={sheet:s,here}; }
    return out; };
//@}
  // rows that came in with an earlier file. Nearly the whole bill is there: it is the same bill once more and is left out until the person ticks the box. A part of it (another floor with the same work) comes in, and the line says how many there are
  const billKey=x=>[cellText((x.item==null?x.desc:x.item)+"|"+(x.unit||"")).toLowerCase().replace(/\s+/g," "),r2(x.quantity==null?x.qty:x.quantity),r2(+(x.unitCost==null?x.rate:x.unitCost)||0),r2(+(x.labourRate==null?x.lab:x.labourRate)||0),normCur(x.cur)].join("|");
  const twice=L=>{ const have={}; items.forEach(x=>{ if(x.surface==="imported"){ const k=billKey(x); have[k]=(have[k]||0)+1; } }); return L.filter(x=>{ const k=billKey(x); return have[k]>0&&have[k]--; }); };
//@{web
  // the bill of this very project, sent out as an Excel file and brought back: most of the rows stand in the bill, with the same quantity
  const ours=L=>{ const k=(d,u,q)=>cellText(d+"|"+u).toLowerCase().replace(/\s+/g," ")+"|"+r2(q), mine=boqRows(items.filter(x=>x.surface!=="imported")), have=new Set(aggregateByTrade(mine).flatMap(t=>t.lines).concat(mine).map(e=>k(e.desc,e.unit,e.tq))); return have.size>0&&L.length>0&&L.filter(x=>have.has(k(x.desc,x.unit||"",x.qty))).length*2>L.length; };
//@}
  const guess=()=>{ const g=sheetCur(rows,map,shown); seen=g.seen; above=g.above; cur=slotOf(seen)||curCode(); };
  load(/*o:*/wb.SheetNames[0]/*:o*//*w:wb.SheetNames.find(n=>{ const t=billCols(sheetRows(n).slice(0,40),1); return t&&t.unit>=0&&t.qty>=0&&t.rate>=0; })||wb.SheetNames[0]:w*/); guess();
  const colOpts=(rows,sel)=>{ const hdr=billTitles(rows,map); const n=Math.max(...rows.slice(0,60).map(r=>r.length),1); let o="<option value='-1'>—</option>"; for(let i=0;i<n;i++) o+="<option value='"+i+"'"+(i===sel?" selected":"")+">"+String.fromCharCode(65+i)+(hdr[i]!==""&&hdr[i]!=null?" · "+h(String(hdr[i]).slice(0,24)):"")+"</option>"; return o; };
  const m=modalShell("Import an Excel BOQ","<p class='hint'>/*w:B.A.B.Y BOQ:w*//*o:*/B.A.B.Y Engineering/*:o*/ reads each line with a quantity as an item. Lines with neither a quantity nor a price become trade headings. Imported items go under Building-wide items, priced as in the file.</p><div class='row-fields'><label class='fld'><span>Sheet</span><select id='xsSheet'>"+wb.SheetNames.map(n=>"<option class='notr' value='"+h(n)+"'"+(n===sheet?" selected":"")+">"+h(n)+"</option>").join("")+"</select></label><label class='fld w-sm'><span>Header row</span><input id='xsHr' "+NUMBOX+" min='1'></label></div><div class='row-fields' id='xsCols'></div><div id='xsPrev'></div>",{ok:"Import",wide:true});
  const $=q=>m.box.querySelector(q);
  function cols(){ $("#xsHr").value=map.hr+1; $("#xsCols").innerHTML=[["desc","Description"],["unit","Unit"],["qty","Quantity"],["rate","Material rate"],["lab","Labour rate"]].map(([k,l])=>"<label class='fld w-sm'><span>"+h(l)+"</span><select data-col='"+k+"'>"+colOpts(rows,map[k])+"</select></label>").join("")+"<label class='fld w-sm'><span>"+h(T("The prices are in"))+"</span>"+curSel("xsCur",cur)+"</label>";
    $("#xsCols").querySelectorAll("[data-col]").forEach(s=>s.addEventListener("change",()=>{ map[s.dataset.col]=parseInt(s.value,10); if(own){ guess(); $("#xsCur").value=cur; } prev(); })); $("#xsCur").addEventListener("change",()=>{ cur=$("#xsCur").value; own=false; prev(); }); prev(); }
  function prev(){ out=/*o:*/billRead(rows,map,/*:o*//*w:readBill(:w*/{cur,own,slotOf,curOf,shown,scale,comma,known:!!seen}); const dup=twice(out.items), all=again==null?dup.length*10<out.items.length*9:again, p=take=all?out.items:out.items.filter(x=>!dup.includes(x)), L=out.left, of=/*o:*/x=>pAdd(pOf(x.qty*x.rate,x.cur),pOf(x.qty*x.lab,x.labCur))/*:o*//*w:amountOf:w*/, sum=p.reduce((a,x)=>pAdd(a,of(x)),pZ()), bad=p.filter(x=>x.diff!=null), first=bad.concat(p.filter(x=>x.diff==null)).slice(0,8), inC=(v,c)=>h(fmtPair(/*w:v&&typeof v==="object"?v::w*/pOf(v,c))), red=t=>"<p class='su-err' role='alert'>"+t+"</p>";
    // a currency that is written above the titles or over a column of prices, and that no imported row has
    const used=[...new Set(p.flatMap(x=>[x.cur,x.lab?x.labCur:x.cur]))].map(curOf), lost=above.filter(x=>p.length&&!x.curs.some(c=>used.includes(c))), titles=billTitles(rows,map).map(cellText), nameOf=i=>!titles[i]?T("Column")+" "+String.fromCharCode(65+i):titles.filter(t=>t===titles[i]).length>1?String.fromCharCode(65+i)+" · "+titles[i]:titles[i], missed=out.lost.map(([i,c])=>nameOf(i)+" ("+c.join(", ")+")"), over=titles.map((t,i)=>i).filter(i=>{ const t=titles[i]; const c=curSeen(t); return p.length&&c&&!used.includes(c)&&c!==seen&&!["desc","unit","qty","rate","lab","amt"].some(k=>map[k]===i)&&rows.slice(map.hr+1).some(r=>{ const v=sheetNum(r[i],{money:1,dot3:1}); return typeof v==="number"&&v; }); }).concat(p.length?out.spare.side.concat(out.spare.cols):[]).filter((i,k,L)=>L.indexOf(i)===k).sort((a,b)=>a-b).map(nameOf);
    $("#xsPrev").innerHTML="<h4 class='sub-h'>"+h(T("Preview"))+"</h4><div class='sum-strip'><div><span>"+h(T("Rows to import"))+"</span><b class='num' id='xsN'>"+p.length+"</b></div><div><span>"+h(T("trades"))+"</span><b class='num'>"+[...new Set(p.map(x=>x.trade))].length+"</b></div><div class='"+(L.length?"up":"")+"'><span>"+h(T("Not imported"))+"</span><b class='num'>"+L.length+"</b></div><div><span>"+h(T("Total"))+"</span><b class='num' id='xsSum'>"+h(fmtPair(sum))+"</b></div></div>"+
      (seen&&!slotOf(seen)?"<p class='su-err' role='alert'>"+h(T("The prices in this file are in {0}. This project does not have that currency.").replace("{0}",seen))+"</p>":"")+
      (out.scale?"<div class='chk-row'>"+red(h(T("The sheet says “{0}”. If 500 means {1} there, tick the box.")).replace("{0}",()=>h(out.scale.text)).replace("{1}",fmt(500*out.scale.by)))+"<label class='chk'><input type='checkbox' id='xsScale'"+(scale?" checked":"")+"> "+h(T("Multiply by {0}").replace("{0}",fmt(out.scale.by)))+"</label></div>":"")+
      (out.cut?red(h(T("A second table with other titles starts in row {0}. Its rows are not read. To import them, write {0} under Header row.").replace(/\{0\}/g,out.cut))):"")+
      (p.length>MANY_ROWS?red(h(manyRows(p.length))):"")+
      (bad.length?red(h(T(bad.length===1?"1 row does not agree with the amount in the sheet.":"{0} rows do not agree with the amount in the sheet.").replace("{0}",bad.length))):"")+(out.total&&all?red(h(T("The total in the sheet is {0}. The rows to import add up to {1}.")).replace("{0}",inC(out.total.sheet,out.total.cur)).replace("{1}",inC(out.total.here,out.total.cur))):"")+
      lost.map(x=>red(h(T("Above the titles stands “{0}”. The prices are read in {1}.").replace("{0}",x.text).replace("{1}",used.join(", "))))).join("")+otherCur(out.other,own&&out.unsaid,sheet,file.name)+(over.length||missed.length?red(h(T("Not used: {0}")).replace("{0}",()=>"<bdi class='notr'>"+over.concat(missed).map(h).join(", ")+"</bdi>")+(p.length&&out.spare.qty?". "+h(T("The quantities are taken from “{0}”.")).replace("{0}",()=>"<bdi class='notr'>"+h(titles[map.qty])+"</bdi>"):"")):"")+(out.bare?"<p class='hint'><b>"+h(T("Rows without a price: {0}").replace("{0}",out.bare))+"</b></p>":"")+
      /*w:(ours(out.items)?red(h(T("These rows are in the bill of this project already. Importing them adds them a second time."))):"")+:w*/(dup.length?"<div class='chk-row'><b>"+h(T("Rows that are already in the app: {0}").replace("{0}",dup.length))+"</b><label class='chk'><input type='checkbox' id='xsAgain'"+(all?" checked":"")+"> "+h(T("Import these too"))+"</label></div>":"")+
      (p.length?"<div class='tbl-wrap'><table><thead><tr><th>Trade</th><th>Description</th><th>Unit</th>/*o:*/<th class='r'>Qty</th>/*:o*//*w:"+(isMade()?"<th class='r'>Net qty</th><th class='r'>Waste %</th>":"<th class='r'>Qty</th>")+":w*/<th class='r'>Material rate</th>"+(map.lab>=0?"<th class='r'>Labour rate</th>":"")+"</tr></thead><tbody>"+first.map(x=>"<tr><td class='small'>"+h(x.trade)+"</td><td>"+h(x.desc)+(x.diff!=null?"<div class='small su-err'>"+h(T("In the sheet: {0}. Here: {1}.")).replace("{0}",inC(x.diff,x.cur)).replace("{1}",h(fmtPair(of(x))))+"</div>":"")+"</td><td>"+h(x.unit)+"</td><td class='r num'>"+fmt(x.qty,2)+"</td>/*w:"+(isMade()?"<td class='r num'>"+(x.waste?fmt(x.waste,1)+"%":"—")+"</td>":"")+":w*/<td class='r num'>"+fmt(x.rate,2)+" "+curTag(x.cur)+"</td>"+(map.lab>=0?"<td class='r num'>"+fmt(x.lab,2)+" "+curTag(x.labCur)+"</td>":"")+"</tr>").join("")+"</tbody></table></div>"+(p.length>8?"<p class='hint'>"+h(T("Showing the first {0} rows.").replace("{0}",8))+"</p>":""):"")+
      (L.length?"<h4 class='sub-h'>"+h(T("Not imported"))+"</h4><p class='hint'>"+h(T("Check these rows and add them by hand if they belong in the bill."))+"</p><div class='xs-left'>"+L.slice(0,300).map(x=>"<div class='xs-no"+(x.neg?" neg":"")+"'><span class='num small'>"+x.line+"</span><div><b>"+h(T(x.why))+"</b><div class='small notr' dir='auto'>"+h(x.text)+"</div></div><span class='num'>"+(x.sum.length?h((x.neg?"− ":"")+fmtPair(x.sum.reduce((a,s)=>pAdd(a,pOf(Math.abs(s[0]),s[1]||cur)),pZ()))):"")+"</span></div>").join("")+(L.length>300?"<div class='xs-no'>+ "+(L.length-300)+"</div>":"")+"</div>":"")+
      (out.totals?"<p class='hint'>"+h(T("Total rows left out: {0}").replace("{0}",out.totals))+"</p>":"")+(out.notes?"<p class='hint'>"+h(T("Long notes left out: {0}").replace("{0}",out.notes))+"</p>":""); if($("#xsScale")) $("#xsScale").onchange=e=>{ scale=e.target.checked; prev(); $("#xsScale").focus(); }; if($("#xsAgain")) $("#xsAgain").onchange=e=>{ again=e.target.checked; prev(); $("#xsAgain").focus(); }; }
  $("#xsSheet").addEventListener("change",()=>{ load($("#xsSheet").value); guess(); cols(); });
  $("#xsHr").addEventListener("change",()=>{ map.hr=Math.max(0,parseInt($("#xsHr").value,10)-1||0); delete map.up; const t=billCols([rows[map.hr]||[]],1); if(t) map=Object.assign(t,{hr:map.hr}); /*w:ownSheet(); :w*/if(own) guess(); cols(); });
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close);
  cols();
  m.box.querySelector("[data-ok]").onclick=()=>{ const p=take; if(!p.length) return toast(out.items.length?T("No rows to import"):"No items found. Check the columns."); if(p.length>MANY_ROWS) return toast(manyRows(p.length),6000); m.close();
    guard(async()=>{ toast(T("Importing")+" "+p.length+"…");
      for(const x of p){ const d={itemId:"custom",item:x.desc,unit:x.unit,category:x.trade,surface:"imported",opts:{waste:/*o:*/0/*:o*//*w:x.waste||0:w*/},basis:"manual",qtyMode:"manual",quantity:x.qty,unitCost:x.rate,labourRate:x.lab,cur:x.cur,labCur:x.labCur,details:file.name,roomId:null,unitId:null,floorId:null,total:r2(x.qty*x.rate)};
        const ref=await pcol("lineItems").add(Object.assign({createdAt:Date.now()},d)); items.push(Object.assign({id:ref.id},d)); }
      logAct("Imported Excel BOQ",file.name+" · "+p.length); await refreshTotals(); render(); toast(p.length+" "+T("items imported")); }); };
}

/* ============================================================
   3. TEMPLATES
   ============================================================ */
let templates=[], tplOff=false;   // tplOff: the list got no answer. That is not "No templates yet": the ones read before stay, and it is asked for again by itself (ownAgain in features4.js)
async function loadTemplates(){ const sp="u/"+uid; try{ const s=await db.collection(sp+"/tpl").get(); if(s.queueOnly) throw noAnswer(); if("u/"+uid!==sp) return; templates=s.docs.map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)); tplOff=false; ownGot("tpl"); }
  catch(e){ if("u/"+uid!==sp) return; tplOff=readErr(e); if(tplOff) ownAgain("tpl",loadTemplates); else templates=[]; } }
const tplNo=()=>toast(T("No connection. Try again when the signal returns."));
const strip=stripId;
// a template saved in one pair of currencies, used in a project with another pair: keep each price only if its currency exists here
function tplCur(li,from){ const fc=projCurs({curs:from}); const map=k=>{ const real=fc[li[k]==="USD"?1:0]; return slotOf(real); };
  if(li.unitCost!=null||li.cur){ const s=map("cur"); if(s) li.cur=s; else { li.unitCost=0; li.cur=curCode(); } }
  if(li.labourRate!=null||li.labCur){ const s=map(li.labCur?"labCur":"cur"); if(s) li.labCur=s; else { li.labourRate=0; li.labCur=curCode(); } }
  if(li.total!=null) li.total=r2(num(li.quantity)*num(li.unitCost)); return li; }
async function saveTemplate(kind, unitId){
  const def = kind==="unit" ? (U(unitId).utype||U(unitId).name) : P.name;
  const f=await openModal({title:kind==="unit"?"Save apartment as template":"Save project as template", ok:"Save template", message:kind==="unit"?"Saves this apartment's rooms, openings and materials so you can add the same apartment to any project.":"Saves all floors, apartments, rooms and materials so you can start new projects from it.", fields:[{name:"name",label:"Template name",value:def}]});
  if(!f) return;
  const has=(L,id)=>L.some(x=>x.id===id), FL=floors.filter(rep), UN=units.filter(u=>rep(u)&&has(FL,u.floorId)), RM=whole1(rooms).filter(r=>has(FL,r.floorId)&&(!r.unitId||has(UN,r.unitId)));   // copies that are not finished stay out
  let data;
  if(kind==="unit"){ const u=U(unitId); const rs=whole1(rooms).filter(r=>r.unitId===unitId); const rids=new Set(rs.map(r=>r.id));
    const pl=u.plan||{};   // an apartment that is walls keeps them, with its doors and windows where they stand
    data={curs:cursNow(),unit:Object.assign({name:u.name,utype:u.utype||"",repeat:1},Array.isArray(pl.wl)?{plan:Object.assign({wl:wallsOf(pl),op:pl.op||[],v:pl.v||32},pl.hs?{hs:1}:{},(pl.dims||[]).some(d=>d.wl)?{dims:pl.dims.filter(d=>d.wl)}:{})}:{}),rooms:rs.map(r=>Object.assign(strip(r),{_id:r.id})),items:items.filter(li=>rids.has(li.roomId)||(li.unitId===unitId&&!li.roomId)).map(li=>strip(li))}; }
  else data={curs:cursNow(),project:Object.assign({wallHeightDefault:P.wallHeightDefault,currency:P.currency,fx:P.fx,contPct:P.contPct||0,ohPct:P.ohPct||0,profitPct:P.profitPct||0,scope:P.scope},P.partyDouble===false?{partyDouble:false}:{},P.wallThk?{wallThk:P.wallThk}:{}),
    floors:FL.map(x=>Object.assign(strip(x),{_id:x.id})),units:UN.map(x=>Object.assign(strip(x),{_id:x.id})),rooms:RM.map(x=>Object.assign(strip(x),{_id:x.id})),items:items.filter(x=>x.roomId?has(RM,x.roomId):x.unitId?has(UN,x.unitId):!x.floorId||has(FL,x.floorId)).map(x=>strip(x))};
  const json=JSON.stringify(data); if(json.length>900000) return infoBox("Template too large","This project is too large to save as one template. Save individual apartments as templates instead.");
  await db.collection(SPACE()+"/tpl").add({name:f.name.trim()||def,kind,createdAt:Date.now(),rooms:(data.rooms||[]).length,data});
  await loadTemplates(); logAct("Saved template",f.name); toast("Template saved");
}
async function addUnitFromTemplate(floorId){
  if(!templates.length||tplOff) await loadTemplates();
  const list=templates.filter(t=>t.kind==="unit"); if(!list.length) return tplOff?tplNo():infoBox("No apartment templates yet","Open an apartment and press “Save as template” first.");
  const f=await openModal({title:"Add apartment from template", ok:"Add apartment", fields:[{name:"tpl",label:"Template",type:"select",value:list[0].id,options:list.map(t=>({value:t.id,label:t.name+" ("+t.rooms+" "+T("rooms")+")"}))},{name:"name",label:"Apartment name",value:"Apartment "+String.fromCharCode(65+units.filter(u=>u.floorId===floorId).length)}]});
  if(!f) return; const t=templates.find(x=>x.id===f.tpl); const d=t.data;
  const id=await wholeCopy(async()=>{ const u=Object.assign({},d.unit,{floorId,name:f.name||d.unit.name,sortOrder:units.length,createdAt:Date.now()}), uid1=(await addCopy("units",u)).id; units.push(Object.assign({id:uid1},u));
    const rmap={}, n=rooms.length; await atOnce(d.rooms,async(r,i)=>{ const nr=Object.assign({},r,{floorId,unitId:uid1}); delete nr._id; lifeBeat(); const rid=rmap[r._id]=await createRoom(nr,n+i); copyHas("rooms",rid); }); rooms.sort(bySort);
    const L=[]; for(const li0 of d.items){ const n=tplCur(Object.assign({},li0),t.data.curs); if(n.roomId) n.roomId=rmap[n.roomId]||null; else { n.unitId=uid1; n.floorId=floorId; } if(n.roomId===null && !n.unitId) continue; L.push(n); }
    await addItems(L); return uid1; });
  sel={type:"unit",id}; await refreshTotals(); render(); toast("Apartment added from template");
}
async function applyProjectTemplate(t/*w:,keep:w*/){
  const d=t.data; const same=projCurs({curs:d.curs}).join()===cursNow().join(); const pj=Object.assign({},d.project); if(!same){ delete pj.currency; delete pj.fx; }/*w: Object.assign(pj,keep);:w*/
  await projDoc().update(Object.assign({restoring:"tpl"},pj,{updatedAt:Date.now()})); Object.assign(P,pj);   // the mark goes last: a project that was cut in the middle can be told from a whole one
  const fmap={}, umap={}, rmap={};
  await atOnce(d.floors,async f=>{ const x=Object.assign({},f); delete x._id; const r=await pcol("floors").add(x); fmap[f._id]=r.id; });
  await atOnce(d.units,async u=>{ const x=Object.assign({},u,{floorId:fmap[u.floorId]}); delete x._id; const r=await pcol("units").add(x); umap[u._id]=r.id; });
  await atOnce(d.rooms,async rm=>{ const x=Object.assign({},rm,{floorId:fmap[rm.floorId],unitId:rm.unitId?umap[rm.unitId]:null}); delete x._id; const r=await pcol("rooms").add(x); rmap[rm._id]=r.id; });
  await atOnce(d.floors,async f=>{ const plan=planIds(f.plan,idIn(Object.assign({},umap,rmap))); if(plan) await pdoc("floors",fmap[f._id]).update({plan}); });
  await atOnce(d.items,async li=>{ const x=tplCur(Object.assign({},li),d.curs); if(x.roomId) x.roomId=rmap[x.roomId]; if(x.unitId) x.unitId=umap[x.unitId]; if(x.floorId) x.floorId=fmap[x.floorId]; await pcol("lineItems").add(x); });
  await projDoc().update({restoring:null});
}
async function manageTemplates(){
  await loadTemplates(); if(tplOff&&!templates.length) return tplNo();
  const body=templates.length?"<div class='tbl-wrap'><table><thead><tr><th>Template</th><th>Type</th><th class='r'>Rooms</th><th>Saved</th><th></th></tr></thead><tbody>"+templates.map(t=>"<tr><td><b>"+h(t.name)+"</b></td><td>"+h(T(t.kind==="unit"?"Apartment":"Project"))+"</td><td class='r num'>"+num(t.rooms)+"</td><td class='num small'>"+h(fmtDate(t.createdAt))+"</td><td class='acts'><button class='icon-btn danger' data-deltpl='"+h(t.id)+"' aria-label='Delete'>×</button></td></tr>").join("")+"</tbody></table></div>":"<p class='hint'>No templates yet. Open an apartment or a project and press “Save as template”.</p>";
  const m=modalShell("My templates",body,{ok:"Close",cancel:false,wide:true}); m.box.querySelector("[data-ok]").onclick=m.close; m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close);
  m.box.querySelectorAll("[data-deltpl]").forEach(b=>b.onclick=()=>{ m.close(); guard(async()=>{ await db.doc(SPACE()+"/tpl/"+b.dataset.deltpl).delete(); toast("Template deleted"); manageTemplates(); }); });
}

// past the waiting list, straight to the database. No answer = an error, so a contract can never be "saved" on this phone only
const rawWire=()=>{ if(!navigator.onLine) throw new Error("offline"); return db.__raw||db; };
async function rawSet(path,data){ await withTO(rawWire().doc(path).set(clone(data)),15000); }
async function rawGet(path,ms){ const s=await withTO(rawWire().collection(path).get(),ms||15000); return s.docs.map(d=>Object.assign({id:d.id},d.data())); }
//@{full
/* ============================================================
   5. VARIATION ORDERS   6. FULL PAYMENT CERTIFICATES
   ============================================================ */
let variations=[];
// its earlier versions keep the currencies they were written in (curs)
const voIn=v=>v.hist?Object.assign(v,{hist:v.hist.map(x=>slotsNow(x,cursNow()))}):v;
async function loadVariations(){ const p=P; let L=[], bad=false; try{ L=await takeAll("variations"); }catch(e){ bad=true; } if(P!==p) return; variations=L.map(voIn).sort((a,b)=>a.no-b.no); p.__vBad=bad; p.__vOk=true; await conOld(); }
const voCount=()=>variations.map(voNow).filter(Boolean);   // the variations that count in the contract, each in the version that counts
// the client's answer to the variation as it stands now
const voAns=v=>clientDecisions.find(d=>d.type==="vo"&&d.ref===v.id&&ansFits(d,v))||null, voMoney=x=>(x.kind==="omit"?"− ":"")+withCurs(x.curs||cursNow(),()=>moneyIn(x.cur,x.amount)).replace(/ /g,"\u00a0");
// the variation and the client's answers as they are stored now, also when another device changed them. Without a connection: what is on the screen
async function voFresh(v){ const p=P, was=JSON.stringify(v); await Promise.all([p.clientKey?loadDecisions():null,getAll("variations").then(L=>{ const x=L.find(y=>y.id===v.id); if(x&&P===p) Object.assign(v,voIn(x)); }).catch(()=>{})]); return P===p&&JSON.stringify(v)===was; }
const VO_ELSE="Changed on another device. Check the list again.";
// the next free number. Somebody else may have added one since this page read the list
async function voNext(){ let L=[]; if(navigator.onLine&&netOnline) try{ L=await getAll("variations"); }catch(e){ if(!readErr(e)) throw e; } L.forEach(x=>{ if(!variations.some(v=>v.id===x.id)) variations.push(voIn(x)); }); return variations.reduce((a,v)=>Math.max(a,num(v.no)),0)+1; }
async function editVariation(id){
  if(!id&&conBad()) return toast(T(CON_BAD));   // the number and the contract come from lists that could not be read
  const v=id?variations.find(x=>x.id===id):null, p=P; if(v){ await voFresh(v); if(P!==p) return; }
  const f=await openModal({title:v?"Edit variation":"New variation order", ok:"Save", fields:[
    {name:"title",label:"Title",value:v?v.title:"",placeholder:"e.g. Extra guard house"},
    {name:"kind",label:"Type",type:"select",value:v?v.kind:"add",options:[{value:"add",label:"Addition (extra work)"},{value:"omit",label:"Omission (work removed)"}]},
    {name:"amount",label:"Amount",type:"number",step:"any",value:v?v.amount:""},curField(v?v.cur:null),
    {name:"ref",label:"Client instruction / reference (optional)",value:v?v.ref||"":""},
    {name:"date",label:"Date",type:"date",value:v?v.date:today_()},
    {name:"status",label:"Status",type:"select",value:v?voSt(v):"pending",options:[{value:"pending",label:"Pending approval"},{value:"approved",label:"Approved"},{value:"rejected",label:"Rejected"}]}],
    // while it waits the price may still be unknown
    check:f=>badBox(["title",f.title.trim()?"":"Write a title."],["amount",num(f.amount)<0?"Write the amount without a minus. For a deduction choose Omission.":f.status==="approved"?okAmount(f.amount):""],["date",v&&f.date===(v.date||"")?"":okDay(f.date)])});
  if(!f) return;
  let data={title:f.title.trim(),kind:f.kind,amount:num(f.amount),cur:normCur(f.cur),ref:f.ref,date:f.date,status:f.status}; const o={by:profile?profile.username:"",at:Date.now(),sent:!!P.clientKey};
  if(v){ if(!await voFresh(v)){ if(P===p){ render(); toast(T(VO_ELSE),4000); } return; }
    const st=voSt(v), ans=o.ans=voAns(v), ask=voAsk(v,data,!!ans), had=voNow(v); if(ask&&data.status===st) data.status="pending";   // changed work waits again; "approved" counts only when somebody chose it now
    data=voEdit(v,data,o); const now=voNow(Object.assign({},v,data));
    const q=ask&&data.status==="pending"?T(ans||v.clientAt?"The client answered an earlier version. After this change VO {0} waits for approval again.":"After this change VO {0} waits for approval again.").replace("{0}",v.no)+(now?" "+T("Until then the approved version counts: {0}").replace("{0}",voMoney(now)):""):had&&!now?sayT("VO {0} will no longer count in the contract. {1} is taken off.",v.no,voMoney(had)):"";
    if(q&&!await confirmBox("Edit variation",h(q),"Save")) return; if(P!==p) return;
    const amt=voMoney(v)===voMoney(data)?"":voMoney(v)+" → "+voMoney(data)+" · "; await pdoc("variations",v.id).update(data); Object.assign(v,data); logAct("Updated variation","VO "+v.no+" · "+data.title+" · "+amt+T(data.status)); }
  else { data=voEdit(null,data,o); data.no=await voNext(); if(P!==p) return; data.createdAt=Date.now(); const r=await pcol("variations").add(data); variations.push(Object.assign({id:r.id},data)); logAct("Added variation","VO "+data.no+" · "+data.title); }
  scheduleShareSync(); render();
}
// the client refused it and nothing changed: he gets the buttons once more
async function voAgain(id){ const v=variations.find(x=>x.id===id), p=P; if(!v) return; const same=await voFresh(v), ans=voAns(v); if(P!==p) return; if(!same||!ans||voSt(v)!=="pending"){ render(); return toast(T(VO_ELSE),4000); }
  const d=voEdit(v,{title:v.title,kind:v.kind,amount:v.amount,cur:v.cur,status:"pending"},{ans,again:true}); await pdoc("variations",id).update(d); Object.assign(v,d); logAct("Asked the client again","VO "+v.no+" · "+v.title); scheduleShareSync(); render(); toast("Saved"); }
/* ---- the stored contract (OF-1): record "c1" of the collection "contract". It is written once, with the first certificate, and
   counts only while an issued certificate exists. Everything that speaks of the contract asks conSums() or certCalc(). ---- */
let contract=null, conNew=null;   // conNew: this person's opening fixed the contract of an older project; the page says it once
const CON_BAD="The contract and its certificates could not be read. Check the connection and try again. Until then nothing is calculated or issued here.";
const CERT_OLD="Issued with an earlier version. The totals are as issued; the amount of each line was not kept.";
const CERT_LESS="Less the part above the revised contract";
const conBad=()=>!!(P&&(P.__cBad||P.__vBad)), conReady=()=>!!(P&&P.__sOk&&P.__vOk&&!P.__cOld&&!conBad());
const PC=["IQD","USD"], pMap=f=>({IQD:f("IQD"),USD:f("USD")});
const mayCert=()=>baseCanWrite&&!adminViewing&&!sharedMode&&hasPerm("certsEdit");
// a long contract lies in c1 and further pieces of the same size as the site's copy. Their names carry the key of their contract,
// so two offices or a broken connection never mix two contracts; one missing piece = could not be read
const conPart=(key,i)=>"c1_"+key+"_"+i;
function conRead(list){ const c=list.find(x=>x.id==="c1"); if(!c) return null; const lines=(c.lines||[]).slice();
  for(let i=2;i<=num(c.parts,1);i++){ const d=list.find(x=>x.id===conPart(c.key,i)); if(!d) throw new Error("contract: piece "+i+" is missing"); lines.push(...(d.lines||[])); }
  return Object.assign({},c,{lines}); }
async function conSave(root,con){ const CH=600000, parts=[[]]; let n=0;
  con.lines.forEach(l=>{ const k=JSON.stringify(l).length+1; if(n+k>CH&&parts[parts.length-1].length){ parts.push([]); n=0; } parts[parts.length-1].push(l); n+=k; });
  for(let i=parts.length;i>1;i--) await rawSet(root+"/contract/"+conPart(con.key,i),{no:1,part:i,key:con.key,lines:parts[i-1]});
  await rawSet(root+"/contract/c1",Object.assign({},con,{parts:parts.length,lines:parts[0]}));
  const back=conRead(await rawGet(root+"/contract")); if(!back) throw new Error("contract: network, no answer"); return back; }
// the contract that counts, or null (then the contract is today's bill). A record left over from a certificate that was not issued does not count
function conCounts(con,list){ const L=list.filter(c=>c.status==="issued"); return !!con&&L.length>0&&(con.src!=="cert"||L.some(c=>c.ct)); }
const conOn=()=>conCounts(contract,certs)?contract:null;
const conTotal=con=>con.lines.reduce((a,l)=>pAdd(a,l.amtP),pZ());
function billLines(){ const f=tenderOf(1).factor; return aggregateByTrade(boqRows(items)).flatMap(t=>t.lines.map(e=>({k:lineKey(e),trade:t.trade,desc:e.desc,unit:e.unit,q:e.tq,amtP:pMul(e.amtP,f),ids:e.ids}))); }
function conMake(src,cert,ver){ const m=ver?ver.markups||{}:P, mk={contPct:num(m.contPct),ohPct:num(m.ohPct),profitPct:num(m.profitPct)}, f=(1+mk.contPct/100)*(1+mk.ohPct/100)*(1+mk.profitPct/100);
  const L=ver?ver.lines.map(l=>({k:lineKey(l),trade:l.trade,desc:l.desc,unit:l.unit,q:num(l.q),amtP:pMul(lP(l,ver),f),ids:[]})):billLines();
  return Object.assign({no:1,key:oqId(),src,at:Date.now(),by:profile?profile.username:"",certNo:cert.no,curs:cursNow().slice(),currency:curCode(),fx:fxRate(),markups:mk,factor:f,
    terms:{retentionPct:num(cert.retentionPct,5),advancePct:num(cert.advancePct),recoveryPct:num(cert.recoveryPct),taxPct:num(cert.taxPct)},
    lines:L.map((l,i)=>({id:"L"+(i+1),k:l.k,trade:l.trade,desc:l.desc,unit:l.unit,q:l.q,rateP:pMul(l.amtP,l.q>0?1/l.q:0),amtP:l.amtP,ids:l.ids}))},ver?{ver:ver.id,verName:ver.name||""}:{}); }
/* Older projects: issued certificates without a stored contract. The first person who may edit certificates and has a connection stores it.
   A saved version is taken when the first certificate, calculated on it as 3.2.1 did, gives its stored net; otherwise today's bill.
   Who may only look (the accountant) sees the same contract: it is worked out for his page alone and not written down; P.__cSee keeps it, so that the versions are read once */
async function conOld(now){ const p=P, root=projRoot, v=visit, keep=mayCert(); if(p&&p.__cOld) return p.__cOld; if(!p||p.convJob||sharedMode||!conReady()||!isPriceRole()||conOn()||(!now&&!items.length)) return;
  const iss=certs.filter(c=>c.status==="issued"), of=[cursNow()].concat(iss.map(c=>c.id)).join(); if(!iss.length) return; if(!keep&&p.__cSee&&p.__cSee.of===of){ contract=p.__cSee.con; return; }
  const lost=()=>{ if(P!==p||conOn()) return; p.__cBad=true; gotNote(root+"/contract",false,v); }; if(!navigator.onLine||OQ.length) return lost();   // not worked out now is not "today's bill is the contract" (conBad); the page asks again by itself
  // while it is being worked out the contract is not known: the list of versions takes 20 seconds on a slow line, and nobody may take today's bill for it meanwhile (conReady). Who comes now waits for the same work
  p.__cOld=conFind(p,root,iss,now?15000:45000,lost,keep?"":of); try{ await p.__cOld; }finally{ p.__cOld=null; if(P===p&&!now&&view==="project") render(); } }
async function conFind(p,root,iss,ms,lost,see){
  try{ const live=conRead(await rawGet(root+"/contract",ms)); let con=null;
    if(conCounts(live,certs)){ if(P===p) contract=live; return; }
    const c1=iss[0], t0=num(c1.issuedAt), here=cursNow().join(), V=(await rawGet(root+"/versions",ms)).filter(v=>Array.isArray(v.lines)&&v.lines.length&&projCurs(v).join()===here); if(P!==p) return;
    V.sort((a,b)=>{ const A=num(a.createdAt), B=num(b.createdAt), x=A<=t0, y=B<=t0; return x!==y?(x?-1:1):x?B-A:A-B; });
    for(const v of V){ const k=conMake("old",c1,v); if(k.lines.some(l=>num((c1.pct||{})[l.k])>0&&!pZero(l.amtP))&&conFits(c1,k,k.lines.length*0.005*k.factor)){ con=k; break; } }
    if(!con&&!see) con=conMake("old",c1);
    if(!con){ p.__cSee={of:see,con}; return; }   // for who may only look, today's bill as it stands is that contract
    con.old={}; iss.forEach(c=>{ if(!c.sum&&conFits(c,con,con.ver?con.lines.length*0.005*con.factor:0)){ const o=oldSum(c,con); con.old[c.id]={ov:o.ov,gross:o.gross,retention:o.retention}; } });
    if(see){ p.__cSee={of:see,con}; if(P===p) contract=con; return; }
    const kept=await conSave(root,con); if(P===p){ contract=kept; if(kept.key===con.key) conNew=root; }
  }catch(e){ console.warn("contract",e); if(readErr(e)) lost(); } }

const conLines=con=>(con?con.lines:billLines()).map(l=>({key:l.k,trade:l.trade,desc:l.desc,unit:l.unit,amtP:l.amtP}))
  .concat(voCount().filter(v=>v.kind!=="omit").map(v=>({key:"VO-"+v.id,trade:T("Variation orders"),desc:"VO "+v.no+" — "+v.title,unit:"LS",amtP:pOf(v.amount,v.cur),vo:true})));
const conOm=()=>voCount().filter(v=>v.kind==="omit").reduce((a,v)=>pAdd(a,pOf(v.amount,v.cur)),pZ());
function contractLines(){ return conLines(conOn()).map(l=>Object.assign(l,{amt:pv(l.amtP)})); }
/* original, additions, omissions and revised contract; bill = today's bill at tender prices; diff = bill less contract;
   inVo = the difference is work of the approved variations that somebody also entered in the bill. null while the records are not read */
function conSums(){ if(!conReady()) return null; const con=conOn(), om=conOm(), C=contractSum(conLines(con).map(l=>({a:l.amtP,vo:l.vo})),om,con?con.fx:fxRate());
  const bill=pMul(items.length?pots(()=>items.reduce((s,li)=>s+liTotal(li),0)):pZ(),tenderOf(1).factor), diff=con?pAdd(bill,pMul(C.original,-1)):pZ(), vo=pAdd(C.add,pMul(om,-1));
  const inVo=!pZero(diff)&&PC.every(c=>{ const m=CUR_INFO[curOf(c)].min; return diff[c]>=Math.min(0,vo[c])-m&&diff[c]<=Math.max(0,vo[c])+m; });
  return {con,base:C.original,add:C.add,om,rev:C.contract,bill,diff,vo,inVo}; }
// the one sentence under the strip when today's bill and the contract differ
function conNote(C){ let s=""; if(conNew===projRoot&&contract) s+="<p class='hint con-new'>"+h((contract.ver?T("The contract is now fixed at {0}, from the saved version “{1}”: your first certificate fits it. Later changes to the bill no longer change it or your certificates.").replace("{1}",contract.verName):T("The contract is now fixed at {0}, today's bill. Later changes to the bill no longer change it or your certificates.")).replace("{0}",fmtPair(C.base)))+"</p>";
  if(!pZero(C.diff)) s+="<p class='hint con-diff'>"+h([T("Today's bill differs from the contract by {0}.").replace("{0}",fmtPair(C.diff)),pZero(C.vo)?"":T("Approved variations: {0}.").replace("{0}",fmtPair(C.vo)),C.inVo?"":T("To change the contract, add a variation order.")].filter(Boolean).join(" "))+"</p>";
  return s; }

/* ---- certificates: a draft is calculated; an issued one shows the figures stored in it (sum, ov, pp, vos) ---- */
const certNet=c=>c.netP||pOf(c.netToDate,c.cur), certPayP=c=>c.payP||pOf(c.payable!=null?c.payable:c.due,c.cur);
const certBefore=c=>certs.filter(x=>x.id!==c.id&&x.status==="issued"&&x.no<c.no).sort((a,b)=>b.no-a.no||num(b.issuedAt)-num(a.issuedAt))[0]||null;
/* the terms, all "to date". What a draft does not say (never typed on a phone with an older version) is as in the certificate before; a typed 0 stays 0 */
function certTerms(c,prev){ const q=prev||(contract&&contract.terms)||{}, o={}; ["retentionPct","advancePct","recoveryPct","taxPct"].forEach(k=>o[k]=num(c[k]!=null?c[k]:q[k],k==="retentionPct"?5:0));
  [["mos","mosCur"],["penalties","penCur"]].forEach(([k,u])=>{ const f=c[k]!=null?c:q; o[k]=num(f[k]); o[u]=normCur(f[u]); }); return o; }
// a percentage of a certificate that can never be right. Retention and recovery are both taken off the same work
const certBad=t=>["retentionPct","advancePct","recoveryPct","taxPct"].map(k=>okPct(t[k])).find(Boolean)||(num(t.retentionPct)+num(t.recoveryPct)>100?"Retention and advance recovery together can be at most 100 %.":"");
const advIn=()=>receipts.filter(r=>r.kind==="advance"&&!r.certId).reduce((a,r)=>pAdd(a,pOf(r.amount,r.cur)),pZ());   // the advance of the client in the cash book
const termsOf=c=>c.status==="draft"?certTerms(c,certBefore(c)):c;
const certIn=(c0,rows,con)=>{ const c=Object.assign({},c0,termsOf(c0)); return {lines:rows.map(r=>({a:r.amtP,pc:num((c.pct||{})[r.key]),vo:r.vo})),om:conOm(),fx:con?con.fx:fxRate(),ret:num(c.retentionPct,5),adv:num(c.advancePct),rec:num(c.recoveryPct),tax:num(c.taxPct),mos:pOf(c.mos,c.mosCur),pen:pOf(c.penalties,c.penCur)}; };
// tax taken so far: a correction downwards gives at most this back. An older certificate did not store its tax: amount due less payable
const certTax=c=>{ const p=certBefore(c); return c.sum&&c.sum.tax?c.sum.tax:pAdd(pAdd(certNet(c),pMul(p?certNet(p):pZ(),-1)),pMul(certPayP(c),-1)); };
const taxBefore=c=>certs.filter(x=>x.id!==c.id&&x.status==="issued"&&x.no<c.no).reduce((a,x)=>pAdd(a,certTax(x)),pZ());
// what the client keeps for good on the issued certificates: the tax of each one and the penalties, which are a total to date on the last one
function certHeld(){ const L=certs.filter(c=>c.status==="issued"), z=L.reduce((a,c)=>!a||num(c.no)>num(a.no)?c:a,null); return L.reduce((a,c)=>pAdd(a,certTax(c)),z?Object.assign(pZ(),z.sum&&z.sum.penalties||pOf(z.penalties,z.penCur)):pZ()); }
const oldSum=(c,con)=>certSum(Object.assign(certIn(c,conLines(con),con),{old:true}));   // as 3.2.1 calculated it: without the limit
const near=(a,b,more)=>PC.every(k=>Math.abs(num(a[k])-num(b[k]))<=Math.max(2*CUR_INFO[curOf(k)].min,num(more))+1e-6);
const conFits=(c,con,more)=>near(oldSum(c,con).netToDate,certNet(c),more);
// the variations of the previous certificate with the value they had there
const vosOf=c=>!c?[]:c.vos||voCount().concat(variations.filter(v=>!voNow(v))).filter(v=>num((c.pct||{})["VO-"+v.id])>0).map(v=>({id:v.id,no:v.no,title:v.title,kind:v.kind,amount:v.amount,cur:v.cur,pc:Math.min(100,num(c.pct["VO-"+v.id]))}));
function certPairs(c,con0){ const con=con0||conOn(), prev=certBefore(c), done=c.status==="issued", VT=T("Variation orders"), pct=c.pct||{}, cl=v=>Math.min(100,Math.max(0,num(v)));
  const row=(l,pc,pp,pvP)=>{ const vP=pMul(l.amtP,pc/100); pvP=pvP||pMul(l.amtP,pp/100); return Object.assign({},l,{pc,pp,vP,pvP,perP:pAdd(vP,pMul(pvP,-1))}); };
  if(done&&c.sum){ const pp=c.pp||{}, S=pMap(()=>0), sum={}; ["work","less","mos","gross","retention","advance","advRec","penalties","netToDate","prevNet","due","tax","payable","original","add","om","contract"].forEach(k=>sum[k]=Object.assign({},S,c.sum[k]));
    const rows=(contract||{lines:[]}).lines.map(l=>row({key:l.k,trade:l.trade,desc:l.desc,unit:l.unit,amtP:l.amtP},cl(pct[l.k]),cl(pp[l.k])));
    (c.vos||[]).filter(v=>v.kind!=="omit").forEach(v=>rows.push(row({key:"VO-"+v.id,trade:VT,desc:"VO "+v.no+" — "+v.title,unit:"LS",amtP:v.out?pZ():pOf(v.amount,v.cur),vo:true},cl(v.pc),cl(v.pp),v.pvP)));
    const w=rows.reduce((a,r)=>pAdd(a,r.vP),pZ());   // a copy made by 3.2.1 has no contract in it: a contract stored again later may be another one
    return {rows,S:sum,ov:num(c.ov),lines:!conBad()&&!!contract&&near(w,sum.work),sums:true}; }
  const L=conLines(con), pvs=vosOf(prev), rows=L.map(l=>{ const o=l.vo&&pvs.find(v=>"VO-"+v.id===l.key); return row(l,cl(pct[l.key]),l.vo?(o?cl(o.pc):0):prev?cl((prev.pct||{})[l.key]):0,o?pMul(pOf(o.amount,o.cur),cl(o.pc)/100):null); });
  if(!done){ // a variation that was certified and no longer counts keeps its row, with its value taken back
    pvs.filter(v=>num(v.pc)>0&&!L.some(l=>l.key==="VO-"+v.id)).forEach(v=>rows.push(Object.assign(row({key:"VO-"+v.id,trade:VT,desc:"VO "+v.no+" — "+v.title,unit:"LS",amtP:pZ(),vo:true},0,cl(v.pc),pMul(pOf(v.amount,v.cur),cl(v.pc)/100)),{out:v})));
    const S=certSum(Object.assign(certIn(c,rows,con),{prevNet:prev?certNet(prev):pZ(),taxBefore:taxBefore(c)})); return {rows,S,ov:S.ov,lines:!conBad(),sums:!conBad()}; }
  // issued by an earlier version: net and payable as stored; the lines only when they still give that net
  const S=oldSum(c,con), kept=con&&con.old&&con.old[c.id], ok=!conBad()&&conFits(c,con,con&&con.ver?con.lines.length*0.005*con.factor:0), net=certNet(c), pay=certPayP(c), pn=prev?certNet(prev):pZ(), ret=num(c.retentionPct,5)/100;
  Object.assign(S,{netToDate:net,prevNet:pn,due:pAdd(net,pMul(pn,-1)),payable:pay}); S.tax=pAdd(S.due,pMul(pay,-1)); if(kept) Object.assign(S,{gross:kept.gross,retention:kept.retention});
  else if(!ok) S.retention=ret<1&&!num(c.recoveryPct)&&!num(c.penalties)?pMul(net,ret/(1-ret)):null;   // net = gross less retention: that much is still known
  return {rows:ok?rows:rows.concat(Object.keys(pct).filter(k=>num(pct[k])>0&&k.split("|").length>2&&!rows.some(r=>r.key===k)).map(k=>{ const a=k.split("|"); return row({key:k,trade:a[0],desc:a.slice(1,-1).join("|"),unit:a[a.length-1],amtP:pZ()},cl(pct[k]),prev?cl((prev.pct||{})[k]):0); })),S,ov:kept?num(kept.ov):ok?S.ov:null,lines:ok,sums:ok}; }
/* what every screen and paper reads. lines = the amounts of the lines are known; sums = also work, gross, retention... (else only net, previous, due, tax, payable);
   overall = null when the % complete is not known. Amounts in the currency of the moment (POT), as before. */
function certCalc(c){ const K=certPairs(c), S=K.S, k={rows:K.rows.map(r=>Object.assign({},r,{amt:pv(r.amtP),v:pv(r.vP),pv:pv(r.pvP),period:pv(r.perP)})),ret:num(termsOf(c).retentionPct,5)/100,overall:K.ov,lines:K.lines,sums:K.sums};
  ["work","less","mos","gross","retention","advance","advRec","penalties","netToDate","prevNet","due","tax","payable","contract","original"].forEach(f=>k[f]=S[f]?pv(S[f]):null); k.toDate=k.gross; k.left=K.sums?pMap(x=>Math.max(0,num(S.contract[x])-num(S.work[x]))):null; k.vt={add:pv(S.add),om:pv(S.om)}; return k; }
/* ---- what the client paid: certificates and their receipts together (certStates). Every screen, paper and message asks here ---- */
const PAY_BAD="The payments could not be read. Try again with a connection.", PAY_HAND="IPC {0} was marked as paid by hand. With this receipt only {1} counts as received, and {2} is still owed.";
// a list of money that could not be read is not an empty one either: P.__mBad names such lists until one good read. The cash book, the unpaid invoices and the figures for Home wait for them
const gMoney=async n=>{ const p=P; try{ const L=await takeAll(n); if(p&&p.__mBad) delete p.__mBad[n]; return L; }catch(e){ if(p) (p.__mBad=p.__mBad||{})[n]=1; return []; } };
const mRead=(p,...n)=>!!p&&!n.some(k=>(p.__mBad||{})[k]);   // these lists of the project were read without a gap
const moneyBad=()=>payBad()||!!(P&&P.__mBad&&Object.keys(P.__mBad).length);
const payBad=()=>!!(P&&P.__rBad), payBadCard=()=>"<div class='card con-bad pay-bad'><p>"+h(T(PAY_BAD))+"</p><button class='btn small' data-act='payRetry'>"+h(T("Try again"))+"</button></div>";
const certStOf=(C,R)=>certStates(C.filter(c=>c.status==="issued").map(c=>({id:c.id,no:c.no,paidAt:c.paidAt,paidBy:c.paidBy,payP:certPayP(c)})),R,cursNow()), certSt=()=>certStOf(certs,receipts);
// a deletion names what goes: whose it is, the amount, the day. The activity gets a line that only those may read who see the figure
const delAsk=(title,...p)=>confirmBox(T(title),"<p><b>"+p.filter(Boolean).map(h).join(" · ")+"</b></p>",T("Delete"));
// for openModal's check: a sum above 0 and a day that can be right (not more than a year ahead). free = no amount is needed
const okMoney=(f,free)=>{ const a=okAmount(f.amount,free); if(a) return {text:a,field:"amount"}; const d=okDay(f.date); return d?Object.assign({field:"date"},typeof d==="string"?{text:d}:d):""; };
// [box, sentence or ""] ...: the first box that is wrong, as openModal's check gives it back
const badBox=(...L)=>{ const x=L.find(x=>x[1]); return x?Object.assign({field:x[0]},typeof x[1]==="string"?{text:x[1]}:x[1]):""; };
const sayT=(s,...a)=>T(s).replace(/\{(\d)\}/g,(m,i)=>a[i]);
const PAY_WORD={open:"Waiting for payment",part:"Part paid",paid:"Paid",none:"Nothing to pay"}, FAVOUR="In the client's favour: {0}";
const payWord=(k,say)=>k.st==="credit"?(say||sayT)(FAVOUR,fmtPair(k.credit)):(say||sayT)(PAY_WORD[k.st]);
// the sentences under it. say(template, ...values) writes them in one language, or in two for Excel
function payLines(k,say){ const L=[], s=say||sayT, f=fmtPair;
  if(k.lost) L.push(s("Marked as paid in an earlier version, but there is no receipt. {0} is still owed.",f(k.rest))); else if(k.was) L.push(s("Marked as paid in an earlier version, but the receipts come to {0}. {1} is still owed.",f(k.got),f(k.rest))); else if(k.st==="part") L.push(s("{0} received, {1} still owed",f(k.got),f(k.rest)));
  if(k.st==="paid"&&!pZero(k.over)) L.push(s("Paid. {0} more than asked.",f(k.over)));
  if(!pZero(k.cov)) L.push(k.st==="open"&&!k.lost?s("{0} in the client's favour on another certificate was taken off. {1} is still owed.",f(k.cov),f(k.rest)):s("{0} in the client's favour on another certificate was taken off.",f(k.cov)));
  PC.forEach(c=>{ if(k.noRate[c]>0) L.push(s("{0} is not counted: no exchange rate is stored with it.",moneyIn(c,k.noRate[c]))); }); return L; }
// the chip of the heading and, for those who may, "Mark as paid"
function payChip(c,k,mayPay){ const w=h(payWord(k)), at=k.at?" "+h(fmtDate(k.at)):"", act=" data-act='certPaid' data-id='"+h(c.id)+"'";
  if(k.st==="paid") return mayPay&&(k.hand||!pZero(k.got))?"<button class='chip ok paid-chip'"+act+(k.hand?" title='"+h(T("Mark as not paid"))+"'":"")+">✓ "+w+at+"</button>":"<span class='chip ok'>✓ "+w+at+"</span>";
  if(k.st==="credit"||k.st==="none") return "<span class='chip'>"+w+"</span>";
  return (k.st==="part"||!mayPay?"<span class='chip warn'>"+w+"</span>":"")+(mayPay?"<button class='btn small'"+act+">"+h(T("Mark as paid"))+"</button>":""); }
// what an issued certificate keeps beside its %: its own figures, so that nothing can change them any more. netP ... payable are read by older versions
function certPatch(c,K){ const S=K.S, sum={}; Object.keys(S).forEach(f=>{ if(f!=="ov") sum[f]=pR(S[f]); }); const pp={}; K.rows.forEach(r=>{ if(!r.vo&&r.pp) pp[r.key]=r.pp; });
  const vos=voCount().map(v=>{ const r=K.rows.find(x=>x.key==="VO-"+v.id)||{pc:0,pp:0,pvP:pZ()}; return {id:v.id,rev:v.rev,no:v.no,title:v.title,kind:v.kind==="omit"?"omit":"add",amount:num(v.amount),cur:normCur(v.cur),pc:r.pc,pp:r.pp,pvP:pR(r.pvP)}; })
    .concat(K.rows.filter(r=>r.out).map(r=>({id:r.out.id,rev:r.out.rev||1,no:r.out.no,title:r.out.title,kind:"add",amount:num(r.out.amount),cur:normCur(r.out.cur),pc:0,pp:r.pp,pvP:pR(r.pvP),out:true})));
  const pct=Object.assign({},c.pct); pctLost(c).forEach(k=>delete pct[k]);   // named on the draft; the next certificate does not name them again. The % go along always: they belong to the figures, whatever another device has typed into the draft
  return {...termsOf(c),pct,status:"issued",issuedAt:Date.now(),cur:curCode(),netP:pR(S.netToDate),payP:pR(S.payable),netToDate:r2(pv(S.netToDate)),toDate:r2(pv(S.gross)),due:r2(pv(S.due)),payable:r2(pv(S.payable)),
    ct:"c1",by:profile?profile.username:"",byName:profile?profile.name||"":"",fxAt:fxRate(),sum,ov:Math.round(K.ov*1e4)/1e4,pp,vos}; }
// the certificate before this draft was issued by an earlier version on another bill: what of the net to date comes from the bill alone
function certShift(c){ const con=conOn(), prev=certBefore(c); if(c.status!=="draft"||!con||!prev||prev.sum||(con.old||{})[prev.id]||conBad()) return null;
  const d=pAdd(oldSum(prev,con).netToDate,pMul(certNet(prev),-1)); return pZero(d)?null:d; }
// certified percentages of a draft whose work has no line any more (deleted, or renamed where the draft was not at hand)
function pctLost(c){ const L=new Set(conLines(conOn()).map(l=>l.key)); return Object.keys(c.pct||{}).filter(k=>num(c.pct[k])>0&&k.slice(0,3)!=="VO-"&&!L.has(k)); }
// the money rows that only some certificates have, the same on every paper
const pPart=(p,s)=>pMap(c=>Math.max(0,s*num(p[c])));
const taxCut=K=>pPart(pk(K,"tax"),1), taxBack=K=>pPart(pk(K,"tax"),-1);
/* Before the contract is stored the certificate is a draft on today's bill: when a line gets another key, its % goes along (pctMove).
   keyWas = the line of every entry as the draft last knew it. While the certificates cannot be read it stays, and the next change tries again. */
let keyWas=null; const keysOf=rows=>{ const o={}; rows.forEach(x=>o[x.li.id]=lineKey(x)); return o; };
async function pctFollow(){ const p=P; if(!p||!canWrite||sharedMode||adminViewing||!keyWas) return; const was=keyWas, rows=boqRows(items), now=keysOf(rows);
  if(!Object.keys(now).some(id=>was[id]!=null&&was[id]!==now[id])){ keyWas=now; return; }
  if(p.__sq) await p.__sq; if(p.__cOld) await p.__cOld; if(P===p&&(!p.__sOk||p.__cBad)) await loadSite(); if(P!==p||p.__cBad) return;
  let moved=false; if(!conOn()) for(const x of certs.filter(c=>c.status==="draft")){ let c; try{ c=await certNow(x.id); }catch(e){ if(e.code!=="issued") throw e; oweReload(); continue; } const pct=pctMove(was,rows.map(x=>({id:x.li.id,key:now[x.li.id],amt:x.amtP.IQD+x.amtP.USD*fxRate()})),c.pct); if(!pct) continue; await certLines(c,pct); moved=true; }
  keyWas=now; if(moved) setTimeout(()=>toast(T("The certified % of this work moved with it to the draft certificate."),5000),2600); }   // after the message of the change itself
pctFollow=quantFn(pctFollow);
{ const _s=loadSite; loadSite=function(){ const p=P, q=_s(); if(p) p.__sq=q.catch(()=>{}); return q; }; }
{ const _l=loadProjectData; loadProjectData=async function(){ keyWas=null; await _l(); keyWas=quantOnce(()=>keysOf(boqRows(items))); }; }
{ const _r=refreshTotals; refreshTotals=async function(){ await _r(); try{ await pctFollow(); }catch(e){ console.warn("certified %",e); } }; }
ACT.certLost=async d=>{ const c=await certNow(d.id), pct=Object.assign({},c.pct); pctLost(c).forEach(k=>delete pct[k]); await certLines(c,pct); render(); };
let siteCanWrite=true; // the person's own right to change the bill, before the certificate roles' override (features3.js)
function renderSite(){
  if(!P.__sloaded){ P.__sloaded=true; Promise.all([loadSite(),loadVariations()]).then(()=>{ certSel=certs.length?certs[certs.length-1].id:null; render(); }); }
  let s="<div class='toolbar'><div class='grow'><h2 class='sec-h'>Progress & payments</h2><p class='hint'>Record work done each month. B.A.B.Y Engineering prices it at your tender rates (including overheads and profit) and produces the interim payment certificate.</p></div>"+
    (canWrite&&conReady()&&!certs.find(c=>c.status==="draft")?"<button class='btn' data-act='newCert'>New payment certificate</button>":"")+"</div>";
  if(!P.__sOk||!P.__vOk||P.__cOld) return s+"<div class='loading'><div class='spinner'></div> "+h(T("Loading…"))+"</div>";
  // contract sum + variations
  const VS=conSums();
  if(!VS) s+="<div class='card con-bad'><p>"+h(T(CON_BAD))+"</p><button class='btn small' data-act='conRetry'>"+h(T("Try again"))+"</button></div>";
  else s+="<div class='sum-strip'><div><span>Original contract</span><b class='num'>"+fmtPair(VS.base)+"</b></div><div><span>Approved additions</span><b class='num'>+ "+fmtPair(VS.add)+"</b></div><div><span>Approved omissions</span><b class='num'>"+fmtNeg(VS.om)+"</b></div><div><span>Revised contract</span><b class='num'>"+fmtPair(VS.rev)+"</b></div></div>"+conNote(VS);
  s+="<div class='card'><div class='card-h'><h3>Variation orders</h3>"+(canWrite?"<button class='btn small' data-act='newVO'>+ Variation order</button>":"")+"</div>";
  if(!variations.length) s+="<p class='hint'>Record extra work or omissions instructed by the client. Approved additions appear in the payment certificates.</p>";
  else{ s+="<div class='tbl-wrap'><table><thead><tr>"+thNo()+"<th>Title</th><th>Type</th><th>Reference</th><th>Date</th><th class='r'>Amount</th><th>Status</th><th></th></tr></thead><tbody>";
    variations.forEach(v=>{ s+="<tr><td class='num'>VO "+h(v.no)+"</td><td><b>"+h(v.title)+"</b></td><td>"+h(T(v.kind==="omit"?"Omission":"Addition"))+"</td><td class='small'>"+h(v.ref||"")+"</td><td class='num small'>"+h(dayTx(v.date))+"</td><td class='r num'>"+(v.kind==="omit"?"− ":"+ ")+nat(v.amount,v.cur)+"</td><td><span class='chip "+({approved:"ok",rejected:"bad"}[voSt(v)]||"warn")+"'>"+h(T({approved:"Approved",rejected:"Rejected"}[voSt(v)]||"Pending approval"))+"</span>"+(voSt(v)!=="approved"&&voNow(v)?"<span class='vo-ok muted small'>"+h(T(voSt(v)==="rejected"?"The version approved before still counts: {0}":"Until then the approved version counts: {0}").replace("{0}",voMoney(voNow(v))))+"</span>":"")+"</td><td class='acts'>"+(canWrite?"<button class='icon-btn' title='Edit' data-act='editVO' data-id='"+h(v.id)+"'>✎</button>":"")+"</td></tr>"; });
    s+="</tbody></table></div>"; }
  s+="</div>";
  if(certs.length){
    s+="<div class='cert-tabs'>"+certs.map(c=>"<button class='"+(c.id===certSel?"on":"")+"' data-act='certSel' data-id='"+h(c.id)+"'>IPC "+h(c.no)+(c.status==="draft"?" · "+T("draft"):"")+"</button>").join("")+"</div>";
    const c=certs.find(x=>x.id===certSel)||certs[certs.length-1]; const k=certCalc(c); const draft=c.status==="draft"&&canWrite; const mayPay=siteCanWrite&&isPriceRole(), pay=payBad()?null:certSt().by[c.id], rej=certRejected(c); const t=termsOf(c), before=certBefore(c), isDraft=c.status==="draft";
    const fi=(key,label,val,step)=>"<label class='fld w-sm'><span>"+h(label)+"</span><input "+(key==="date"?"type='date'":nbox(label)+" step='"+(step||"0.5")+"'")+" value='"+h(val)+"' data-chg='certField' data-k='"+key+"' data-id='"+h(c.id)+"'"+(draft?"":" disabled")+"></label>";
    const fiC=(key,ck,label,val)=>"<label class='fld w-sm'><span>"+h(label)+"</span><span class='cur-pair'><input "+NUMBOX+" min='0' step='any' value='"+h(val)+"' data-chg='certField' data-k='"+key+"' data-id='"+h(c.id)+"'"+(draft?"":" disabled")+">"+curSel(null,t[ck]," data-chg='certCur' data-k='"+ck+"' data-id='"+h(c.id)+"'"+(draft?"":" disabled"))+"</span></label>";
    s+="<div class='card'><div class='card-h'><h3>Interim payment certificate No. "+h(c.no)+"</h3><div class='btn-row'>"+(draft?"<button class='btn small' data-act='issueCert' data-id='"+h(c.id)+"'>Issue certificate</button><button class='btn small danger-ghost' data-act='delCert' data-id='"+h(c.id)+"'>Delete draft</button>":"<span class='chip ok'>Issued "+h(fmtDate(c.issuedAt))+"</span>"+(rej?"<span class='chip bad'>"+h(T("Client rejected"))+"</span>":"")+(pay?payChip(c,pay,mayPay):""))+(canExport?"<button class='btn small ghost' data-act='printCert' data-id='"+h(c.id)+"'>"+ICO.print+h(T("Print / PDF"))+"</button><button class='btn small ghost' data-act='exportCert' data-id='"+h(c.id)+"'>Export to Excel</button>":"")+(canWrite&&isPriceRole()?"<button class='btn small ghost wa-b' data-act='waCert' data-id='"+h(c.id)+"'>"+ICO.wa+"WhatsApp</button>":"")+"</div></div>"+(rej?"<p class='hint warn-t cert-rej'><bdi>"+h(rejWords(rej))+"</bdi></p>":"")+(c.status!=="issued"?"":pay?payLines(pay).map(x=>"<p class='hint cert-pay"+(pay.st==="part"?" warn-t":"")+"'>"+h(x)+"</p>").join(""):"<p class='hint warn-t cert-pay'>"+h(T(PAY_BAD))+" <button class='btn small ghost' data-act='payRetry'>"+h(T("Try again"))+"</button></p>")+
      (k.overall==null?"":"<div class='progress-bar' role='img' aria-label='"+fmt(k.overall,1)+"%'><i style='width:"+Math.min(100,k.overall).toFixed(1)+"%'></i><span class='num'>"+fmt(k.overall,1)+"% "+T("complete")+"</span></div>")+(c.status==="issued"&&!k.lines&&!conBad()?"<p class='hint cert-old'>"+h(T(CERT_OLD))+"</p>":"")+(c.status==="draft"&&siteProgOn()?"<p class='hint'>"+h(T("Site reports: {0}% done.").replace("{0}",fmt(projProgress(),0)))+"</p>":"")+
      "<div class='row-fields'>"+fi("date","Date",c.date||"")+fi("retentionPct","Retention %",num(t.retentionPct,5))+fi("advancePct","Advance payment % of contract",num(t.advancePct))+fi("recoveryPct","Advance recovery % per certificate",num(t.recoveryPct))+fiC("mos","mosCur","Materials on site",num(t.mos))+fiC("penalties","penCur","Delay penalties to date",num(t.penalties))+fi("taxPct","Tax deducted %",num(t.taxPct))+"</div>"+
      (isDraft&&c.advNote&&!num(t.advancePct)&&!pZero(advIn())?"<p class='hint cert-adv'>"+h(sayT("The cash book has a client advance of {0}. The advance in this certificate is 0 %, so nothing of it is taken back. If the contract says it is taken back, type the two percentages above.",fmtPair(advIn())))+"</p>":"")+
      (isDraft&&before&&["advancePct","recoveryPct","mos","penalties","taxPct"].some(f=>num(before[f]))?"<p class='hint cert-terms'>"+h(T("The terms are taken over from IPC {0}. Penalties and materials on site are totals to date.").replace("{0}",before.no))+"</p>":"")+(isDraft&&k.sums&&k.vt.om?"<p class='hint cert-om'>"+h(T("Work was removed from the contract. Leave its lines at what was built. On the last certificate set every line to 100 %: the total stops at the new contract."))+"</p>":"")+
      ((L=>L.length?"<p class='hint warn-t cert-lost'>"+h(T("This certified work has no line any more: {0}. Enter its % at the line where the work stands now.").replace("{0}",L.map(x=>T(x.split("|").slice(1,-1).join("|"))+" ("+fmt(num(c.pct[x]),1).replace(/\.0$/,"")+"%)").join(", ")))+(draft?" <button class='btn small ghost' data-act='certLost' data-id='"+h(c.id)+"'>"+h(T("Done"))+"</button>":"")+"</p>":"")(isDraft&&k.sums?pctLost(c):[]))+
      "<div class='tbl-wrap'><table class='cert'><thead><tr><th>Item</th><th class='r'>Contract amount</th><th class='r'>Previous %</th><th class='r'>Complete to date %</th><th class='r'>Value to date</th><th class='r'>This period</th></tr></thead><tbody>";
    let lastT=null;
    const K=pots(()=>certCalc(c)); const rp=(i,f)=>k.lines?cellPair({IQD:K.IQD.rows[i][f],USD:K.USD.rows[i][f]}):"—";
    k.rows.forEach((r,ri)=>{ if(r.trade!==lastT){ lastT=r.trade; s+="<tr class='bill-h'><td colspan='6'>"+h(r.trade)+"</td></tr>"; }
      s+="<tr><td>"+h(r.desc)+" <span class='muted small'>"+h(r.unit)+"</span></td><td class='r num'>"+rp(ri,"amt")+"</td><td class='r num muted'>"+fmt(r.pp,1)+"%</td><td class='r'>"+(draft?"<input class='pct-in num' "+SIZEBOX+" min='0' max='100' step='5' value='"+h(r.pc)+"' data-chg='certPct' data-id='"+h(c.id)+"' data-key='"+h(r.key)+"' aria-label='%'>":"<span class='num'>"+fmt(r.pc,1)+"%</span>")+"</td><td class='r num'>"+rp(ri,"v")+"</td><td class='r num strong'>"+rp(ri,"period")+"</td></tr>"; });
    const row=(l,v,neg,sub)=>{ const pp=typeof v==="string"?pk(K,v):v; return "<div class='tg-row'><span>"+h(T(l))+"</span><span class='num muted'>"+(sub||"")+"</span><b class='num'>"+(neg?fmtNeg(pp):fmtPair(pp))+"</b></div>"; };
    const shift=certShift(c);
    s+="</tbody></table></div><div class='tender-grid cert-sum'>"+(!k.sums?"":
      row("Value of work done to date","work")+(k.mos?row("Materials on site","mos"):"")+(k.less?row(CERT_LESS,"less",true):"")+row("Gross value to date","gross")+
      row("Less retention","retention",true,fmt(k.ret*100,1)+"%")+(k.advRec?row("Less advance payment recovered","advRec",true,fmtPair(pk(K,"advance"))):"")+(k.penalties?row("Less delay penalties","penalties",true):""))+
      (c.status==="draft"&&!k.sums?"":row("Net value to date","netToDate")+row("Less previously certified","prevNet",true)+row("Amount due before tax","due")+(pZero(taxCut(K))?"":row("Less tax",taxCut(K),true,fmt(num(t.taxPct),1)+"%"))+(pZero(taxBack(K))?"":row("Tax given back",taxBack(K)))+
      "<div class='tg-row total'><span>"+h(T("Amount payable this certificate"))+"</span><span></span><b class='num'>"+fmtPair(pk(K,"payable"))+"</b></div>")+(shift?"<p class='hint con-shift'>"+h(T("{0} of this comes from the changed bill, not from new work.").replace("{0}",fmtPair(shift)))+"</p>":"")+(isDraft&&k.sums&&k.vt.om?"<p class='hint cert-left'>"+h(T("Still to certify: {0}").replace("{0}",fmtPair(k.left)))+"</p>":"")+"</div></div>";
  } else if(VS) s+="<div class='empty-card'><h3>No certificates yet</h3><p>Start the first one when work begins on site.</p></div>";
  // actual costs
  const rows=boqRows(items); const trades=aggregateByTrade(rows);
  const est={}; trades.forEach(t=>est[t.trade]=t.amt); const act={}; actuals.forEach(a=>act[a.trade]=(act[a.trade]||0)+dvx(a.amount,a.cur,a.fx)); const estP={}; trades.forEach(t=>estP[t.trade]=t.amtP); const actP={}; actuals.forEach(a=>actP[a.trade]=pAdd(actP[a.trade]||pZ(),pOf(a.amount,a.cur)));
  const all=[...new Set(Object.keys(est).concat(Object.keys(act)))];
  s+="<div class='card'><div class='card-h'><h3>Actual costs against estimate</h3>"+(canWrite?"<button class='btn small' data-act='addActual'>+ Record a purchase or payment</button>":"")+"</div>";
  if(all.length){
    s+="<div class='tbl-wrap'><table><thead><tr><th>Trade</th><th class='r'>Estimate (direct)</th><th class='r'>Actual to date</th><th class='r'>Remaining</th><th>Used</th></tr></thead><tbody>";
    all.forEach(t=>{ const e=est[t]||0, a=act[t]||0, pct=e>0?a/e*100:(a>0?999:0); const eP=estP[t]||pZ(), aP=actP[t]||pZ();
      s+="<tr><td>"+h(t)+"</td><td class='r num'>"+cellPair(eP)+"</td><td class='r num'>"+cellPair(aP)+"</td><td class='r num "+(e-a<0?"up":"")+"'>"+cellPair(pAdd(eP,pMul(aP,-1)))+"</td><td><span class='mini-bar "+(pct>100?"over":pct>85?"near":"")+"'><i style='width:"+Math.min(100,pct).toFixed(0)+"%'></i></span> <span class='num small'>"+(pct>=999?"—":fmt(pct,0)+"%")+"</span></td></tr>"; });
    const teP=Object.values(estP).reduce(pAdd,pZ()), taP=Object.values(actP).reduce(pAdd,pZ());
    s+="</tbody><tfoot><tr><td>Total</td><td class='r num'>"+cellPair(teP)+"</td><td class='r num'>"+cellPair(taP)+"</td><td class='r num'>"+cellPair(pAdd(teP,pMul(taP,-1)))+"</td><td></td></tr></tfoot></table></div><p class='hint'>"+h(T("The two currencies are kept apart. The “used” bar converts each payment at the exchange rate entered with it."))+"</p>";
  }
  if(actuals.length){
    s+="<h4 class='sub-h'>Recorded costs</h4><div class='tbl-wrap'><table><thead><tr><th>Date</th><th>Trade</th><th>Description</th><th>Supplier</th><th class='r'>Amount</th><th></th></tr></thead><tbody>";
    actuals.forEach(a=>{ s+="<tr><td class='num small'>"+h(dayTx(a.date))+"</td><td>"+h(a.trade)+"</td><td>"+h(a.desc)+"</td><td>"+h(a.supplier||"")+"</td><td class='r num'>"+nat(a.amount,a.cur)+fxNote(a)+"</td><td class='acts'>"+(canWrite?"<button class='icon-btn danger' title='Delete' data-act='delActual' data-id='"+h(a.id)+"'>×</button>":"")+"</td></tr>"; });
    s+="</tbody></table></div>";
  } else s+="<p class='hint'>Record what you actually spend per trade to see where the project is over or under budget.</p>";
  return s+"</div>";
}
async function exportCert(id){ if(P&&P.__cOld) await P.__cOld;
  if(!downloadsCap) return toast("Downloads aren't available in this view"); if(conBad()||payBad()) return toast(T(conBad()?CON_BAD:PAY_BAD)); if(!await xlsxLib()) return toast("The Excel library didn't load. Check your connection and reload."); const am=v=>k.lines?r2(v):"—";
  const c=certs.find(x=>x.id===id); const k=certCalc(c); const K=pots(()=>certCalc(c)); const L2=LANG==="ckb"?"ckb":"ar"; const bi=x=>x+" / "+trTo(x,L2,true);
  const aoa=xlsBrandRows(P.name).concat([[bi("Interim payment certificate No. {0}".replace("{0}",c.no)),"",bi("Date")+": "+dayTx(c.date)],[],[bi("Trade"),bi("Item"),bi("Unit"),bi("Contract amount")+" "+curOf("IQD"),bi("Contract amount")+" "+curOf("USD"),bi("Previous %"),bi("Complete to date %"),bi("Value to date")+" "+curOf("IQD"),bi("Value to date")+" "+curOf("USD"),bi("This period")+" "+curOf("IQD"),bi("This period")+" "+curOf("USD")]]);
  k.rows.forEach((r,i)=>{ const a=K.IQD.rows[i], b=K.USD.rows[i]; aoa.push([r.trade,r.desc,r.unit,am(a.amt),am(b.amt),r.pp,r.pc,am(a.v),am(b.v),am(a.period),am(b.period)]); });
  const row=(l,p)=>aoa.push(["",bi(l),"","","","","","","",r2(p.IQD),r2(p.USD)]), line=(l,f,sg)=>row(l,pMul(pk(K,f),sg||1));
  aoa.push([],["","","","","","","","","",curOf("IQD"),curOf("USD")]); if(k.sums){ line("Value of work done to date","work"); line("Materials on site","mos"); if(k.less) line(CERT_LESS,"less",-1); line("Gross value to date","gross"); line("Less retention","retention",-1); line("Less advance payment recovered","advRec",-1); line("Less delay penalties","penalties",-1); } line("Net value to date","netToDate"); line("Less previously certified","prevNet",-1); line("Amount due before tax","due"); if(pZero(taxBack(K))||!pZero(taxCut(K))) row("Less tax",pMul(taxCut(K),-1)); if(!pZero(taxBack(K))) row("Tax given back",taxBack(K)); line("Amount payable this certificate","payable");
  const pay=certSt().by[id]; if(pay){ const say=(s,...a)=>[s,trTo(s,L2,true)].map(x=>x.replace(/\{(\d)\}/g,(m,i)=>a[i])).join(" / "); aoa.push([],["",payWord(pay,say)+(pay.st==="paid"&&pay.at?" · "+fmtDate(pay.at):"")],...payLines(pay,say).map(x=>["",x])); }
  if(!k.lines) aoa.push([],[bi(CERT_OLD)]);
  aoa.push([],["Prepared with B.A.B.Y Engineering. Confidential — not for redistribution."]);
  const wb=XLSX.utils.book_new(); const ws=XLSX.utils.aoa_to_sheet(aoa); ws["!cols"]=[{wch:22},{wch:56},{wch:7},{wch:16},{wch:12},{wch:11},{wch:11},{wch:16},{wch:12},{wch:16},{wch:12}]; XLSX.utils.book_append_sheet(wb,ws,"IPC "+c.no);
  try{ await downloadsCap.save({filename:"B.A.B.Y Engineering - "+P.name.replace(/[\\/:*?"<>|]/g,"_")+" - IPC "+c.no+".xlsx",data:new Blob([XLSX.write(latinBook(wb),{bookType:"xlsx",type:"array"})],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})}); toast("Excel file ready"); }catch(e){ dlFail(e); }
}

//@}
//@{full
/* ============================================================
   7. SCHEDULE, WORK STATUS, CASH FLOW
   ============================================================ */
//@}
const DAY=864e5;
//@{full
const iso=d=>new Date(d).toISOString().slice(0,10);
// the order on the site, for the time plan only (the bill keeps PHASE_ORDER): structure, walls, pipes and cables, plaster, waterproofing, screed, tiles, ceilings, paint, doors and windows, fittings.
// Only a project made with 3.2.3 or later carries the mark buildOrder: the days of the older ones stay as they are
const BUILD_ORDER={"Masonry (this room's walls)":3,"Plaster & Render":6,"Drywall Linings":6,"Floor Waterproofing & Insulation":7,"Wall Waterproofing & Insulation":7,"Screeds & Coatings":8,"Ceiling-Mounted Services":13,"Paints & Coatings":11,site:1,structure:2,masonry:3,roof:4,mep:5,services:5,floor:9,wall:9,ceiling:10,openings:12,facade:12,joinery:13,external:14,prelims:15};
const buildRank=(trade,surface)=>P.buildOrder?BUILD_ORDER[trade]||BUILD_ORDER[surface]||16:PHASE_ORDER.indexOf(surface);
function schedTrades(){
  const trades=aggregateByTrade(boqRows(items)); if(P.buildOrder) trades.sort((a,b)=>buildRank(a.trade,a.surface)-buildRank(b.trade,b.surface)); const f=tenderOf(trades.reduce((a,t)=>a+t.amt,0)).factor;
  const start=Date.parse(P.startDate||today_()); const sch=P.sched||{}, copies={}; items.forEach(li=>{ const c=li.category||"Other"; copies[c]=(copies[c]||0)+liMult(li); });
  // last issued/draft certificate gives a progress suggestion per trade
  let lastPct=null, conT=null; if(certs.length){ const c=certs[certs.length-1]; const k=certCalc(c); lastPct={}; const tot={}; k.rows.filter(r=>!r.vo).forEach(r=>{ tot[r.trade]=(tot[r.trade]||0)+r.amt; lastPct[r.trade]=(lastPct[r.trade]||0)+r.v; }); Object.keys(tot).forEach(t=>lastPct[t]=tot[t]>0?lastPct[t]/tot[t]*100:0); if(conOn()&&k.rows.length) conT=tot; }
  let cursor=start, real=!!P.startDate;   // real: the day comes from the project or from this trade or one before it, and does not move with today
  const out=trades.map(t=>{ const x=sch[t.trade]||{}; const weeks=Math.max(1,num(x.weeks,2)); const s0=x.start?Date.parse(x.start):cursor; if(x.start) real=true; const end=s0+weeks*7*DAY; cursor=s0+Math.ceil(weeks/2)*7*DAY;
    const pct = x.pct!=null&&x.pct!=="" ? Math.min(100,Math.max(0,num(x.pct))) : (lastPct&&lastPct[t.trade]!=null?lastPct[t.trade]:0);
    const now=Date.now(); const planned = !real||now<=s0?0: now>=end?100: (now-s0)/(end-s0)*100;
    const status = pct>=100?"done": pct>0||real&&now>=s0 ? (isLate(pct,planned)?"late":"progress") : "notstarted";
    return {real,trade:t.trade,amt:t.amt*f,n:copies[t.trade]||0,start:s0,end,weeks,pct,planned,status,fromCert:x.pct==null&&lastPct!=null,w:conT?(conT[t.trade]!=null?conT[t.trade]:pct>0?t.amt*f:0):null}; });
  // a trade that is only in the contract (its work was swapped in the bill) stays while it has certified work; it has nothing left to plan
  if(conT) Object.keys(conT).filter(t=>lastPct[t]>0&&!trades.some(x=>x.trade===t)).forEach(t=>{ const x=sch[t]||{}, weeks=Math.max(1,num(x.weeks,2)), s0=x.start?Date.parse(x.start):start, pct=lastPct[t];
    out.push({trade:t,amt:0,start:s0,end:s0+weeks*7*DAY,weeks,pct,planned:pct,status:pct>=100?"done":"progress",fromCert:true,w:conT[t],only:true}); });
  return out;
}
// progress weighted by value; while nothing is priced yet every copy of an item counts the same, as in progShare. What is done is measured against the contract (w) once it is stored
function workStatus(st){ const tot=st.reduce((a,x)=>a+x.amt,0); const w=x=>tot>0?x.amt:x.n||1; const W=st.reduce((a,x)=>a+w(x),0)||1; const d=x=>x.w==null?w(x):x.w, D=st.reduce((a,x)=>a+d(x),0);
  return {done:D>0?st.reduce((a,x)=>a+d(x)*x.pct,0)/D:0, plan:st.reduce((a,x)=>a+w(x)*x.planned,0)/W}; }
async function setSched(trade,key,val){ await touch(null,{sched:{[trade]:{[key]:val}}}); if(key==="pct") logAct("Updated work status",trade+" → "+val+"%"); render(); }
// the last day of the tasks (0 = none), and one line for the page that shows the other date: the trades and the tasks are two plans until the new design
const tasksEnd=()=>tasks.reduce((a,t)=>Math.max(a,Date.parse(t.end)||0),0);
const otherEnd=(text,here,there)=>here&&there&&fmtDate(here)!==fmtDate(there)?"<p class='hint fin-two'>"+h(T(text).replace("{0}",()=>fmtDate(there)))+"</p>":"";
// while the site counts the progress a typed percent would not count: the boxes are closed and say why
const progSite=()=>siteProgOn()?"<p class='hint prog-site'>"+h(T("Counted from the site reports"))+". "+h(T("A new site report changes the percent."))+"</p>":"", pctShut=()=>siteProgOn()?" disabled title='"+h(T("Counted from the site reports"))+"'":canWrite?"":" disabled";
// 0 while no start date is stored: the days would only be counted from today
const schedEnd=L=>{ const st=L||schedTrades(); return st.length&&st[0].real?st.reduce((a,x)=>Math.max(a,x.end),0):0; };
function renderSchedule(){
  if(!P.__sloaded){ P.__sloaded=true; Promise.all([loadSite(),loadVariations()]).then(()=>render()); }
  const st=schedTrades(); if(!st.length) return "<div class='empty-card'><h3>Nothing to schedule yet</h3><p>Add materials first. Each trade in the bill becomes a line in the programme.</p></div>";
  const tot=st.reduce((a,x)=>a+x.amt,0); const ws=workStatus(st); const done=ws.done, plan=ws.plan;
  const fin=schedEnd(), n=st.filter(x=>x.status==="late").length, ST=schedState(done,plan,n);
  let s="<div class='toolbar'><div class='grow'><h2 class='sec-h'>Schedule & work status</h2><p class='hint'>Set when each trade starts and how long it takes, and record how much is done. Progress is weighted by value.</p></div><label class='fld w-sm'><span>Project start</span><input type='date' value='"+h(P.startDate||"")+"' data-chg='projStart'"+(canWrite?"":" disabled")+"></label></div>";
  s+="<div class='status-hero'><div class='ring' style='--p:"+done.toFixed(1)+"'><b class='num'>"+fmt(done,0)+"%</b><span>"+h(T("done"))+"</span></div><div class='sh-txt'><b>"+h(T("Project work status"))+"</b>"+(!fin?"<p><span class='chip warn'>"+h(T("Set the start date"))+"</span></p><p class='muted small'>"+h(T("Without it there is no finish date. The plan below is only drawn from today."))+"</p>":"<p>"+h(T("Planned by today"))+": <span class='num'>"+fmt(plan,0)+"%</span> · <span class='chip "+ST.cls+"'>"+h(T(ST.t).replace("{0}",n))+"</span></p>"+
    "<p class='muted small'>"+h(T("Finish"))+": "+h(fmtDate(fin))+"</p>"+otherEnd("The tasks under Site control end on {0}.",fin,tasksEnd()))+"</div></div>";
  // gantt
  const t0=Math.min(...st.map(x=>x.start)), t1=Math.max(...st.map(x=>x.end)); const span=Math.max(DAY,t1-t0); const pos=t=>((t-t0)/span*100);
  const months=[]; { const d=new Date(t0); d.setDate(1); while(d.getTime()<=t1){ months.push(d.getTime()); d.setMonth(d.getMonth()+1); } }
  s+=progSite()+"<div class='card'><div class='gantt'><div class='g-head'><div class='g-l'></div>"+gMonths(months,pos)+"</div>";
  const now=Date.now();
  st.forEach(x=>{ const stc={done:"ok",progress:"",late:"bad",notstarted:"muted"}[x.status];
    s+="<div class='g-row'><div class='g-l'><b>"+h(x.trade)+" <span class='chip "+stc+"'>"+h(T({done:"Done",progress:"In progress",late:"Late",notstarted:"Not started"}[x.status]))+"</span></b><div class='g-ctl'>"+
      "<input type='date' value='"+h(iso(x.start))+"' data-chg='sched' data-k='start' data-t='"+h(x.trade)+"' aria-label='Start'"+(canWrite?"":" disabled")+">"+
      "<span class='g-u'><input "+NUMBOX+" min='1' step='1' value='"+h(x.weeks)+"' data-chg='sched' data-k='weeks' data-t='"+h(x.trade)+"' aria-label='Weeks'"+(canWrite?"":" disabled")+"><span class='muted small'>"+h(T("wk"))+"</span></span>"+
      "<span class='g-u'><input "+SIZEBOX+" min='0' max='100' step='5' value='"+h(Math.round(x.pct))+"' data-chg='sched' data-k='pct' data-t='"+h(x.trade)+"' aria-label='%'"+pctShut()+"><span class='muted small'>%</span></span>"+
      (x.fromCert?"<span class='muted small' title='From the latest payment certificate'>IPC</span>":"")+
      "</div></div><div class='g-r'><div class='g-bar' style='inset-inline-start:"+pos(x.start).toFixed(2)+"%;width:"+Math.max(0.8,(x.end-x.start)/span*100).toFixed(2)+"%' data-tip='"+h(x.trade+" · "+datePair(fmtDate(x.start),fmtDate(x.end))+" · "+fmt(x.pct,0)+"% · "+money(x.amt))+"'><i style='width:"+x.pct.toFixed(1)+"%'></i></div>"+(now>=t0&&now<=t1?"<div class='g-today' style='inset-inline-start:"+pos(now).toFixed(2)+"%'></div>":"")+"</div></div>"; });
  s+="</div></div>";
  // cash flow
  const mm=new Map(); st.forEach(x=>{ const days=Math.max(1,Math.round((x.end-x.start)/DAY)); const perDay=x.amt/days; for(let d=0;d<days;d++){ const dt=new Date(x.start+d*DAY); const k=dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0"); mm.set(k,(mm.get(k)||0)+perDay); } });
  const keys=[...mm.keys()].sort(); let cum=0; const planned=keys.map(k=>{ cum+=mm.get(k); return {k,m:mm.get(k),c:cum}; });
  const issued=certs.filter(c=>c.status==="issued"&&c.date).map(c=>({k:c.date.slice(0,7),c:num(c.toDate)})).sort((a,b)=>a.k.localeCompare(b.k));
  s+="<div class='card'><div class='card-h'><h3>Cash flow</h3><span class='muted small'>"+h(T("Spread of the tender price over each trade's duration."))+" "+h(T("To draw one chart, dollars are added at today's rate"))+" (1 "+curOf("USD")+" = "+fxFmt(fxRate())+" "+curOf("IQD")+").</span></div><div class='charts2'>"+barChart(planned.map(p=>({label:monthAx(p.k),v:p.m,tip:monthLbl(p.k)+" · "+money(p.m)})),T("Monthly spend (planned)"))+sCurve(planned,issued,tot)+"</div></div>";
  return s;
}
//@}
// under a chart there is room for "12/26" only where the month names are long words
function monthAx(k){ const [y,m]=k.split("-"); return LANG==="ar"?+m+"/"+y.slice(2):monthLbl(k); }
function monthLbl(k){ const [y,m]=k.split("-"); return dFmt(new Date(+y,+m-1,1),{month:"short",year:"2-digit"}); }
function niceMax(v){ if(v<=0) return 1; const p=Math.pow(10,Math.floor(Math.log10(v))); const n=v/p; return (n<=1?1:n<=2?2:n<=5?5:10)*p; }
// the lines of a chart that counts whole things: a step of 1, 2, 5, 10 ..., at most five of them
function intTicks(top){ let s=1; for(let i=0;s*5<top;i++) s=[1,2,5][(i+1)%3]*Math.pow(10,Math.floor((i+1)/3)); const n=Math.max(1,Math.ceil(top/s)); return Array.from({length:n+1},(_,i)=>i*s); }
function shortN(v){ const a=Math.abs(v); return a>=1e9?fmt(v/1e9,1)+"B":a>=1e6?fmt(v/1e6,1)+"M":a>=1e3?fmt(v/1e3,0)+"k":fmt(v,0); }
function barChart(data,title,opts){
  opts=opts||{}; const W=560,H=220,pl=46,pr=10,pt=26,pb=34; if(!data.length) return "";
  const top=Math.max(...data.map(d=>d.v)), ticks=opts.int?intTicks(top):[0,1,2,3,4].map(i=>niceMax(top)*i/4), max=ticks[ticks.length-1]; const bw=(W-pl-pr)/data.length; const y=v=>pt+(H-pt-pb)*(1-v/max);
  let g=""; ticks.forEach(v=>{ g+="<line x1='"+pl+"' x2='"+(W-pr)+"' y1='"+y(v)+"' y2='"+y(v)+"' class='grid'/><text x='"+(pl-6)+"' y='"+(y(v)+4)+"' class='ax' text-anchor='end'>"+h(shortN(v))+"</text>"; });
  const step=Math.ceil(data.length/10);
  const bars=data.map((d,i)=>{ const x=pl+i*bw+Math.min(4,bw*0.15), w=Math.max(2,bw-2*Math.min(4,bw*0.15)), yy=y(d.v), hh=H-pb-yy; const r=Math.min(4,w/2,hh);
      return "<g><rect class='hit' x='"+(pl+i*bw)+"' y='"+pt+"' width='"+bw+"' height='"+(H-pt-pb)+"' data-tip='"+h(d.tip)+"'/><path class='bar' d='M"+x+","+(H-pb)+" V"+(yy+r)+" Q"+x+","+yy+" "+(x+r)+","+yy+" H"+(x+w-r)+" Q"+(x+w)+","+yy+" "+(x+w)+","+(yy+r)+" V"+(H-pb)+" Z' pointer-events='none'/>"+(i%step===0?"<text x='"+(x+w/2)+"' y='"+(H-pb+16)+"' class='ax' text-anchor='middle'>"+h(d.label)+"</text>":"")+"</g>"; }).join("");
  return "<figure class='chart'><figcaption>"+h(title)+"</figcaption><svg viewBox='0 0 "+W+" "+H+"' role='img' aria-label='"+h(title)+"'>"+g+bars+"<line x1='"+pl+"' x2='"+(W-pr)+"' y1='"+(H-pb)+"' y2='"+(H-pb)+"' class='base'/></svg></figure>";
}
function hBarChart(data,title){
  if(!data.length) return ""; const W=560,rowH=24,pl=200,pr=70,H=data.length*rowH+20; const max=niceMax(Math.max(...data.map(d=>d.v)));
  const rows=data.map((d,i)=>{ const y=10+i*rowH, w=(W-pl-pr)*d.v/max; return "<g><rect class='hit' x='0' y='"+y+"' width='"+W+"' height='"+rowH+"' data-tip='"+h(d.tip)+"'/><text x='"+(pl-8)+"' y='"+(y+16)+"' class='ax lbl' text-anchor='end'>"+h(d.label.length>30?d.label.slice(0,29)+"…":d.label)+"</text><rect class='bar' x='"+pl+"' y='"+(y+5)+"' width='"+Math.max(2,w)+"' height='"+(rowH-10)+"' rx='3' pointer-events='none'/><text x='"+(pl+w+6)+"' y='"+(y+16)+"' class='ax'>"+h(d.vl||shortN(d.v))+"</text></g>"; }).join("");
  return "<figure class='chart'><figcaption>"+h(title)+"</figcaption><svg viewBox='0 0 "+W+" "+H+"' role='img' aria-label='"+h(title)+"'>"+rows+"</svg></figure>";
}
//@{full
function sCurve(planned,issued,tot){
  if(!planned.length) return ""; const W=560,H=220,pl=46,pr=90,pt=26,pb=34; const keys=planned.map(p=>p.k); const allK=[...new Set(keys.concat(issued.map(i=>i.k)))].sort();
  const max=niceMax(Math.max(tot,...issued.map(i=>i.c))); const x=k=>pl+(W-pl-pr)*(allK.length<=1?0.5:allK.indexOf(k)/(allK.length-1)); const y=v=>pt+(H-pt-pb)*(1-v/max);
  let g=""; for(let i=0;i<=4;i++){ const v=max*i/4; g+="<line x1='"+pl+"' x2='"+(W-pr)+"' y1='"+y(v)+"' y2='"+y(v)+"' class='grid'/><text x='"+(pl-6)+"' y='"+(y(v)+4)+"' class='ax' text-anchor='end'>"+h(shortN(v))+"</text>"; }
  const step=Math.ceil(allK.length/8); allK.forEach((k,i)=>{ if(i%step===0) g+="<text x='"+x(k)+"' y='"+(H-pb+16)+"' class='ax' text-anchor='middle'>"+h(monthAx(k))+"</text>"; });
  const path=(pts,cls)=>"<polyline class='"+cls+"' points='"+pts.map(p=>x(p.k)+","+y(p.c)).join(" ")+"'/>";
  let s=path(planned,"l1")+planned.map(p=>"<circle class='hit' cx='"+x(p.k)+"' cy='"+y(p.c)+"' r='10' data-tip='"+h(T("Planned")+" · "+monthLbl(p.k)+" · "+money(p.c))+"'/>").join("");
  const lp=planned[planned.length-1]; s+="<text x='"+(x(lp.k)+6)+"' y='"+(y(lp.c)+4)+"' class='ax dl'>"+h(T("Planned"))+"</text>";
  if(issued.length){ s+=path(issued,"l2")+issued.map(p=>"<circle class='pt2' cx='"+x(p.k)+"' cy='"+y(p.c)+"' r='4'/><circle class='hit' cx='"+x(p.k)+"' cy='"+y(p.c)+"' r='10' data-tip='"+h(T("Certified")+" · "+monthLbl(p.k)+" · "+money(p.c))+"'/>").join(""); const li=issued[issued.length-1]; s+="<text x='"+(x(li.k)+8)+"' y='"+Math.min(y(li.c)+14,H-pb-5)+"' class='ax dl'>"+h(T("Certified"))+"</text>"; }
  return "<figure class='chart'><figcaption>"+h(T("Cumulative: planned against certified"))+"</figcaption><div class='legend'><i class='lg-c1'></i>"+h(T("Planned"))+" <i class='lg-c2'></i>"+h(T("Certified"))+"</div><svg viewBox='0 0 "+W+" "+H+"' role='img' aria-label='S-curve'>"+g+s+"<line x1='"+pl+"' x2='"+(W-pr)+"' y1='"+(H-pb)+"' y2='"+(H-pb)+"' class='base'/></svg></figure>";
}

/* ============================================================
   8. SITE DIARY & PHOTOS
   ============================================================ */
let diary=[];
async function loadDiary(){ const on=here(); let L=[]; try{ L=(await takeAll("diary")).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.createdAt-a.createdAt)); }catch(e){} if(on()) diary=L; }
//@}
async function compressImage(file){
  const url=URL.createObjectURL(file); const img=await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=url; });
  const sc=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)); const c=document.createElement("canvas"); c.width=Math.round(img.naturalWidth*sc); c.height=Math.round(img.naturalHeight*sc);
  c.getContext("2d").drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url);
  return await new Promise(r=>c.toBlob(r,"image/jpeg",0.82));
}
// photos that could not be sent are named in the last message of the form too: photoSaid(message, what uploadPhotos gave back)
const phLost=new WeakMap(), lostPh=(out,n,of)=>{ if(n) phLost.set(out,[n,of]); return out; };
//@{full
const photoMiss=up=>{ const l=up&&phLost.get(up); return l?T("{0} of {1} photos could not be sent.").replace("{0}",l[0]).replace("{1}",l[1]):""; };
function photoSaid(msg,up){ const t=photoMiss(up); toast(t?T(msg).replace(/([^.!?])$/,"$1.")+" "+t:msg,t?7000:0); }
//@}
async function uploadPhotos(files){
  if(!assetsCap) { toast(T("Photo upload isn't available for your access level.")); return lostPh([],files.length,files.length); }
  const out=[], ok=filesOk(files); for(const f of ok){ try{ const b=await compressImage(f); const a=await assetsCap.upload(b); out.push({id:a.id,url:a.url}); }catch(e){ console.error(e); toast(T("A photo couldn't be uploaded.")); } } return lostPh(out,files.length-out.length,files.length);
}
//@{full
function diaryModal(entry, presetFiles){
  const e=entry||{date:today_(),weather:"",workers:"",work:"",issues:"",photos:[]};
  const m=modalShell(entry?"Edit daily report":"New daily report",
    "<div class='row-fields'><label class='fld w-sm'><span>Date</span><input type='date' id='dDate' value='"+h(e.date)+"'></label><label class='fld w-sm'><span>Weather</span><select id='dW'>"+["","Sunny","Hot","Cloudy","Rain","Dust storm","Cold"].map(w=>"<option value='"+w+"'"+(w===e.weather?" selected":"")+">"+h(w?T(w):"—")+"</option>").join("")+"</select></label><label class='fld w-sm'><span>Workers on site</span><input "+NUMBOX+" id='dN' min='0' value='"+h(e.workers)+"'></label></div>"+
    "<label class='fld'><span>Work done today</span><textarea id='dWork' rows='3'>"+h(e.work)+"</textarea></label><label class='fld'><span>Issues, delays, instructions</span><textarea id='dIss' rows='2'>"+h(e.issues)+"</textarea></label>"+
    "<label class='btn ghost'>"+h(T("Add photos"))+"<input type='file' id='dPh' accept='image/*' multiple hidden></label><div class='ph-grid' id='dPrev'></div>",{ok:"Save report",wide:true});
  const $=q=>m.box.querySelector(q); let photos=(e.photos||[]).slice(); let pending=presetFiles?[...presetFiles]:[];
  const prev=()=>{ $("#dPrev").innerHTML=photos.map((p,i)=>"<div class='ph'><img src='"+h(mrSafeUrl(p.url))+"' alt=''><button type='button' data-rmph='"+i+"' aria-label='Remove'>×</button></div>").join("")+pending.map(f=>"<div class='ph pend'><span>"+h(f.name.slice(0,14))+"</span></div>").join("");
    $("#dPrev").querySelectorAll("[data-rmph]").forEach(b=>b.onclick=()=>{ photos.splice(+b.dataset.rmph,1); prev(); }); };
  $("#dPh").addEventListener("change",ev=>{ pending=pending.concat([...ev.target.files]); prev(); });
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close); prev();
  m.box.querySelector("[data-ok]").onclick=()=>{ const data={date:$("#dDate").value,weather:$("#dW").value,workers:num($("#dN").value),work:$("#dWork").value.trim(),issues:$("#dIss").value.trim()}; m.close();
    guard(async()=>{ let up, u=null; if(entry){ u=await editRec(pdoc("diary",entry.id),entry,Object.assign({photos},data)); if(!u) return; photos=(u.photos||entry.photos||[]).slice(); } if(pending.length){ toast(T("Uploading photos…")); up=await uploadPhotos(pending); photos=photos.concat(up); } data.photos=photos;
      if(entry){ if(up) u.photos=photos; if(Object.keys(u).length) await pdoc("diary",entry.id).update(u); Object.assign(entry,u); }
      else { data.by=profile?profile.username:""; data.createdAt=Date.now(); const r=await pcol("diary").add(data); diary.unshift(Object.assign({id:r.id},data)); logAct("Daily report",data.date+(photos.length?" · "+photos.length+" "+T("photos"):"")); }
      render(); photoSaid("Report saved",up); }); };
}
//@}
function viewPhoto(url){ const m=modalShell("Photo","<img class='ph-big' src='"+h(mrSafeUrl(url))+"' alt=''>",{ok:"Close",cancel:false,wide:true}); m.box.querySelector("[data-ok]").onclick=m.close; m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close); }
//@{full
function renderDiary(){
  if(!P.__dloaded){ P.__dloaded=true; loadDiary().then(()=>render()); }
  let s="<div class='toolbar'><div class='grow'><h2 class='sec-h'>Site diary</h2><p class='hint'>Daily reports with photos: evidence for payments, delays and disputes.</p></div>"+(canWrite?"<button class='btn' data-act='newDiary'>+ Daily report</button>":"")+"</div>";
  if(P.siteKey&&siteReports.length) s+="<div class='card ph-rep diary-site'><span>"+h(T("Daily reports from the site"))+": <b class='num'>"+siteReports.length+"</b></span> <button class='btn small ghost' data-act='siteReps'>"+h(T("Open the reports"))+"</button></div>";
  if(!diary.length) return s+"<div class='empty-card'><h3>No reports yet</h3><p>Write today's report: weather, workers, work done, problems and photos.</p></div>";
  s+="<div class='diary'>"+diary.map(d=>"<article class='card d-entry'><div class='card-h'><h3 class='num'>"+h(dayTx(d.date))+"</h3><div class='btn-row'><span class='muted small'>"+(d.weather?h(T(d.weather))+" · ":"")+(num(d.workers)?num(d.workers)+" "+h(T("workers"))+" · ":"")+"@"+h(d.by||"")+"</span>"+(canWrite?"<button class='icon-btn' data-act='editDiary' data-id='"+h(d.id)+"' aria-label='Edit'>✎</button><button class='icon-btn danger' data-act='delDiary' data-id='"+h(d.id)+"' aria-label='Delete'>×</button>":"")+"</div></div>"+
    (d.work?"<p class='notr d-txt'>"+h(d.work)+"</p>":"")+(d.issues?"<p class='notr d-iss'>⚠ "+h(d.issues)+"</p>":"")+
    ((d.photos||[]).length?"<div class='ph-grid'>"+d.photos.map(p=>"<button class='ph' data-act='photo' data-url='"+h(p.url)+"'><img src='"+h(mrSafeUrl(p.url))+"' alt='' loading='lazy'></button>").join("")+"</div>":"")+"</article>").join("")+"</div>";
  return s;
}

/* ============================================================
   9. DELIVERIES AGAINST THE PURCHASE LIST
   ============================================================ */
let deliveries=[];
async function loadDeliveries(){ const on=here(); let L=[]; try{ L=(await takeAll("deliveries")).sort((a,b)=>(b.date||"").localeCompare(a.date||"")); }catch(e){} if(on()) deliveries=L; }
async function addDelivery(){
  const list=()=>purchaseList(items).filter(e=>concOpen(e.mat)==null).map(e=>({value:e.mat+"|"+e.unit,label:T(e.mat)+" ("+T(e.unit)+")"})), pl=list(); if(!pl.length&&!concNote()) return toast("Add materials first");
  const f=await openModal({title:"Record a delivery", ok:"Save", fields:[
    {name:"mat",label:"Material",type:"select",value:pl[0]?pl[0].value:"",options:pl},
    {name:"qty",label:"Quantity delivered",type:"number",step:"0.01"},{name:"date",label:"Date",type:"date",value:today_()},
    {name:"supplier",label:"Supplier (optional)"},{name:"note",label:"Delivery note / invoice no. (optional)"}],check:v=>badBox(["qty",okAmount(v.qty)]),after:b=>concInForm(b,b.querySelector("select"),()=>optHtml(list()))});
  if(!f||!num(f.qty)||!f.mat) return;
  const [mat,unit]=f.mat.split("|"); const d={mat,unit,qty:num(f.qty),date:f.date,supplier:f.supplier,note:f.note,by:profile?profile.username:"",createdAt:Date.now()};
  const r=await pcol("deliveries").add(d); deliveries.unshift(Object.assign({id:r.id},d)); logAct("Delivery received",fmt(d.qty,2)+" "+unit+" "+trTo(mat,"en")); render(); toast("Saved");
}
//@}
function renderPurchase(){
//@{full
  if(!sharedMode && !P.__delloaded){ P.__delloaded=true; loadDeliveries().then(()=>render()); }
//@}
//@{full
  const pl=purchaseList(scopedItems()); const rec={}; deliveries.forEach(d=>{ const k=d.mat+"|"+d.unit; rec[k]=(rec[k]||0)+num(d.qty); });
//@}
//@{boq
  const pl=purchaseList(scopedItems());
//@}
//@{full
  let s="<div class='toolbar'><label class='fld'><span>Scope</span><select data-chg='boqScope'>"+scopeOptions(boqScope)+"</select></label><div class='grow'></div>"+(canWrite&&pl.length?"<button class='btn ghost' data-act='addDelivery'>+ Record a delivery</button>":"")+(rfqOk()&&pl.length?"<button class='btn ghost' data-act='rfq'>Request quotation"+(rfqSel.size?" ("+rfqSel.size+")":"")+"</button>":"")+exportBtn()+"</div>";
//@}
//@{boq
  let s="<div class='toolbar'><label class='fld'><span>Scope</span><select data-chg='boqScope'>"+scopeOptions(boqScope)+"</select></label><div class='grow'></div>"+(rfqOk()&&pl.length?"<button class='btn ghost' data-act='rfq'>Request quotation"+(rfqSel.size?" ("+rfqSel.size+")":"")+"</button>":"")+exportBtn()+"</div>";
//@}
  s+="<p class='hint'>What to order: bags of cement, tiles, boards, litres of paint and so on, worked out from the total quantity including each item's wastage, using the consumption rates in the Rate library. Counts are rounded up.</p>"+concCard();
  if(!pl.length) return s+"<div class='empty-card'><h3>No materials to order yet</h3><p>Items such as tiles, plaster, paint, blockwork, gypsum ceilings and concrete produce an order list automatically.</p></div>";
//@{full
  const any=deliveries.length>0;
//@}
//@{full
  s+="<div class='card'><div class='tbl-wrap'><table><thead><tr>"+(rfqOk()?"<th></th>":"")+"<th>Material</th><th class='r'>Quantity</th><th>Unit</th>"+(any?"<th class='r'>Received</th><th class='r'>Still needed</th><th>Delivery</th>":"")+"<th>Used for</th></tr></thead><tbody>";
//@}
//@{boq
  s+="<div class='card'><div class='tbl-wrap'><table><thead><tr>"+(rfqOk()?"<th></th>":"")+"<th>Material</th><th class='r'>Quantity</th><th>Unit</th>"+"<th>Used for</th></tr></thead><tbody>";
//@}
//@{full
  pl.forEach(e=>{ const k=e.mat+"|"+e.unit; const need=UNIT_INT[e.unit]?Math.ceil(e.qty-1e-9):e.qty; const got=rec[k]||0; const pct=need>0?got/need*100:0;
//@}
//@{boq
  pl.forEach(e=>{ const k=e.mat+"|"+e.unit;
//@}
    s+="<tr>"+(rfqOk()?concOpen(e.mat)!=null?"<td></td>":"<td><input type='checkbox' data-chg='rfqPick' data-k='"+h(k)+"'"+(rfqSel.has(k)?" checked":"")+" aria-label='Select'></td>":"")+"<td><b>"+h(T(e.mat))+"</b></td><td class='r num strong'>"+qtyOut(e.qty,e.unit)+"</td><td>"+h(e.unit)+"</td>"+
//@{full
      (any&&concOpen(e.mat)!=null?"<td colspan='3'>"+concAsk()+"</td>":any?"<td class='r num'>"+(got?qtyOut(got,e.unit):"—")+"</td><td class='r num "+(need-got<=0?"down":"")+"'>"+(need-got>0?qtyOut(need-got,e.unit):"✓")+"</td><td><span class='mini-bar "+(pct>=100?"":pct>0?"near":"")+"'><i style='width:"+Math.min(100,pct).toFixed(0)+"%'></i></span></td>":"")+
//@}
      "<td class='muted small'>"+h([...e.uses].slice(0,3).map(x=>T(x)).join(", "))+(e.uses.size>3?" +"+(e.uses.size-3):"")+"</td></tr>"; });
  s+="</tbody></table></div></div>";
//@{full
  if(any){ s+="<div class='card'><div class='card-h'><h3>Deliveries</h3></div><div class='tbl-wrap'><table><thead><tr><th>Date</th><th>Material</th><th class='r'>Quantity</th><th>Supplier</th><th>Note</th><th>By</th><th></th></tr></thead><tbody>"+
    deliveries.map(d=>"<tr><td class='num small'>"+h(dayTx(d.date))+"</td><td>"+h(T(d.mat))+"</td><td class='r num'>"+qtyOut(d.qty,d.unit)+" "+h(T(d.unit))+"</td><td>"+h(d.supplier||"")+"</td><td class='small'>"+h(d.note||"")+"</td><td class='small'>@"+h(d.by||"")+"</td><td class='acts'>"+(canWrite?"<button class='icon-btn danger' data-act='delDelivery' data-id='"+h(d.id)+"' aria-label='Delete'>×</button>":"")+"</td></tr>").join("")+"</tbody></table></div></div>"; }
//@}
  return s;
}

/* ============================================================
   11. ACCOUNT CONTROL  13. STATISTICS  (admin)
   ============================================================ */
let admMap={}, adminLog=[], matStats=null, allProjects=[], recsN=0; const RECS_MAX=25000;   // all accounts together (the storage of the page)
async function openAdmin(){
  if(!isOwnerUser) return;
  view="admin"; viewUid=null; adminSel=null;
  document.getElementById("main").innerHTML="<div class='loading'><div class='spinner'></div> "+h(T("Loading accounts…"))+"</div>";
  // who is suspended is read with the accounts: without an answer the page does not open, it would show everybody as free
  let s, a; try{ [s,a]=await Promise.all([db.collection("u").get(),db.collection("adm").get().catch(e=>{ if(readErr(e)) throw e; return {docs:[]}; })]); if(s.queueOnly||a.queueOnly) throw noAnswer(); }catch(e){ view="dashboard"; P=null; render(); throw e; }
  adminUsers=s.docs.map(d=>Object.assign({id:d.id},d.data())).filter(u=>u.username).sort((a,b)=>(b.lastSeenAt||0)-(a.lastSeenAt||0));
  allProjects=[]; adminLog=[];
  await Promise.all(adminUsers.map(async u=>{
    try{ const q=await db.collection("u/"+u.id+"/p").get(); const all=q.docs.map(d=>Object.assign({id:d.id,owner:u.id},d.data())); const ps=all.filter(p=>p.kind==="project"); /* team projects live once in the shared team space: count each for the person who owns the team */ await Promise.all(all.filter(p=>p.kind==="teamref").map(async p=>{ try{ const m=await db.doc(rootOf(p)).get(); if(m.exists){ const d=m.data(); if(d.teamOwner===u.id) ps.push(Object.assign({},p,d,{id:p.id,kind:"teamref",key:p.key,owner:u.id})); } }catch(e){} })); u.pc=ps.length; u.value=ps.reduce((a,p)=>a+approxIQD(p.grandTotal,p),0); allProjects=allProjects.concat(ps); }catch(e){ u.pc=0; u.value=0; }
    try{ const l=await db.collection("u/"+u.id+"/log").get(); adminLog=adminLog.concat(l.docs.flatMap(d=>logRows(d.data())).sort((a,b)=>b.at-a.at).slice(0,25)); }catch(e){}
  }));
  admMap={}; a.docs.forEach(d=>admMap[d.id]=d.data());
  adminLog.sort((a,b)=>b.at-a.at);
  render();
}
function weekBuckets(ts,n){ const now=Date.now(); const out=[]; for(let i=n-1;i>=0;i--){ const end=now-i*7*DAY, start=end-7*DAY; out.push({label:dFmt(start,{month:"short",day:"numeric"}),v:ts.filter(t=>t>start&&t<=end).length}); } return out; }
function renderAdmin(){
  const now=Date.now(); const active=adminUsers.filter(u=>now-(u.lastSeenAt||0)<7*864e5).length;
  let s="<section class='intro'><h1>Admin</h1><p>Every B.A.B.Y Engineering account and project. You can open any project read-only.</p></section>";
  s+="<div class='sum-strip'><div><span>Accounts</span><b class='num'>"+adminUsers.length+"</b></div><div><span>Active this week</span><b class='num'>"+active+"</b></div><div><span>Projects</span><b class='num'>"+allProjects.length+"</b></div><div><span>Value estimated</span><b class='num'>"+h(moneyIn("IQD",adminUsers.reduce((a,u)=>a+(u.value||0),0)))+"</b></div></div>";
  if(adminSel){
    const u=adminUsers.find(x=>x.id===adminSel); const a=admMap[u.id]||{};
    s+="<div class='card'><div class='card-h'><h3>@"+h(u.username)+" — "+h(u.name)+(a.suspended?" <span class='chip bad'>Suspended</span>":"")+"</h3><div class='btn-row'>"+(u.id!==uid?"<button class='btn small "+(a.suspended?"":"danger-ghost")+"' data-act='admSuspend' data-id='"+h(u.id)+"'>"+(a.suspended?"Reactivate account":"Suspend account")+"</button>":"")+"<button class='btn small ghost' data-act='adminBack'>All accounts</button></div></div>"+
      "<p class='muted small'>"+T("Age")+" "+h(u.age)+" · "+T("joined")+" "+h(fmtDate(u.createdAt))+" · "+T("last seen")+" "+h(fmtDate(u.lastSeenAt))+"</p>"+
      "<label class='fld'><span>Admin notes (only you see these)</span><textarea id='admNote' rows='2' data-chg='admNote' data-id='"+h(u.id)+"'>"+h(a.note||"")+"</textarea></label>";
    if(!adminProjects.length) s+="<p class='hint'>No projects yet.</p>";
    else{ s+="<div class='tbl-wrap'><table><thead><tr><th>Project</th><th>Type</th><th class='r'>Area</th><th class='r'>Tender price</th><th>Updated</th></tr></thead><tbody>";
      adminProjects.forEach(p=>{ s+="<tr class='click' data-act='adminOpen' data-id='"+h(p.id)+"'><td><b>"+h(p.name||"—")+"</b>"+(p.shareKey?" <span class='chip ok'>Shared</span>":"")+(p.kind==="teamref"?" <span class='chip'>Team</span>":"")+"</td><td>"+h(SCOPES[p.scope]||"—")+"</td><td class='r num'>"+fmt(p.totalArea,1)+" m²</td><td class='r num'>"+h(moneyIn(p.currency==="USD"?"USD":"IQD",p.grandTotal||0))+"</td><td class='num small'>"+h(fmtDate(p.updatedAt))+"</td></tr>"; });
      s+="</tbody></table></div>"; }
    const ul=adminLog.filter(l=>l.by===u.username).slice(0,15);
    if(ul.length) s+="<h4 class='sub-h'>Recent activity</h4><ul class='act-list'>"+ul.map(l=>"<li><span class='act-dot'></span><div><b>"+h(T(l.action))+"</b> <span>"+h(logTx(l.detail))+"</span><div class='muted small'>"+h(l.project)+" · "+h(fmtWhen(l.at))+"</div></div></li>").join("")+"</ul>";
    return s+"</div>";
  }
  // statistics
  s+="<div class='card'><div class='card-h'><h3>Usage statistics</h3></div><div class='charts2'>"+
    barChart(weekBuckets(adminUsers.map(u=>u.createdAt||0),12).map(d=>({label:d.label,v:d.v,tip:d.label+" · "+d.v+" "+T("sign-ups")})),T("New accounts per week"),{int:true})+
    barChart(weekBuckets(allProjects.map(p=>p.createdAt||0),12).map(d=>({label:d.label,v:d.v,tip:d.label+" · "+d.v+" "+T("projects")})),T("New projects per week"),{int:true})+
    hBarChart(adminUsers.filter(u=>u.value>0).sort((a,b)=>b.value-a.value).slice(0,10).map(u=>({label:"@"+u.username,v:u.value,vl:shortN(u.value),tip:"@"+u.username+" · "+moneyIn("IQD",u.value)})),T("Value estimated by user (IQD)"))+
    (matStats?hBarChart(matStats.slice(0,15).map(m=>({label:T(m.name),v:m.n,vl:m.n+" "+T("projects"),tip:T(m.name)+" · "+m.n+" "+T("projects")+" · "+moneyIn("IQD",m.val)})),T("Most used materials")):"<div class='stat-cta'><p class='hint'>See which materials your users price most often. This reads every project, so it can take a moment.</p><button class='btn small ghost' data-act='matStats'>Analyse materials used</button></div>")+
    "</div></div>";
  s+="<div class='card stat-cta'>"+(recsN?"<p class='"+(recsN>=RECS_MAX*0.8?"nq-red":"")+"'><b>"+h(T("Records used: about {0} of 25,000").replace("{0}",fmt(recsN,0)))+"</b>"+(recsN>=RECS_MAX*0.8?"<br>"+h(T("The storage is almost full. Delete old projects to make room.")):"")+"</p>":"<p class='hint'>"+h(T("All accounts together can store 25,000 records. Counting them reads every project, so it can take a moment."))+"</p>")+"<button class='btn small ghost' data-act='recsCount'>"+h(T(recsN?"Count again":"Count the records"))+"</button></div>";
  s+="<div class='card'><div class='tbl-wrap'><table><thead><tr><th>User</th><th>Name</th><th class='r'>Age</th><th class='r'>Projects</th><th class='r'>Value (IQD)</th><th>Joined</th><th>Last seen</th></tr></thead><tbody>";
  adminUsers.forEach(u=>{ const a=admMap[u.id]||{}; s+="<tr class='click' data-act='adminUser' data-id='"+h(u.id)+"'><td><b>@"+h(u.username)+"</b>"+(u.id===uid?" <span class='chip'>You</span>":"")+(a.suspended?" <span class='chip bad'>Suspended</span>":"")+(a.note?" <span class='muted small' title='"+h(a.note)+"'>✎</span>":"")+"</td><td>"+h(u.name)+"</td><td class='r num'>"+h(u.age)+"</td><td class='r num'>"+num(u.pc)+"</td><td class='r num'>"+fmt(u.value,0)+"</td><td class='num small'>"+h(fmtDate(u.createdAt))+"</td><td class='num small'>"+h(fmtDate(u.lastSeenAt))+"</td></tr>"; });
  s+="</tbody></table></div></div>";
  if(adminLog.length) s+="<div class='card'><div class='card-h'><h3>Recent activity</h3></div><ul class='act-list'>"+adminLog.slice(0,25).map(l=>"<li><span class='act-dot'></span><div><b>@"+h(l.by)+"</b> "+h(T(l.action))+" <span>"+h(logTx(l.detail))+"</span><div class='muted small'>"+h(l.project)+" · "+h(fmtWhen(l.at))+"</div></div></li>").join("")+"</ul></div>";
  return s;
}
async function adminUser(id){
  adminSel=id; viewUid=id;
  const q=await db.collection("u/"+id+"/p").get();
  adminProjects=q.docs.map(d=>Object.assign({id:d.id},d.data())).filter(p=>p.kind==="project"||p.kind==="teamref");
  await Promise.all(adminProjects.filter(p=>p.kind==="teamref").map(async p=>{ try{ const m=await db.doc(rootOf(p)).get(); if(m.exists) Object.assign(p,m.data(),{kind:"teamref",key:p.key}); }catch(e){} }));
  viewUid=null; render();
}
// The record of an account is read again before it is changed, and only what was changed is written: the page may stand open for long, and a note never opens an account that was suspended meanwhile
async function admSave(id,patch){ const r=db.doc("adm/"+id), p=Object.assign({},patch,{updatedAt:Date.now()}); let s; try{ s=await r.get(); if(noReply(s)) throw noAnswer(); }catch(e){ throw readErr(e)?Object.assign(noAnswer(),{__op:"write"}):e; }
  if(s.exists) await r.update(p); else await r.set(p); admMap[id]=Object.assign({},s.exists?s.data():{},p); }
async function admSuspend(id){
  const a=admMap[id]||{}; const u=adminUsers.find(x=>x.id===id); const on=!a.suspended;
  if(!await confirmBox(on?"Suspend account?":"Reactivate account?",on?h(T("@{0} can no longer open B.A.B.Y Engineering. Their projects are kept.").replace("{0}",u.username)):h(T("@{0} can use B.A.B.Y Engineering again.").replace("{0}",u.username)),on?"Suspend":"Reactivate")) return;
  await admSave(id,{suspended:on}); render(); toast(on?"Account suspended":"Account reactivated");
}
//@{full
const recsSite=()=>SITE_COLS;
//@}
//@{boq
const recsSite=()=>[];
//@}
// how full the storage is: the records of every account, project and site copy, as far as they can be read
async function recsCount(){ toast(T("Counting…")); const L=async p=>{ try{ const s=await db.collection(p).get(); if(noReply(s)) throw noAnswer(); return s.docs.length; }catch(e){ if(readErr(e)) throw e; return 0; } }, sum=async a=>(await Promise.all(a.map(L))).reduce((x,y)=>x+y,0);
  let n=await L("u")+await L("adm"); for(const u of adminUsers) n+=await sum(["p","log","fb","err","s","lib","ph"].map(k=>"u/"+u.id+"/"+k));
  for(const p of allProjects){ const root=p.kind==="teamref"?rootOf(p):"u/"+p.owner+"/p/"+p.id; n+=(p.kind==="teamref"?1:0)+await sum(SUBCOLS.map(k=>root+"/"+k)); if(p.siteKey) n+=await sum(["","/b"].concat(recsSite().map(k=>"/"+k)).map(k=>"w/"+p.siteKey+"/x"+k)); if(p.shareKey) n+=await L("sh/"+p.shareKey+"/x"); if(p.clientKey) n+=await L("sh/"+p.clientKey+"/x"); }
  recsN=n; render(); }
async function matStatsRun(){
  toast(T("Analysing…")); const cnt={};
  for(const p of allProjects){ try{ const q=await db.collection("u/"+p.owner+"/p/"+p.id+"/lineItems").get(); const seen=new Set();
      q.docs.forEach(d=>{ const li=d.data(); const k=li.itemId&&li.itemId!=="custom"?li.itemId:li.item; const c=cnt[k]||(cnt[k]={name:li.item,n:0,val:0}); if(!seen.has(k)){ c.n++; seen.add(k); } c.val+=approxIQD(li.total,p); }); }catch(e){} }
  matStats=Object.values(cnt).sort((a,b)=>b.n-a.n||b.val-a.val); render();
}
async function checkSuspended(){ try{ const a=await db.doc("adm/"+uid).get(); return a.exists&&a.data().suspended; }catch(e){ return false; } }

//@{full
/* ============================================================
   14. PHONE SITE MODE
   ============================================================ */
let smRoom=null;
function renderSiteMode(){
  const st=schedTrades(); const done=workStatus(st).done;
  let s="<div class='sm'><div class='sm-top'><div class='ring big' style='--p:"+done.toFixed(1)+"'><b class='num'>"+fmt(done,0)+"%</b><span>"+h(T("done"))+"</span></div><div><h2>"+h(P.name)+"</h2><p class='muted'>"+h(fmtDate(Date.now()))+"</p></div></div>";
  s+="<label class='sm-photo'><span>📷</span><b>"+h(T("Photo + note for today"))+"</b><input type='file' accept='image/*' capture='environment' multiple hidden data-chg='smPhoto'></label>";
  s+="<h3 class='sm-h'>Work status</h3>"+progSite()+"<div class='sm-trades'>"+(st.length?st.map(x=>"<div class='sm-t'><div class='sm-tn'><b>"+h(x.trade)+"</b><span class='num'>"+fmt(x.pct,0)+"%</span></div><input type='range' min='0' max='100' step='5' value='"+Math.round(x.pct)+"' data-chg='smPct' data-t='"+h(x.trade)+"' aria-label='"+h(x.trade)+"'"+pctShut()+"></div>").join(""):"<p class='hint'>Add materials to the project first.</p>")+"</div>";
  s+="<h3 class='sm-h'>Measure a room</h3><div class='sm-rooms'>"+rooms.map(r=>"<button class='sm-r"+(smRoom===r.id?" on":"")+"' data-act='smRoom' data-id='"+h(r.id)+"'>"+h(r.name)+"<span class='num'>"+fmt(r.floorAreaM2,1)+" m²</span></button>").join("")+"</div>";
  const r=smRoom&&R(smRoom);
  if(r){ const g=geo(r); const nd=sumOp(g.doors,()=>1), nw=sumOp(g.wins,()=>1);
    s+="<div class='sm-meas'><div class='sm-in'>"+(wlMeas(r)?wlSizes(r):"<label><span>Length (m)</span><input "+SIZEBOX+" min='0' step='0.01' value='"+h(r.lengthM||"")+"' data-chg='roomDim' data-field='lengthM' data-id='"+h(r.id)+"'></label><label><span>Width (m)</span><input "+SIZEBOX+" min='0' step='0.01' value='"+h(r.widthM||"")+"' data-chg='roomDim' data-field='widthM' data-id='"+h(r.id)+"'></label>")+"<label><span>Height (m)</span><input "+SIZEBOX+" min='0' step='0.05' value='"+h(g.H)+"' data-chg='roomDim' data-field='wallHeightM' data-id='"+h(r.id)+"'></label></div>"+wlSizeNote(r)+
      "<div class='sm-step'><span>Doors</span><button data-act='smOp' data-k='door' data-d='-1' aria-label='−'>−</button><b class='num'>"+nd+"</b><button data-act='smOp' data-k='door' data-d='1' aria-label='+'>+</button></div>"+
      "<div class='sm-step'><span>Windows</span><button data-act='smOp' data-k='window' data-d='-1' aria-label='−'>−</button><b class='num'>"+nw+"</b><button data-act='smOp' data-k='window' data-d='1' aria-label='+'>+</button></div>"+
      "<p class='muted small'>"+h(T("Floor"))+" "+fmt(g.A,2)+" m² · "+h(T("Walls (net)"))+" "+fmt(computeBasis("wall_net",{room:r},{}).q,2)+" m²</p></div>"; }
  return s+"<button class='btn ghost sm-exit' data-act='siteModeOff'>Exit site mode</button></div>";
}
async function smOp(kind,delta){
  const r=await roomNow(smRoom); if(!r) return; const ops=opsOf(r).map(o=>Object.assign({},o));
  // a door on a wall of the plan is one door there: more of them are typed, and the typed ones go first
  let o=ops.find(x=>x.kind===kind&&!x.wl); const on=ops.filter(x=>x.kind===kind&&x.wl).pop(); if(delta<0&&!o&&on&&await wlDropOp(r,on)){ render(); return; }
  if(delta>0){ if(o) o.count=(parseInt(o.count,10)||1)+1; else if(on) ops.push(Object.assign({kind,widthM:on.widthM,heightM:on.heightM,count:1},on.sillM==null?{}:{sillM:on.sillM})); else ops.push(kind==="door"?{kind,widthM:0.9,heightM:2.1,count:1}:{kind,widthM:1.2,heightM:1.2,sillM:0.9,count:1}); }
  else if(o){ o.count=(parseInt(o.count,10)||1)-1; if(o.count<=0) ops.splice(ops.indexOf(o),1); }
  else return;   // none there: nothing is written, the list on the server may hold one by now
  await updateRoom(r.id,{openings:ops}); await refreshTotals(); render();
}
//@}

/* buyers may send suppliers a request for quotation (it only builds a message) */
RO_ACTS.add("rfq"); RO_CHG.add("rfqPick");
