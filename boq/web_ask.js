/* ============================================================
   B.A.B.Y BOQ, online edition — the window "Not saved" in plain words (web build only)
   Two kinds of entries stand there:
   · a question: the same thing was changed later on another device. One row for what belongs together (a price with its currency), with his
     entry and what is saved now, and a button "Use this one" beside each
   · a change the server refused. All with the same cause in the same project stand in one card: one reason, one "Try again"
   What a change is about is said with the names of the forms; a name out of the program is never shown.
   ============================================================ */
// ---------- words ----------
// w = what the page hands in: T (translate), num, sum (an amount of the project), cur (an amount in a currency by its name), unit, lineUnit, time, place, opt, cons, type
const ASK_FIELDS={
  p:{name:"Project name",client:"Client",location:"Location",fx:"Exchange rate",contPct:"Contingency",ohPct:"Overheads",profitPct:"Profit",wallHeightDefault:"Default wall height (m)"},
  floors:{name:"Name",repeat:"Repeat",plan:"Plan"}, units:{name:"Name",utype:"Type",repeat:"Repeat",floorId:"Place",plan:"Plan",planInst:"Place on the plan"},
  rooms:{name:"Name",type:"Type",lengthM:"Length (m)",widthM:"Width (m)",wallHeightM:"Wall height (m)",floorAreaM2:"Floor area (m²)",wallPerimeterM:"Perimeter (m)",shape:"Shape of the room",polygon:"Shape of the room",openings:"Door or window",plan:"Place on the plan",unitId:"Place",floorId:"Place"},
  lineItems:{itemId:"Item",item:"Item",quantity:"Quantity",unit:"Unit",unitCost:"Material rate (per unit)",labourRate:"Labour rate (per unit)",details:"Notes",category:"Category",opts:"Purchase details",roomId:"Place",unitId:"Place",floorId:"Place"},
  brand:{name:"Company name",tagline:"Licence / registration no. (optional)",address:"Address",phone:"Phone",email:"Company email",web:"Website (optional)",color:"Colour",logo:"Logo"},
  mymats:{rate:"Material rate (per unit)",lab:"Labour rate (per unit)",unit:"Unit",waste:"Wastage %"}, u:{name:"Name",phone:"Phone"}, versions:{name:"Name",note:"Notes"}, tpl:{name:"Name"} };
