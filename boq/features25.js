/* ============================================================
   v30 — material requests: the accountant. Invoices (check, enter
   amounts), unpaid invoices per supplier and currency, paying
   suppliers (oldest first), Excel, Documents → Invoices
   The cash book counts a purchase when it is paid (features9).
   ============================================================ */
const MR_METHODS={cash:"Cash",bank:"Bank transfer",cheque:"Cheque"};
const mrCanPay=()=>!mrIsSite()&&!sharedMode&&!adminViewing&&baseCanWrite&&hasPerm("supPay");
const mrCanInvEdit=()=>!mrIsSite()&&!sharedMode&&!adminViewing&&baseCanWrite&&(hasPerm("cashEdit")||hasPerm("supPay"));
// who is owed what: every "pay later" purchase and every invoice with an amount, less the payments (oldest first)
function mrMoney(pu=purchases||[],iv=MR.invs||[],pa=MR.pays||[]){ const pay=mrPayables(pu,iv); const S=mrSettleAll(pay,pa,cursNow()); return {pay,paid:S.paid,open:S.open,bal:mrSupplierBalances(pay,S.paid,today_(),pa,S.open,cursNow())}; }
const mrPurOf=id=>id?(purchases||[]).find(x=>x.id===id)||null:null;
const mrInvEnter=i=>{ if(num(i.amount)>0) return false; const p=i.pid&&!i.checked?mrPurOf(i.pid):null; return !i.pid||!!p&&!(num(p.total)>0); };   // also the invoice of a purchase that was saved without its price
function mrInvDiffers(i,of){ const p=mrPurOf(i.pid); if(!p||!mrSet(i.amount)) return false; const L=(typeof of==="function"?of:mrInvsOf(MR.invs))(p); return mrSaysOther(p,L.some(x=>x.second)?mrInvSays(p,L,true):{amount:num(i.amount),cur:i.cur||p.cur||"IQD"}); }
/* one truth: the price and the total of the purchase. The cash book, what is owed, the supplier page and the cost of materials all read it, so an invoice that says something else asks whether the purchase is to be corrected.
   Nothing is corrected by itself: "No" leaves the purchase as it is and the lists show what the invoice says */
const mrCanFix=()=>!mrIsSite()&&!sharedMode&&!adminViewing&&baseCanWrite&&hasPerm("cashEdit");
const mrSaysOf=(p,of)=>{ const s=mrInvSays(p,(of||mrInvsOf(MR.invs))(p),true); return mrSaysOther(p,s)?s:null; };
// the mark in the lists, with the button beside it; icon = also a small button where there is no such mark
const mrFixBtn=(id,icon)=>!mrCanFix()?"":icon?"<button class='icon-btn' data-act='mrFix' data-id='"+h(id)+"' title='"+h(T("Correct the price"))+"' aria-label='"+h(T("Correct the price"))+"'>✎</button>":"<button class='btn small ghost' data-act='mrFix' data-id='"+h(id)+"'>"+h(T("Correct the price"))+"</button>";
function mrSaysChip(p,of){ const s=mrSaysOf(p,of), t=s?sayT("Invoice says {0}",ltr(moneyIn(s.cur,s.amount))):num(p.total)>0?"":T("Price missing"); return t?"<div class='mr-says'><span class='chip warn' dir='auto'>"+h(t)+"</span> "+mrFixBtn(p.id)+"</div>":""; }
const mrFixIcon=(p,of)=>mrSaysChip(p,of)?"":mrFixBtn(p.id,true);
/* The currency of a debt was corrected (the price of a purchase, the amount of its invoice): what was paid for it in the old currency counts in the new one, each payment at its own rate.
   Only once nothing else of this supplier is owed in the old currency: until then the payment stays with those debts. A payment for one chosen invoice follows that invoice by itself */
async function mrFollow(change){ const was=mrMoney().pay.map(x=>[x.id,x.supKey,x.cur]); await change(); const M=mrMoney().pay;
  for(const [id,key,from] of was){ const x=M.find(y=>y.id===id); if(!x||x.cur===from||M.some(y=>y.supKey===key&&y.cur===from)) continue;
    for(const pm of (MR.pays||[]).filter(y=>mrSupKey(y.sup)===key&&!M.some(z=>z.id===y.target)&&mrPaySettle(y,M).to===from)){ await pdoc("supPays",pm.id).update({forCur:x.cur}); pm.forCur=x.cur; } } }
// the new price of a purchase: its total, currency and rate with it, and the last price of the material when that came from this purchase. The quantity and the store stay
async function mrPriceSave(id,n){ let p=mrPurOf(id); if(!p||!await owedSame([["purchases",x=>x.id===id]],[purchases])||!(p=mrPurOf(id))) return false;
  const was={price:num(p.price),cur:normCur(p.cur),total:num(p.total)}, d={price:n.price,total:r2(n.total),cur:normCur(n.cur),fx:num(n.fx)||fxRate(),fixedBy:mrBy(),fixedAt:Date.now()}, k=p.k, L=P.matPrices||{}, LC=P.matPricesCur||{};
  await mrFollow(async()=>{ await pdoc("purchases",id).update(d); Object.assign(p,d); });
  if(d.price>0&&(was.price>0?num(L[k])===was.price&&normCur(LC[k])===was.cur:!purchases.some(x=>x.k===k&&x.id!==id&&num(x.price)>0&&(x.createdAt||0)>(p.createdAt||0))))await matPriceSet(k,d.price,d.cur);
  aggCache=null; logAct("Purchase corrected",fmt(p.qty,2)+" "+p.unit+" "+trTo(p.mat,"en")+(p.supplier?" · "+p.supplier:"")+" · "+moneyIn(was.cur,was.total)+" → "+moneyIn(d.cur,d.total),"cash"); render(); toast(T("Saved")); return true; }
