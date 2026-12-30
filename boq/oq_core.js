/* ============================================================
   v3.2.2 — the rules of the waiting list
   A change that is not on the server yet lives on this device under a key of its own:
     babyQe_<person>|<id>   waiting to be sent ({st:"now"} = a direct save is under way)
     babyQx_<person>|<id>   the server refused it: stays listed until the person decides
     babyQl_<person>        the tab that is sending just now
     babyQ_<person>         the list of 3.2.1 and older, taken over; babyQi_<person> = which of its entries were taken
   The id gives the order: 14 digits time . 5 digits counter . mark of the tab.
   OQ.length = how many wait: the stored contract asks for it before it fixes the bill (features.js, features2.js).
   Nothing here touches the page: storage, clock, network and messages come in through env
   (features13.js in the app, tests/oq_core.test.js in the tests).
   ============================================================ */
const OQ_YOUNG=20000, OQ_LEASE=25000, OQ_STUCK=90000;
// writes the app makes by itself: when they are refused there is nothing the person could do about them
const OQ_SUMS=new Set(["grandPair","grandTotal","directTotal","totalArea","roomCount","floorCount","unitCount","updatedAt","moneyAt","progressPct","sum","fxAt","progNote","siteV","concChk","siteChunks","shareChunks"]), OQ_MARK=new Set(["paidBy"]), OQ_MAKE=new Set(["making"]), OQ_SEEN=new Set(["lastSeenAt","lang","errAt","errN"]);
function oqQuiet(o){ /*w:if(o.calc&&o.op==="update") return true; :w*/const p=o.path, only=set=>o.op==="update"&&Object.keys(o.data||{}).every(k=>set.has(k));
  return /\/(log|err)\/[^/]+$/.test(p)||o.op!=="delete"&&(/^sh\/[^/]+\/x\/(?!a\/)/.test(p)||/^w\/[^/]+\/x\/(meta|c\w+)$/.test(p))
    ||/^(u\/[^/]+\/p\/[^/]+|t\/[^/]+\/x\/meta)$/.test(p)&&only(OQ_SUMS)||/\/certs\/[^/]+$/.test(p)&&only(OQ_MARK)||/^u\/[^/]+$/.test(p)&&only(OQ_SEEN)||/\/(floors|units|rooms)\/[^/]+$/.test(p)&&only(OQ_MAKE); }