const ASK_PCT=/^(contPct|ohPct|profitPct)$/, askKind=p=>{ const s=p.split("/"), n=s.length; return s[n-2]==="s"?s[n-1]:s[n-2]||""; };
// one value as text; null = it has none that a person could read
function askVal(v,w){ if(v==null||v==="") return "—"; if(typeof v==="number") return w.num(v,4); if(typeof v==="boolean") return w.T(v?"Yes":"No"); return typeof v==="string"&&!/^(data:|https?:)/.test(v)?v.replace(/\s+/g," ").trim():null; }
// a door or a window, in the list of a room (widthM …) or on a wall of the plan (w …)
const askOpen=o=>({door:"Door",window:"Window"})[o&&o.kind]||"Door or window";
function askSize(o,x,w){ if(!o) return w.T("removed"); const W=o.widthM!=null?o.widthM:o.w, H=o.heightM!=null?o.heightM:o.h, sill=y=>+(y.sillM!=null?y.sillM:y.sill)||0, L=[w.num(+W||0)+" × "+w.num(+H||0)+" "+w.T("m")]; if(o.widthM!=null) L.push(w.num(+o.count||1)+" "+w.T("pcs")); if(x&&sill(o)!==sill(x)) L.push(w.T("Sill height (m)")+": "+w.num(sill(o))); return L.join(" · "); }
// a wall: how long, how thick, and how far the saved one stands from his: an arrow says to which side, as the plan is drawn
const askLen=o=>Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1]), isWall=o=>isRec(o)&&Array.isArray(o.a)&&Array.isArray(o.b);
function askWall(o,from,w){ if(!o) return w.T("removed"); if(!isWall(o)) return null; const L=[w.num(askLen(o))+" "+w.T("m")]; if(+o.t) L.push(w.num(o.t*100,1)+" "+w.T("cm")); if(isWall(from)&&Math.abs(askLen(o)-askLen(from))<0.006){ const d=[[o.a,from.a],[o.b,from.b]].map(([x,y])=>[x[0]-y[0],x[1]-y[1]]).sort((x,y)=>Math.hypot(...y)-Math.hypot(...x))[0], by=Math.hypot(...d); if(by>0.005) L.push((Math.abs(d[0])>Math.abs(d[1])?d[0]>0?"→":"←":d[1]>0?"↑":"↓")+" "+w.T("{0} m from yours").replace("{0}",()=>w.num(by))); } return L.join(" · "); }
// One group of fields of the change o in words: p = its first piece, v = the values of one side, x = those of the other side, late = it is the saved side. -> [what it is, the value or null]
function askSay(o,p,v,x,w,late){ const T=w.T, kind=askKind(o.path), [f,l,i]=p, N=(ASK_FIELDS[kind]||{})[f], a=v(p), b=x?x(p):undefined, other=T("Another setting");
  if(i!==undefined){ if(l==="wl") return [T("Wall"),askWall(a,late?b:null,w)]; if(l==="op"){ const s=askSize(a,b,w), by=late&&a&&b?Math.abs((+a.s||0)-(+b.s||0)):0; return [T(askOpen(a||b)),late&&a&&b&&a.wall!==b.wall?s+" · "+T("on another wall"):by>0.005?s+" · "+T("{0} m from yours").replace("{0}",()=>w.num(by)):s]; } return [T("Plan"),null]; }
  if(l!==undefined){ if(f==="openings") return [T(askOpen(a||b)),askSize(a,b,w)];
    if(f==="opts") return [T(w.opt(l)||N),w.opt(l)?askVal(a,w):null];
    if(f==="mats"||f==="labs") return [T(f==="mats"?"Material rate (per unit)":"Labour rate (per unit)"),a==null?"—":w.cur(a,l)];
    if(kind==="cons") return [w.cons(l)||other,askVal(a,w)];
    const R=isRec(a)?a:null, B=isRec(b)?b:null; if(R||B){ const M=ASK_FIELDS[kind]||{}, cur={rate:"cur",lab:"labCur"}, same=k=>!!B&&ugSame(R[k],B[k])&&(!cur[k]||ugSame(R[cur[k]],B[cur[k]])), L=!R?[]:Object.keys(M).filter(k=>R[k]!=null&&k!=="name"&&!same(k)).slice(0,4).map(k=>T(M[k])+": "+(k==="unit"?w.unit(R[k]):cur[k]?w.cur(R[k],R[cur[k]]||"IQD"):askVal(R[k],w))); return [(R||B).name||(R||B).n||other,R?L.join(" · ")||null:T("removed")]; }
    return [/^(matPrices|wages)$/.test(f)?T(l==="_default"?"Daily wage":l.split("|")[0]):other,askVal(a,w)]; }
  if(kind==="lineItems"){ const u=w.unit(v(["unit"])||w.lineUnit(o)||"");
    if(f==="unitCost"||f==="labourRate") return [T(N),a==null||a===""?"—":w.sum(o,a,v([f==="unitCost"?"cur":"labCur"]))];
    if(f==="quantity"){ const m=v(["qtyMode"]), n=x&&x(["qtyMode"]); return [T(N),a==null?"—":w.num(a)+(u?" "+u:"")+(x&&m!==n&&m?" ("+T(m==="auto"?"measured by the app":"typed")+")":"")]; }
    if(f==="itemId"||f==="item"){ const name=z=>[z(["item"])&&T(z(["item"])),f==="itemId"&&z(["unit"])?w.unit(z(["unit"])):""].filter(Boolean).join(" · "), t=name(v); if(f==="item"||!x||t!==name(x)) return [T("Item"),t||"—"]; const O=z=>isRec(z(["opts"]))?z(["opts"]):{}, A=O(v), D=O(x), L=Object.keys(Object.assign({},D,A)).filter(k=>w.opt(k)&&!ugSame(A[k],D[k])).slice(0,3).map(k=>T(w.opt(k))+": "+askVal(A[k],w)); return [T("Item"),L.length?[t].concat(L).join(" · "):null]; } }
  if(/^(roomId|unitId|floorId)$/.test(f)) return [T("Place"),a&&w.place(a)||"—"]; if(kind==="rooms"&&f==="type") return [T(N),a?w.type(a):"—"]; if(f==="unit") return [T(N||"Unit"),a?w.unit(a):"—"];
  if(ASK_PCT.test(f)) return [T(N),a==null?"—":w.num(a)+" %"]; return [N?T(N):other,N?askVal(a,w):null]; }
