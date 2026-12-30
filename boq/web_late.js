/* ============================================================
   B.A.B.Y BOQ web edition — changes to the app's own screens (web build only; runs after all app code)
   · nothing paints over the sign-in gate while it is open
   · Sign out really signs out (the Claude build sends people to claude.ai)
   · one form for the account (web_gate.js): the app's own record of a person is made from it; no user name and no age anywhere, the name stands in their place
   · the account is asked by itself while the app is open; closed for maintenance = a cover over everything; the owner's message = one line on top
   · full = the way to the owner on WhatsApp; a change that was refused is counted for the owner, without its content
   ============================================================ */
Object.assign(WEB_GATE,{T:s=>T(s),lang:()=>LANG,terms:TERMS_VERSION});
{ const _r=render; render=function(){ if(WEB_GATE.open) return; return _r.apply(this,arguments); }; }
// a window for a new password: the present one (oldLabel, "" = known already), the new one twice. say(x) = what a refusal means, null = it is said already
function pwWin(id,title,text,oldLabel,cancel,save,say,known){ const G=WEB_GATE, m=modalShell(title,"<form id='"+id+"' class='wg-again' novalidate>"+(text?"<p>"+h(T(text))+"</p>":"")+(oldLabel?G.pwFld("wpOld",oldLabel,"current-password"):"")+G.pwFld("wpNew","New password","new-password")+"<em class='hint'>"+h(T("At least 8 characters."))+"</em>"+G.pwFld("wpNew2","Repeat the password","new-password")+"<p class='su-err' id='wpErr' role='alert'></p></form>",{ok:T("Save the new password"),cancel}), $=q=>m.box.querySelector(q), ok=$("[data-ok]"); G.wire(m.box);
  const err=t=>{ $("#wpErr").textContent=T(t[0])+(t[1]?" ("+t[1]+")":""); }, go=async()=>{ if(ok.disabled) return; const pw=$("#wpNew").value, was=oldLabel?$("#wpOld").value:known, bad=G.pwBad(pw,$("#wpNew2").value,was); if(!was) return err(["Please enter your present password first."]); if(bad) return err([id==="wgPickForm"?bad:bad.replace("the one you were given","the one you have now")]);
    ok.disabled=true; err([""]); try{ await save(was,pw); m.close(); }catch(x){ const t=say(x); if(t){ err(t); ok.disabled=false; } } };
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") m.close(); }); ok.setAttribute("form",id); $("#"+id).addEventListener("submit",e=>{ e.preventDefault(); go(); }); $("input").focus(); return m; }
/* ---------- the sign-in of this tab ----------
   · signed out by hand in another window, or another person signed in: this one is emptied, nothing of it is sent under the next person's name
   · the sign-in ran out: a window asks for the password, the project stays open. It comes by itself once each time it runs out, then from the badge, or when he presses something that needs it (G.askIn)
   · the account is closed: the waiting page. The unsent changes stay on this device in every case */
{ const G=WEB_GATE; let closed=false, asked=false, stuck=null;
  const tok=()=>{ try{ return localStorage.getItem("babyboq-auth"); }catch(e){ return null; } };
  const byHand=()=>{ try{ const o=JSON.parse(localStorage.getItem("babyOut")||"null"); return !!o&&o.uid===uid&&o.t>=G.since; }catch(e){ return false; } };
  const empty=()=>{ if(closed) return false; closed=true; lift(); clearTimeout(nfT); G.open=true; document.querySelectorAll(".modal-ov,#accMenu,.toast,.err-toast,.oq-msg").forEach(x=>x.remove()); if(typeof closeAlerts==="function") closeAlerts();
    view="dashboard"; P=null; tracer=null; leftN++; projects=[]; floors=[]; units=[]; rooms=[]; items=[]; profile=null; updateWatermark(); return true; };
  // the texts of this page stay English here: the page's translator writes them in the chosen language, also when it is changed on this page
  const close=why=>{ if(!empty()) return; OQ.load(); const n=OQ.all.length, other=why==="other"; G.mode="closed";
    G.frame("<h1 id='wgClosed' data-why='"+why+"'>"+h(other?"Another person is signed in":"You are signed out")+"</h1><p class='muted'>"+h(other?"Another account signed in on this device, so this window was closed.":"You signed out in another window, so this one was closed too.")+"</p>"+
      (n?"<p class='wg-note' id='wgKept'>"+h((n===1?"1 change is kept on this device. It is sent when the same person signs in here again.":"{0} changes are kept on this device. They are sent when the same person signs in here again.").replace("{0}",n))+"</p>":"")+"<div class='wg-row'><button class='btn big' type='button' id='wgReopen'>Open again</button></div>");
    document.getElementById("wgReopen").onclick=()=>location.reload(); };
  const again=()=>{ const f=document.getElementById("wgAgainForm"); if(!f&&!OQ.state||tok()===stuck) return; if(f) f.closest(".modal-ov").remove(); asked=false; OQ.resume(); };
  const ask=()=>{ if(closed||G.open||!uid||document.getElementById("wgAgainForm")) return; asked=true; stuck=tok();
    const m=modalShell(T("Please sign in again"),"<form id='wgAgainForm' class='wg-again' novalidate><p>"+h(T("Your sign-in has run out. Your work is kept on this device and is sent after you sign in."))+"</p><label class='fld'><span>"+h(T("E-mail"))+"</span><input id='waMail' type='email' dir='ltr' autocomplete='username' readonly value='"+h(G.user&&G.user.email||"")+"'></label>"+
      G.pwFld("waPass","Password","current-password")+"<p class='su-err' id='waErr' role='alert'></p>"+G.waBtn("forgot","small")+"</form>",{ok:T("Sign in"),cancel:T("Later")}), $=s=>m.box.querySelector(s), ok=$("[data-ok]"); G.wire(m.box);
    const go=async()=>{ const pw=$("#waPass").value, err=t=>{ $("#waErr").textContent=T(t[0])+(t[1]?" ("+t[1]+")":""); }; if(!pw) return err(["Please enter your e-mail and password."]); ok.disabled=true; err([""]);
      try{ const r=await G.signIn(G.user.email,pw); if(r.error) throw r.error; G.given(pw); await G.now.ask(8000); asked=false; m.close(); look(); }catch(x){ err(G.errText(x)); ok.disabled=false; } };   // the account answers first: until then the page counts as without a line, and nothing could be fetched
    m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") m.close(); }); ok.setAttribute("form","wgAgainForm"); $("#wgAgainForm").addEventListener("submit",e=>{ e.preventDefault(); go(); }); $("#waPass").focus(); };
  G.askIn=st=>{ if(document.querySelector("#wgAgainForm,#wgPickForm")) return; asked=false; G.stopped(st); };   // he pressed something that needs the sign-in (signin) or a password of his own (choose): he is asked, also when he has said "Later" before
  // the owner gave him a new password: before anything is sent he chooses one of his own. The project stays open behind the window
  const pick=()=>{ if(closed||G.open||!uid||document.getElementById("wgPickForm")) return; const old=G.given();
    pwWin("wgPickForm",T("Choose your password"),"Please choose a password first. Your work is kept on this device and is sent afterwards.",old?"":"The password you were given",T("Later"),async(was,pw)=>{ await G.choose(pw,old||was); await G.now.ask(8000); asked=false; OQ.resume(); },
      x=>{ const t=G.pwErr(x); if(!old||!/given is not right/.test(t[0])) return t; G.given(""); const w=document.getElementById("wgPickForm"); w.closest(".modal-ov").remove(); pick(); document.getElementById("wpErr").textContent=T(t[0]); return null; },old); };
  // whose sign-in does this computer hold now?
  const look=()=>{ if(closed||G.open||G.leaving||!uid) return; const w=G.who(); if(w==null) return; if(w===uid) return again(); if(w) return close("other"); if(byHand()) return close("out"); if(!asked) ask(); };
  G.stopped=st=>{ if(closed||G.leaving) return; if(st==="other") return close("other"); if(st==="closed"){ if(empty()) G.showShut(); return; } if(st==="choose") return pick(); if(st==="old"){ oqMsg("state",oqStateText(st)); const el=document.querySelector(".oq-msg.state"); el.querySelector("span").insertAdjacentHTML("beforeend","<div class='btn-row'>"+G.waBtn("old","small")+"</div>"); return G.wire(el); } if(byHand()) return close("out"); stuck=tok(); if(!asked) ask(); };
  G.sb.auth.onAuthStateChange(()=>{ setTimeout(look,300); });
  /* ---------- what the server says of the account while the app is open ----------
     asked every 5 minutes while the page is seen, and as soon as it is seen again after a longer time */
  let askAt=Date.now(), lid=null, still=[];
  const tick=()=>{ if(G.open||closed||G.leaving||!uid||document.hidden||Math.abs(Date.now()-askAt)<(lid?G.pace.wait:G.pace.open)) return; askAt=Date.now(); G.now.ask(12000); };
  setInterval(tick,1000); document.addEventListener("visibilitychange",tick);
  G.heard.push((w,was)=>{ askAt=Date.now(); say(); if(G.open||closed||G.leaving||!uid) return; cover(w==="maintenance"&&!G.config.owner);
    if(w==="blocked"||w==="waiting") return G.stopped("closed"); if(w!==was&&/^(choose|signin|old)$/.test(w)) G.stopped(w); });
  // closed for maintenance: the page lies under it as it was left, also a half typed box, and cannot be reached by the keyboard
  const lift=()=>{ if(!lid) return false; lid.remove(); lid=null; still.forEach(x=>x.inert=false); still=[]; return true; };   // also when this page is closed under it
  const cover=on=>{ if(!on){ if(!lift()) return; OQ.resume(); return netFlush(); }
    const said=(G.config||{}).message||"", n=OQ.all.length; if(lid){ lid.querySelector(".wg-said").textContent=said; lid.querySelector(".wg-said").hidden=!said; return; }
    lid=document.createElement("div"); lid.className="wg-cover"; lid.id="wgCover"; lid.setAttribute("role","alertdialog"); lid.setAttribute("aria-labelledby","wgCoverT");
    lid.innerHTML="<div><h1 id='wgCoverT'>Closed for maintenance</h1><p>The app is closed for a short time. It opens by itself when it is ready, and your page is as you left it.</p><p class='wg-note wg-said notr' dir='auto'"+(said?"":" hidden")+">"+h(said)+"</p>"+(n?"<p class='wg-note'>"+h(G.keptText(n))+"</p>":"")+"<p class='su-err wg-err' role='alert'></p><div class='wg-row'><button type='button' class='btn big'>Try again</button>"+G.waBtn("maintenance")+"</div></div>";
    still=[...document.body.children].filter(x=>!x.inert&&!/^(SCRIPT|STYLE)$/.test(x.tagName)); still.forEach(x=>x.inert=true); document.body.appendChild(lid); G.wire(lid);
    const b=lid.querySelector("button"), e=lid.querySelector(".su-err"); b.onclick=async()=>{ b.disabled=true; e.textContent=""; const w=await G.now.ask(12000); if(!lid) return; b.disabled=false; e.textContent=w?"It is still closed.":"No connection to the server. Check the internet and try again."; }; b.focus(); };
  // the owner's message to everybody: one line on top until it is closed, each text once
  const say=()=>{ const c=G.config||{}, t=c.maintenance?"":String(c.message||"").trim(); let el=document.getElementById("wgSay"), done=""; try{ done=localStorage.getItem("babySaid")||""; }catch(e){}
    if(!t||t===done){ if(el) el.remove(); return; } if(el&&el.__t===t) return; if(!el){ el=document.createElement("div"); el.id="wgSay"; el.className="wg-say"; el.setAttribute("role","status"); document.getElementById("topLines").prepend(el); }
    el.__t=t; el.innerHTML="<span class='notr' dir='auto'>"+h(t)+"</span><button type='button' class='icon-btn' aria-label='Close'>×</button>"; el.querySelector("button").onclick=()=>{ try{ localStorage.setItem("babySaid",t); }catch(e){} el.remove(); }; };
  window.addEventListener("storage",e=>{ if(e.key==="babyOut"||e.key==="babyboq-auth"||e.key===null) setTimeout(look,300); });
  window.addEventListener("focus",look); document.addEventListener("visibilitychange",()=>{ if(!document.hidden) look(); });
  // PC and phone lie side by side: this window was seen all the time, so only a click into it says that he is back. Then it shows what the other device changed (actions.js, NEWS)
  window.addEventListener("focus",()=>{ if(Date.now()-newsRead>30000) newsLook(); });
  { const _n=netInfo; netInfo=function(){ if(OQ.state==="choose") return pick(); if(OQ.state!=="signin") return _n(); if(!OQ.bad.length) return ask(); _n(); const m=document.querySelector("#modal-root .modal-ov:last-child"), b=m&&m.querySelector("[data-ok]"); if(b){ b.textContent=T("Sign in"); b.onclick=()=>{ m.querySelector("[data-x]").click(); ask(); }; } }; }
  // too old to save: nothing is sent from here, so the window behind the badge does not speak of the line. It shows the way to the new version
  { const _n=netInfo; netInfo=function(){ _n.apply(this,arguments); const m=document.querySelector("#modal-root .modal-ov:last-child"), w=m&&m.querySelector(".nq-w"); if(!w) return;
      const fit=()=>{ const old=OQ.state==="old"||G.now.word==="old", p=w.querySelector("p"); m.querySelector("[data-ok]").style.display=old?"none":""; if(!old||w.querySelector("[data-wa=old]")) return G.wire(w);
        if(p&&p.textContent===T("You are online.")) p.remove(); if(!w.querySelector(".nq-red")) w.insertAdjacentHTML("afterbegin","<p class='nq-red'>"+h(T(oqStateText("old")))+"</p>"); w.querySelector(".nq-red").insertAdjacentHTML("afterend",G.waBtn("old","small")); G.wire(w); };
      fit(); new MutationObserver(fit).observe(w,{childList:true}); }; }
  { const _e=errToast; errToast=function(e){ if(closed) return; if(e&&typeof e==="object"&&saveErr(e)==="signin"&&e.__op!=="write") return ask(); return _e.apply(this,arguments); }; }   // an action that was under way when the tab was emptied
}
signOutDialog=function(){ OQ.load(); const n=OQ.waiting.length, bad=OQ.bad.length, left=OQ.unkept?"This phone's storage is full. Your last changes are kept only while this page stays open. Do not close it until the signal returns.":n===1?"1 change is not sent yet. It stays on this device and is sent when you sign in here again.":n?"{0} changes are not sent yet. They stay on this device and are sent when you sign in here again.":"";
  const m=modalShell(T("Sign out"),"<p>"+h(T("Sign out of B.A.B.Y BOQ on this device?"))+"</p>"+(left?"<p class='wg-note' id='soLeft'>"+h(T(left).replace("{0}",n))+"</p>":"")+(bad?"<p class='wg-note' id='soBad'>"+h(T(bad===1?"1 change was not saved. It stays on this device.":"{0} changes were not saved. They stay on this device.").replace("{0}",bad))+"</p>":"")+tellLeft()+"<p class='hint'>"+h(T("Closing the app does not sign you out. On a shared device always sign out, so that nobody else can open your projects."))+"</p>",{ok:T("Sign out"),cancel:T("Stay signed in")});
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close);
  m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") m.close(); });
  m.box.querySelector("[data-ok]").onclick=()=>{ m.close(); WEB_GATE.signOut(); };
};
/* ---------- the account answers, but his own record does not come ----------
   the same screen as at the start without a server: why, the way to the owner, and it goes on by itself */
{ const G=WEB_GATE, _a=bootAgain, _b=bootProfile;
  bootAgain=async function(){ if(profErr&&!bootOn&&G.mode==="error"){ G.mode="app"; document.body.classList.remove("wg"); } return _a(); };
  bootProfile=async function(){ await _b.apply(this,arguments); if(profErr&&uid&&baseCanWrite) G.screens.error(new Error("offline"),bootAgain,()=>db.doc("u/"+uid).get().then(s=>!s.queueOnly,()=>false)); }; }
/* ---------- a button that holds the box for a file (Import Excel BOQ, Upload logo …) ----------
   Space opens the window for the files by itself, Enter does not; and in a window Enter would press OK instead */
document.addEventListener("keydown",e=>{ const t=e.target; if(e.key!=="Enter"||!t||!t.matches||!t.matches("label.btn>input[type=file]")) return; e.preventDefault(); e.stopImmediatePropagation(); if(!e.repeat) t.click(); },true);
/* ---------- the person ----------
   His record u/<me> is made by itself from what he gave at the sign-up. Is it missing (the line dropped, the owner brought him back), it is made at the next start without a question.
   Only the terms are asked, once, when nothing says that he has accepted them. profile.username lives in the memory only: everything that says "by whom" takes it, and here it is the name */
let recMissing=false;
{ const _l=loadProfile; loadProfile=async function(){ await _l.apply(this,arguments); if(!uid||profErr||!baseCanWrite) return; await ownRecord(); }; }
async function ownRecord(){ const G=WEB_GATE, s=G.now.state||{}, m=G.user&&G.user.user_metadata||{}, mail=G.user&&G.user.email||""; recMissing=!profile;
  if(!profile){ const now=Math.round(G.now.serverNow()); profile={name:String(s.name||m.name||mail.split("@")[0]).trim(),phone:String(s.my_phone||m.phone||""),createdAt:now,lastSeenAt:now,lang:LANG};
    if(+m.terms>=TERMS_VERSION) Object.assign(profile,{termsAcceptedAt:Math.min(+m.terms_at||now,now),termsVersion:+m.terms}); }
  if(recMissing&&!needsSignup()) await writeRecord(); profile.username=profile.name||mail; }
async function writeRecord(){ const d=Object.assign({},profile); delete d.username; try{ await db.doc("u/"+uid).set(d); recMissing=false; }catch(e){ console.warn("own record",e); } }   // not now: the next start makes it
needsSignup=function(){ return !profile||!profile.termsAcceptedAt||(profile.termsVersion||0)<TERMS_VERSION; };
{ const _rs=renderSignup; renderSignup=function(){ const first=!(profile&&profile.termsVersion); _rs.apply(this,arguments); if(!first) return; const f=document.getElementById("suForm");
    f.querySelector("h1").textContent="Terms & Agreement"; f.querySelector("p.muted").textContent="Please read and accept the Terms & Agreement to start."; }; }
{ const _ss=submitSignup; submitSignup=async function(){ if(!document.getElementById("suTerms").checked) return _ss(true); const t={termsAcceptedAt:Math.round(WEB_GATE.now.serverNow()),termsVersion:TERMS_VERSION}; if(!recMissing) await db.doc("u/"+uid).update(t); Object.assign(profile,t); if(recMissing) await writeRecord(); afterSignup(); }; }
editAccount=async function(){ const mail=WEB_GATE.user&&WEB_GATE.user.email||"", ltr=t=>"<bdi class='notr' dir='ltr'>"+h(t)+"</bdi>";
  const f=await openModal({title:"My account",ok:"Save",message:"<div class='bk-sum'><b><bdi class='notr'>"+h(profile.name)+"</bdi></b><span>"+h(T("E-mail"))+": "+ltr(mail)+"</span>"+(profile.phone?"<span>"+h(T("Phone"))+": "+ltr(profile.phone)+"</span>":"")+"<span>"+h(T("joined"))+" "+h(fmtDate(profile.createdAt))+"</span></div>",fields:[{name:"name",label:"Full name",value:profile.name}],check:v=>v.name.trim().length<2?{text:"Please enter your full name.",field:"name"}:""});
  if(!f) return; const name=f.name.replace(/\s+/g," ").trim().slice(0,120); await db.doc("u/"+uid).update({name}); profile.name=profile.username=name; updateWatermark(); toast("Saved"); };
// the owner's account has a second lock: the server takes a new password only after the six digits (web_owner.js asks for them)
function changePassword(){ const G=WEB_GATE, noCode=new Error("no code"), set=async(was,pw)=>{ try{ await G.choose(pw,was); }catch(x){ if(!G.unlock||!/insufficient_aal/.test(x&&x.code||"")) throw x; if(!await G.unlock()) throw noCode; await G.choose(pw,was); } };
  pwWin("wgPwForm",T("Change password"),"","Your present password",T("Cancel"),async(was,pw)=>{ await set(was,pw); toast(T("Your password is changed.")); },x=>x===noCode?["Please type the six digits."]:G.errText(x)); }
{ const _om=openAccountMenu; openAccountMenu=function(btn){ _om(btn); const m=document.getElementById("accMenu"); if(!m) return; const head=m.querySelector(".am-head div>span"), edit=m.querySelector("[data-am=edit]");
    if(head) head.innerHTML="<bdi class='notr' dir='ltr'>"+h(WEB_GATE.user&&WEB_GATE.user.email||"")+"</bdi>"; if(!edit) return;
    edit.insertAdjacentHTML("afterend","<button role='menuitem' data-am3='pw'><svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round'><rect x='5' y='11' width='14' height='9' rx='2'/><path d='M8 11V8a4 4 0 018 0v3'/></svg>"+h(T("Change password"))+"</button>");
    m.querySelector("[data-am3=pw]").addEventListener("click",e=>{ e.stopPropagation(); closeAccountMenu(); changePassword(); }); }; }
/* ---------- the limits ----------
   The project that would be one too many is said before anything is typed for it, also without internet. What the server counted may be old (one was just deleted): then it is asked first */
let stateAt=0, asksRoom=false; WEB_GATE.heard.push(()=>{ stateAt=WEB_GATE.now.serverNow(); });
// how many are running: what the server counted last (its answer can be the one this device kept), and what was made here since or still waits to be sent. A finished project takes no room, but it stands in the list
function runNow(){ const G=WEB_GATE, c=G.now.company(), at=Math.max(stateAt,+(DEV.state()||{}).at||0), wait=new Set(OQ.all.filter(o=>o.add&&/^u\/[^/]+\/p\/[^/]+$/.test(o.path)).map(o=>o.path.split("/")[3])); return (c&&+c.running||0)+projects.filter(p=>wait.has(p.id)||(p.createdAt||0)+G.now.skew>at).length; }
// "You have 12 running projects. Your account has room for 10.": the server has just said that it is full, so he has at least as many as he may
const fullTx=may=>{ const n=Math.max(runNow(),+may||0); return T("You have {0} running projects. Your account has room for {1}. Delete one, or write to us.").replace("{0}",n||"…").replace("{1}",may||"…"); };
const roomLeft=()=>{ const p=WEB_GATE.now.places(runNow()); return p&&!p.left?p:null; };
async function roomFor(){ if(asksRoom||document.getElementById("wgFull")) return false; const G=WEB_GATE; let p=roomLeft(); if(p&&navigator.onLine){ asksRoom=true; try{ await G.now.ask(4000); }finally{ asksRoom=false; } p=roomLeft(); } if(!p) return true;
  const m=modalShell(T("No room for another project"),"<p id='wgFull'>"+h(fullTx(p.may))+"</p>"+G.waBtn("limit"),{ok:T("Close"),cancel:false}); G.wire(m.box); m.box.querySelectorAll("[data-x],[data-ok]").forEach(b=>b.onclick=m.close); m.box.querySelector("[data-ok]").focus(); return false; }
{ const _n=actNewProject; actNewProject=ACT.newProject=async function(){ if(await roomFor()) return _n.apply(this,arguments); }; }
{ const _p=pickBackup; pickBackup=function(){ if(!roomLeft()) return _p(); return roomFor().then(ok=>{ if(ok) return _p(); }); }; }
{ const _r=restoreBackup; restoreBackup=async function(){ if(await roomFor()) return _r.apply(this,arguments); }; }
// "Not saved" because the account is full: the way to the owner stands beside it (also in the list behind the badge, features13.js)
const atLimit=e=>/^(limit|space|big)$/.test(refusedWhy(e));
WEB_GATE.badWa=o=>!o.ask&&atLimit({message:o.why,code:o.code,status:o.status})?WEB_GATE.waBtn("limit","small"):"";
{ const _e=errToast; errToast=function(e){ _e.apply(this,arguments); if(!e||e.__op!=="write"||saveErr(e)!=="refused"||!atLimit(e)) return; const el=document.querySelector(".err-toast"); if(!el) return; const s=el.querySelector(":scope>.btn"), w=WEB_GATE.waBtn("limit","small"); if(!w) return; if(s) s.outerHTML=w; else el.querySelector(".et-t").insertAdjacentHTML("afterend",w); WEB_GATE.wire(el); }; }
/* ---------- a refused change is counted for the owner ----------
   without its content: which kind of record, which answer, which version. Not more than once a minute; nothing waits for it and nobody hears of its errors */
{ const seen=new Set(); let first=true, at=0; const kindOf=p=>{ const s=p.split("/"); return s[2]==="p"?s[4]||"project":s[2]||"account"; };
  const count=()=>{ const L=OQ.bad.filter(o=>!o.ask&&!seen.has(o.id)); L.forEach(o=>seen.add(o.id)); if(first){ first=false; return; } const o=L[0], G=WEB_GATE; if(!o||!uid||G.open||Math.abs(Date.now()-at)<60000) return; at=Date.now();
    const i=G.info(); try{ G.sb.rpc("report_send",{p_kind:"save",p_text:"",p_info:{code:(String(o.code||o.status||"")+" "+refusedWhy({message:o.why,code:o.code,status:o.status})).trim(),what:kindOf(o.path),version:G.page.name,device:i.device,kind:i.kind,program:i.program,page:G.page.n}}).then(()=>{},()=>{}); }catch(e){} };
  const _p=paintNet; paintNet=function(){ _p.apply(this,arguments); try{ if(uid) count(); }catch(e){ console.warn("count",e); } }; }
{ const _s=loadSupport; loadSupport=async function(){ await _s.apply(this,arguments); if(!SUP.wa) SUP.wa=(WEB_GATE.wa("").match(/me\/(\d+)/)||[])[1]||""; }; }
devOpens();   // features13.js: a project opened without internet, around everything else that opening does
