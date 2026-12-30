/* ============================================================
   v3.2.3 — WHAT OTHER PEOPLE WRITE IS NOT BELIEVED
   Everybody who has the link of a site can write into its records,
   a client answers over his link, several people keep the books of a
   team, and a page that was cut off can leave something odd behind.
   Every such record is put into its right form once, as it comes in
   (formed in features4.js): a list is a list, a text a text, a number
   a number. So a damaged record can make nonsense of itself, but it
   can no longer shut a screen for everybody.

   name!  a text that is always there      name?  a text or nothing
   name#  a number or nothing              name=  a number that is always there
   name~  yes or no, left alone            name|  a number, or an amount with its currency as a text
   name[] a list of texts                  name[a! b#]  a list of records
   name{} a record of its own, or nothing  name{a? b#}  one whose fields are looked at too
   name@  a day (2026-12-01), "" when it is none
   *      every other field is a text
   A new field of these collections belongs in here and into the full records of
   boq/tests/form_samples.js: every browser test (tests_mr/mr_lib.js) names the ones
   it does not find. A field with the wrong mark LOSES what stands in it.
   Without screen or database.
   ============================================================ */
const {formAt,fit,formUnknown,projAt}=(()=>{
const WHO="by! uid? role? createdAt# at#", MAT="k? mat! unit! qty#", CUR="cur? fx#", PIC="photos[id? url!]", CHK="items[t! r? note?]";
// what a daily report says; its earlier versions (hist) say the same
const SAID=`progress[trade! pct# prev#] materials[mat! unit! qty# rec# extra~] labour[trade! workers# days#] deliveries[${MAT} supplier? sup? note?] conc[t? g? way?] note?`;
// what the client sent after the office had answered (features15.js)
const LATE="clientLate{decision? answer? by? at# seen#}";
// a variation as it stood once: the approved one (ok) and the ones the client answered (hist)
const VO="rev# title? kind? amount# cur? status? by? at# note? client# curs[]";
const FORM={
  // the link of a site: w/<key>/x/…
  "w.r":`kind? date@ loc! locName? status? ${WHO} late# clk# ${PIC} ${SAID} again? rev# corrAt# hist[at# by? date? loc? locName? ${SAID}] wdAt# wdBy? revNote? reviewedBy? reviewedAt#`,
  "w.s":`type! src? pid? ${MAT} date@ ${WHO} supplier? note? loc? locName? needBy? status? readyAt# readyBy? to? reqId? grp? job{loc? trade? taskId? conc[g? way? vol# q#]} appr? v# apprBy? apprAt# qty0# rejNote? inId? counted# cRecv# cOut# cUsed# cLate{in# out# used# del#} blind# late# cancelledBy? cancelledAt#`,
  "w.b":"memberId! username? role? at#",
  "w.att":"date? by? at# *",
  "w.m":`name! username! job? jobTitle? perms[] parent? role? createdAt# by? codeHash? uid? joinedAt# pv# phone?`,
  "w.ma":`text! who? whoName? username? due? meet? status? doneAt# ${WHO}`,
  "w.in":`pid? ${MAT} sup? date@ by! reqIds[] recvQty# createdAt# recvAt# recvBy? lastRecvAt#`,
  "w.iv":"name! url? assetId? pages# size# by! at# inId? pid? sup? mat? k? date@",
  "w.qc":`date@ loc! locName? trade! ${CHK} note? fixBy? assignee? result? ${PIC} ${WHO}`,
  "w.df":`qcId? loc! locName? trade! text! status? fixBy? assignee? fixedAt# fixedBy? closedAt# closedBy? reopened# ${WHO}`,
  "w.sf":`type! date@ loc! locName? ${CHK} note? kind? sev? people? text? action? status? closedAt# closedBy? ${PIC} ${WHO}`,
  "w.bq":`mat! unit! qty# note? loc? locName? status? doneBy? doneAt# ${WHO}`,
  "w.rfi":`subject! question? ref? loc? trade? due? to? status? locName? no= prevId? rev# answer? answeredBy? answeredAt# ${LATE} ${PIC} ${WHO}`,
  "w.sub":`title! maker? spec? note? trade? due? to? status? no= prevId? rev# response? respondedBy? respondedAt# ${LATE} ${PIC} ${WHO}`,
  // the client's answers: sh/<key>/x/a
  "sh.a":"type! ref? no= decision? note? answer? name? username? uid? at# rev# amount| cur? kind? title? curs[]",
  // the books of a project
  certs:"no= status? date@ retentionPct# advancePct# recoveryPct# taxPct# pct{} pp{} ov# vos[id? rev# no# title? kind? amount# cur? pc# pp# pvP{} out~] mos# mosCur? penalties# penCur? createdAt# issuedAt# cur? netP{} payP{} netToDate# toDate# due# payable# paidAt# paidNote? paidBy? sum{} advNote~ ct? by? byName? fxAt#",
  members:"name! username? job? jobTitle? perms[] parent? role? createdAt# by? codeHash? uid? joinedAt# pv# phone?",
  meet:"title! date@ time? place? att[] agenda? notes? dec[] next? actions[id? text! kind? ref? who? whoName? due? status?] no= by? createdAt#",
  receipts:`kind? cat? certId? workerId? amount# tol# ${CUR} date@ from? note? imported? by? createdAt#`,
  imports:"batch! kind! rows= plan# src? by? at#",
  expenses:`cat? desc? amount# ${CUR} date@ paidTo? imported? by? createdAt#`,
  workers:"name! trade? phone? wage# cur? otRate# active~ imported? createdAt# closedAt# closedBy? closedAdv# closedWeeks{} leftAt?",
  advances:`workerId! amount# ${CUR} date@ note? by? createdAt#`,
  wagePays:`workerId! from@ to@ days# ot# otRate# gross# deduct# net# ${CUR} date@ note? extra~ imported? by? createdAt#`,
  invoices:`name! url? assetId? pages# size# from? by? at# pid? inId? sup? mat? k? date@ due? amount# ${CUR} second~ checked~ checkedBy? checkedAt# collectedBy? collectedAt# editedBy? editedAt#`,
  purchases:`${MAT} price# ${CUR} total# supplier? date@ note? by? createdAt# v# pay? due? reqIds[] inv? invTodo~ fixedBy? fixedAt#`,
  supPays:`sup! supKey? amount# tol# forCur? ${CUR} date@ method? ref? note? target? by? createdAt#`,
  subs:"name! trade? phone? amount# cur? retPct# auto~ pct# scope? createdAt#",
  subPays:`subId! amount# tol# ${CUR} date@ note? loc? by? createdAt#`,
  variations:`title! kind? amount# cur? ref? date@ status? no= rev# ok{${VO}} hist[${VO}] clientBy? clientAt# createdAt#`,
  versions:"name! createdAt# by? currency? curs[] direct# tender# directP{} tenderP{} markups{} lines[trade! surface? desc! unit! q# amt# amtP{} mat# lab#]",
  equip:"name! owned~ rate# cur? per? olds[to@ rate# cur? per?] createdAt#",
  equipLog:`equipId! date@ qty# rate# ${CUR} per? fuelL# fuelPrice# fuelCur? loc? trade? note? by? createdAt#`,
  quotes:`${MAT} supplier? price# cur? date@ note? by? createdAt#`,
  pchecks:`${MAT} reqIds[] quotes[sup! price# cur?] photo{id? url?} note? status? by! at# ans? ansBy? ansAt#`,
  otasks:"title! assignee? by? due? note? status? meet~ createdAt# doneAt#",
  tasks:"name! loc! trade? start@ end@ assignee? pct# createdAt#",
  diary:`date@ weather? workers# work? issues? ${PIC} by? createdAt#`,
  docs:"name! folder? site~ note? group? ver# url? assetId? mime? size# by? at#",
  guar:"kind? ref? bank? benef? amount# cur? issue? exp? note? commPct# fee# margin# status? hist[from? to? at# by?] closedOn? by? createdAt#"
};
const parse=s=>{ let i=0; const go=end=>{ const f={L:[],rest:false}; for(;i<s.length&&s[i]!==end;){ if(s[i]===" "){ i++; continue; } if(s[i]==="*"){ f.rest=true; i++; continue; } const k=/^\w+/.exec(s.slice(i))[0], t=s[i+k.length], c={"[":"]","{":"}"}[t]; i+=k.length+1; const x=c?go(c):null; if(c) i++; f.L.push({k,t,in:x&&x.L.length?x:null}); } return f; }; return go(); };
const MADE={}, own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k), made=n=>!own(FORM,n)?null:own(MADE,n)?MADE[n]:MADE[n]=Object.assign(parse(FORM[n]+(n.includes(".")?"":" cj?")),{name:n});
// the form of a list or of one record in it; null = not one of these
function formAt(path){ const s=String(path).split("/"), n=s.length; if(s[0]==="w"&&s[2]==="x"&&(n===4||n===5)) return made("w."+s[3]); if(s[0]==="sh"&&s[2]==="x"&&s[3]==="a"&&(n===4||n===5)) return made("sh.a");
  const at=s[0]==="t"&&s[2]==="x"&&s[3]==="meta"||s[0]==="u"&&s[2]==="p"?4:0; return at&&(n===at+1||n===at+2)?made(s[at]):null; }
const rec=v=>!!v&&typeof v==="object"&&!Array.isArray(v), END=1e15;
// texts are used as keys ({trade:[…]}): a word like "constructor" is there in every object already. It gets a mark that nobody sees
const word=v=>v in Object.prototype?v+"\u200b":v;
const text=v=>typeof v==="string"?word(v):typeof v==="number"&&isFinite(v)?String(v):"";
const day=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\d/.test(v)&&!isNaN(Date.parse(v.slice(0,10)))?v:"";
const count=v=>{ const x=typeof v==="number"?v:typeof v==="string"?parseFloat(v):NaN; return isFinite(x)&&Math.abs(x)<END?v:0; };
const one=(t,v,f)=>{ if(t==="~"||t==="|"&&typeof v==="string") return v; if(t==="!") return text(v); if(t==="@") return day(v); if(t==="[") return !Array.isArray(v)?[]:f?v.filter(rec).map(x=>fit(f,x)):v.filter(x=>typeof x==="string"); if(v==null) return t==="="?0:v; return t==="?"?text(v):t==="#"||t==="="||t==="|"?count(v):!rec(v)?null:f?fit(f,v):v; };
function fit(f,d){ const o=Object.assign({},d); for(const e of f.L) if("!@=".includes(e.t)||own(o,e.k)) o[e.k]=one(e.t,o[e.k],e.in); if(f.rest){ const K=f.K||(f.K=new Set(f.L.map(e=>e.k))); for(const k in o) if(!K.has(k)&&o[k]!=null) o[k]=text(o[k]); } return o; }
// for the tests: the fields of a record that its form does not know
function formUnknown(path,d){ const f=formAt(path), out=new Set(); const go=(f,d,at)=>{ for(const k in d){ const e=f.L.find(x=>x.k===k); if(!e){ if(!f.rest) out.add(at+k); } else if(e.in) (e.t==="["?Array.isArray(d[k])?d[k]:[]:[d[k]]).filter(rec).forEach(x=>go(e.in,x,at+k+(e.t==="["?"[].":"."))); } }; if(f) go(f,d,f.name+"."); return [...out]; }
// the record of a project itself (what is open, the cards on Home): the start is a day or empty, its three names are texts. Its other fields can do no harm and are left alone
const projAt=path=>/^(u\/[^/]+\/p(\/[^/]+)?|t\/[^/]+\/x\/meta)$/.test(path)?d=>{ const o=Object.assign({},d); if(own(o,"startDate")) o.startDate=day(o.startDate); for(const k of ["name","client","location"]) if(o[k]!=null) o[k]=text(o[k]); return o; }:null;
return {formAt,fit,formUnknown,projAt};
})();
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{formAt,fit,formUnknown,projAt});