// two texts for one row: long ones are cut around the place where they part
function askPair(a,b){ const n=150; if(a.length<=n&&b.length<=n) return [a,b]; let i=0; while(i<a.length&&a[i]===b[i]) i++; const from=i<n-20?0:i-40, cut=s=>(from?"… ":"")+s.slice(from,from+n).trim()+(s.length>from+n?" …":""); return [cut(a),cut(b)]; }
const askOf=(o,p)=>{ const L=o.ask[oqKey(p)]; return L||[oqAt(o.data,p),undefined]; };
// a question, row by row: {key (for "Use this one"), name, mine, saved}
function askRows(o,w){ const P=new Map(oqPieces(o).map(p=>[oqKey(p),p])); return openAsk(o).map(({key,keys})=>{ const p=P.get(key)||P.get(keys[0])||(key.includes("/")?[key.slice(0,key.indexOf("/")),key.slice(key.indexOf("/")+1)]:[key]), v=n=>q=>askOf(o,q)[n];
    const [name,a]=askSay(o,p,v(0),v(1),w), [name2,b]=askSay(o,p,v(1),v(0),w,true), gone=v(0)(p)==null&&isRec(v(1)(p)); let mine=a==null?w.T("from {0}").replace("{0}",()=>w.time(o)):a, saved=b==null?w.T("changed later"):b; if(mine===saved) saved+=" ("+w.T("changed later")+")"; [mine,saved]=askPair(mine,saved); return {key,name:gone?name2:name,mine,saved}; }); }
// what he typed in a change that was refused: [[name, value]], without what the app wrote along
function typedRows(o,w){ if(!isRec(o.data)) return []; const calc=oqCalc(o,null), one=o.op==="set", G=new Map(), kind=askKind(o.path), order=Object.keys(ASK_FIELDS[kind]||{}), at=p=>{ const i=order.indexOf(p[0]); return i<0?99:i; };
  oqPieces(one?Object.assign({},o,{op:"update"}):o).forEach(p=>{ if(!oqOwn(o,p[0],calc)) return; const g=oqLead(o,p); if(!G.has(g)) G.set(g,p.length>1||!(oqSet(o,p[0])[0] in o.data)?p:[oqSet(o,p[0])[0]]); });
  return [...G.values()].map((p,i)=>[at(p),i,p]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]).map(p=>{ const v=q=>oqAt(o.data,q), a=v(p); if(one&&(a==null||a===""||a===0||isRec(a)||Array.isArray(a)||p[0]==="category")) return null; const [n,t]=askSay(o,p,v,null,w); return t==null||n===w.T("Another setting")?null:[n,t]; }).filter(Boolean); }
// ---------- cards ----------
// refused changes of one project with one reason stand in one card; a question stands for itself. why(o) = the reason. -> [[entries of a card], …] in the order of the list
function askCards(L,why){ const G=new Map(), out=[]; L.forEach(o=>{ if(isRec(o.ask)) return void out.push([o]); const k=(/^u\/[^/]+\/p\/[^/]+/.exec(o.path)||[""])[0]+"|"+why(o); if(G.has(k)) G.get(k).push(o); else{ const g=[o]; G.set(k,g); out.push(g); } }); return out; }