// after an invoice was saved or marked as checked
async function mrAskSays(pid){ const p=mrPurOf(pid), s=p&&mrCanFix()?mrSaysOf(p):null; if(!s||!(s.amount>0)) return;
  if(!await openModal({title:T("Correct the price"),ok:T("Correct the purchase"),cancel:T("No"),message:"<p>"+h(sayT("The invoice says {0}, the purchase says {1}. Correct the purchase?",ltr(moneyIn(s.cur,s.amount)),ltr(moneyIn(normCur(p.cur),p.total))))+"</p><p class='hint'>"+h(fmt(p.qty,2)+" "+T(p.unit)+" "+T(p.mat)+(p.supplier?" · "+p.supplier:""))+"</p>"})) return;
  await mrPriceSave(pid,{total:s.amount,price:num(p.qty)>0?mr2(s.amount/num(p.qty)):num(p.price),cur:s.cur,fx:s.fx}); }
// two photos of one invoice, or two invoices? Other sums on one purchase do not say it, so it is asked once; equal ones are never added by themselves
async function mrAskSecond(i){ const at=x=>[num(x.amount),normCur(x.cur||(mrPurOf(i.pid)||{}).cur)], L=i.pid&&mrSet(i.amount)&&!i.second?mrInvsOf(MR.invs)(mrPurOf(i.pid)||{id:i.pid}).filter(x=>x!==i&&!x.second&&mrSet(x.amount)&&num(x.amount)>0&&at(x).join()!==at(i).join()):[]; if(!L.length||!(num(i.amount)>0)||!mrPurOf(i.pid)) return;
  const o=L[L.length-1], say=x=>ltr(moneyIn(at(x)[1],at(x)[0])), p=mrPurOf(i.pid), f=await openModal({title:T("Same invoice, or a second invoice?"),ok:T("Save"),message:"<p>"+h(sayT("This purchase has two invoice photos with different amounts: {0} and {1}.",say(o),say(i)))+"</p><p class='hint'>"+h(fmt(p.qty,2)+" "+T(p.unit)+" "+T(p.mat)+(p.supplier?" · "+p.supplier:""))+"</p>",
    fields:[{name:"k",label:T("Same invoice, or a second invoice?"),type:"select",value:"",options:[{value:"",label:"—"},{value:"same",label:sayT("Same invoice: {0} counts",say(i))},{value:"second",label:T("A second invoice: both amounts count")}]}],check:f=>f.k?"":{text:"Choose one of the two.",field:"k"}}); if(!f) return;
  if(f.k==="second"){ await pdoc("invoices",i.id).update({second:true}); i.second=true; logAct("Second invoice",(p.supplier||i.sup||"")+" · "+moneyIn(...at(i)),"cash"); }
  else for(const x of L){ const u={amount:num(i.amount),cur:at(i)[1],fx:num(i.fx)||fxRate(),editedBy:mrBy(),editedAt:Date.now()}; await mrFollow(async()=>{ await pdoc("invoices",x.id).update(u); logAct("Invoice edited",(x.name||"")+" · "+moneyIn(...at(x))+" → "+moneyIn(...at(i)),"cash"); Object.assign(x,u); }); }
  render(); }
// by hand, also when the goods are already in the store
async function mrFixForm(id){ if(!mrCanFix()) return; const p=mrPurOf(id); if(!p) return; const s=mrSaysOf(p), q=num(p.qty), at=s&&s.amount>0?s:null, was=at&&q>0?mr2(at.amount/q):num(p.price)||"";
  const f=await openModal({title:T("Correct the price"),ok:T("Save"),message:"<p class='mr-job'><b>"+h(T(p.mat))+"</b> · <span class='num'>"+qtyOut(p.qty,p.unit)+"</span> "+h(T(p.unit))+" · "+h(p.supplier||"—")+" · "+h(mrDay(p.date))+"</p><p class='hint'>"+h(sayT("Now: {0}. Only the price changes. The quantity and the store stay as they are.",ltr(moneyIn(normCur(p.cur),p.total))))+(s?" "+h(sayT("Invoice says {0}",ltr(moneyIn(s.cur,s.amount))))+".":"")+"</p>",
    fields:[{name:"price",label:T("Unit price"),type:"number",value:was},curField(at?at.cur:p.cur),fxField(at?at.fx:p.fx)],after:box=>mrLiveTotal(box,()=>q,box.querySelector("[data-f='0']"),box.querySelector("[data-f='1']")),check:f=>okAmount(f.price)&&{text:okAmount(f.price),field:"price"}});
  if(!f) return; const price=num(f.price), cur=normCur(f.cur), fx=num(f.fx)||fxRate(); if(price===num(p.price)&&cur===normCur(p.cur)&&fx===num(p.fx)) return;
  await mrPriceSave(id,{price,total:at&&price===was&&cur===at.cur?at.amount:q*price,cur,fx}); }
// "Total: ..." under a price while it is typed
function mrLiveTotal(box,qty,price,cur){ const e=document.createElement("p"); e.className="mr-settle mr-live"; e.setAttribute("role","status"); (price.closest(".row-fields")||price.closest(".fld")).after(e);
  const up=()=>{ const q=num(qty()), v=num(price.value); e.hidden=!(q>0&&v>0); e.innerHTML=h(T("Total"))+": <b class='num'>"+h(ltr(moneyIn(normCur(cur.value),r2(q*v))))+"</b>"; }; box.addEventListener("input",up); box.addEventListener("change",up); up(); }
const mrCurOpts=sel=>{ const cf=curField(sel); return cf.options.map(o=>"<option value='"+h(o.value)+"'"+(o.value===cf.value?" selected":"")+">"+h(o.label)+"</option>").join(""); };