// published copies, always written whole: only the newest one has to be sent. A copy for a link (linkCopy in actions.js) consists of parts and of a door that names them, and carries link = [record of the project, field, number of the copy]
const oqWhole=o=>o.op==="set"&&(/^w\/[^/]+\/x\/(meta|c\w+)$/.test(o.path)||/^sh\/[^/]+\/x\/(?!a\/)/.test(o.path));
const oqCopyOf=(x,o)=>!!(x.link&&o.link)&&x.link[0]===o.link[0]&&x.link[1]===o.link[1];
const oqHash=s=>{ let a=0x811c9dc5,b=0x1000193; for(let i=0;i<s.length;i++){ const c=s.charCodeAt(i); a=Math.imul(a^c,0x01000193); b=Math.imul(b+c,0x5bd1e995)^(b>>>13); } return (a>>>0).toString(36)+(b>>>0).toString(36); };
const oqCopy=v=>v==null?null:JSON.parse(JSON.stringify(v));
// ---------- "Try again" ----------
// What the server held when a change was refused is kept with it as marks (was: field -> mark, null = no record, missing = it could not be read).
// Before the change is sent again, oqAgain compares them with what the server holds now: work saved later is never written over without a question.
const oqMark=v=>oqHash(JSON.stringify(v===undefined?null:v,(k,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.keys(x).sort().reduce((a,n)=>{ a[n]=x[n]; return a; },{}):x));
const oqMarks=d=>{ if(d==null) return null; const m={}; Object.keys(d).forEach(k=>{ m[k]=oqMark(d[k]); }); return m; };
const oqTech=k=>OQ_SUMS.has(k)||/^(at|by|sortOrder)$|(At|By)$/.test(k);   // written along by the app: nobody is asked about them
// {o}: send this (it may hold less than the change did) | {skip}: nothing left to send | {ask:{field:[his value, saved now]}} | {ask:"gone"}: the record was deleted
const oqMade=p=>/\/(att|log)\/[^/]+$/.test(p);   // a day of attendance, a day of the activity log: the first mark makes its record (oqPut)
// Two devices may make such a record in the same second. Who finds that it was made meanwhile adds to it; who made it looks once more a moment later, and when the other device has written its whole record over his mark, he adds again what he has entered in that record since (oqNew), but not what he has taken back himself (Undo writes the whole record without it, or deletes it).
// The second look comes after 16 seconds: on a slow line that much can lie between the question of the other device and its record (a save is given up after 15)
const oqNew=new Map();
async function oqPut(ref,op,path,a,env){ try{ const r=await ref[op](...a), n=oqNew.get(path); if(n){ if(op==="update") Object.assign(n,a[0]); else Object.keys(n).forEach(k=>{ if(op==="delete"||!(k in a[0])) delete n[k]; else n[k]=a[0][k]; }); } return r; }catch(e){ if(op!=="update"||!env.made(path)||env.net(e)) throw e; if((await ref.get()).exists) return ref.update(...a); }
  const r=await ref.set(...a), mine=Object.assign({},a[0]), look=async()=>{ const s=await ref.get(), d=s.exists?s.data():{}, gone=Object.keys(mine).filter(k=>!(k in d)); if(gone.length) await ref.update(ugPick(mine,gone)); }; oqNew.set(path,mine);
  env.wait(3000).then(look).catch(()=>{}); env.wait(16000).then(look).catch(()=>{}).then(()=>{ if(oqNew.get(path)===mine) oqNew.delete(path); }); return r; }
function oqAgain(o,cur){ const was=o.was, d=o.data||{}, same=k=>was!=null&&was[k]===(k in cur?oqMark(cur[k]):undefined);
  if(cur==null) return o.op==="delete"?{skip:1}:o.op==="update"&&!oqMade(o.path)?{ask:"gone"}:{o};
  if(o.op==="delete") return o.yes||was&&Object.keys(Object.assign({},was,cur)).every(k=>oqTech(k)||same(k))?{o}:{ask:{}};
  if(!o.yes&&was&&Object.keys(Object.assign({},was,cur)).every(same)) return {o};   // nothing happened since
  const diff=Object.keys(d).filter(k=>!(k in cur)||oqMark(cur[k])!==oqMark(d[k])), later=k=>k in cur&&!same(k), ask={}; let send=diff;
  if(!o.yes){ if(o.op==="set"&&was===null) send=diff.filter(k=>!(k in cur));   // a new record that somebody has gone on with: only what is missing in it
    else { diff.forEach(k=>{ if(later(k)&&!oqTech(k)&&!(o.fill||[]).includes(k)) ask[k]=[d[k],cur[k]]; }); if(Object.keys(ask).length) return {ask}; send=diff.filter(k=>!later(k)); } }
  if(!send.length) return {skip:1}; const x={}; send.forEach(k=>{ x[k]=d[k]; }); return {o:Object.assign({},o,{op:"update",data:x})}; }

// ---------- Undo ----------
// What one step did to one record: {path, old, now, f}. old = what stood there before, now = what the step left there (null = no record),
// f = the fields it wrote (null = it made or deleted the record; then old and now are the whole record).
// A step is taken back as a whole, and only while everything it wrote still stands there: what somebody else saved later is never written over.
// Sums and stamps that the app writes along do not count for that: they stay as the last one left them.
const UG_KEYS=new Set(["siteKey","siteOld","siteWas","shareKey","clientKey","teamKey","teamOwner","teamSince","curs","convJob"]);   // links, keys and currencies of a project: never taken back
// An issued certificate is a paper (below): only its issuing and the marks of its payment are taken back. The issuing (o.rest) only while nothing else in it has changed since:
// it may be paid by now, or the draft may hold other percentages than the ones that were issued
const oqCert=p=>/\/certs\/[^/]+$/.test(p), ugRest=(d,f)=>oqMark(ugPick(d,Object.keys(d).filter(k=>!f.includes(k)&&!/^updated(At|By)$/.test(k))));
const ugSame=(a,b)=>oqMark(a)===oqMark(b), ugPick=(d,f)=>{ const o={}; f.forEach(k=>{ if(k in d) o[k]=oqCopy(d[k]); }); return o; };
// what is known of a record after one more write of the step: w = the whole record, otherwise d holds the fields written
function ugNow(n,op,data){ if(op!=="update") return {w:true,d:op==="delete"?null:oqCopy(data)}; return n&&n.d?{w:n.w,d:Object.assign({},n.d,oqCopy(data))}:{w:false,d:oqCopy(data)}; }
// null = the step changed nothing here. proj: the record of the project itself
function ugOp(path,old,n,proj){ if(!n) return null; if(old===null||n.d===null) return old===null&&n.d===null?null:{path,old,now:n.d,f:null};
  const f=[...new Set((n.w?Object.keys(old):[]).concat(Object.keys(n.d)))].filter(k=>!(proj&&UG_KEYS.has(k))&&!ugSame(old[k],n.d[k])); return f.length?Object.assign({path,old:ugPick(old,f),now:ugPick(n.d,f),f},oqCert(path)&&f.includes("status")?{rest:ugRest(old,f)}:null):null; }
const ugSums=op=>!!op.f&&op.f.every(k=>OQ_SUMS.has(k));   // a step of such records only is no step for the button
// cur = what stands there now. {no}: changed later, nothing may be taken back | {act:"set"|"update"|"delete", data, redo} | {}: nothing to do here. sums: somebody else counted meanwhile
function ugBack(op,cur){ const path=op.path, whole=(a,b)=>Object.keys(Object.assign({},a,b)).every(k=>OQ_SUMS.has(k)||/^(at|by|sortOrder|updatedBy)$/.test(k)||ugSame(a[k],b[k]));
  if(!op.f){ if(op.old===null) return cur===null?{}:whole(op.now,cur)?{act:"delete",redo:{path,old:oqCopy(cur),now:null,f:null}}:{no:true};
    return cur===null?{act:"set",data:oqCopy(op.old),redo:{path,old:null,now:oqCopy(op.old),f:null}}:whole(op.old,cur)?{}:{no:true}; }
  if(cur===null||(op.rest===undefined?oqCert(path)&&cur.status==="issued"&&!op.f.every(k=>OQ_PAID.has(k)):ugRest(cur,op.f)!==op.rest)) return {no:true}; const own=op.f.some(k=>!oqTech(k)), f=[]; let sums=false;
  for(const k of op.f){ if(ugSame(cur[k],op.old[k])) continue; if(ugSame(cur[k],op.now[k])){ f.push(k); continue; } if(OQ_SUMS.has(k)) sums=sums||k!=="updatedAt"; else if(!own||!oqTech(k)) return {no:true}; }
  if(!f.length) return {sums}; const data=ugPick(op.old,f), gone=f.filter(k=>!(k in op.old)), redo={path,old:ugPick(cur,f),now:ugPick(op.old,f),f}; if(op.rest!==undefined) redo.rest=ugRest(cur,f);
  if(!gone.length) return {act:"update",data,redo,sums}; const d=Object.assign(oqCopy(cur),data); gone.forEach(k=>{ delete d[k]; }); return {act:"set",data:d,redo,sums}; }

// ---------- An issued certificate is a paper, a rejected report is closed ----------
// A page that still shows the draft (left open on another device, or without signal) does not change it any more, issue it again or delete it ({draft:1} comes with that button).
// What is said about its payment goes through, and the deletion of a whole project. Undo and Redo of the issuing are sent only while the certificate is still the one they looked at (o.as below).
// The same for the correction and the withdrawal of a report the office has rejected meanwhile; what the office itself decides goes through.
// oqPaper: such a change is looked at once more on the server before it is sent. oqShut: why it is not sent
const OQ_PAID=new Set(["paidAt","paidBy","paidNote"]), OQ_ISSUED="the certificate is issued", oqRep=p=>/^w\/[^/]+\/x\/r\/[^/]+$/.test(p);
const oqPaper=o=>{ const d=o.data||{}; return oqCert(o.path)?o.op==="delete"&&!!d.draft||o.op==="set"&&d.status==="draft"||o.op==="update"&&!Object.keys(d).every(k=>OQ_PAID.has(k)):oqRep(o.path)&&o.op==="update"&&(d.corrAt!=null||d.wdAt!=null); };
const oqShut=(o,cur)=>!cur?"":oqCert(o.path)?cur.status==="issued"?"issued":"":cur.status==="rejected"?"rejected":"";
// A correction holds the version it was made from as the last one of its history. Is another one standing there now ("later"), it asks: null = nothing happened. The person's own correction before it, also one still waiting, is that version
const OQ_REP=["by","date","loc","locName","progress","materials","labour","deliveries","conc","note"], oqFix=o=>oqRep(o.path)&&o.op==="update"&&(o.data||{}).corrAt!=null&&!!(o.data.hist||[]).length, oqVer=r=>r.corrAt||r.createdAt;
function oqLater(o,cur){ const d=o.data, L=d.hist, ask={}; if(oqVer(cur)==null||cur.corrAt===d.corrAt||oqVer(cur)===L[L.length-1].at) return null; OQ_REP.forEach(k=>{ if(k!=="by"&&k!=="locName"&&k in d&&!ugSame(d[k],cur[k])) ask[k]=[d[k],cur[k]]; }); return Object.keys(ask).length?ask:null; }
// what is written: the version that stands there goes into the history, and its photos stay
function oqFixed(d,cur){ if(oqVer(cur)==null) return d; const v={at:oqVer(cur)}, u=(d.photos||[]).map(p=>p&&p.url); OQ_REP.forEach(k=>{ if(cur[k]!=null) v[k]=cur[k]; }); return Object.assign({},d,{rev:(+cur.rev||0)+1,hist:(cur.hist||[]).concat([v])},d.photos?{photos:(cur.photos||[]).filter(p=>p&&!u.includes(p.url)).concat(d.photos)}:null); }
const oqStands=(o,cur)=>!!cur&&o.op==="update"&&Object.keys(o.data).every(k=>ugSame(cur[k],o.data[k]));   // the server had taken it, only the answer was lost

// Two people entered the same part of a delivery or of a request: [who, how much], or null when the record there is his own or there is none
const oqTwin=(o,cur)=>cur&&cur.uid!==o.data.uid?{twin:[cur.by||"",cur.qty]}:null;
// the same for another quantity, which has another name. o.near = [field, id, what had come before]: L holds the movements of that place; is there more by now for this delivery or request, and from somebody else, he is asked too
const oqNear=(o,L)=>{ const [f,id,was]=o.near, S=L.filter(x=>x[f]===id&&x.type===o.data.type), n=S.filter(x=>x.uid!==o.data.uid).sort((a,b)=>(+b.createdAt||0)-(+a.createdAt||0))[0]; return n&&S.reduce((a,x)=>a+(+x.qty||0),0)>was+1e-6?{twin:[n.by||"",n.qty]}:null; };
// a new record that waited longer than a minute says so (late): the report of a phone without a signal may be older than a stock count that did not know it (stockOf)
const oqLateMark=(o,at)=>o.late&&o.op==="set"&&at-o.t>60000?Object.assign({},o,{data:Object.assign({},o.data,{late:1})}):o;

// ---------- The site link is reset ----------
// What a record at the old link still has to bring to its copy at the new one: {set} = it is missing there, {update} = what was changed at the old link after it was copied, null = nothing.
// had = the record as it was copied; what was changed at both links stays as it is at the new one. Without had (an interruption since then) what is missing at the new one comes along, and of
// what differs the record with the later time stands
const siteStamp=d=>Object.keys(d).reduce((m,k)=>typeof d[k]==="number"&&/^at$|At$/.test(k)?Math.max(m,d[k]):m,0);
function siteLate(old,now,had){ if(!now) return {set:old}; const f=had?Object.keys(old).filter(k=>!ugSame(old[k],had[k])&&ugSame(now[k],had[k])):(later=>Object.keys(old).filter(k=>!(k in now)||later&&!ugSame(old[k],now[k])))(siteStamp(old)>siteStamp(now));
  return f.length?{update:ugPick(old,f)}:null; }

// ---------- a change holds more than what was typed ----------
// All percentages of a draft certificate stand in one field, and its terms are written together. The same for the prices of a material, his own rates, the prices he watches, and in the project the prices of the
// materials, the wages and the plan. o.lines = {field:{line:value}}: only these lines were typed. null = the line goes; is the line itself a record (a trade in the plan), only its typed fields;
// is the field a list of names or of records with an id, 1 = that entry as it stands in the change, at its place there.
// o.fill = fields that are only written along for a record that does not have them. All else stays as the server has it when the change is sent: a colleague, or he himself on another device, may have typed there
// meanwhile. No record there: as this page knows it. A record that does not have the list yet: only the typed lines (update), because the list of this page may hold others that were refused and taken out of "Not saved";
// of a record that is written whole (set) the list of this page, which also holds what an older version had kept in another form (a saved price)
// o.saw = {f, k, v, of}, in a change of a record: only the currency (of) was chosen, for the amount the person saw beside it (the field f, or its line k: v). Stands another amount there by now, somebody else has typed it
// together with its currency: that pair stays, and the page is told (more; out, when it had waited). A record without that field has no amount yet, it gets the one of this page (fill)
const oqSaw=(o,cur)=>{ const s=o.saw, x=s.k==null?cur[s.f]:(cur[s.f]||{})[s.k]; return s.k==null&&x==null||(+x||0)===(+s.v||0); };
const oqName=x=>x&&typeof x==="object"?x.id:x, oqHas=(L,k)=>Object.prototype.hasOwnProperty.call(L,k);
function oqData(o,cur){ if(!cur||!o.lines&&!o.fill) return o.data; if(o.saw&&!oqSaw(o,cur)){ o=Object.assign({},o,{data:Object.assign({},o.data),lines:Object.assign({},o.lines)}); delete o.data[o.saw.of]; delete o.lines[o.saw.of]; } const d=Object.assign({},o.data); (o.fill||[]).forEach(k=>{ if(cur[k]==null) return; if(o.op==="set") d[k]=cur[k]; else delete d[k]; });
  Object.keys(o.lines||{}).forEach(f=>{ const L=o.lines[f], mine=(o.data||{})[f], /*w:D=(o.deep||{})[f], :w*/all=cur[f]!=null?cur[f]:/*w:!D&&:w*/o.op==="update"&&!Array.isArray(mine)?{}:mine;
    if(Array.isArray(all)){ const x=all.filter(e=>!oqHas(L,oqName(e))); (mine||[]).forEach((e,i)=>{ if(oqHas(L,oqName(e))) x.splice(i,0,e); }); d[f]=x; return; }
    const x=Object.assign({},all); Object.keys(L).forEach(k=>{ const v=L[k]; /*w:if(D&&D[k]){ x[k]=oqJoin(x[k],(mine||{})[k],D[k]); return; } :w*/if(v===null) delete x[k]; else x[k]=v&&typeof v==="object"?Object.assign({},x[k],v):v; }); d[f]=x; }); return d; }
// b is an earlier change of the same record, and all that was typed in it was typed again in o: when o has gone through, b is history
const oqIn=(b,o)=>{ const x=oqTyped(b), y=oqTyped(o), L=o.lines||{}, M=b.lines||{}; return b.path===o.path&&b.op==="update"&&o.op==="update"&&b.t<=o.t&&Object.keys(x).every(f=>oqTech(f)||f in y&&(!L[f]||!!M[f]&&Object.keys(M[f]).every(k=>oqHas(L[f],k)))); };
// was, now: the list before and with what was typed
function oqLines(was,now){ const L={}, b=now||{}; if(Array.isArray(now)){ const a=was||[]; a.forEach(x=>{ L[oqName(x)]=null; }); now.forEach(x=>{ if(a.some(y=>ugSame(x,y))) delete L[oqName(x)]; else L[oqName(x)]=1; }); return L; }
  const a=was||{}; Object.keys(Object.assign({},a,b)).forEach(k=>{ if(!(k in b)) L[k]=null; else if(!(k in a)||!ugSame(a[k],b[k])) L[k]=b[k]; }); return L; }
/*@{web
// ---------- two devices in one project ----------
// A change consists of pieces: a field [k], a line of a field [k, l], or one wall or door of a plan [k, l, id]. The other device may have typed some of them later; the rest goes in all the same.
// o.deep = {field: {list: {id: mark}}}: only these entries of that list were typed. mark = what stood there before (null = the entry is new). The server knows one time for the whole list, so each entry is compared here
// o.had = {field: {line: mark}}: the same for the lines of a list the server may know as a whole only (doors and windows that had no names before)
const oqPieces=o=>{ const P=[]; Object.keys(o.data||{}).forEach(k=>{ const L=(o.lines||{})[k], D=(o.deep||{})[k]||{}; if(!L) return void P.push([k]); Object.keys(L).forEach(l=>{ if(D[l]) Object.keys(D[l]).forEach(i=>P.push([k,l,i])); else P.push([k,l]); }); }); return P; };
const oqKey=p=>p.join("/"), oqSeen=v=>v==null?null:oqMark(v), oqAt=(d,p)=>p.reduce((v,n)=>v==null?undefined:Array.isArray(v)?v.find(e=>oqName(e)===n):typeof v==="object"&&oqHas(v,n)?v[n]:undefined,d);
// Fields that say something only together: a price and its currency, a quantity and how it is measured, an exchange rate and its day. They go out, are asked about and are answered together, under the name of the
// first one. Another material (itemId) comes with its name, unit and options; the name or the unit of the same material is a thing of its own. o.along = fields of a change that were only written along with another one
// of their group, as the person saw them
const OQ_SETS={lineItems:[["unitCost","cur"],["labourRate","labCur"],["quantity","qtyMode"],["itemId","item","unit","category","surface","basis","opts"]],p:[["fx","fxAt"]]};
const oqSet=(o,k)=>(OQ_SETS[o.path.split("/").slice(-2)[0]]||[]).find(g=>g.includes(k)&&(g[0]!=="itemId"||!!o.data&&o.data.itemId!==undefined))||[k], oqLead=(o,p)=>p.length>1?oqKey(p):oqSet(o,p[0])[0];
// key = the name of a question, or of one field of it
const oqOf=(b,key)=>{ const g=key.includes("/")?key:oqSet(b,key)[0]; return p=>oqLead(b,p)===g; };
// the list of the server with the entries of this change in their places
const oqJoin=(all,mine,ids)=>{ const x=(all||[]).filter(e=>!oqHas(ids,oqName(e))); (mine||[]).forEach((e,i)=>{ if(oqHas(ids,oqName(e))) x.splice(i,0,e); }); return x; };
// was, now: a plan before and with what was drawn -> what a change of it says of itself ({lines, deep}); nothing before or after: it is written whole
function oqDeep(was,now,f){ f=f||"plan"; if(!was||!now) return {}; const L={}, D={}, isL=v=>Array.isArray(v)&&v.every(e=>e&&typeof e==="object"&&e.id!=null);
  Object.keys(Object.assign({},was,now)).forEach(k=>{ if(ugSame(was[k],now[k])) return; if(!isL(was[k]||[])||!isL(now[k]||[])||!was[k]&&!now[k]){ L[k]=k in now?now[k]:null; return; }
    const a=new Map((was[k]||[]).map(e=>[e.id,e])), b=new Map((now[k]||[]).map(e=>[e.id,e])), d={}; new Set([...a.keys(),...b.keys()]).forEach(i=>{ if(!ugSame(a.get(i),b.get(i))) d[i]=oqSeen(a.get(i)); }); if(Object.keys(d).length){ L[k]=1; D[k]=d; } });
  return Object.assign({lines:{[f]:L}},Object.keys(D).length?{deep:{[f]:D}}:null); }
// Figures the app works out from other fields: the area of a square room or of one with walls, the quantity and the total of a line. Nobody is asked about them; a room that both devices have changed is measured again (R.up)
const oqCalc=(o,cur)=>{ if(o.calc) return ()=>true; const d=Object.assign({},cur,o.data), c=o.path.split("/").slice(-2)[0]; return c==="rooms"?k=>/^(floorAreaM2|wallPerimeterM)$/.test(k)&&(d.shape==="rect"||!!(d.plan&&d.plan.pt)):c==="lineItems"?k=>k==="total"||k==="quantity"&&d.qtyMode==="auto":()=>false; };
const oqOwn=(o,k,calc)=>!oqTech(k)&&!calc(k)&&!(o.fill||[]).includes(k)&&!(o.along||[]).includes(k);   // he typed it himself
// the same change with some of its pieces only. null = nothing is left that he typed
function oqPick(o,want,cur){ const calc=oqCalc(o,cur), x={}, L={}, D={}; let own=false;
  oqPieces(o).forEach(p=>{ if(!want(p)) return; const [k,l,i]=p; x[k]=o.data[k]; if(l!==undefined) (L[k]=L[k]||{})[l]=o.lines[k][l]; if(i!==undefined){ D[k]=D[k]||{}; (D[k][l]=D[k][l]||{})[i]=o.deep[k][l][i]; } if(oqOwn(o,k,calc)) own=true; });
  if(!own) return null; const n=Object.assign({},o,{op:"update",data:x,lines:L,deep:D}); ["lines","deep"].forEach(a=>{ if(!Object.keys(n[a]).length) delete n[a]; }); ["fill","along"].forEach(a=>{ if(n[a]&&!(n[a]=n[a].filter(k=>k in x)).length) delete n[a]; });
  ["ask","seen"].forEach(a=>{ if(!n[a]||typeof n[a]!=="object"||n[a].twin) return; const q={}; oqPieces(n).forEach(p=>{ const k=oqKey(p); if(oqHas(n[a],k)) q[k]=n[a][k]; }); n[a]=q; });
  const P=n.cu&&n.cu[3]&&n.cu[3].prices; if(P){ const N=new Set(Object.keys(L.matPrices||{}).map(k=>k.split("|")[0]).concat(Object.keys(L.wages||{}).map(k=>k==="_default"?"Daily wage":k),"fuelPrice" in x?"Fuel price per litre":[])); n.cu=n.cu.slice(0,3).concat(Object.assign({},n.cu[3],{prices:P.filter(p=>N.has(p[0]))})); }
  return n; }
// was this piece typed in the change y? Of what belongs together one field is enough
const oqTold=(y,p)=>{ const calc=oqCalc(y,null), g=oqLead(y,p); return oqPieces(y).some(q=>p.length>1?!(y.fill||[]).includes(q[0])&&q.length<=p.length&&q.every((n,j)=>n===p[j]):q.length===1&&oqLead(y,q)===g&&oqOwn(y,q[0],calc)); };
// "later": fields = the pieces of this change that were typed later on another device, cur = the record as it stands there.
// again(piece): he has typed it once more himself, in a change that is still behind this one: only that one counts
// -> {rest: what goes out all the same (null = nothing), left: what the person is asked about (null = nothing: the app worked it out by itself, or it was typed again), ask: {piece: [his value, saved now]},
//     free: the server only knew that something else in the plan was drawn later}
function oqSplit(o,fields,cur,again){ const calc=oqCalc(o,cur), there=oqCalc({path:o.path,data:{}},cur), ask={}, G=new Map(), out=new Set(); let free=false; again=again||(()=>false);
  oqPieces(o).forEach(p=>{ const g=oqLead(o,p); G.has(g)?G.get(g).push(p):G.set(g,[p]); });
  G.forEach((L,g)=>{ const named=p=>fields.filter(f=>f.every((n,j)=>p[j]===undefined||p[j]===n)), mine=p=>oqAt(o.data,p), stands=p=>oqAt(cur,p), differs=p=>oqSeen(mine(p))!==oqSeen(stands(p)), hit=L.filter(p=>named(p).length); if(!hit.length) return;
    if(L.every(p=>!oqOwn(o,p[0],calc))||!L.some(differs)) return void out.add(g);
    if(L[0].length===1){ if(!hit.some(p=>differs(p)&&!there(p[0]))) return void(free=true); }   // what stands there was measured by the app, nobody typed it
    else { const p=L[0], [k,l,i]=p, was=i!==undefined?o.deep[k][l][i]:((o.had||{})[k]||{})[l]; if(was!==undefined&&!named(p).some(f=>f.length>=p.length)&&oqSeen(stands(p))===(o.seen&&oqHas(o.seen,g)?oqSeen(o.seen[g][1]):was)) return void(free=true); }   // a wall that he drew once more later rests on this one, so it goes in first
    out.add(g); if(!L.some(again)) L.forEach(p=>{ ask[oqKey(p)]=[mine(p),stands(p)]; }); });
  const gone=p=>out.has(oqLead(o,p)); return {rest:oqPick(o,p=>!gone(p),cur),left:Object.keys(ask).length?oqPick(o,p=>oqHas(ask,oqKey(p)),cur):null,ask,free}; }
// "Try again" and "Use this one". The server of this edition knows when each field was typed and says itself what was changed later. Here only: the record is gone meanwhile, or another value stands there than the one he saw beside his own
function oqAgainNow(o,cur){ if(o.paths) return {o}; if(cur==null) return oqAgain(o,null); const S=o.yes&&o.seen||{}, L=oqPieces(o).filter(p=>{ const k=oqKey(p), n=oqHas(S,k)?oqSeen(oqAt(cur,p)):null; return oqHas(S,k)&&n!==oqSeen(S[k][1])&&n!==oqSeen(oqAt(o.data,p)); }); return L.length?{ask:{},seen:L}:{o}; }
// a deletion of several records in one step: path = the first of them, paths = all
const oqSets=new WeakMap(), oqCovers=(o,p)=>{ if(!o.paths) return o.path===p; let s=oqSets.get(o); if(!s) oqSets.set(o,s=new Set(o.paths)); return s.has(p); }, oqMeets=(a,b)=>b.paths?b.paths.some(p=>oqCovers(a,p)):oqCovers(a,b.path);
//@}*/
const oqTyped=o=>{ const d=Object.assign({},o.data), L=o.lines||{}; Object.keys(L).forEach(f=>{ d[f]=Array.isArray(d[f])?d[f].filter(e=>L[f][oqName(e)]):L[f]; }); (o.fill||[]).forEach(k=>delete d[k]); return d; };   // what the person himself entered, for the list "Not saved"

// held back because the project has other currencies now ("curs") or is gone ("nogo"): what the person entered stays listed, what the app writes along by itself is left out without a word
const oqPair=a=>a==="curs"||a==="nogo";
// the first record of a copy made by hand: held back at once, "Nothing was copied" says it; from the waiting list it is listed, and the lines of the copy stay away with it (o.part)
const oqTop=o=>o.op==="set"&&!!((o.data||{}).making||{}).hand;

function oqMake(env){
  const S=env.storage, TAB=env.tab, now=env.now, me=()=>env.uid()||"", K=(k,u)=>k+"_"+u+"|", byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
  let all=[], waiting=[], bad=[], state="", last="", busy=null, sending="", held=null, half=null;
  const mem=new Map(), badMem=new Map(), fly=new Set(), chain=new Map(), taken=new Set(); let cache=new Map();
  // ---------- storage ----------
  const raw=n=>{ try{ return S.getItem(n); }catch(e){ return null; } }, store=(n,s)=>{ try{ S.setItem(n,s); return true; }catch(e){ return false; } }, del=n=>{ try{ S.removeItem(n); }catch(e){} };
  const names=p=>{ const out=[]; try{ for(let i=0;i<S.length;i++){ const n=S.key(i); if(n&&n.indexOf(p)===0) out.push(n); } }catch(e){} return out; };
  // no room: older versions of the same published copy go first, then the offline copies of site data, the largest first. Nothing else is touched (the days of attendance neither: the next tick is written on top of that copy), and what did not help comes back
  function put(n,s,older){ if(store(n,s)) return true; const gone=[]; let copies=false;
    for(const [k,copy] of (older||[]).map(k=>[k,false]).concat(names("babyC_w/").filter(k=>!/\/x\/att\//.test(k)).map(k=>[k,(raw(k)||"").length]).sort((a,b)=>b[1]-a[1]).map(x=>[x[0],true]))){
      const v=raw(k); if(v==null) continue; gone.push([k,v]); del(k); copies=copies||copy; if(store(n,s)){ if(copies) env.onFreed(); return true; } }
    gone.reverse().forEach(x=>store(x[0],x[1])); return false; }
  function readAll(k,fresh){ const p=K(k,me()), out=[]; names(p).forEach(n=>{ const s=raw(n); if(s==null) return; let c=cache.get(n); if(!c||c.s!==s){ let o=null; try{ o=JSON.parse(s); }catch(e){} c={s,o:o&&o.id&&o.path&&o.op&&o.by===me()?o:null}; } fresh.set(n,c); if(c.o) out.push(c.o); }); return out; }
  // ---------- the list of 3.2.1 ----------
  // An open tab of 3.2.1 keeps its list in memory and writes it whole again: what was taken once is not taken a second time.
  // Entries that find no room stay in the old list and are sent from there.
  const oldKey=()=>"babyQ_"+me();
  function takeOld(){ const s=raw(oldKey()); if(s==null) return []; let L=null; try{ L=JSON.parse(s); }catch(e){} if(!Array.isArray(L)||!L.length){ del(oldKey()); return []; }
    try{ (JSON.parse(raw("babyQi_"+me())||"[]")).forEach(x=>taken.add(x)); }catch(e){}
    // a draft certificate deleted there: only while it is a draft (oqPaper), not when the whole project goes
    const gone=new Set(L.filter(o=>o&&o.op==="delete").map(o=>o.path)), only=o=>o.op==="delete"&&o.data==null&&oqCert(o.path)&&!gone.has(o.path.replace(/\/certs\/[^/]+$/,""))?{draft:1}:o.data==null?null:o.data;
    let t=0; const n={}, left=[]; L.forEach((o,i)=>{ if(!o||!o.path||!o.op) return; const f0=(+o.t||0)+"."+oqHash(o.path+"|"+o.op+"|"+JSON.stringify(o.data==null?null:o.data)), f=f0+"."+(o.n0!=null?o.n0:n[f0]=n[f0]==null?0:n[f0]+1);
      t=o.at0?Math.max(t,o.at0[0]):Math.max(t,+o.t||0); const at=o.at0||[t,i]; if(taken.has(f)) return;
      left.push({f,i,src:Object.assign({},o,{at0:at,n0:+f.split(".")[2]}),o:{id:String(at[0]).padStart(14,"0")+"."+String(at[1]).padStart(5,"0")+".old"+oqHash(f),by:me(),path:o.path,op:o.op,data:only(o),t:+o.t||0,old:f}}); });
    const keep=()=>{ if(!left.length) del(oldKey()); else store(oldKey(),JSON.stringify(left.map(x=>x.src)))||store(oldKey(),JSON.stringify(left.map(x=>L[x.i]))); store("babyQi_"+me(),JSON.stringify([...taken].slice(-2000))); };
    let moved=L.length-left.length;
    while(left.length){ const x=left[0], o=Object.assign({},x.o); delete o.old; if(!store(K("babyQe",me())+o.id,JSON.stringify(o))){ if(!moved) break; keep(); moved=0; continue; } taken.add(x.f); left.shift(); moved++; }
    if(moved) keep();
    return left.map(x=>x.o); }
  function tookOld(o){ taken.add(o.old); takeOld(); }
  // ---------- the list ----------
  // a direct save under way: in this tab we know; of another tab we believe it for 20 seconds (a clock set back does not count as "just begun")
  const young=o=>{ if(o.st!=="now") return false; if(o.tab===TAB) return fly.has(o.id); const a=now()-(o.s||o.t); return a>=-2000&&a<=OQ_YOUNG; };
  function load(){ const u=me(); if(!u){ all=[]; waiting=[]; bad=[]; return; }
    const home=(m,k)=>{ for(const o of [...m.values()]) if(o.by===u){ if(!store(K(k,u)+o.id,JSON.stringify(o))) break; m.delete(o.id); } }; home(mem,"babyQe"); home(badMem,"babyQx");
    const old=takeOld(), fresh=new Map(), mine=(m,k)=>readAll(k,fresh).filter(o=>!m.has(o.id)).concat([...m.values()].filter(o=>o.by===u));
    all=mine(mem,"babyQe").concat(old).sort(byId); bad=mine(badMem,"babyQx").sort(byId); cache=fresh; waiting=all.filter(o=>!young(o)); if(state&&!all.length) state=""; }
  // always behind the last entry, also after the clock was set back
  function newId(){ let t=now(), n=0; const top=[all.length?all[all.length-1].id:""/*w:,bad.length?bad[bad.length-1].id:"":w*/,last].sort()/*o:*/[1]/*:o*//*w:.pop():w*/; if(top&&+top.slice(0,14)>=t){ t=+top.slice(0,14); n=parseInt(top.slice(15,20),10)+1; if(n>99999){ t++; n=0; } } return last=String(t).padStart(14,"0")+"."+String(n).padStart(5,"0")+"."+TAB; }
  function drop(o){ if(o.old) return tookOld(o); mem.delete(o.id); del(K("babyQe",o.by)+o.id); }
  const has=o=>{ load(); return all.some(x=>o.old?x.old===o.old:x.id===o.id); };
  function setState(s,e){ const was=state; state=s; if(s!==was||s) env.onState(s,was,e); }
  // the note of a save under way; it asks for no room of others
  function note(o){ o.st="now"; o.s=now(); if(store(K("babyQe",o.by)+o.id,JSON.stringify(o))) mem.delete(o.id); else mem.set(o.id,o); }
  function keep(o){ delete o.st; delete o.s; const older=oqWhole(o)?all.filter(x=>(x.path===o.path||oqCopyOf(x,o)&&x.link[2]!==o.link[2])&&x.id<o.id&&x.id!==sending&&!young(x)&&oqWhole(x)):[];
    if(put(K("babyQe",o.by)+o.id,JSON.stringify(o),older.filter(x=>!x.old&&!mem.has(x.id)).map(x=>K("babyQe",x.by)+x.id))){ mem.delete(o.id); older.forEach(drop); } else { mem.set(o.id,o); env.onFull(); }
    load(); env.changed(); env.soon(); }
  function refuse(o,e){ const r=Object.assign({},o,e?{why:String(e&&e.message||e||"").slice(0,500),code:String(e&&e.code||""),status:e&&e.status!=null?e.status:null,at:now()}:null); ["st","s","re","old","yes"/*w:,"y","yh","seen","tried":w*/].forEach(k=>delete r[k]);/*w: if(r.op!=="delete") told(r);:w*/
    const n=K("babyQx",o.by)+o.id, s=JSON.stringify(r); if(store(n,s)){ drop(o); return; } drop(o); if(!put(n,s)){ badMem.set(o.id,r); env.onFull(); } }
  // the new record a change belongs to, when the server refused that one: the change has the same reason and can be sent with it. It is not "gone"
  const newOf=o=>o.op==="update"&&bad.find(b=>b.path===o.path&&b.op==="set"&&!b.was&&/*o:*/b.t<=o.t/*:o*//*w:ord(b)<ord(o):w*/)||null, whyOf=b=>({message:b.why,code:b.code,status:b.status});
  // The amount beside the currency he chooses (o.saw) is his own and has not reached the server yet: its save is under way, or it waits here. It goes along, typed like the currency (o.pair). So none of the two entries needs
  // the other one, when that is refused, asked about or taken out of the list. An amount that came along with a new record or with a whole old list was not typed: the currency alone is saved, as for one the server has
  function withAmt(o){ const s=o.saw, L=all.filter(b=>b.path===o.path&&b.op==="update"&&(s.k==null?!!b.fill&&!b.fill.includes(s.f)&&s.f in b.data:!!b.lines&&oqHas(b.lines[s.f]||{},s.k))), b=L[L.length-1]; if(!b) return; const v=s.k==null?b.data[s.f]:b.lines[s.f][s.k]; if((+v||0)!==(+s.v||0)) return;
    if(s.k==null){ o.data[s.f]=v; o.fill=(o.fill||[]).filter(k=>k!==s.f); } else { o.data[s.f]=oqCopy(b.data[s.f]); o.lines=Object.assign({},o.lines,{[s.f]:{[s.k]:v}}); } delete o.saw; o.pair=1; }
  // the server has it now: what the page knows of the server follows
  const took=/*o:*/o=>{ if(env.took) env.took(o); }/*:o*//*w:(o,stand)=>{ if(!env.took) return; if(o.paths) return o.paths.forEach(p=>env.took({op:"delete",path:p,by:o.by,t:o.t})); env.took(o,stand); }:w*/;
/*@{web
  // The order in which things were typed is the order of the ids, not of the clock: that one may have been set back. An entry that is tried again gets a new id and keeps its place in this order (o0)
  const ord=x=>x.o0||x.id;
  const isNew=b=>b.op==="set"&&!b.was&&!b.ask;   // a new record the server refused (or one nobody could look at: it stays whole)
  // the entry b stands in its list with fewer pieces
  function rewrite(b,n,k){ const m=k==="babyQx"?badMem:mem; if(m.has(b.id)||!store(K(k,b.by)+b.id,JSON.stringify(n))) m.set(b.id,n); }
  // What he typed again, or deleted, is history in the older entries: a question about it is answered, and "Try again" cannot bring the old value back
  function told(o){ load(); const less=(L,k,gone)=>L.forEach(b=>{ if(b.id===o.id||b.id===sending||!(ord(b)<ord(o))||!oqCovers(o,b.path)||b.ask&&b.ask.twin||oqPair(b.ask)&&!b.paths) return; if(o.op==="delete") return gone(b); if(b.op==="delete"||isNew(b)) return;
      const n=oqPick(b,p=>!oqTold(o,p)); if(!n) gone(b); else if(oqPieces(n).length<oqPieces(b).length) rewrite(b,n,k); }); less(bad.slice(),"babyQx",forget); less(all.filter(b=>b.re),"babyQe",drop); }
  // The refused new record this change belongs to: the record itself, its project, or the floor, apartment or room it stands in. Without that one it does not go out: it has the same reason, and "Try again" brings both.
  // A deletion always goes out: the record may be there after all, and is it not there, the server says so ("not found" = done)
  const home=o=>{ if(o.op==="delete") return null; const r=/^u\/[^/]+\/p\/[^/]+/.exec(o.path), d=o.data||{}, P=r?[r[0]].concat([["roomId","rooms"],["unitId","units"],["floorId","floors"]].filter(x=>d[x[0]]).map(x=>r[0]+"/"+x[1]+"/"+d[x[0]])):[]; return bad.find(b=>isNew(b)&&b.id!==o.id&&ord(b)<ord(o)&&(b.path===o.path?o.op!=="set":P.includes(b.path)))||null; };
  const homeNo=o=>{ const b=home(o); return b&&Object.assign(new Error(b.why),{code:b.code,status:b.status}); };
//@}*/
  // a refused change went through after all: for the other refused ones of that record, entered after it, that is not "changed later"
  function known(o){ load(); bad.forEach(b=>{ if(b.path!==o.path||/*o:*/b.t<o.t/*:o*//*w:ord(b)<ord(o):w*/) return; if(o.op!=="delete"&&b.ask==="gone") delete b.ask; else if(b.was===undefined) return; if(o.op==="delete") b.was=null; else if(b.was!==undefined) b.was=Object.assign({},o.op==="set"?null:b.was,oqMarks(o.data)); if(badMem.has(b.id)) return; store(K("babyQx",b.by)+b.id,JSON.stringify(b)); }); }
  // ---------- sending ----------
  // one change, tried: "ok" | "net" (no answer) | "signin" | "other" (another person is signed in) | "closed" (the account) | "refused"
  // cur: what stands there, when the server said so just before (undefined = not known; what a page only remembers does not count). more: the server had something this page did not know.
  // stand: the whole record as it stands there now, for a change that holds more than what was typed
/*@{web
  // The server of this edition can answer twice more. "changed": somebody has saved there since this page looked. What stands there now came with the answer, the change is joined to it and sent again; after several times in a row
  // it waits, it is never "refused". "later": some of these pieces were typed later on another device. The others go out at once, he is asked about these (left). Each round begins with the whole change and all that is known to be later (F).
  // Nothing is sent before the account is known to be open (env.may). Direct = typed just now: when more than a minute lies between typing and sending, the device has slept. Then it goes through the list, like all that waited
  const sent=(o,direct)=>{ if(direct){ o.tried=1; return true; } if(!has(o)) return false; if(o.tried||o.old) return true; const n=Object.assign({},o,{tried:1}); if(mem.has(o.id)) mem.set(o.id,n); else store(K("babyQe",o.by)+o.id,JSON.stringify(n)); return true; };   // from here on the server may have it (take)
  async function attempt(first,direct,mine,cur){ const F=[], nameOf=c=>String(first.paths?(first.label||"").split("|")[1]||"":c&&(c.name||c.item)||"").slice(0,90); let o=first, left=null, ask=null, x;
    for(let i=0;i<12;i++){ if(env.may){ const m=await env.may(); if(m) return {r:m}; if(!direct&&!mine()) return {r:"net"}; } if(direct&&now()-first.t>60000) return {r:"net"}; if(!first.once&&!sent(first,direct)) return {r:"ok",gone:1};
      x=await once(o,direct,mine,cur); const e=x.e, c=e&&e.code; if(!x.seen&&c!=="changed"&&c!=="later") return left&&x.r==="ok"?Object.assign(x,{left,ask,more:true,stand:x.stand||(x.o&&x.o.op==="update"&&cur?Object.assign(oqCopy(cur),x.o.data):null)}):x; if(direct&&c==="later") return {r:"net",e};
      cur=x.seen?x.cur:e.stands; F.push(...(x.seen||e.fields||[])); if(c==="changed"){ if(o.add&&cur) return {r:"ok",more:true}; if(cur===null&&o.op==="delete") return {r:"ok",o}; if(!F.length) continue; }
      const own=all.filter(y=>y.id>first.id&&ord(y)>ord(first)&&oqMeets(y,first)), nm=nameOf(cur); if(first.op==="delete") return own.length?{r:"ok",more:true}:{r:"ask",ask:{},left:Object.assign({},first,{nm})};
      const s=oqSplit(first,F,cur||{},p=>own.some(y=>y.op==="delete"||oqTold(y,p))); left=s.left&&Object.assign(s.left,{nm}); ask=s.ask; if(!s.rest) return left?{r:"ask",ask,left}:{r:"ok",more:true}; o=s.free?Object.assign(s.rest,{y:now(),yh:env.heard?env.heard():0}):s.rest; }
    return {r:"net",e:x.e}; }
//@}*/
  async function /*o:*/attempt/*:o*//*w:once:w*/(o,direct,mine,cur){ const pair=async()=>{ const g=o.cu&&env.pair?await env.pair(o):""; return g==="curs"&&o.cu[2]&&!direct&&env.peek&&await env.peek(o)?"in":g; }, as=!!env.peek&&o.as!==undefined, paper=!!env.peek&&oqPaper(o), twin=(!direct||!!o.unseen)&&!!env.peek&&!!o.twin, again=!direct&&!!env.peek&&!!o.add&&(!!o.tried||o.st==="now"), part=!!env.peek&&!!(o.lines||o.fill), look=as||paper||twin||again||part||!direct&&o.re&&env.peek; let more=false, stand=null; const other=async()=>{ const w=await env.who(direct); return w==null?"":w===""?"signin":w!==o.by||o.by!==me()?"other":""; };
    for(let n=0;;n++){ const w=await other(); if(w&&!(w==="signin"&&!n)) return {r:w}; let e=null, r=w;
      if(!w) try{ if(!direct&&o.link&&env.peek){ const p=await env.peek({path:o.link[0]}); if(!mine()) return {r:"net"}; if(!p||p[o.link[1]]!==o.path.split("/")[1]) return {r:"ok",gone:1}; }
        // a line of a copy (o.part = [the first record of the copy, the page that made it]): another device has removed the unfinished copy meanwhile, so nothing of it is sent any more
        if(!direct&&o.part&&env.peek){ const k=o.part.join("|"); if(!half||half.k!==k||Math.abs(now()-half.t)>3000){ const p=await env.peek({path:o.part[0]}); if(!mine()) return {r:"net"}; half={k,t:now(),ok:!!(p&&p.making&&p.making.pg===o.part[1])}; } if(!half.ok) return {r:"ok",gone:1}; }
        // o.cu = [the project, its pair of currencies when this was entered, 1 = a new record, …]: an amount is not written into a project that has other currencies by now, or that is gone. A new record that stands there already was taken before that, only the answer was lost
        const g1=await pair(); if(o.cu&&!direct&&!mine()) return {r:"net"}; if(g1) return g1==="in"?{r:"ok"}:{r:"ask",ask:g1};
        if(o.site&&env.shut){ const g=await env.shut(o,direct); if(g) return {r:"ask",ask:g==="out"?g:"link"}; }   // entered on a phone, and the site link was closed (nobody would read it there), or the person was taken out of the team ("out")
        if(look&&cur===undefined) cur=await env.peek(o); if(look&&!direct&&!mine()) return {r:"net"}; let nr=null; if(twin&&!cur&&o.near&&env.near){ nr=oqNear(o,await env.near(o)); if(!direct&&!mine()) return {r:"net"}; }
        const shut=as?oqMark(cur)===o.as?"":"moved":paper&&oqShut(o,cur), fix=!shut&&paper&&!!cur&&oqFix(o), late=twin&&(oqTwin(o,cur)||nr)||fix&&!o.yes&&oqLater(o,cur), a=shut?oqStands(o,cur)?{skip:1}:{ask:shut}:again&&cur?{skip:1}:late?{ask:late}:fix?cur.corrAt===o.data.corrAt?{skip:1}:{o:Object.assign({},o,{data:oqFixed(o.data,cur)})}:!direct&&o.re&&look?/*w:env.may?oqAgainNow(o,cur)::w*/oqAgain(o,cur):{o}; if(a.ask) return {r:"ask",ask:a.ask/*w:,seen:a.seen,cur:w*/};
        const out=!!(look&&cur&&a.o&&a.o.saw)&&!oqSaw(a.o,cur);   // only a currency, and another amount stands there: it is left out (oqData), so it does not count as sent
        if(a.o){ const d=look?oqData(a.o,cur):a.o.data; if(d!==a.o.data){ const all=Object.assign({},cur,d); more=Object.keys(o.data).some(k=>!ugSame(all[k],o.data[k])); } if(look&&(a.o.lines||a.o.fill)){ a.o=Object.assign({},a.o,{data:d}); delete a.o.lines; delete a.o.fill; delete a.o.saw; stand=oqCopy(Object.assign({},a.o.op==="update"?cur:null,d)); } const g2=look?await pair():""; if(oqPair(g2)) return {r:"ask",ask:g2}; if(!direct) a.o=oqLateMark(a.o,now()); if(!stand||Object.keys(d).length) await env.send(a.o/*w:,look?cur:undefined,direct:w*/); } else if(again) more=true; return {r:"ok",o:a.o,more,stand,out}; }catch(x){ e=x; r=env.saveErr(e); }
      if(r==="signin"&&!n){ const x=await env.renew(); if(x==="ok"){ if(direct){ if(!o.once) note(o); } else if(!mine()) return {r:"net",e}; continue; } return {r:x==="net"?"net":"signin",e}; }
      if(r==="refused"){ const w2=await other(); if(w2) return {r:w2,e}; const a=await env.account(e); if(a!=="open") return {r:a,e};/*w: if(o.op==="delete"&&e.code==="PT404") return {r:"ok",o};:w*/ if(env.gone&&await env.gone(o,e)) return {r:"ask",ask:"nogo",e}; }
      return {r,e}; } }
  // a save from the screen: goes out at once when nothing waits, otherwise joins the list. Throws only when the server refuses it. When it held more than what was typed (lines, fill) the page gets back what went out,
  // the record as it stands there now, and whether some of it is new to this page: {data, now, more}. Nothing when it waits
  // first(id,waits): what has to happen before it is sent (Undo looks up the old value). The change is written down on the device before that
  // how: {lines, fill} (oqData), or {once:1, as}: now or not at all, and only while the record still has the mark as. So Undo writes into a certificate: kept for later, it would meet one that
  // is paid by then, or that a later one rests on. {twin: path}: a record with a fixed name (moveId): when it has waited and meets the one of another person, he is asked; yes saves it under this other name; unseen: the look before the save got no answer in time, so a direct save looks as well. {near}: oqNear. {late:1}: oqLateMark. {of: path}: goes out only with the record of that path. {add:1}: a new record. When it was tried before without an answer (tried), the server may have it and somebody may have gone on with it: then it is not sent again. {link:[record of the project, field, number of the copy]}: a copy for a link; what has waited is left out when the project does not have that link any more (linkNow in actions.js)
  async function write(path,op,data,first,how){ load(); const /*o:*/before=chain.get(path)/*:o*//*w:P=how&&how.paths||[path], B=P.map(p=>chain.get(p)).filter(Boolean), before=B.length?Promise.all(B):undefined:w*/, o=Object.assign({id:newId(),by:me(),tab:TAB,path,op,data:oqCopy(data),t:now()/*w:,h:env.heard?env.heard():0:w*/},oqCopy(how)); if(o.saw) withAmt(o);/*w: if(!o.once&&env.wrote) env.wrote(o);:w*/
    if(o.once){ if(waiting.length||state||!env.online()) throw new Error("offline"); const p=now1(o,before), quiet=p.catch(()=>{}); chain.set(path,quiet); try{ await p; }finally{ if(chain.get(path)===quiet) chain.delete(path); } return; }
    if(waiting.length||state||!env.online()||(!before&&all.some(x=>/*o:*/x.path===path/*:o*//*w:oqMeets(x,o):w*/))){ const f=first&&first(o.id,true); keep(o); if(f) await f.catch(()=>{}); return; }
    fly.add(o.id); note(o); load(); const p=direct(o,before,first), quiet=p.catch(()=>{}); /*o:*/chain.set(path,quiet)/*:o*//*w:P.forEach(q=>chain.set(q,quiet)):w*/;
    try{ return await p; }finally{ fly.delete(o.id); /*o:*/if(chain.get(path)===quiet) chain.delete(path)/*:o*//*w:P.forEach(q=>{ if(chain.get(q)===quiet) chain.delete(q); }):w*/; load(); env.changed(); if(waiting.length&&!all.some(x=>x.id===o.id)) flush(); } }   // what came in behind it goes at once; without an answer the timer tries again
  async function now1(o,before){ await before; const x=await attempt(o,true); if(x.r==="ok"){ took(x.o||o); setState(""); return; } if(!/^(net|ask|refused)$/.test(x.r)) setState(x.r,x.e); throw x.e||Object.assign(new Error(x.ask?"not sent: "+x.ask:"offline"),x.ask?{code:x.ask}:null); }
  const op1=o=>o.op==="set"&&!oqQuiet(o);   // a new record somebody has typed: when the storage is full it stays listed under "Not saved" instead of being lost
  async function direct(o,before,first){ let cur;
    if(first) try{ cur=await first(o.id,false); }catch(e){}
    if(before||first){ await before; if(!has(o)&&now()-o.s>OQ_YOUNG) return; if(state||!env.online()||waiting.some(x=>x.id<o.id)) return keep(o); note(o); }   // two quick saves of one record go one after the other
/*@{web
    // it belongs to a new record that was refused: what he typed stands beside that one, what the app writes along goes without a word
    const no=homeNo(o); if(no){ if(oqQuiet(o)) drop(o); else refuse(o,no); throw no; }
//@}*/
    const x=await attempt(o,true,null,before?undefined:cur); if(x.r==="ok"){ drop(o); took(x.o||o/*w:,x.stand:w*/); /*w:told(o); :w*/setState(""); return x.stand?{data:x.o.data,now:x.stand,more:x.more}:undefined; } if(x.r==="refused"||x.r==="ask"){ if(oqPair(x.ask)&&oqQuiet(o)) return drop(o); if(x.ask==="link"||x.ask==="out"||oqPair(x.ask)&&!o.part&&!oqTop(o)/*w:&&!o.paths:w*/||x.ask&&typeof x.ask==="object"){ refuse(Object.assign({},o,{ask:x.ask})); const c=typeof x.ask==="string"?x.ask:x.ask.twin?"twin":"later"; throw Object.assign(new Error("not sent: "+c),{code:c}); } if(x.r==="refused"&&/*o:*/op1(o)/*:o*//*w:o.op!=="delete"&&!oqQuiet(o):w*/&&env.full&&env.full(x.e)) /*w:{ try{ if(env.peek) o.was=oqMarks(await env.peek(o)); }catch(e){} :w*/refuse(o,x.e);/*w: }:w*/ else drop(o); throw x.e||Object.assign(new Error(x.ask==="issued"?OQ_ISSUED:"not sent: "+x.ask),{code:x.ask}); }
    if(!has(o)&&now()-o.s>OQ_YOUNG) return;   // another tab found the note after 20 seconds and has sent it
    if(o.add) o.tried=1; keep(o); if(x.r!=="net") setState(x.r,x.e); }
  // it belongs to what was held back, so it does not go out alone: a delivery on its way whose purchase (of = its path) is under "Not saved", the number received without the receipt, or the rest of a copy of which one line is. That copy keeps its mark: it was not finished
  const along=o=>bad.some(b=>b.path===o.of&&(oqPair(b.ask)||!!b.ask&&!!b.ask.twin)||oqPair(b.ask)&&!!b.part&&(o.part?o.part[0]===b.part[0]:o.path===b.part[0]&&oqQuiet(o)));
  // one tab sends at a time: by the lock of the browser, or by a note with an end time where there are no locks
  async function one(fn){ const L="babyQl_"+me(), read=()=>{ try{ return JSON.parse(raw(L)||"null"); }catch(e){ return null; } }, take=()=>{ if(!store(L,JSON.stringify({tab:TAB,until:now()+OQ_LEASE}))) del(L); };
    const mine=()=>{ const l=read(); if(l&&l.tab!==TAB) return false; take(); return true; }, run=async()=>{ take(); try{ await fn(mine); }finally{ const l=read(); if(l&&l.tab===TAB) del(L); } };
    if(env.locks){ let got=false; const ask=x=>env.locks.request("babyQ_"+me(),x,async l=>{ if(l){ got=true; await run(); } });
      try{ await ask({ifAvailable:true}); if(!got){ const s=raw(L); if(!s||!held||held.s!==s) held={s,at:now()}; else if(now()-held.at>=OQ_STUCK){ held=null; await ask({steal:true}); } } return; }catch(e){ if(got) return; } }   // the sending tab was put to sleep by the phone: after 90 seconds without a sign of life its turn is over
    const l=read(); if(l&&l.tab!==TAB&&l.until>now()&&l.until<=now()+OQ_LEASE+1000) return;
    take(); await env.wait(120+Math.floor(env.random()*180)); const l2=read(); if(l2&&l2.tab!==TAB) return; await run(); }
  // sends the list, the oldest first. A refused change goes to "Not saved" and the next one follows; every other trouble stops here and keeps all
  function flush(){ return busy||(busy=go().finally(()=>{ busy=null; })); }
  async function go(){ if(!me()) return; load(); if(!all.length) return; const R={sent:0,bad:[],re:[],ask:[],set:[],up:[],out:[]}; let early=false;
    try{ await one(async mine=>{ for(;;){ load(); const o=all[0]; if(!o) break; if(young(o)){ early=true; break; } if(!mine()) break;
        if(along(o)){ drop(o); continue; }
/*@{web
        const no=homeNo(o); if(no){ if(oqQuiet(o)) drop(o); else { refuse(o,no); R.bad.push(o); } load(); env.changed(); continue; }
//@}*/
        sending=o.id; let x; if(o.add&&!o.tried&&!o.old){ const n=Object.assign({},o,{tried:1}); if(mem.has(o.id)) mem.set(o.id,n); else store(K("babyQe",o.by)+o.id,JSON.stringify(n)); } try{ x=await attempt(o,false,mine); }finally{ sending=""; }
        /*w:if(x.left&&x.r==="ok"){ setState(""); if(x.o) took(x.o,x.stand); if(!has(o)) continue; told(o); const n=Object.assign({},x.left,{ask:x.ask}); refuse(n); R.ask.push(n); R.re.push(o); if(x.o) R.up.push(o); } else :w*/if(x.r==="ok"){ drop(o); if(x.o){ took(x.o/*w:,x.stand:w*/); /*w:told(o); if(o.yes&&o.seen&&env.mine) env.mine(o,o.seen); :w*/if(o.re) known(x.o); } if(o.re&&o.pair){ load(); bad.filter(b=>oqIn(b,o)).forEach(forget); } if(x.out) R.out.push(o); else if(!x.gone){ R.sent++; if(o.op!=="delete") R[o.op==="set"?"set":"up"].push(o); } if(o.re||x.more||x.gone&&o.part) R.re.push(o); setState(""); }
        else if(x.r==="ask"){ setState(""); if(!has(o)) continue; if(oqPair(x.ask)&&oqQuiet(o)){ drop(o); continue; } const up=x.ask==="gone"&&newOf(o); if(up){ refuse(o,whyOf(up)); R.bad.push(o); } else { const n=Object.assign({},/*w:x.left||:w*/o,{ask:x.ask}); refuse(n); R.ask.push(n); } }
        else if(x.r==="refused"){ setState(""); if(!has(o)) continue; if(oqQuiet(o)){ drop(o); if(o.link) all.filter(y=>oqCopyOf(y,o)&&y.link[2]===o.link[2]).forEach(drop); } else { if(env.peek&&!o.re){ try{ o.was=oqMarks(await env.peek(o)); }catch(e){} if(!mine()) break; if(!has(o)) continue; } const up=newOf(o); refuse(o,up?whyOf(up):x.e); R.bad.push(o); } }
        else { if(x.r!=="net") setState(x.r,x.e); break; }
        load(); env.changed(); } }); }catch(e){ console.warn("list",e); }
    finally{ load(); env.changed(); if(early) env.soon(); env.onDone(R); } }
  // the person signed in again
  function resume(){ state=""; env.changed(); return flush(); }
  // ---------- "Not saved" ----------
  function forget(o){ badMem.delete(o.id); del(K("babyQx",o.by)+o.id); }
//@{old
  function remove(id){ load(); const b=bad.find(x=>x.id===id); if(b) forget(b); load(); env.changed(); }
  // yes: the person saw what was saved later and wants his own. A new record that was refused goes before the later changes in it
  async function retry(id,yes){ load(); const b=bad.find(x=>x.id===id); if(!b) return false; const up=newOf(b); if(up) await retry(up.id); const o={id:newId(),by:b.by,tab:TAB,path:b.path,op:b.op,data:b.data,t:b.t,re:1,why:b.why,code:b.code,status:b.status,at:b.at}; if(yes&&b.ask&&b.ask.twin) o.path=b.twin; else if(b.twin) o.twin=b.twin; ["lines","fill","saw","pair","site","cu","near","late"].forEach(k=>{ if(b[k]) o[k]=b[k]; }); load(); const b1=bad.find(x=>x.id===id); if(!b1) return false; if(b1.was!==undefined) o.was=b1.was; if(yes) o.yes=1; /*w:o.h=b.h; if(yes){ o.y=now(); o.h=env.heard?env.heard():0; } ["step","label"].forEach(k=>{ if(b[k]) o[k]=b[k]; }); :w*/const n=K("babyQe",o.by)+o.id, s=JSON.stringify(o);
    if(store(n,s)) forget(b); else { forget(b); if(!put(n,s)){ mem.set(o.id,o); env.onFull(); } }
    load(); env.changed(); await flush(); return !has(o); }
//@}
/*@{web
  // key: only this piece of the question (oqKey)
  function remove(id,key){ load(); const b=bad.find(x=>x.id===id), own=b&&key!==undefined&&oqOf(b,key), n=own?oqPick(b,p=>!own(p)):null; if(n) rewrite(b,n,"babyQx"); else if(b) forget(b); load(); env.changed(); }
  // It goes to the end of the waiting list, with the moment it was typed. yes: he saw what was saved later (seen) and wants his own; that counts from now
  function again(b,yes){ const o={id:newId(),by:b.by,tab:TAB,path:yes&&b.ask&&b.ask.twin?b.twin:b.path,op:b.op,data:b.data,t:b.t,h:b.h,re:1,why:b.why,code:b.code,status:b.status,at:b.at}; ["lines","deep","had","fill","along","saw","pair","site","cu","near","late","paths","step","label","was","pn","nm"].forEach(k=>{ if(b[k]!==undefined) o[k]=b[k]; });
    if(!yes) o.o0=ord(b);   // his decision is newer than all he typed before it
    if(yes) Object.assign(o,{yes:1,y:now(),yh:env.heard?env.heard():0},b.ask&&typeof b.ask==="object"&&!b.ask.twin?{seen:b.ask}:null); else if(b.twin) o.twin=b.twin;
    const n=K("babyQe",o.by)+o.id, s=JSON.stringify(o), ok=store(n,s); forget(b); if(!ok&&!put(n,s)){ mem.set(o.id,o); env.onFull(); } load(); return o; }
  // The new record it belongs to goes first when that one was refused. key: only this piece is answered, the others stay as they are
  async function retry(id,yes,key){ load(); const b=bad.find(x=>x.id===id); if(!b) return false; const L=[]; for(let u=home(b);u&&!L.includes(u);u=home(u)) L.unshift(u); L.forEach(u=>again(u)); let part=b; if(key!==undefined){ const own=oqOf(b,key); part=oqPick(b,own); if(!part) return false; const left=oqPick(b,p=>!own(p)); if(left){ const o=again(part,yes); store(K("babyQx",b.by)+b.id,JSON.stringify(left))||badMem.set(b.id,left); load(); env.changed(); await flush(); return !has(o); } }
    const o=again(part,yes); env.changed(); await flush(); return !has(o); }
  // several entries with one cause: all of them in their old order, and then the list is sent once
  async function retryAll(ids){ load(); const L=bad.filter(b=>ids.includes(b.id)&&(!b.ask||typeof b.ask==="string")).sort((a,b)=>ord(a)<ord(b)?-1:1).map(b=>again(b)); env.changed(); await flush(); return !L.some(has); }
  // The questions are read again before he sees them: what stands there now may be another value, or his own by now
  async function fresh(){ load(); let any=false; for(const b of bad.filter(x=>x.ask&&typeof x.ask==="object"&&!x.ask.twin)){ let cur; try{ cur=await env.peek(b); }catch(e){ break; } load(); if(!bad.some(x=>x.id===b.id)) continue;
      if(cur==null){ any=true; if(b.op==="delete"&&!b.paths) forget(b); else if(b.op!=="delete") rewrite(b,Object.assign({},b,{ask:"gone"}),"babyQx"); continue; } if(b.op==="delete") continue;
      const ask={}, L=oqPieces(b).filter(p=>oqHas(b.ask,oqKey(p))), open=new Set(L.filter(p=>oqSeen(oqAt(cur,p))!==oqSeen(oqAt(b.data,p))).map(p=>oqLead(b,p))); L.forEach(p=>{ if(open.has(oqLead(b,p))) ask[oqKey(p)]=[oqAt(b.data,p),oqAt(cur,p)]; }); if(oqSeen(ask)===oqSeen(b.ask)) continue; any=true;
      const n=oqPick(b,p=>oqHas(ask,oqKey(p)),cur); if(n) rewrite(b,Object.assign(n,{ask}),"babyQx"); else forget(b); } load(); if(any) env.changed(); }
  // Undo of a step that has not left this device: its entries go out of the list again, all of them or none. false = something of it may have reached the server
  function take(ids){ load(); const L=ids.map(id=>all.find(o=>o.id===id)); let l=null; try{ l=JSON.parse(raw("babyQl_"+me())||"null"); }catch(e){} if(!L.length||l&&l.tab!==TAB||L.some(o=>!o||o.tried||o.re||o.st||o.old||o.id===sending)) return false; L.forEach(drop); load(); env.changed(); return true; }
//@}*/
  // The site link was reset, and the phone has joined the new one: what is kept of that record goes to the same record at the new link, the oldest first. The earlier entries of this phone are not "changed later" for the ones after them
  async function move(id,key){ load(); const b=bad.find(x=>x.id===id); if(!b) return false; const to=p=>p.replace(/^w\/[^/]+/,"w/"+key), L=bad.filter(x=>x.ask==="link"&&x.path===b.path); let own=null, ok=true;
    for(const x of L){ if(own) x.was=oqMarks(own); own=Object.assign({},own,x.data); x.path=to(x.path); if(x.twin) x.twin=to(x.twin); if(!badMem.has(x.id)&&!store(K("babyQx",x.by)+x.id,JSON.stringify(x))) badMem.set(x.id,x); }
    for(const x of L) ok=await retry(x.id)&&ok; return ok; }
  // another tab changed the list
  function onStorage(ev){ const u=me(); if(!u) return; const k=ev.key, e=k&&k.indexOf(K("babyQe",u))===0, x=k&&k.indexOf(K("babyQx",u))===0; if(k&&!e&&!x&&k!==oldKey()) return;
    load(); env.changed(); if(waiting.length) env.soon(); let o=null; try{ o=x&&ev.newValue&&!ev.oldValue?JSON.parse(ev.newValue):e&&!ev.newValue&&ev.oldValue?JSON.parse(ev.oldValue):null; }catch(z){} if(o&&(x||o.re)) env.onElsewhere(o); }
  // ---------- reading: changes not sent yet lie over what the server or the stored copy says ----------
  const over=(o,d)=>o.op==="set"?oqCopy(oqData(o,d)):o.op==="update"?Object.assign(d||{},oqCopy(oqData(o,d))):null;
  const onDoc=p=>all.filter(o=>/*o:*/o.path===p/*:o*//*w:oqCovers(o,p):w*/), onCol=p=>all.filter(o=>/*w:o.paths?o.paths.some(q=>q.slice(0,q.lastIndexOf("/"))===p)::w*/o.path.slice(0,o.path.lastIndexOf("/"))===p);
/*@{web
  // The record is not there any more: what he typed into it does not bring back an empty shell of it. He is asked about it when it is sent ("gone")
  const noShell=o=>o.op==="update"&&!oqMade(o.path);
//@}*/
  // till: only what was entered before that one
  function pendDoc(p,c,till){ let ex=!!(c&&c.exists), d=c?oqCopy(c.data):null; onDoc(p).forEach(o=>{ if(till&&o.id>=till) return;/*w: if(c&&!ex&&noShell(o)) return;:w*/ d=over(o,d); ex=o.op!=="delete"; }); return {ex,d}; }
  function pendCol(p,list/*w:,late:w*/){ const m=new Map((list||[]).map(x=>[x.id,oqCopy(x.data)])); /*w:(late||[]).concat(:w*/onCol(p)/*w:):w*/.forEach(o=>{ /*w:if(o.paths) return o.paths.forEach(q=>{ if(q.slice(0,q.lastIndexOf("/"))===p) m.delete(q.slice(p.length+1)); }); :w*/const id=o.path.slice(p.length+1)/*o:*/, d=over(o,m.get(id));/*:o*//*w:; if(!m.has(id)&&noShell(o)) return; const d=over(o,m.get(id));:w*/ if(d) m.set(id,d); else m.delete(id); }); return [...m.entries()].map(([id,data])=>({id,data})); }
  return {load,write,flush,resume,remove,retry,/*w:retryAll,fresh,take,:w*/move,onStorage,over,pendDoc,pendCol,onDoc,onCol,get all(){ return all; },get waiting(){ return waiting; },get length(){ return waiting.length; },get bad(){ return bad; },get state(){ return state; },get busy(){ return !!busy; },
    get unkept(){ return [...mem.values()].filter(o=>o.st!=="now").length+badMem.size; },
    // what a closed page would lose: also a save under way that found no room for its note
    get atRisk(){ return mem.size+badMem.size; }}; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{oqMake,oqQuiet,oqWhole,oqHash,oqAgain,oqMarks,oqMade,oqPut,ugNow,ugOp,ugSums,ugBack,oqPaper,siteLate,oqMark,oqData,oqLines,oqTyped,oqPair/*w:,oqSeen,oqOwn,oqSplit,oqDeep,oqPick,oqPieces,oqAt,oqKey,oqSet,oqLead,oqCalc,oqCopy,oqHas,ugSame,OQ_SUMS:w*/});