// ---------- the page ----------
const askRoot=p=>(/^u\/[^/]+\/p\/[^/]+/.exec(p)||[""])[0];
const askWords=()=>({ T, num:(v,d)=>fmt(num(v),d==null?2:d), unit:u=>T(u), lineUnit:o=>(memOf(o.path)||{}).unit, time:o=>oqTime(o.t), type:t=>ROOM_TYPES[t]?T(ROOM_TYPES[t].label):t, opt:k=>(OPT_DEFS[k]||{}).label,
  sum:(o,v,c)=>{ const i=CUR_INFO[(o.cu&&o.cu[1]||projCurs(P||{}).join()).split(",")[c==="USD"?1:0]]||CUR_INFO.USD; return i.sym+" "+fmt(num(v),Math.max(i.dec,num(v)%1?rateDec(v):0)); },
  cur:(v,c)=>{ const i=CUR_INFO[c]||{sym:c,dec:2}; return i.sym+" "+fmt(num(v),Math.max(i.dec,num(v)%1?rateDec(v):0)); },
  place:id=>{ const x=[].concat(rooms,units,floors).find(x=>x.id===id); return x?T(x.name):""; }, cons:k=>{ const d=CONS_DEFS.find(x=>x[1]===k); return d?T(d[2])+(d[3]&&d[3]!=="×"?" ("+T(d[3])+")":""):""; } });
// the project a change belongs to. Its name is written down with the change: later the project may be gone, or another one open
const askNames=new Map(); function askProj(o){ const r=askRoot(o.path); if(!r) return ""; const x=P&&projRoot===r?P:projects.find(p=>!p.teamKey&&p.id===r.split("/").pop()), n=x&&x.name||o.path===r&&o.data&&o.data.name||""; if(n) askNames.set(r,n); return n||askNames.get(r)||o.pn||""; }
function askNote(o){ const n=askProj(o); if(n) o.pn=String(n).slice(0,60); if(o.op!=="update"||o.path===askRoot(o.path)) return; const x=memOf(o.path), m=x&&(x.item||x.name); if(m) o.nm=String(m).slice(0,60); }
// what it is: "Room", and which one. Whoever presses "Try again" is to know that something is deleted (askGo)
const askWhich=o=>{ if(o.paths) return String(o.label||"").split("|")[1]||""; const k=askKind(o.path), d=o.data||{}, x=memOf(o.path); if(k==="lib"){ const it=CAT_BY_ID[o.path.split("/").pop().slice(2)]; return it?it.name:""; } return k==="p"||/\/s\/[^/]+$/.test(o.path)?"":o.nm||x&&(x.item||x.name)||d.item||d.name||""; };
const askSure=v=>"<b class='notr' dir='auto'>"+h(v)+"</b>", askGo=o=>o.op==="delete"&&!isRec(o.ask)?T("Delete")+" · ":"", askTitle=o=>{ const n=askWhich(o); return h(askGo(o)+oqLabel(o.path))+(n?" · <span class='notr' dir='auto'>"+h(T(n))+"</span>":""); };
const askSub=L=>{ const n=askProj(L[0]); return "<span class='muted small'>"+(n?"<span class='notr' dir='auto'>"+h(n)+"</span> · ":"")+h(oqTime(L[0].t))+"</span>"; };
const askWhy=o=>{ const back=()=>" "+h(T("You can bring it back for 30 days.")); if(o.ask==="gone"||!o.ask&&refusedWhy({message:o.why,code:o.code,status:o.status})==="gone") return h(T(/its place was deleted/.test(o.why||"")?"The room, apartment or floor it belongs to was deleted on another device.":"This was deleted on another device."))+back(); return typeof o.ask==="string"?h(T(o.ask==="curs"&&o.paths?CONV_WAIT:SHUT[o.ask]))+(o.ask==="nogo"?back():""):h(refusedText({message:o.why,code:o.code,status:o.status})); };
const askBtn=(q,t,cls,k)=>"<button type='button' class='btn small"+(cls?" "+cls:"")+"' data-q='"+q+"'"+(k===undefined?"":" data-k='"+h(k)+"'")+">"+h(T(t))+"</button>";
// the list "Not saved": bad = its entries (oq_core.js)
function askHtml(bad){ const w=askWords(); return askCards(bad,o=>askWhy(o)+(o.op==="delete"?"|d":"")).map(L=>{ const o=L[0], li=(b)=>"<li data-ids='"+h(L.map(x=>x.id).join(" "))+"'>"+b+"</li>", more=n=>n>0?"<div class='muted small'>"+h(T("and {0} more")).replace("{0}",()=>"<b class='num'>"+n+"</b>")+"</div>":"";
    if(isRec(o.ask)&&o.op==="delete") return li("<div class='nq-t'><b>"+askTitle(o)+"</b> "+askSub(L)+"</div><div class='nq-why small'>"+h(T("This was changed after you deleted it. Delete it anyway?"))+"</div><div class='btn-row'>"+askBtn("yes","Delete","danger-ghost")+askBtn("del","Keep what is saved")+"</div>");
    if(isRec(o.ask)){ const R=askRows(o,w), side=(t,v,q,k)=>"<div class='nq-v'><span>"+h(T(t))+": "+askSure(v)+"</span>"+askBtn(q,"Use this one","ghost",k)+"</div>";
      return li("<div class='nq-t'><b>"+askTitle(o)+"</b> "+askSub(L)+"</div><div class='nq-why small'>"+h(T("This was changed later on another device. Choose which one stays."))+"</div>"+R.slice(0,6).map(r=>"<div class='nq-q'><b class='notr' dir='auto'>"+h(r.name)+"</b>"+side("Your entry",r.mine,"yes",r.key)+side("Saved now",r.saved,"del",r.key)+"</div>").join("")+more(R.length-6)+"<div class='btn-row'>"+(R.length>1?askBtn("yes","Use all my entries","ghost")+askBtn("del","Keep all that is saved","ghost"):"")+askBtn("copy","Copy","ghost")+"</div>"); }
    const one=L.length===1, n=askProj(o), rows=one?typedRows(o,w):[], head=one||!n?"<b>"+askTitle(o)+"</b> ":"<b class='notr' dir='auto'>"+h(n)+"</b> · "+h(T("{0} changes")).replace("{0}",()=>"<b class='num'>"+L.length+"</b>")+" ";
    return li("<div class='nq-t'>"+head+(one||!n?askSub(L):"<span class='muted small'>"+h(oqTime(o.t))+"</span>")+"</div>"+(one?rows.slice(0,4).map(([a,b])=>"<div class='notr' dir='auto'>"+h(a)+": "+askSure(askPair(b,"")[0])+"</div>").join("")+more(rows.length-4):L.slice(0,3).map(x=>"<div>"+askTitle(x)+"</div>").join("")+more(L.length-3))+
      "<div class='nq-why small'>"+askWhy(o)+"</div><div class='btn-row'>"+GATE().badWa(o)+(o.ask==="copygone"?"":askBtn("again","Try again"))+askBtn("copy","Copy","ghost")+askBtn("del","Remove from this list","danger-ghost")+"</div>"); }).join(""); }