/* ---------------- Invoices ---------------- */
let mrInvFilter="";
function renderInvoices(){
  const I=(MR.invs||[]).slice().sort((a,b)=>(b.at||0)-(a.at||0)); const of=mrInvsOf(MR.invs), F={check:I.filter(i=>!i.checked),enter:I.filter(mrInvEnter),differs:I.filter(i=>mrInvDiffers(i,of)),all:I};
  const f=mrInvFilter&&F[mrInvFilter]?mrInvFilter:(F.check.length?"check":"all"); const ed=mrCanInvEdit();
  let s="<div class='toolbar'><div class='seg' role='tablist'>"+[["check","To check"],["enter","Amount to enter"],["differs","Amount differs"],["all","All"]].map(([k,l])=>"<button class='"+(f===k?"on":"")+"' data-act='mrInvF' data-v='"+k+"'>"+h(T(l))+" <span class='num'>"+F[k].length+"</span></button>").join("")+"</div></div>";
  if(!F[f].length) return s+"<div class='empty-card'><h3>"+h(T("No invoices here"))+"</h3><p>"+h(T("Invoice photos from the buyer and the storekeeper arrive here as PDFs, each with its purchase."))+"</p></div>";
  s+="<div class='card'><div class='tbl-wrap'><table class='mr-iv-t'><thead><tr><th>"+h(T("Invoice"))+"</th><th>"+h(T("Sent by"))+"</th><th>"+h(T("Purchase"))+"</th><th>"+h(T("Supplier"))+"</th><th class='r'>"+h(T("Amount"))+"</th><th></th></tr></thead><tbody>"+
    F[f].map(i=>{ const p=mrPurOf(i.pid), dif=mrInvDiffers(i,of), ent=mrInvEnter(i);
      const amt=num(i.amount)>0?nat(i.amount,i.cur||(p&&p.cur)):p?nat(p.total,p.cur):"—", says=p&&dif?mrSaysOf(p,of):null;
      return "<tr class='mr-iv' data-id='"+h(i.id)+"'><td><a class='lnk'"+fileLink(i)+">📄 <span class='notr' dir='auto'>"+h(i.name||"")+"</span></a><div class='small muted'>"+h(mrDay(i.at))+(num(i.pages)?" · "+num(i.pages)+" "+h(T(i.pages===1?"page":"pages")):"")+"</div></td>"+
        "<td><span class='chip "+(i.from==="store"?"":"muted")+"'>"+h(T(i.from==="store"?"Storekeeper":"Buyer"))+"</span><div class='small muted'>@"+h(i.by||"")+"</div></td>"+
        "<td class='small'>"+(p?h(fmt(p.qty,2)+" "+T(p.unit)+" "+T(p.mat))+"<div class='muted'>"+h(mrDay(p.date))+" · "+h(T(p.pay==="later"?"Pay later":"Paid on the spot"))+"</div>":i.pid?"<span class='muted'>"+h(T("Purchase deleted"))+"</span>":"<span class='chip muted'>"+h(T("No purchase"))+"</span>")+"</td>"+
        "<td>"+h(i.sup||(p&&p.supplier)||"—")+"</td>"+
        "<td class='r num'>"+amt+(dif?"<div><span class='chip warn'>"+h(T("Amount differs"))+"</span> <span class='small muted'>"+h(T("purchase"))+" "+nat(p.total,p.cur)+"</span>"+(says&&says.amount!==num(i.amount)?mrSaysChip(p,of):"<div>"+mrFixBtn(p.id)+"</div>")+"</div>":"")+(ent?"<div><span class='chip warn'>"+h(T("Amount to enter"))+"</span></div>":"")+"</td>"+
        "<td class='acts'>"+(i.checked?"<span class='chip ok' title='@"+h(i.checkedBy||"")+"'>✓ "+h(T("Checked"))+"</span>":ed?"<button class='btn small ghost' data-act='mrInvCheck' data-id='"+h(i.id)+"'>"+h(T("Mark checked"))+"</button>":"")+
          (ed?"<button class='icon-btn' data-act='mrInvEdit' data-id='"+h(i.id)+"' title='"+h(T("Edit"))+"' aria-label='"+h(T("Edit"))+"'>✎</button>":"")+"</td></tr>"; }).join("")+"</tbody></table></div></div>";
  return s; }
async function mrInvCheck(id){ if(!mrCanInvEdit()) return; const i=(MR.invs||[]).find(x=>x.id===id); if(!i) return; const upd={checked:true,checkedBy:mrBy(),checkedAt:Date.now()};
  await pdoc("invoices",id).update(upd); Object.assign(i,upd); logAct("Invoice checked",i.name||"","cash"); render(); await mrAskSecond(i); await mrAskSays(i.pid); }
