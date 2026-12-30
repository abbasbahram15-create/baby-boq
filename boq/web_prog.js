/* ============================================================
   B.A.B.Y BOQ, online edition — the page inside its program (design 6.1, 6.2): "started", new versions, Back, papers as PDF.
   Runs after all app code. In an ordinary browser HOST is null and nothing of this happens.
   ============================================================ */
// What the program is asked about newer versions, and what stands in the line. The program fetches and checks them, this page only passes the server's note on.
// env: own = the number of this page, look(note) and again() = answers of the program, show(line), report(state, answer) = told to the owner, once for each version; it answers false when nobody is signed in: then he is told after the sign-in
function progMake(env){
  var P={line:null}, asked="", last=null, old="", told={}, num=function(o){ try{ return +JSON.parse(o.m).n||0; }catch(e){ return 0; } };
  // the newest note in an answer of the server: the one for the owner alone (try) or the one for everybody (page)
  P.note=function(r){ return [r&&r["try"],r&&r.page].filter(function(o){ return o&&o.m&&o.s; }).sort(function(a,b){ return num(b)-num(a); })[0]||null; };
  function put(){ var s=last&&last.state, l=old==="program"?{is:"program"}:s==="ready"||s==="bad"?{is:s,name:last.name||"",old:!!old}:old?{is:s==="program"?"program":"old"}:null; if(JSON.stringify(l)!==JSON.stringify(P.line)){ P.line=l; env.show(l); } }
  function tell(){ var k=last&&last.state+last.n; if(last&&/^(bad|wrong|program)$/.test(last.state)&&!told[k]&&env.report(last.state,last)!==false) told[k]=1; }
  async function take(q){ var me=asked, x; try{ x=await q; }catch(e){ x=null; } if(me!==asked) return; last=x&&x.state?x:{state:"net"};
    tell(); put(); }
  // k: what of this device is too old by this answer: "" | "page" | "program"
  P.hear=async function(r,k){ old=k||""; var o=P.note(r); if(!o||num(o)<=env.own||old==="program"){ asked=""; last=null; return put(); }
    if(o.m===asked&&!(last&&last.state==="net")){ tell(); return put(); }   // asked already; what could not be fetched is tried again with every answer of the server
    asked=o.m; last=null; put(); await take(env.look(o)); };
  P.again=function(){ last=null; return take(env.again()); };
  return P; }