// what the person wrote, for Copy
function askText(L){ const w=askWords(); return L.map(o=>{ const n=askWhich(o), pr=askProj(o), rows=isRec(o.ask)&&o.op!=="delete"?askRows(o,w).map(r=>[r.name,r.mine]):typedRows(o,w); return askGo(o)+oqLabel(o.path)+(n?" · "+T(n):"")+(pr?" · "+pr:"")+" · "+oqTime(o.t)+rows.map(([a,b])=>"\n"+a+": "+b).join(""); }).join("\n\n"); }
// a button of the list. at = {done(): the window may close when nothing is left, busy(), paint()}
async function askPress(b,at){ const li=b.closest("li"), ids=li.dataset.ids.split(" "), L=ids.map(i=>OQ.bad.find(x=>x.id===i)).filter(Boolean), q=b.dataset.q, k=b.dataset.k, o=L[0]; if(!o) return at.paint();
  if(q==="copy"){ const t=askText(L); return copyText(t,{select:()=>{ let ta=li.querySelector("textarea"); if(!ta){ ta=document.createElement("textarea"); ta.readOnly=true; ta.rows=4; li.appendChild(ta); } ta.value=t; ta.focus(); ta.select(); }}); }
  if(q==="del"){ if(L.length>1&&!await confirmBox(T("Remove {0} changes?").replace("{0}",L.length),T("They are saved nowhere else."),"Remove")) return; at.done(); L.forEach(x=>OQ.remove(x.id,k)); return at.paint(); }
  at.done(); at.busy(); if(q==="yes") await OQ.retry(o.id,true,k); else if(L.length>1) await OQ.retryAll(ids); else await OQ.retry(o.id); at.paint(); }