function mrInvEdit(id){ if(!mrCanInvEdit()) return; const i=(MR.invs||[]).find(x=>x.id===id); if(!i) return; const p=mrPurOf(i.pid); const xf=fxField(i.fx||(p&&p.fx));
  const body="<label class='fld'><span>"+h(T("Invoice name"))+"</span><input id='ivName' dir='auto' value='"+h(i.name||"")+"'></label>"+
    "<div class='row-fields'><label class='fld'><span>"+h(T("Supplier"))+"</span><input id='ivSup' list='mrSupList' autocomplete='off' value='"+h(i.sup||(p&&p.supplier)||"")+"'></label><label class='fld w-sm'><span>"+h(T("Invoice date"))+"</span><input id='ivDate' type='date' value='"+h(i.date||"")+"'></label></div>"+
    "<div class='row-fields'><label class='fld w-sm'><span>"+h(T("Amount on the invoice"))+"</span><input id='ivAmt' "+NUMBOX+" step='any' min='0' value='"+h(i.amount!=null?i.amount:"")+"'></label><label class='fld w-sm'><span>"+h(T("Currency"))+"</span><select id='ivCur'>"+mrCurOpts(i.cur||(p&&p.cur))+"</select></label>"+
      "<label class='fld w-sm'><span>"+h(xf.label)+"</span><input id='ivFx' "+NUMBOX+" min='0' step='any' value='"+h(xf.value)+"'></label><label class='fld w-sm'><span>"+h(T("Pay by (optional)"))+"</span><input id='ivDue' type='date' value='"+h(i.due||(p&&p.due)||"")+"'></label></div>"+
    (p?"<p class='hint'>"+h(T("The purchase says"))+" <b class='num'>"+nat(p.total,p.cur)+"</b>. "+h(T("Enter the invoice amount only if it is different."))+"</p>"+(i.second?"<label class='chk'><input type='checkbox' id='ivSec' checked> "+h(T("A second invoice: both amounts count"))+"</label>":""):"<p class='hint'>"+h(T("This invoice has no purchase. Once its amount is entered it is owed to the supplier."))+"</p>")+mrSupDatalist();
  const m=modalShell(T("Invoice"),body,{ok:T("Save"),wide:true}); m.box.classList.add("mr-iv-form"); const $=q=>m.box.querySelector(q);
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") m.close(); });
  $("[data-ok]").onclick=async()=>{ const av=$("#ivAmt").value.trim(); if(av!==""&&!(num(av)>=0)) return toast(T("Enter the amount")); if(!await fxBox($("#ivFx"),xf.value)) return;
    const upd={name:mrPdfName($("#ivName").value,i.name),sup:$("#ivSup").value.trim(),date:$("#ivDate").value||i.date||"",amount:av===""?null:num(av),cur:normCur($("#ivCur").value),fx:num($("#ivFx").value,fxRate())||fxRate(),due:$("#ivDue").value||""}; if($("#ivSec")&&!$("#ivSec").checked) upd.second=false;
    m.close(); guard(async()=>{ const u=await editRec(pdoc("invoices",id),i,upd,{fx:num(xf.value)}); if(!u) return; Object.assign(u,{editedBy:mrBy(),editedAt:Date.now()}); await mrFollow(async()=>{ await pdoc("invoices",id).update(u); Object.assign(i,u); }); logAct("Invoice edited",(upd.name||"")+(upd.amount!=null?" · "+moneyIn(upd.cur,upd.amount):""),"cash"); render(); toast(T("Saved")); if(upd.amount!=null){ await mrAskSecond(i); await mrAskSays(i.pid); } }); }; }

/* ---------------- money paid in the other currency ---------------- */
// used for supplier payments (supPays) and subcontractor payments (subPays). st = what the payment settles: {cur,amount,to,conv,ok}
const ltr=s=>isRTL()?"\u2066"+s+"\u2069":s; // "$ 2,000.00 = IQD 2,630,000" is read from left to right in every language
const settleEq=(x,st)=>ltr(moneyIn(normCur(x.cur),x.amount)+" = "+moneyIn(st.cur,st.amount));
const noRateTxt=x=>T("{0} is not taken off the balance: no exchange rate is stored with this payment.").replace("{0}",ltr(moneyIn(normCur(x.cur),x.amount)));
// the small second line under a payment
function settleNote(x,st){ return !st.conv?"":st.ok?"<div class='muted small'>"+h(ltr("= "+moneyIn(st.cur,st.amount)+(normCur(x.cur)==="USD"?"":" @ "+fxFmt(x.fx))))+"</div>":"<div class='small settle-t settle-no'>"+h(noRateTxt(x))+"</div>"; }
const rateBtn=(col,x,st)=>st.conv?"<button class='btn small ghost' data-act='mrRate' data-col='"+col+"' data-id='"+h(x.id)+"'>"+h(T("Change rate"))+"</button>":"";
// the live line of a pay window: what the payment takes off, once its currency differs from the debt's (to); without a rate the window does not save
function settleLive(box,o){ const line=document.createElement("p"); line.className="mr-settle"; line.setAttribute("role","status"); line.hidden=true; o.after.after(line);
  const now=()=>{ const amt=num(o.amt()), c=normCur(o.cur()); return {conv:amt>0&&c!==o.to,s:mrSettle(amt,c,o.to,num(o.fx.value))}; };
  const up=()=>{ const n=now(); line.hidden=!n.conv; line.textContent=n.s.ok?T(o.text).replace("{0}",ltr(moneyIn(o.to,n.s.amount))):T("Enter the exchange rate"); };
  box.addEventListener("input",up); box.addEventListener("change",up); up();
  const ok=box.querySelector("[data-ok]"), go=ok.onclick; ok.onclick=()=>{ const n=now(); if(n.conv&&!n.s.ok){ o.fx.focus(); return toast(T("Enter the exchange rate")); } go(); }; }
const SETTLE_SUP="Settles {0} of this supplier's invoices at this rate", SETTLE_SUB="Takes {0} off the balance at this rate", SETTLE_ADV="Counts as {0} of his advance at this rate";
// "Change rate": corrects the rate stored with a payment. Only fx is written; the money paid, its date and its cash-book row stay
function mrRate(col,id){ const sub=col==="subPays", adv=col==="advances"; if(!(adv?payEd():sub?canMoneyEdit():mrCanPay())) return; const x=(adv?advances:sub?subPays:MR.pays||[]).find(y=>y.id===id); if(!x) return;
  const sb=adv?workers.find(s=>s.id===x.workerId):sub?subs.find(s=>s.id===x.subId):null, st=adv?{to:normCur(sb&&sb.cur)}:sub?subSettle(x,normCur(sb&&sb.cur)):mrPaySettle(x,mrMoney().pay), who=adv||sub?(sb?sb.name:""):x.sup||"", paid=moneyIn(normCur(x.cur),x.amount), old=num(x.fx);
  const m=modalShell(T("Change rate"),"<p class='mr-job'><b>"+h(who)+"</b> · <span class='num'>"+h(dayTx(x.date))+"</span> · <b class='num'>"+h(ltr(paid))+"</b></p><label class='fld'><span>"+h(fxField().label)+"</span><input id='rtFx' "+NUMBOX+" step='any' min='0' value='"+(old>0?h(x.fx):"")+"'></label><p class='hint'>"+h(T("Only the rate changes. The money paid stays as recorded."))+"</p>",{ok:T("Save")}); const f=m.box.querySelector("#rtFx");
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") m.close(); if(e.key==="Enter"&&e.target===f){ e.preventDefault(); m.box.querySelector("[data-ok]").click(); } });
  m.box.querySelector("[data-ok]").onclick=async()=>{ const fx=num(f.value); if(!await fxBox(f,old)) return; m.close(); if(fx===old) return;
    guard(async()=>{ await pcol(col).doc(id).update({fx}); x.fx=fx; if(sub) aggCache=null; const r=v=>v>0?fmt(v,4):"—"; logAct(adv?"Advance rate changed":sub?"Subcontractor payment rate changed":"Supplier payment rate changed",who+" · "+paid+" · "+r(old)+" → "+r(fx),adv?"payroll":"cash"); render(); toast(T("Saved")); }); };
  settleLive(m.box,{after:f.closest(".fld"),amt:()=>x.amount,cur:()=>x.cur,fx:f,to:st.to,text:adv?SETTLE_ADV:sub?SETTLE_SUB:SETTLE_SUP}); f.focus(); }