if(typeof module!=="undefined"&&module.exports) module.exports={progMake:progMake};
if(typeof WEB_GATE!=="undefined"){
/* ---------- the line about versions: under the top bar, over every screen ---------- */
var PROG=progMake({own:WEB_GATE.page.n, look:o=>HOST.ask("look",{note:o}), again:()=>HOST.ask("again"), show:()=>progPaint(),
  report:(st,x)=>{ if(!WEB_GATE.user||WEB_GATE.now.word==="signin") return false; const i=WEB_GATE.info(); WEB_GATE.sb.rpc("report_send",{p_kind:"page",p_text:"",p_info:{code:st+" "+x.name+" ("+x.n+")",what:x.name,version:WEB_GATE.page.name,device:i.device,kind:i.kind,program:i.program,page:i.page}}).then(()=>{},()=>{}); }});
let progT=0;
function progPaint(){ clearTimeout(progT); const l=PROG.line; let e=document.getElementById("verLine"); if(!l){ if(e) e.remove(); return; }
  if(!e&&!l.old&&l.is!=="old"&&l.is!=="program"&&!quiet()){ progT=setTimeout(progPaint,1000); return; }   // the page moves down by one line: not while he types or taps
  if(!e){ e=document.createElement("div"); e.id="verLine"; e.className="ver-line"; e.setAttribute("role","status"); document.getElementById("topLines").append(e); }
  const old=T("This version is too old to save. Your work is kept on this device."), wa=WEB_GATE.wa(T("Hello, I need the new file of B.A.B.Y BOQ.")), say=T("Write to us on WhatsApp"), name=t=>T(t).replace("{0}",l.name);
  const text=l.is==="ready"?(l.old?old+" "+T("The new version is ready."):name("There is a new version: {0}.")):l.is==="bad"?(l.old?old+" ":"")+name("The new version {0} did not start on this device. You have the last good one."):
    l.is==="program"?T("This program is too old. Install the new file over it. Do not uninstall it: your work is on this device."):old+" "+T("The new version is being fetched.");
  e.innerHTML="<span>"+h(text)+"</span><span class='btn-row'>"+(l.is==="ready"?"<button class='btn small' type='button'>"+h(T("Restart"))+"</button>":l.is==="bad"?"<button class='btn small' type='button'>"+h(T("Try the new version again"))+"</button>":"")+
    (wa&&(l.is==="program"||l.is==="old"||l.is==="bad"&&l.old)?"<a class='btn small ghost' target='_blank' rel='noopener noreferrer'>"+h(say)+"</a>":"")+"</span>";
  const b=e.querySelector("button"), a=e.querySelector("a"); if(a) a.href=wa; if(b) b.onclick=async()=>{ b.disabled=true; try{ await (l.is==="ready"?progRestart():PROG.again()); }finally{ b.disabled=false; } }; }
// never by itself. What he has just typed is handed on first; what cannot be sent now stays on this device, and the new version sends it
async function progRestart(){ const a=document.activeElement, ask=(text,ok)=>openModal({title:T("Restart"),message:h(text),ok:ok||"Restart",cancel:"Later"}); if(a&&a.closest&&a.closest("#main")) a.blur(); if(SZ.on) return;
  for(let i=0;i<50&&(saving||busy||okSaid||kept.length);i++) await pause(100);
  OQ.load(); if(OQ.unkept) return toast(T("This phone's storage is full. Your last changes are kept only while this page stays open. Do not close it until the signal returns."),8000);
  const form=document.body.classList.contains("gate")&&[...document.querySelectorAll("#main input:not([type=checkbox]):not([type=hidden])")].some(i=>i.id!=="wgMail"&&i.value.trim()&&i.value.trim()!=="+964");   // the form for a new account, half filled in
  if(form||halfTyped()||winTyped()){ if(!await ask(T("Something is typed here and not saved yet. Restart anyway?"))) return; }
  else{ if(OQ.waiting.length&&netOnline) await withTO(OQ.flush(),5000).catch(()=>{}); OQ.load(); const n=OQ.waiting.length; if(n&&!await ask(T(n===1?"1 change is not sent yet. It stays on this device and is sent after the restart.":"{0} changes are not sent yet. They stay on this device and are sent after the restart.").replace("{0}",n))) return; }
  try{ await HOST.ask("restart"); }catch(e){ toast(T("Please close the program and open it again.")); } }
/* ---------- Back of the phone: one step at a time, never out of something half done. false = nothing left to go back to, the program goes to the background ---------- */
// a press on the × of a window; when something is typed in it he is asked first, and Back on the question means "stay"
const backMark=o=>!!o.__ty&&[...o.__ty].some(t=>t.isConnected&&nbRaw(t)!==t.defaultValue);
function backWindow(o){ const x=[...o.querySelectorAll("[data-x]")].pop(), b=o.querySelector(".modal-f [data-x]"); if(!x||x.disabled||o.__stay) return;   // a window that is saving stays till it is ready; what stands there only once goes by its own button (__stay)
  if(!b||!backMark(o)) return x.click();
  openModal({title:T("Close without saving?"),message:h(T("What you typed in this window is not saved.")),ok:"Close"}).then(y=>{ if(y&&o.isConnected){ o.__sure=1; x.click(); } }); }
window.babyBack=()=>{ const id=x=>document.getElementById(x), a=document.activeElement, m=document.querySelectorAll(".modal-ov");
  if(id("calcPanel")&&!id("calcPanel").classList.contains("out")&&!id("calcPanel").classList.contains("min")){ closeCalc(); return true; }   // it lies over the windows
  if(m.length){ backWindow(m[m.length-1]); return true; }
  if(id("accMenu")||id("alMenu")){ closeAccountMenu(); closeAlerts(); return true; }
  if(document.body.classList.contains("gate")){ const i=id("wgToIn"); if(i) i.click(); return !!i; }   // from the form for a new account back to the sign-in
  if(!P||view==="dashboard") return false;
  if(a&&a.closest&&a.closest("#main")){ a.blur(); if(SZ.on) return true; }   // what stands in a box is handed on first, as with a tap beside it; it may ask about a size
  backStep(()=>{ if(!P||view==="dashboard") return;
    if(view!=="project") return ACT.home();
    if(plOn===P.id&&tab==="building"){ if(plEdit&&(wlDraw||wlTool||plSel)){ if(wlDraw) wlDraw=null; else if(wlTool) wlTool=null; else plSel=null; render(); } else if(plEdit) return ACT.plEdit(); else return ACT.plClose(); return; }
    if(tab!=="building") return ACT.tab({tab:"building"});
    if(sel&&sel.type!=="project") return ACT.select({type:"project",id:""});
    return ACT.home(); }); return true; };
// the step goes the way of a tap (guard): never while something is being saved, or the project would be taken away under it. It waits a moment for that; when it takes longer he is told, as with a tap. Presses in between count once
let backOn=false;
function backStep(fn){ if(backOn) return; backOn=true; (async()=>{ try{ for(let i=0;i<15&&busy;i++) await pause(100); await guard(fn); }finally{ backOn=false; } })(); }
/* ---------- the program is told: the first screen stands, and his language ---------- */
// the sign-in and every screen of the gate count; a page that could not be drawn does not, so that the program goes back to the last good one
PROG.stands=()=>{ const m=document.getElementById("main"); return !!m&&!!m.firstElementChild&&!m.querySelector(".loading,[data-act=drawAgain]"); };
/* ---------- papers: the program makes a PDF of them. On Windows it stands in Downloads and opens, on a phone "Open" and "Share" come by themselves ---------- */
let papT=0; PROG.paper=async(name,blob)=>{ if(papT) return; papT=1; const wait=T("The PDF is being made…"), off=()=>document.querySelectorAll("body>.toast").forEach(x=>{ if(x.__msg===wait) x.remove(); }); toast(wait,60000);
  try{ await HOST.ask("paper",{name,html:await blob.text()}); off(); toast(T(HOST.info&&HOST.info.kind==="android"?"The PDF is ready.":"The PDF is saved in Downloads."),5000); }catch(e){ console.warn("[paper]",e&&e.message); off(); toast(T("The PDF could not be made. Please try again."),6000); }finally{ papT=0; } };
if(HOST){ WEB_GATE.heard.push((w,was,r)=>{ if(w!=="signin") PROG.hear(r,WEB_GATE.now.old); });   // signed out: this answer is only the last one once more
  // at the sign-in nobody is signed in, but the server says the same to everybody (web_gate.js, outside)
  WEB_GATE.news=r=>{ PROG.hear(r,WEB_GATE.now.oldOf(r.oldest||{})); }; if(WEB_GATE.config&&!WEB_GATE.user) WEB_GATE.news(WEB_GATE.config);
  const tell=()=>HOST.ask("hello",{lang:LANG}).catch(()=>{}), t=setInterval(()=>{ if(!PROG.stands()) return; clearInterval(t); HOST.ask("started").catch(()=>{}); },150);
  tell(); { const _s=setLang; setLang=function(){ const r=_s.apply(this,arguments); tell(); progPaint(); return r; }; } }
}