/* ---------------- Unpaid invoices and paying suppliers ---------------- */
const mrBalKey=b=>b.supKey+"|"+b.cur;
function renderOwed(){
  const M=mrMoney(), today=today_(); const rows=M.bal.filter(b=>b.owed>0.004||b.credit>0.004); const tot=pZ(); rows.forEach(b=>{ tot[b.cur]+=b.owed; }); const pay=mrCanPay();
  let s="<div class='toolbar'><div class='grow'><h2 class='sec-h'>"+h(T("Unpaid invoices"))+"</h2><p class='hint'>"+h(T("What is owed to each supplier. A payment goes to the oldest invoices first, unless you pay a chosen invoice."))+"</p></div>"+(canExport?"<button class='btn small ghost' data-act='mrExportOwed'>"+h(T("Export to Excel"))+"</button>":"")+"</div>";
  s+="<div class='sum-strip'><div class='"+(tot.IQD>0.5||tot.USD>0.005?"up":"")+"'><span>"+h(T("Owed to suppliers"))+"</span><b class='num'>"+h(fmtPair(tot))+"</b></div><div class='"+(rows.some(b=>b.overdue)?"up":"")+"'><span>"+h(T("Overdue"))+"</span><b class='num'>"+rows.filter(b=>b.overdue).length+"</b></div><div><span>"+h(T("Suppliers"))+"</span><b class='num'>"+rows.length+"</b></div></div>";
  if(!rows.length) s+="<div class='empty-card'><h3>"+h(T("Nothing owed"))+"</h3><p>"+h(T("Purchases marked Pay later, and invoices with an amount, appear here until they are paid."))+"</p></div>";
  s+=rows.map(b=>{ const items=b.items.map(id=>M.pay.find(x=>x.id===id)).filter(Boolean);
    return "<div class='card mr-owe"+(b.overdue?" overdue":"")+"' data-k='"+h(mrBalKey(b))+"'><div class='card-h'><div class='mr-ch'><h3>"+h(b.sup||T("Supplier not named"))+" <span class='chip muted'>"+h(curOf(b.cur))+"</span>"+(b.overdue?" <span class='chip bad'>"+h(T("Overdue"))+"</span>":"")+"</h3>"+
      (b.oldest?"<span class='muted small'>"+h(T("oldest unpaid"))+" "+h(mrDay(b.oldest))+"</span>":"")+"</div>"+(pay&&b.owed>0.004?"<button class='btn small' data-act='mrPay' data-k='"+h(mrBalKey(b))+"'>"+h(T("Pay supplier"))+"</button>":"")+"</div>"+
      "<div class='mr-ob'><div><span>"+h(T("Invoiced"))+"</span><b class='num mr-inv-d'>"+nat(b.invoiced,b.cur)+"</b></div><div><span>"+h(T("Paid"))+"</span><b class='num mr-paid'>"+nat(b.paid,b.cur)+"</b></div><div class='"+(b.owed>0.004?"up":"")+"'><span>"+h(T("Owed"))+"</span><b class='num mr-owed'>"+nat(b.owed,b.cur)+"</b></div>"+
        (b.credit>0.004?"<div><span>"+h(T("Paid in advance"))+"</span><b class='num'>"+nat(b.credit,b.cur)+"</b></div>":"")+"</div>"+
      "<details class='mr-od'><summary>"+h(T("Invoices"))+" ("+items.length+")</summary>"+items.map(x=>{ const pd=M.paid[x.id]||0, rem=M.open[x.id]||0, od=rem>0.004&&x.due&&x.due<today, pu=mrPurOf(x.pid);
        return "<div class='mr-oi"+(od?" overdue":"")+"' data-id='"+h(x.id)+"'><div class='mr-tbm'><b>"+h(pu?fmt(pu.qty,2)+" "+T(pu.unit)+" "+T(pu.mat):T("Invoice without purchase"))+"</b> <span class='muted small'>"+h(mrDay(x.date))+(x.due?" · "+h(T("pay by"))+" "+h(mrDay(x.due)):"")+"</span>"+(x.differs?" <span class='chip warn'>"+h(T("Amount differs"))+"</span>"+(pu?" <span class='small muted'>"+h(T("purchase"))+" "+nat(pu.total,pu.cur)+"</span> "+mrFixBtn(pu.id):""):"")+
          "<div class='small'>"+nat(x.amount,x.cur)+" · "+h(T("paid"))+" <span class='num mr-oi-paid'>"+nat(pd,x.cur)+"</span>"+(rem>0.004?" · "+h(T("owed"))+" <b class='num'>"+nat(rem,x.cur)+"</b>":" · <span class='chip ok'>"+h(T("Paid"))+"</span>")+(od?" <span class='chip bad'>"+h(T("Overdue"))+"</span>":"")+"</div></div>"+
          (pay&&rem>0.004?"<button class='btn small ghost' data-act='mrPay' data-k='"+h(mrBalKey(b))+"' data-t='"+h(x.id)+"'>"+h(T("Pay this invoice"))+"</button>":"")+"</div>"; }).join("")+"</details></div>"; }).join("");
  const miss=(purchases||[]).filter(p=>p.v&&p.invTodo).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  if(miss.length) s+="<div class='card mr-miss-card'><div class='card-h'><h3>"+h(T("Purchases missing an invoice"))+" <span class='num muted'>"+miss.length+"</span></h3></div>"+miss.map(p=>"<div class='mr-miss' data-id='"+h(p.id)+"'><div class='mr-tbm'><b>"+h(fmt(p.qty,2)+" "+T(p.unit)+" "+T(p.mat))+"</b> <span class='num'>"+nat(p.total,p.cur)+"</span><div class='small muted'>"+h(p.supplier||"—")+" · "+h(mrDay(p.date))+" · @"+h(p.by||"")+"</div>"+mrSaysChip(p)+"</div>"+
    "<div class='btn-row'>"+mrFixIcon(p)+(mrCanAddInv()?"<button class='btn small ghost' data-act='mrAddInv' data-id='"+h(p.id)+"'>"+h(T("Add invoice"))+"</button>":"")+(!adminViewing&&!sharedMode&&baseCanWrite?"<button class='btn small ghost' data-act='mrRemindInv' data-id='"+h(p.id)+"'>"+h(T("Remind the buyer"))+"</button>":"")+"</div></div>").join("")+"</div>";
  const pays=(MR.pays||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||((b.createdAt||0)-(a.createdAt||0))).map(x=>({x,st:mrPaySettle(x,M.pay)})).filter((o,i)=>i<30||o.st.conv); // those in the other currency stay in reach for "Change rate"
  if(pays.length) s+="<div class='card mr-pays'><div class='card-h'><h3>"+h(T("Supplier payments"))+"</h3></div><div class='tbl-wrap'><table><thead><tr><th>"+h(T("Date"))+"</th><th>"+h(T("Supplier"))+"</th><th class='r'>"+h(T("Amount"))+"</th><th>"+h(T("How"))+"</th><th>"+h(T("Reference"))+"</th><th>"+h(T("By"))+"</th><th></th></tr></thead><tbody>"+
    pays.map(({x,st})=>"<tr><td class='num small'>"+h(dayTx(x.date))+"</td><td>"+h(x.sup||"")+"</td><td class='r num strong'>"+nat(x.amount,x.cur)+fxNote(x)+settleNote(x,st)+"</td><td class='small'>"+h(T(MR_METHODS[x.method]||x.method||""))+"</td><td class='small'>"+h(x.ref||"")+(x.note?" · "+h(x.note):"")+"</td><td class='small'>@"+h(x.by||"")+"</td><td class='acts'>"+(pay?rateBtn("supPays",x,st)+"<button class='icon-btn danger' data-act='mrDelPay' data-id='"+h(x.id)+"' title='"+h(T("Delete payment?"))+"' aria-label='"+h(T("Delete"))+"'>×</button>":"")+"</td></tr>").join("")+"</tbody></table></div></div>";
  return s; }
function mrPaySupplier(key,target){ if(!mrCanPay()) return; const M=mrMoney(); const b=M.bal.find(x=>mrBalKey(x)===key); if(!b) return; const x=target?M.pay.find(y=>y.id===target):null;
  const due=x?M.open[x.id]||0:b.owed; const xf=fxField();
  const body="<p class='mr-job'><b>"+h(b.sup)+"</b> · "+h(T("owed"))+" <b class='num'>"+nat(b.owed,b.cur)+"</b>"+(x?" · "+h(T("this invoice"))+" <b class='num'>"+nat(due,b.cur)+"</b>":"")+"</p>"+
    "<div class='row-fields'><label class='fld w-sm'><span>"+h(T("Amount"))+"</span><input id='spAmt' "+NUMBOX+" step='any' min='0' value='"+h(r2(due))+"'></label><label class='fld w-sm'><span>"+h(T("Currency"))+"</span><select id='spCur'>"+mrCurOpts(b.cur)+"</select></label>"+
      "<label class='fld w-sm'><span>"+h(xf.label)+"</span><input id='spFx' "+NUMBOX+" min='0' step='any' value='"+h(xf.value)+"'></label><label class='fld w-sm'><span>"+h(T("Date"))+"</span><input id='spDate' type='date' value='"+h(today_())+"'></label></div><p class='hint sp-fx'>"+h(T("Paying in the other currency? Enter the rate you agreed with the supplier."))+"</p>"+
    "<div class='row-fields'><label class='fld w-sm'><span>"+h(T("How"))+"</span><select id='spMethod'>"+Object.keys(MR_METHODS).map(k=>"<option value='"+k+"'>"+h(T(MR_METHODS[k]))+"</option>").join("")+"</select></label><label class='fld'><span>"+h(T("Reference (optional)"))+"</span><input id='spRef' placeholder='"+h(T("cheque or transfer number"))+"'></label></div>"+
    "<label class='fld'><span>"+h(T("Note (optional)"))+"</span><input id='spNote'></label><p class='hint'>"+h(T(x?"Pays this invoice first; anything extra goes to the oldest unpaid invoices.":"Goes to the oldest unpaid invoices first."))+" "+h(T("It is recorded in the cash book as money out."))+"</p>";
  const m=modalShell(T("Pay supplier"),body,{ok:T("Record payment"),wide:true}); m.box.classList.add("mr-pay-form"); const $=q=>m.box.querySelector(q);
  m.box.querySelectorAll("[data-x]").forEach(b2=>b2.onclick=m.close); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") m.close(); }); $("#spAmt").focus();
  $("[data-ok]").onclick=async()=>{ const amt=num($("#spAmt").value); if(!(amt>0)) return toast(T("Enter the amount")); if(!await fxBox($("#spFx"))) return;
    const d={sup:b.sup,supKey:b.supKey,cur:normCur($("#spCur").value),amount:amt,fx:num($("#spFx").value,fxRate())||fxRate(),date:$("#spDate").value||today_(),method:$("#spMethod").value,ref:$("#spRef").value.trim(),note:$("#spNote").value.trim(),target:target||null,forCur:b.cur,by:mrBy(),createdAt:Date.now()};
    m.close(); guard(async()=>{ if(!await owedSame([["purchases",()=>true],["invoices",()=>true],["supPays",()=>true]],[purchases,MR.invs,MR.pays],(pu,iv,pa)=>{ const M=mrMoney(pu,iv,pa), b=M.bal.find(x=>mrBalKey(x)===key); return [b?num(b.owed):0,target?num(M.open[target]):0]; })) return; const r=await pcol("supPays").add(d); MR.pays.push(Object.assign({id:r.id},d)); logAct("Supplier paid",d.sup+" · "+moneyIn(d.cur,d.amount)+(d.ref?" · "+d.ref:""),"cash"); render(); toast(T("Payment recorded")); }); };
  settleLive(m.box,{after:$("#spAmt").closest(".row-fields"),amt:()=>$("#spAmt").value,cur:()=>$("#spCur").value,fx:$("#spFx"),to:b.cur,text:SETTLE_SUP}); }
// a payment that was entered twice or for the wrong supplier: the invoices it paid are owed again. The payment is read once more first
async function mrDelPay(id){ if(!mrCanPay()) return; const p=P, at=()=>(MR.pays||[]).find(y=>y.id===id); let x=at(); if(!x||!await owedSame([["supPays",y=>y.id===id]],[MR.pays])||!(x=at())) return;
  if(!await delAsk("Delete payment?",x.sup||T("Supplier not named"),ltr(moneyIn(normCur(x.cur),x.amount)),dayTx(x.date),x.ref)||P!==p||!at()) return;
  await pdoc("supPays",id).delete(); MR.pays=MR.pays.filter(y=>y.id!==id); logAct("Supplier payment deleted",(x.sup||"")+" · "+moneyIn(normCur(x.cur),x.amount)+" · "+(x.date||"")+(x.ref?" · "+x.ref:""),"cash"); render(); toast(T("Payment deleted")); }
function mrRemindInv(pid){ const p=mrPurOf(pid); if(!p) return;
  const text=T("Please send the invoice for this purchase:")+"\n• "+T(p.mat)+" "+fmt(p.qty,2)+" "+T(p.unit)+(p.supplier?" · "+p.supplier:"")+" · "+dayTx(p.date)+"\n"+T("Add its photo in the app: Purchases → Add invoice.");
  mrWaPrompt(T("Remind the buyer"),"@"+(p.by||""),mrPhoneOfUser(p.by),text); }
async function mrExportOwed(){
  if(moneyBad()) return toast(T(PAY_BAD));
  if(!downloadsCap||!canExport) return toast(T("Downloads aren't available in this view")); if(!await xlsxLib()) return toast(T("The Excel library didn't load. Check your connection and reload."));
  const M=mrMoney(), today=today_(); const L2=LANG==="ckb"?"ckb":"ar"; const bi=x=>x+" / "+trTo(x,L2,true);
  const a=xlsBrandRows(P.name+" — "+T("Unpaid invoices")).concat([[],[bi("Supplier"),bi("Currency"),bi("Invoice"),bi("Date"),bi("Pay by"),bi("Amount"),bi("Paid"),bi("Owed"),bi("Overdue")]]);
  M.bal.forEach(b=>b.items.forEach(id=>{ const x=M.pay.find(y=>y.id===id); if(!x) return; const pd=M.paid[id]||0, rem=M.open[id]||0, pu=mrPurOf(x.pid);
    a.push([b.sup,curOf(b.cur),pu?fmt(pu.qty,2)+" "+T(pu.unit)+" "+T(pu.mat):T("Invoice without purchase"),x.date||"",x.due||"",r2(x.amount),r2(pd),rem,rem>0.004&&x.due&&x.due<today?T("Yes"):""]); }));
  M.bal.filter(b=>b.credit>0.004).forEach(b=>a.push([b.sup,curOf(b.cur),T("Paid in advance"),"","","",b.credit,"",""]));
  const b2=xlsBrandRows(P.name+" — "+T("Supplier payments")).concat([[],[bi("Date"),bi("Supplier"),bi("Currency"),bi("Amount"),bi("Exchange rate"),bi("How"),bi("Reference"),bi("By"),bi("Takes off the debt"),bi("Currency")]]);
  (MR.pays||[]).slice().sort((x,y)=>String(x.date).localeCompare(String(y.date))).forEach(x=>b2.push([x.date||"",x.sup||"",curOf(x.cur),r2(x.amount),x.fx||"",T(MR_METHODS[x.method]||x.method||""),x.ref||"",x.by||"",...(s=>[r2(s.amount),curOf(s.cur)])(mrPaySettle(x,M.pay))]));
  const wb=XLSX.utils.book_new(); const w1=XLSX.utils.aoa_to_sheet(a); w1["!cols"]=[{wch:24},{wch:8},{wch:34},{wch:12},{wch:12},{wch:14},{wch:14},{wch:14},{wch:10}]; XLSX.utils.book_append_sheet(wb,w1,"Unpaid invoices");
  const w2=XLSX.utils.aoa_to_sheet(b2); w2["!cols"]=[{wch:12},{wch:24},{wch:8},{wch:14},{wch:10},{wch:14},{wch:18},{wch:14},{wch:16},{wch:8}]; XLSX.utils.book_append_sheet(wb,w2,"Supplier payments");
  try{ await downloadsCap.save({filename:safeFile(brandName()+" - "+P.name)+" - Unpaid invoices.xlsx",data:new Blob([XLSX.write(latinBook(wb),{bookType:"xlsx",type:"array"})],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})}); toast(T("Excel file ready")); }catch(e){ dlFail(e); } }

/* ---------------- where they show ---------------- */
// the cash book: what is owed to suppliers (not yet money spent)
function mrOwedCard(){ if(!hasPerm("cash")||!mRead(P,"purchases","invoices","supPays")) return ""; const M=mrMoney(); const tot=pZ(); let n=0, od=0; M.bal.forEach(b=>{ if(b.owed>0.004){ tot[b.cur]+=b.owed; n++; if(b.overdue) od++; } }); if(!n) return "";
  return "<div class='card mr-owed-card'><div class='card-h'><h3>"+h(T("Owed to suppliers"))+"</h3><button class='btn small ghost' data-act='cashView' data-v='owed'>"+h(T("Unpaid invoices"))+" →</button></div><p class='mr-owed-sum'><b class='num'>"+h(fmtPair(tot))+"</b> · "+n+" "+h(T(n===1?"supplier":"suppliers"))+(od?" · <span class='chip bad'>"+od+" "+h(T("overdue"))+"</span>":"")+"</p><p class='hint'>"+h(T("Bought on credit: it counts as money spent when the supplier is paid."))+"</p></div>"; }
{ const _rb=renderBook; renderBook=function(){ const s=_rb(), c=mrOwedCard(); if(!c) return s; const i=s.indexOf("<div class='card'>"); return i<0?s+c:s.slice(0,i)+c+s.slice(i); }; }
// the Material requests tab: a summary for people who handle money
// what was not read is not "0"
function mrMoneyTop(){ if(mrIsSite()||!hasPerm("cash")||!isPriceRole()) return ""; if(!mRead(P,"purchases","invoices","supPays")) return "<div class='card mr-money'><div class='card-h'><h3>"+h(T("Invoices and payments"))+"</h3></div><p>"+h(T(PAY_BAD))+"</p></div>"; const I=MR.invs||[]; const chk=I.filter(i=>!i.checked).length, ent=I.filter(mrInvEnter).length, miss=(purchases||[]).filter(p=>p.v&&p.invTodo).length;
  const M=mrMoney(); const tot=pZ(); let od=0; M.bal.forEach(b=>{ if(b.owed>0.004){ tot[b.cur]+=b.owed; if(b.overdue) od++; } }); const owed=tot.IQD>0.5||tot.USD>0.005;
  if(!chk&&!ent&&!miss&&!owed) return "";
  return "<div class='card mr-money'><div class='card-h'><h3>"+h(T("Invoices and payments"))+"</h3></div><div class='mr-ob'><div><span>"+h(T("To check"))+"</span><b class='num'>"+chk+"</b></div><div class='"+(ent?"up":"")+"'><span>"+h(T("Amount to enter"))+"</span><b class='num'>"+ent+"</b></div>"+
    "<div class='"+(miss?"up":"")+"'><span>"+h(T("Missing an invoice"))+"</span><b class='num'>"+miss+"</b></div><div class='"+(od?"up":"")+"'><span>"+h(T("Owed to suppliers"))+"</span><b class='num'>"+h(fmtPair(tot))+"</b>"+(od?"<em>"+od+" "+h(T("overdue"))+"</em>":"")+"</div></div>"+
    "<div class='btn-row'><button class='btn small' data-act='mrGoCash' data-v='inv'>"+h(T("Invoices"))+"</button><button class='btn small ghost' data-act='mrGoCash' data-v='owed'>"+h(T("Unpaid invoices"))+"</button></div></div>"; }
MR_TOP.push(mrMoneyTop);
// Documents → a folder that lists the invoice PDFs (for people who see documents and prices)
const mrInvFolderOn=()=>!mrIsSite()&&!sharedMode&&isPriceRole()&&hasPerm("docs");
{ const _rd=renderDocs; renderDocs=function(){ let s=_rd(); if(!mrInvFolderOn()) return s; const all=MR.invs||[];
  const btn="<button type='button' class='sp"+(docFolder==="Invoices"?" on":"")+"' data-act='docFolder' data-v='Invoices'>"+h(T("Invoices"))+" <span class='num muted'>"+all.length+"</span></button>";
  s=s.replace("</div><input type='search' class='doc-q'",btn+"</div><input type='search' class='doc-q'"); if(docFolder!=="Invoices") return s;
  const cut=s.indexOf("<div class='empty-card'>"); if(cut>=0) s=s.slice(0,cut);
  const q=docQ.trim().toLowerCase(); const I=all.filter(i=>!q||((i.name||"")+" "+(i.sup||"")).toLowerCase().indexOf(q)>=0).sort((a,b)=>(b.at||0)-(a.at||0));
  if(!I.length) return s+"<div class='empty-card'><h3>"+h(T("No invoices yet"))+"</h3><p>"+h(T("Invoice photos from the buyer and the storekeeper are kept here as PDFs."))+"</p></div>";
  return s+"<div class='doc-grid'>"+I.map(i=>"<div class='doc-c'><a class='doc-th'"+fileLink(i)+">"+docIcon({mime:"application/pdf",name:i.name,url:i.url})+"</a><div class='doc-m'><b class='notr' dir='auto' title='"+h(i.name||"")+"'>"+h(i.name||"")+"</b>"+
    "<span class='muted small'>"+h(T(i.from==="store"?"Storekeeper":"Buyer"))+" · @"+h(i.by||"")+" · "+h(mrDay(i.at))+(i.sup?" · "+h(i.sup):"")+"</span><span class='btn-row'>"+(fileUrl(i)?"<a class='btn small ghost'"+fileLink(i)+">"+h(T("Open"))+"</a>":"")+"</span></div></div>").join("")+"</div>"; }; }
Object.assign(ACT,{ mrInvF:d=>{ mrInvFilter=d.v; render(); }, mrInvCheck:d=>mrInvCheck(d.id), mrInvEdit:d=>mrInvEdit(d.id), mrFix:d=>mrFixForm(d.id), mrPay:d=>mrPaySupplier(d.k,d.t||null), mrRate:d=>mrRate(d.col,d.id), mrDelPay:d=>mrDelPay(d.id),
  mrRemindInv:d=>mrRemindInv(d.id), mrExportOwed:()=>mrExportOwed(), mrGoCash:d=>{ if(!tabAllowed("cash")) return; tab="cash"; cashView=d.v; render(); } });
["mrInvF","mrInvCheck","mrInvEdit","mrFix","mrPay","mrRate","mrDelPay","mrRemindInv","mrExportOwed","mrGoCash"].forEach(a=>RO_ACTS.add(a));
