/* ============================================================
   B.A.B.Y BOQ web edition — sign-in gate (web build only)
   Runs before the app. window.claude.use(...) answers only after the person is signed in,
   approved and not blocked; until then the app's boot() waits and this gate owns the page.
   The server's rules enforce the same: an unapproved or blocked account reads and writes nothing.
   Only the project address and the publishable key are here — never a secret key.
   ============================================================ */
/* ---------- what people type: the phone number, the invitation word ----------
   Arabic and Persian digits, spaces, dashes and signs that nobody sees come along when a number is pasted from a message */
function gateDigits(t){ return String(t==null?"":t).replace(/[\u0660-\u0669]/g,function(c){ return c.charCodeAt(0)-0x660; }).replace(/[\u06f0-\u06f9]/g,function(c){ return c.charCodeAt(0)-0x6f0; }); }
// -> {ok:true, num:"9647501234567", show:"+964 750 123 4567"} or {ok:false, why: empty | signs | short | long | mobile | country}
function phoneOf(text){
  var no=function(why){ return {ok:false,why:why}; }, s=gateDigits(text).replace(/\uff0b/g,"+").replace(/[\s\p{Z}\p{Cf}\p{Pd}\u2212().\/_]/gu,"");
  if(!s||/^\+?(00)?964\+?$|^\+$/.test(s)) return no("empty");
  if(/[^\d+]/.test(s)) return no("signs");
  var i=s.lastIndexOf("+"), intl=i>=0; if(i>0) s=i===s.length-1?s.slice(0,i):s.slice(i+1); s=s.replace(/\+/g,"");   // "+964" stands in the box and a whole number was put behind it; from right to left the plus may be the last sign
  if(/^00/.test(s)){ s=s.replace(/^00/,""); intl=true; }
  var far=/^96400([1-9]\d*)$/.exec(s); if(far&&!/^964/.test(far[1])&&(!/^7/.test(far[1])||far[1].length===11)){ s=far[1]; intl=true; }   // behind the ready "+964" a number of another country that begins with 00
  if(/^964/.test(s)){ s=s.slice(3).replace(/^0+/,""); if(/^964\d{10}$/.test(s)) s=s.slice(3); else if(/^964/.test(s)) s=s.slice(3).replace(/^0+/,""); }
  else if(intl) return s.length<8?no("short"):s.length>15?no("long"):{ok:true,num:s,show:"+"+s};
  else if(/^0/.test(s)) s=s.slice(1);
  else if(!/^7/.test(s)) return no("country");
  if(!/^7/.test(s)) return no("mobile"); if(s.length!==10) return no(s.length<10?"short":"long");
  return {ok:true,num:"964"+s,show:"+964 "+s.slice(0,3)+" "+s.slice(3,6)+" "+s.slice(6)}; }
function wordOf(text){ return gateDigits(text).toUpperCase().replace(/[^0-9A-Z]/g,""); }
// the e-mail without the signs that nobody sees: they come along out of a chat in Arabic or Kurdish, and with them the sign-in name would be another one
function mailOf(text){ return String(text==null?"":text).replace(/[\s\p{Z}\p{Cf}]/gu,""); }
// a device whose clock stands before the day this page was made is wrong (a day is left for the zones of the earth): then no secure line comes about and nobody knows why
function dayWrong(day,now){ var d=Date.parse(day||""); return d>0&&now<d-864e5; }
if(typeof module!=="undefined"&&module.exports) module.exports={phoneOf:phoneOf,wordOf:wordOf,mailOf:mailOf,dayWrong:dayWrong};

var WEB_GATE=typeof document==="undefined"?null:(function(){
  var CFG={url:"%%BOQ_URL%%", key:"%%BOQ_KEY%%", wa:"%%BOQ_WA%%"};   // filled in by inside.py
  // this page: its number (a program only ever takes a higher one), its name for people, the form of its records
  var PAGE=(function(){ var m=document.querySelector("meta[name=boq-page]"), v=(m&&m.content||"0|0|1").split("|"); return {n:+v[0]||0,name:v[1]||"",form:+v[2]||1}; })();
  var DAY=(function(){ var m=document.querySelector("meta[name=boq-day]"); return m&&m.content||""; })();
  // A sign-in kept on this device is given up only when the sign-in service itself says so, with one of its own words. A server that rests (540, 402), too many tries, a fault of the server or a strange answer on the way
  // is no answer to a sign-in that wants to be renewed: it counts like a broken line. Else the library would throw the sign-in away
  var GONE=/refresh_token_(not_found|already_used)|session_(not_found|expired)|user_(not_found|banned)|invalid_grant|bad_jwt|invalid refresh token|refresh token is not valid/i;   // the last one: the kept sign-in itself is damaged (validation_failed)
  var calm=async function(u,o){ var r=await fetch(u,o), a=String(u&&u.url||u); if(r.ok||!/\/auth\/v1\/token/.test(a)) return r; var rest=r.status===540||r.status===402;
    if(!rest){ if(!/grant_type=refresh_token/.test(a)) return r; var t=""; try{ t=await r.clone().text(); }catch(e){} if((r.status===400||r.status===401||r.status===403||r.status===422)&&GONE.test(t)) return r; }
    if(rest) G.now.said({status:r.status}); return new Response("{\"message\":\"resting\"}",{status:503,headers:{"content-type":"application/json"}}); };
  var sb=supabase.createClient(CFG.url,CFG.key,{global:{fetch:calm},auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:"babyboq-auth"}});   // no e-mail is sent, so no address ever brings a sign-in along
  var G={sb:sb, page:PAGE, version:PAGE.name, config:null, profile:null, user:null, isAdmin:false, recovery:false, open:true};
  // What the device says of its line (navigator.onLine) can be wrong: a computer with a second network card, a phone behind the page of a hotel. As long as the server answers, the whole page hears that there is a line; without an answer the word of the device stands again
  var answers=false; G.line=function(ok){ answers=!!ok; };
  try{ var said0=Object.getOwnPropertyDescriptor(Navigator.prototype,"onLine").get; Object.defineProperty(navigator,"onLine",{configurable:true,get:function(){ return answers||said0.call(navigator); }}); }catch(e){}
  var resolveCaps, capsReady=new Promise(function(r){ resolveCaps=r; });
  window.claude={use:function(name){ return capsReady.then(function(c){ return c.use(name); }); }};

  // The words of these screens stay English in the code: the page's translator writes them in the chosen language, also when it is changed while they stand there.
  // Only what leaves the page (the text for WhatsApp) is translated here; web_late.js gives T of the app
  var tr=function(s){ return s; };
  G.T=function(s){ return s; }; G.lang=function(){ return "en"; };
  G.pace={wait:30000, open:300000, answer:20000};   // how often is the account asked by itself: on a screen that stands in the way, in the open app; answer = how long he waits for an answer before the page says that there was none
  var esc=function(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); };
  var $=function(id){ return document.getElementById(id); };
  function css(){ var st=document.createElement("style"); st.id="wgCss"; st.textContent=
    "body.wg #netBtn{display:none}body.wg .brand,body.wg [data-act=account],body.wg #bellBtn{pointer-events:none;opacity:.45}"+
    ".wg-links{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:space-between;font-size:13.5px}"+
    ".wg-note{background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:10px 12px;font-size:13.5px;line-height:1.55;margin:0}"+
    ".wg-ok{color:var(--accent);font-size:13.5px;margin:0;line-height:1.5}"+
    ".wg-again{display:contents}.wg-again .fld{flex:0 0 auto}"+
    ".wg-links .linkbtn,.wg-show{min-height:40px}.su-card .wg-row .btn{min-height:44px}"+
    ".wg-pw{display:flex;gap:8px;align-items:center}.wg-pw input{flex:1;min-width:0}.wg-show{flex:none;font-size:13px;padding:0 4px}"+
    // larger letters on a narrow phone: the card keeps to the screen, a long address, the words on a button and the last line of the page go on in the next line
    ".wg-mail{overflow-wrap:anywhere}.gate .su-card{min-width:0}.gate .su-card .btn{white-space:normal;max-width:100%}.foot .foot-copy{white-space:normal}"+
    ".wg-big{font-size:clamp(18px,5.4vw,26px);font-weight:700;line-height:1.35;overflow-wrap:anywhere;margin:0;text-align:center;padding:16px 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2)}"+
    ".wg-part{display:contents}.wg-part[hidden]{display:none}.wg-mono{font-family:var(--f-mono,ui-monospace,monospace);letter-spacing:.12em;text-transform:uppercase}.wg-mono::placeholder{text-transform:none}"+
    ".wg-wait,[data-busy]>.wg-on{display:none}[data-busy]>.wg-wait{display:inline}"+
    ".wg-err:empty{display:none}.wg-terms{min-height:40px}.wg-terms input{width:20px;height:20px}"+
    // 44 points for a finger, nothing is drawn bigger: the space round the tick belongs to its line
    "@media (max-width:760px),(pointer:coarse){.su-card .wg-terms input{margin-block:12px}.wg-terms .linkbtn,.foot .linkbtn{min-height:44px;padding-inline:4px}}"+
    ".wg-cover{position:fixed;inset:0;z-index:240;overflow:auto;background:var(--bg);padding:max(16px,env(safe-area-inset-top,0px)) 16px max(16px,env(safe-area-inset-bottom,0px));display:flex}.wg-cover>div{margin:auto;width:100%;max-width:520px;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:28px 24px;display:flex;flex-direction:column;gap:14px}.wg-cover h1{font-size:24px;margin:0}.wg-cover p{margin:0}.wg-cover .btn{min-height:44px}"+
    ".wg-say{display:flex;gap:10px;align-items:center;background:var(--accent-2);color:var(--ink);border-bottom:1px solid var(--line);padding:6px 16px;font-size:13.5px;line-height:1.5}.wg-say span{flex:1;min-width:0;overflow-wrap:anywhere}.wg-say button{flex:none;min-width:40px;min-height:40px}"+
    ".wg-row{display:flex;flex-wrap:wrap;gap:8px}"+
    ".oq-msg .btn-row{margin-top:8px}.oq-msg .wa,.nq-w>.wa,.wg-again .wa{min-height:40px}"+
    ".wadm-wrap{overflow-x:auto;max-width:100%}.wadm{width:100%;border-collapse:collapse;font-size:13px}"+
    ".wadm th,.wadm td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:start;vertical-align:middle}"+
    ".wadm th{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);white-space:nowrap}"+
    ".wadm td.num,.wadm th.num{text-align:end}.wadm .wa-mail{overflow-wrap:anywhere;min-width:190px}"+
    ".wadm .wa-st{font-weight:600;white-space:nowrap}.wadm .wa-st.wait{color:#B7791F}.wadm .wa-st.blk{color:var(--danger)}"+
    ".wadm .wa-act{white-space:nowrap}.wadm .wa-act .btn{margin-inline-end:4px}"+
    "@media (max-width:640px){.btn-row .btn{white-space:normal;max-width:100%}.wadm thead{display:none}.wadm,.wadm tbody,.wadm tr,.wadm td{display:block;width:auto}.wadm tr{padding:8px 0;border-bottom:1px solid var(--line)}.wadm td{border:0;padding:2px 0;text-align:start}.wadm td.num{text-align:start}.wadm td[data-l]::before{content:attr(data-l) \": \";color:var(--muted);font-size:12px}.wadm .wa-act{padding-top:6px}}"+
    ".wadm-set{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:8px;padding:10px 12px}.wadm-set .fld{flex:0 0 auto}";
    document.head.appendChild(st); }
  // ---- screens (inside the app's own sign-up frame, so the look and the translations are the app's) ----
  function frame(inner){ var m=$("main"); if(!m) return; stay(null); turn++;
    document.body.classList.add("gate","wg"); var tb=$("tbActions"); if(tb) tb.innerHTML=""; var cr=$("tbCrumb"); if(cr) cr.textContent="";
    m.innerHTML="<section class='signup' id='wgBox'><div class='su-art' aria-hidden='true'><div class='bp'></div><div class='su-mark'>B.A.B.Y<br>BOQ</div></div>"+
      "<div class='su-card'>"+inner+"</div></section>"; G.wire(m);
    var f=m.querySelector("input"); if(f&&window.innerWidth>760) f.focus(); }
  // what the marks in a piece of these screens do: "Show" beside a password, the button to WhatsApp
  G.wire=function(box){
    box.querySelectorAll("[data-show]").forEach(function(b){ b.onclick=function(){ var i=b.parentNode.querySelector("input"), on=i.type==="password"; i.type=on?"text":"password"; b.textContent=on?"Hide":"Show"; b.setAttribute("aria-pressed",on); i.focus(); }; });
    box.querySelectorAll("a[data-wa]").forEach(function(a){ var set=function(){ var u=G.wa(waText(a.dataset.wa)); if(u) a.href=u; }; set(); ["pointerdown","focus","click"].forEach(function(e){ a.addEventListener(e,set); }); }); };   // written again when it is pressed: the language or the name in the box may be another one now
  var WA="<svg class='ico' aria-hidden='true' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M3 21l1.7-5A8.5 8.5 0 1112 20.5a8.4 8.4 0 01-4-1z'/><path d='M9 9.5c.5 2 2.5 4 4.5 4.5l1-1.2 2 .9c-.3 1.2-1.3 1.8-2.4 1.6C11 14.6 9.4 13 8.7 10.2 8.5 9.1 9.1 8.1 10.3 7.8l.9 2z'/></svg>";
  // the button that writes to the owner; no number known = no button. kind = which ready text (waText)
  G.waBtn=function(kind,cls){ return G.wa("")?"<a class='btn ghost wa "+(cls||"big")+"' data-wa='"+kind+"' target='_blank' rel='noopener noreferrer'>"+WA+"<span>Write to us on WhatsApp</span></a>":""; };
  // on a form nobody is signed in: only what stands in its boxes counts, never the person who was here before
  function me(){ var i=$("wgMail"), m=G.user&&G.user.user_metadata||{}, s=G.now.state||{}; return /^(signin|signup|unopened)$/.test(G.mode)?{mail:i?mailOf(i.value):"",name:""}:{mail:G.user&&G.user.email||"",name:s.name||m.name||""}; }
  function waText(kind){ var w=me(), c=G.now.company(), t={
      forgot:"Hello, I forgot my password for B.A.B.Y BOQ. My sign-in name is {0}.", waiting:"Hello, I am {1}. I signed up for B.A.B.Y BOQ and wait for my account to be opened. My sign-in name is {0}.",
      blocked:"Hello, my B.A.B.Y BOQ account is blocked. My sign-in name is {0}.", server:"Hello, B.A.B.Y BOQ does not reach the server. My sign-in name is {0}.",
      limit:"Hello, my B.A.B.Y BOQ account is full and I need more room. My sign-in name is {0}."}[kind]||"Hello, I need help with B.A.B.Y BOQ. My sign-in name is {0}.";
    if(!w.name) t=t.replace("{1}",w.mail); if(!w.mail) t="Hello, I need help with B.A.B.Y BOQ.";
    return G.T(t).replace("{0}",w.mail).replace("{1}",w.name); }
  // ---- a screen that waits for something asks by itself. One clock for all of them; a page that nobody sees does not ask, and asks as soon as it is seen again ----
  var stays=null, stayAt=0;
  function stay(f){ stays=f; stayAt=Date.now(); }
  function tick(){ if(moved()) return; if(G.mode==="app") stays=null; if(stays&&!document.hidden&&Math.abs(Date.now()-stayAt)>=G.pace.wait){ stayAt=Date.now(); stays(); } }
  setInterval(tick,1000); document.addEventListener("visibilitychange",tick); window.addEventListener("focus",tick);
  window.addEventListener("online",function(){ stayAt=0; tick(); });   // the line is back: at once
  // The sign-in of this device belongs to somebody else by now, or to nobody: he signed out in another window, another person signed in there. A screen that stands in the way begins again,
  // before it asks or sends anything: the word and the password of the one must never go out with the sign-in of the next. The open app does the same (look in web_late.js)
  function moved(){ if(!G.open||G.leaving||!G.user||!/^(waiting|blocked|maintenance|old|newpw|error)$/.test(G.mode)) return false; var w=G.who(); if(w===null||w===G.user.id) return false; forget(); start(); return true; }
  // what this page remembers of the person before
  function forget(){ G.user=null; said=null; given=""; unsure=null; }
  function note(){ var c=G.config; return (dayWrong(DAY,Date.now())?"<p class='wg-note' id='wgDay'><b>The date of this device is wrong.</b> <span>Set the date and the time of this device, then try again.</span></p>":"")+
      (c&&c.maintenance?"<p class='wg-note' id='wgMaint'><span>The app is closed for maintenance.</span>"+(c.message?" <bdi class='notr'>"+esc(c.message)+"</bdi>":"")+"</p>":""); }
  function fld(id,label,type,ac,more){ return "<label class='fld'><span>"+esc(tr(label))+"</span><input id='"+id+"' type='"+type+"' autocomplete='"+ac+"'"+(type==="email"?" inputmode='email' dir='ltr' autocapitalize='none' spellcheck='false'":type==="tel"?" inputmode='tel' dir='ltr'":"")+(more||"")+" required></label>"; }
  function pwFld(id,label,ac){ return "<div class='fld'><label for='"+id+"'><span class='lbl'>"+esc(tr(label))+"</span></label><span class='wg-pw'><input id='"+id+"' type='password' autocomplete='"+ac+"' dir='ltr' autocapitalize='none' spellcheck='false' required><button type='button' class='linkbtn wg-show' data-show aria-pressed='false'>Show</button></span></div>"; }
  G.pwFld=pwFld;
  function setErr(t,raw){ var e=$("wgErr"); if(e){ e.textContent=tr(t)+(raw?" ("+raw+")":""); } }
  // The form is longer than the screen of a phone: the sentence stands under the box it speaks of, or above the button, and the page goes there
  function showErr(at){ var e=$("wgErr"), b=at&&$(at).closest(".fld,.chk"); if(b) b.after(e); else $("wgGo").before(e); if(e.textContent) e.scrollIntoView({block:"center"}); }
  function goBtn(id,type,label){ return "<button class='btn big' type='"+type+"' id='"+id+"'><span class='wg-on'>"+esc(tr(label))+"</span><span class='wg-wait'>Please wait…</span></button>"; }
  function waits(b,on){ if(!b) return; b.disabled=!!on; b.toggleAttribute("data-busy",!!on); }
  function busy(on){ waits(document.querySelector("#wgBox button[type=submit]"),on); }
  // On a very slow line nobody stands before dead buttons: every question has an end
  function within(p,ms){ return new Promise(function(ok,no){ var t=setTimeout(function(){ no(new Error("timeout")); },ms||G.pace.answer); Promise.resolve(p).then(function(r){ clearTimeout(t); ok(r); },function(e){ clearTimeout(t); no(e); }); }); }
  // signing in or up. An answer that comes after the end still counts, as long as nothing else was begun (turn): then late() goes on with it
  var turn=0;
  function enter(p,late){ var me=++turn; return within(p).catch(function(e){ if(e.message==="timeout") p.then(function(r){ if(me===turn&&r&&!r.error&&r.data&&r.data.session) late(); },function(){}); throw e; }); }
  // why there was no good answer: line (none came) | resting | busy (the server has a fault) | "" = it was an answer to him
  function noAnswer(e){ var s=+(e&&e.status)||0, m=String(e&&(e.code||"")+" "+(e&&e.message||e)); if(/too many accounts/i.test(m)) return "";
    return G.now.whyOf(e)==="resting"||s>=500&&G.now.why==="resting"?"resting":s>=500?"busy":/fetch|network|offline|timeout/i.test(m)?"line":""; }
  function errText(e){ var m=String(e&&(e.code||"")+" "+(e&&e.message||e)).toLowerCase();
    var no=noAnswer(e); if(no) return [no==="resting"?"The server is resting. Please try again later.":no==="busy"?"The server does not answer at the moment. Please try again in a few minutes.":"No connection to the server. Check the internet and try again."];
    if(/quota/.test(m)&&/storage/.test(m)) return ["The storage of this device is full. Make room on it, then try again."];
    if(/too many accounts/.test(m)) return ["Too many people are signing up at the moment, so no new account can be made now. Write to us."];
    if(/invalid.login|invalid_credentials/.test(m)) return ["Wrong e-mail or password."];
    if(/not.confirmed/.test(m)) return ["This account cannot be opened yet. Write to us."];
    if(/already.registered|user_already_exists|already been registered/.test(m)) return ["There is an account with this e-mail. Sign in, or write to us."];
    if(/same_password|different from the old/.test(m)) return ["Please choose another password than the one you have now."];
    if(/current_password/.test(m)) return ["The present password is not right."];
    if(/weak|password should|at least/.test(m)) return ["The password must be at least 8 characters."];
    if(/longer than 72/.test(m)) return ["This password is too long. Take a shorter one."];
    if(/rate|429|too many/.test(m)) return ["Too many tries. Please wait a few minutes and try again."];
    if(/email_address_invalid|invalid.*email|valid email|validate email/.test(m)) return ["Please enter a valid e-mail address."];
    return ["Something went wrong. Please try again.", e&&e.message||String(e)]; }
  function link(id,text){ return "<button type='button' class='linkbtn' id='"+id+"'>"+esc(tr(text))+"</button>"; }

  // unsent work on this computer: of anybody (nobody is signed in yet, so no name is shown), of one person
  function keys(re){ var n=0; try{ for(var i=0;i<localStorage.length;i++) if(re.test(localStorage.key(i)||"")) n++; }catch(e){} return n; }
  function someWaits(){ try{ return keys(/^babyQe_/)>0||Object.keys(localStorage).some(function(k){ return /^babyQ_/.test(k)&&(localStorage.getItem(k)||"").length>2; }); }catch(e){ return false; } }
  function someBad(){ return keys(/^babyQx_/)>0; }
  function showSignIn(msg,mail){ G.mode="signin"; forget();
    frame("<form id='wgForm' class='wg-part' novalidate><h1>"+esc(tr("Sign in"))+"</h1><div class='wg-part' id='wgNote'>"+note()+"</div>"+
      (msg?"<p class='wg-ok' id='wgMsg'>"+esc(tr(msg))+"</p>":"")+(someWaits()?"<p class='wg-note' id='wgOther'>"+esc(tr("Unsent changes are waiting on this device. They are sent when the person who made them signs in here again."))+"</p>":"")+(someBad()?"<p class='wg-note' id='wgBad'>"+esc(tr("Changes that were not saved are kept on this device. The person who made them sees them after signing in here again."))+"</p>":"")+
      fld("wgMail","E-mail","email","username")+pwFld("wgPass","Password","current-password")+
      "<p class='su-err' id='wgErr' role='alert'></p>"+goBtn("wgGo","submit","Sign in")+
      "<div class='wg-links'>"+link("wgToUp","Create an account")+link("wgToForgot","Forgot your password?")+"</div><div class='wg-part' id='wgHelp'>"+G.waBtn("help")+"</div></form>"); outside(); stay(outside);
    if(mail){ $("wgMail").value=mail; if(window.innerWidth>760) $("wgPass").focus(); }
    $("wgToUp").onclick=function(){ showSignUp(mailOf($("wgMail").value)); };
    // nobody gets an e-mail here: the owner gives a new password, on WhatsApp. The text names the account
    $("wgToForgot").onclick=function(){ var em=mailOf($("wgMail").value); if(!goodMail(em)){ setErr("Write your e-mail in the box first. Then we know which account it is."); return $("wgMail").focus(); }
      var u=G.wa(waText("forgot")); if(u){ var a=document.createElement("a"); a.href=u; a.target="_blank"; a.rel="noopener noreferrer"; document.body.appendChild(a); a.click(); a.remove(); } setErr(u?"":"Ask the owner of B.A.B.Y BOQ for a new password."); };
    $("wgForm").addEventListener("submit",async function(e){ e.preventDefault(); setErr("");
      var em=mailOf($("wgMail").value), pw=$("wgPass").value, go=function(){ G.given(pw); return afterSignIn(); }; if(!em||!pw) return setErr("Please enter your e-mail and password.");
      busy(true); try{ var r=await G.signIn(em,pw,function(){ go().catch(showError); }); if(r.error) throw r.error; await go(); }
      catch(x){ var t=errText(x); setErr(t[0],t[1]); busy(false); } }); }
  G.signIn=function(mail,pw,late){ return enter(sb.auth.signInWithPassword({email:mail,password:pw}),late||function(){}); };
  // nobody is signed in: is the app closed, and what is the owner's number? Asked once, beside the state of the account, so that a sign-in never waits for it
  // Without an answer it is asked again: by the clock of the screens, when the line is back, when the other form is opened. It also tells the time, for a device whose clock is wrong
  // With one it is asked every few minutes: a new version may repair this very sign-in (G.news, web_prog.js), and "closed" may be over. Only what has changed is written again, what stands in the boxes stays
  var asked=null, timed=false, saidAt=0;
  function outside(){ if(G.config&&saidAt&&Math.abs(Date.now()-saidAt)<G.pace.open) return Promise.resolve(); return asked=asked||(async function(){ try{ var t0=Date.now(), r=await within(sb.rpc("app_now"),12000); if(r.error||!r.data) return; r=r.data; if(r.now){ G.now.hear(r.now,t0,Date.now()); timed=true; } if(r.phone) try{ localStorage.setItem("babyWa",r.phone); }catch(e){}
      saidAt=Date.now(); if(HOST) await HOST.ready; var form=!G.user&&/^(signin|signup|unopened)$/.test(G.mode); if(!G.config||form) G.config=r; if((form||G.now.word==="signin")&&G.news) G.news(r);   // also when the sign-in ran out while the app is open
      if(!form||G.mode==="unopened") return; var n=$("wgNote"), t=note(); if(n.__t!==t){ n.innerHTML=n.__t=t; } if(!$("wgHelp").firstChild){ $("wgHelp").innerHTML=G.waBtn("help"); G.wire($("wgHelp")); } }catch(e){} })().finally(function(){ asked=null; }); }
  function bigMail(m){ return esc(m).replace("@","<wbr>@"); }   // a long one breaks before the @
  function goodMail(m){ return /^[!-?A-~]+@[!-?A-~]+\.[!-?A-~]+$/.test(m); }   // no space, no second @, no letter that the server does not take (a Kurdish or Arabic one)
  var PHONE={empty:"Please enter your phone number.",signs:"Please check the phone number: only digits belong in it.",short:"This phone number is too short.",long:"This phone number is too long.",mobile:"Please enter a mobile number. In Iraq it begins with 07.",country:"Please write the phone number with + and the code of the country."};
  // One form. Then the address once more in large letters: without e-mails a wrong letter in it is never noticed, and he could not come back
  function showSignUp(mail){ G.mode="signup";
    frame("<form id='wgForm' class='wg-part' novalidate><div class='wg-part' id='wgAsk'><h1>"+esc(tr("Create your B.A.B.Y BOQ account"))+"</h1><div class='wg-part' id='wgNote'>"+note()+"</div>"+
      fld("wgName","Full name","text","name")+fld("wgPhone","Phone","tel","tel"," placeholder='+964 750 123 4567'")+fld("wgMail","E-mail","email","username")+
      "<em class='hint'>"+esc(tr("We send no e-mail. Your e-mail is only your sign-in name."))+"</em>"+pwFld("wgPass","Password","new-password")+"<em class='hint'>"+esc(tr("At least 8 characters."))+"</em>"+
      wordFld("Invitation word (if you have one)")+"<em class='hint'>"+esc(tr("Without a word the owner opens your account by hand."))+"</em>"+
      "<label class='chk wg-terms'><input type='checkbox' id='wgTerms'> <span>I have read and agree to the</span> <button type='button' class='linkbtn' data-act='terms'>Terms &amp; Agreement</button></label>"+
      "<p class='su-err' id='wgErr' role='alert'></p>"+goBtn("wgGo","submit","Create account")+
      "<div class='wg-links'>"+link("wgToIn","I already have an account")+"</div><div class='wg-part' id='wgHelp'>"+G.waBtn("help")+"</div></div>"+
      "<div class='wg-part' id='wgSure' hidden><h1>"+esc(tr("This is your sign-in name. Is it right?"))+"</h1><p class='wg-big notr' id='wgShown' dir='ltr'></p><p class='muted'>"+esc(tr("You need it every time you sign in. Look at every letter."))+"</p><p class='su-err wg-err' id='wgErr2' role='alert'></p>"+
      "<div class='wg-row'>"+goBtn("wgYes","button","Yes, create the account")+"<button class='btn ghost big' type='button' id='wgNo'>"+esc(tr("Change it"))+"</button></div></div></form>");
    outside(); stay(outside); $("wgPhone").value="+964 "; if(mail) $("wgMail").value=mail;
    $("wgPhone").addEventListener("blur",function(){ var p=phoneOf(this.value); if(p.ok) this.value=p.show; });
    $("wgToIn").onclick=function(){ showSignIn("",mailOf($("wgMail").value)); };
    var part=function(sure){ $("wgAsk").hidden=sure; $("wgSure").hidden=!sure; }, want=null;
    $("wgForm").addEventListener("submit",function(e){ e.preventDefault(); if($("wgAsk").hidden) return; setErr(""); showErr();
      var nm=$("wgName").value.replace(/\s+/g," ").trim(), ph=phoneOf($("wgPhone").value), em=mailOf($("wgMail").value), pw=$("wgPass").value;
      var no=function(id,t){ setErr(t); $(id).focus({preventScroll:true}); showErr(id); };
      if(nm.length<2) return no("wgName","Please enter your full name.");
      if(!ph.ok) return no("wgPhone",PHONE[ph.why]);
      if(!goodMail(em)) return no("wgMail","Please enter a valid e-mail address.");
      if(pw.length<8) return no("wgPass","The password must be at least 8 characters.");
      if(!$("wgTerms").checked) return no("wgTerms","Please accept the Terms & Agreement.");
      want={name:nm.slice(0,120),phone:ph.show,mail:em,pw:pw,word:wordOf($("wgWord").value)}; $("wgShown").innerHTML=bigMail(em); part(true);
      var y=$("wgYes"); y.disabled=true; setTimeout(function(){ y.disabled=false; },500); window.scrollTo(0,0); });   // the second click of a double click does not say yes
    $("wgNo").onclick=function(){ turn++; part(false); $("wgMail").focus(); $("wgMail").select(); };
    $("wgYes").onclick=async function(){ var y=this, n=$("wgNo"), free=function(){ waits(y,false); n.disabled=false; }; waits(y,true); n.disabled=true; $("wgErr2").textContent="";
      try{ await create(want); }catch(x){ var t=errText(x); if(!$("wgErr2")) return showError(x);
        free(); if(noAnswer(x)){ $("wgErr2").textContent=t[0]; return; }
        part(false); setErr(t[0],t[1]); if(/^There is an account/.test(t[0])) $("wgToIn").focus({preventScroll:true}); showErr(); } }; }
  async function create(w){ keep(w.mail,w.word); var go=async function(){ if(w.word) await useWord(w.word); await afterSignIn(); }, late=function(){ go().catch(showError); };
    if(!timed) await within(outside(),4000).catch(function(){});   // the moment he accepted the terms is told by the clock of the server
    var data={name:w.name,phone:w.phone,lang:G.lang(),terms:G.terms||0,terms_at:Math.round(G.now.serverNow())}, r=await enter(sb.auth.signUp({email:w.mail,password:w.pw,options:{data:data}}),late);
    if(r.error){ if(!/already/i.test((r.error.code||"")+" "+r.error.message)) throw r.error;   // made a moment ago and the answer was lost? Then the same password opens it, and nothing is typed twice
      var i=await G.signIn(w.mail,w.pw,late); if(i.error) throw /invalid|confirm/i.test((i.error.code||"")+" "+i.error.message)?r.error:i.error; }
    else if(!(r.data&&r.data.session)) return showShutUp(w.mail);
    await go(); }
  // the server still wants an e-mail to be confirmed, but none is ever sent
  function showShutUp(mail){ G.mode="unopened";
    frame("<h1 id='wgUnopened'>"+esc(tr("Your account is not open yet"))+"</h1><p class='muted'>"+esc(tr("The account is made, but it cannot be opened yet. Write to us, then sign in."))+"</p><p class='wg-big notr' dir='ltr'>"+bigMail(mail)+"</p><input type='hidden' id='wgMail' value='"+esc(mail)+"'>"+
      "<div class='wg-row'>"+G.waBtn("help")+"<button class='btn ghost big' type='button' id='wgToIn'>"+esc(tr("Sign in"))+"</button></div>");
    outside(); stay(outside); $("wgToIn").onclick=function(){ showSignIn("",mail); }; }

  // ---- the invitation word ----
  // Typed once is enough: it stays on this device, for this address, until the server has answered it. said = the last answer in this page
  var said=null;
  function keep(mail,word){ try{ if(word) localStorage.setItem("babyWord",JSON.stringify({m:String(mail).toLowerCase(),w:word})); else localStorage.removeItem("babyWord"); }catch(e){} }
  function kept(){ try{ var k=JSON.parse(localStorage.getItem("babyWord")||"null"); return k&&G.user&&k.m===String(G.user.email).toLowerCase()?wordOf(k.w):""; }catch(e){ return ""; } }
  function wordShow(w){ return w.length>4?w.slice(0,4)+"-"+w.slice(4):w; }
  function wordFld(label){ return "<label class='fld'><span>"+esc(tr(label))+"</span><input id='wgWord' class='wg-mono' type='text' dir='ltr' autocomplete='off' autocapitalize='characters' spellcheck='false' placeholder='XXXX-XXXX' maxlength='60'></label>"; }
  var WORD={wrong:"This word is not right. Look at it again, or write to us.",off:"This word does not count any more. Write to us for a new one.",full:"All places of this word are taken. Write to us.",later:"Too many tries. Wait an hour, or write to us."};
  // -> in | wrong | off | full | later, or "" when there was no answer (then it is kept and sent again)
  async function useWord(word){ said={word:word,answer:""}; try{ var r=await within(sb.rpc("invite_use",{p_word:word})); if(!r.error&&r.data){ said.answer=r.data; if(r.data!=="later") keep(""); } }catch(e){} return said.answer; }
  function showNewPassword(){ G.mode="newpw"; var old=G.given();
    frame("<form id='wgForm' class='wg-part' novalidate><h1>"+esc(tr("Choose your password"))+"</h1><p class='muted'>"+esc(tr("You were given a password. Choose one of your own now, then the app opens."))+"</p>"+
      (old?"":pwFld("wgOld","The password you were given","current-password"))+pwFld("wgPass","New password","new-password")+"<em class='hint'>"+esc(tr("At least 8 characters."))+"</em>"+pwFld("wgPass2","Repeat the password","new-password")+
      "<p class='su-err' id='wgErr' role='alert'></p>"+goBtn("wgGo","submit","Save the new password")+"<div class='wg-links'>"+link("wgOut","Sign out")+"</div>"+G.waBtn("help")+"</form>");
    $("wgOut").onclick=function(){ signOut(); };
    $("wgForm").addEventListener("submit",async function(e){ e.preventDefault(); setErr("");
      var pw=$("wgPass").value, was=old||$("wgOld").value, no=G.pwBad(pw,$("wgPass2").value,was); if(!was) no="Please enter the password you were given."; if(no) return setErr(no); if(moved()) return;
      busy(true); try{ await G.choose(pw,was); await afterSignIn(); }
      catch(x){ var t=G.pwErr(x); if(/given is not right/.test(t[0])){ var w=await G.now.ask(12000); if(w&&w!=="choose") return byWord(w); }   // perhaps the new one counts already and only the answer was lost
        if(old&&/given is not right/.test(t[0])){ G.given(""); showNewPassword(); } setErr(t[0],t[1]); busy(false); } }); }
  // what is wrong with a new password ("" = nothing), and what the server says about the change
  G.pwBad=function(pw,pw2,old){ return pw.length<8?"The password must be at least 8 characters.":pw!==pw2?"The two passwords are not the same.":pw===old?"Please choose another password than the one you were given.":""; };
  G.pwErr=function(x){ var t=errText(x); return /^The present password/.test(t[0])?["The password you were given is not right."]:/^Please choose another/.test(t[0])?["Please choose another password than the one you were given."]:t; };

  // kind: waiting | blocked | maintenance | old
  function showWait(kind){ G.mode=kind; var w=me(), wait=kind==="waiting", shut=kind==="maintenance", owner=G.now.state&&G.now.state.owner, n=mine();
    var title={waiting:"Your account is waiting for approval",blocked:"Your account is blocked",maintenance:"Closed for maintenance",old:"This version is too old"}[kind];
    var text={waiting:"With an invitation word you can start at once. Without one the owner opens your account by hand; this page then opens by itself.",blocked:"Contact the owner of B.A.B.Y BOQ to have it reopened.",maintenance:"The app is closed for a short time. It opens by itself when it is ready.",old:"Take the new version, then go on where you stopped. Write to us if you do not have it."}[kind];
    frame("<h1 id='wgWait' data-kind='"+kind+"'>"+esc(tr(title))+"</h1><p class='muted'>"+esc(tr(text))+"</p>"+(shut?"":note())+
      (shut&&G.config&&G.config.message?"<p class='wg-note notr' id='wgSaid' dir='auto'>"+esc(G.config.message)+"</p>":"")+
      (wait?"<form id='wgForm' class='wg-part' novalidate>"+wordFld("Invitation word")+"<p class='su-err wg-err' id='wgErr' role='alert'></p>"+goBtn("wgGo","submit","Start with this word")+"</form>":"")+
      (n?"<p class='wg-note' id='wgKept'>"+esc(tr(shut||kind==="old"?keptText(n):"Your account cannot save at the moment. Your work is kept on this device. Contact the owner of the app."))+"</p>":"")+
      "<p class='hint'><span>Signed in as</span> <bdi class='notr wg-mail' dir='ltr'>"+esc(w.mail)+"</bdi></p>"+(wait?"":"<p class='su-err wg-err' id='wgErr' role='alert'></p>")+
      "<div class='wg-row'>"+G.waBtn(kind)+(shut&&owner&&G.ownerDoor?"<button class='btn big' type='button' id='wgDoor'>"+esc(tr("Enter the code"))+"</button>":"")+"<button class='btn ghost big' type='button' id='wgAgain'>"+esc(tr(wait||kind==="blocked"?"Check again":"Try again"))+"</button>"+
      "<button class='btn ghost big' type='button' id='wgOut'>"+esc(tr("Sign out"))+"</button></div>");
    var look=async function(){ if(moved()) return ""; var x=await G.now.ask(12000); if(G.mode===kind&&x&&x!==kind) await afterSignIn(); return x; };
    $("wgAgain").onclick=async function(){ this.disabled=true; setErr(""); try{ var x=await look(); if(G.mode!==kind||!$("wgAgain")) return; if(!x) setErr("No connection to the server. Check the internet and try again."); }catch(e){ return showError(e); } $("wgAgain").disabled=false; };
    $("wgOut").onclick=function(){ signOut(); };
    if($("wgDoor")) $("wgDoor").onclick=function(){ G.ownerDoor(); };
    if(!wait){ stay(function(){ look().catch(showError); }); return; }
    var box=$("wgWord"), k=kept(), on=false, tell=function(a){ setErr(a===""?"The word did not get through yet. It is kept and sent by itself.":WORD[a]||""); };
    var use=async function(word){ if(on||!word||moved()) return; on=true; busy(true); setErr(""); keep(w.mail,word); var a=await useWord(word); on=false; if(G.mode!==kind) return; busy(false); if(a==="in") return afterSignIn(); tell(a); };
    if(said&&said.word&&said.answer!=="in"){ box.value=wordShow(said.word); tell(said.answer); } else if(k){ box.value=wordShow(k); use(k).catch(showError); }
    $("wgForm").addEventListener("submit",function(e){ e.preventDefault(); var word=wordOf(box.value); if(!word) return setErr("Please enter the invitation word."); use(word).catch(showError); });
    // the account is asked first at every turn: the owner may have opened it by hand meanwhile. Only somebody who still waits needs his word
    stay(function(){ look().then(function(x){ if(x===kind&&G.mode===kind&&said&&said.answer==="") return use(kept()); }).catch(showError); }); }

  // how much of this person waits on this device
  function mine(){ var id=G.user&&G.user.id||G.who(); return id?keys(new RegExp("^babyQe_"+id+"\\|")):0; }
  function keptText(n){ return n===1?"1 change is kept on this device. It is sent later by itself.":"{0} changes are kept on this device. They are sent later by themselves.".replace("{0}",n); }
  G.keptText=keptText;
  // no answer of the server, and nothing on this device to go on with.
  // again = how to go on, probe = does it answer now: for something else than the start (web_late.js)
  function showError(x,again,probe){ G.mode="error"; again=again||start; probe=probe||function(){ return G.now.ask(12000); }; var t=errText(x||"offline"), n=mine(), day=dayWrong(DAY,Date.now()), rest=G.now.why==="resting", odd=/^Something/.test(t[0])&&!rest&&!day;
    frame("<h1 id='wgNoLine' data-why='"+(day?"day":rest?"resting":"line")+"'>"+esc(tr(day?"The date of this device is wrong.":rest?"The server is resting. Your work is safe.":"The server cannot be reached. Your work is safe."))+"</h1>"+
      "<p class='muted'>"+esc(tr(day?"Set the date and the time of this device, then try again.":rest?"It wakes up by itself. This page tries again every half minute.":"Check the internet. This page tries again every half minute."))+"</p>"+(n?"<p class='wg-note' id='wgKept'>"+esc(tr(keptText(n)))+"</p>":"")+
      (odd?"<p class='su-err' id='wgErr' role='alert'>"+esc(tr(t[0]))+(t[1]?" <span class='notr' dir='ltr'>("+esc(t[1])+")</span>":"")+"</p>":"")+
      "<div class='wg-row'><button class='btn big' type='button' id='wgAgain'>"+esc(tr("Try again"))+"</button>"+G.waBtn("server")+"</div>");
    $("wgAgain").onclick=function(){ this.disabled=true; again(); };
    stay(async function(){ var ok=await probe(); if(G.mode!=="error") return; if(ok) again(); else if((G.now.why==="resting")!==rest) showError(x,again,probe); }); }
  function here(){ return location.origin+location.pathname; }

  // ---- for the waiting list (features13.js): who is signed in on this computer, can the sign-in be renewed, is the account open ----
  G.who=function(){ var s; try{ s=localStorage.getItem("babyboq-auth"); }catch(e){ return null; } if(!s) return ""; try{ s=JSON.parse(s); return s&&s.user&&s.user.id||null; }catch(e){ return null; } };
  G.renew=async function(){ try{ var r=await Promise.race([sb.auth.refreshSession(),new Promise(function(x){ setTimeout(function(){ x(null); },10000); })]); if(!r) return "net"; if(!r.error&&r.data&&r.data.session) return "ok";
    var e=r.error||{}; return e.name==="AuthRetryableFetchError"||e.status===0||e.status===429||e.status>=500?"net":"gone"; }catch(e){ return "net"; } };
  // One question tells everything about the account, my_state (web_state.js). G.now.state = the last answer, G.now.word = open | waiting | blocked | choose | signin | old | maintenance
  // a browser has no name of its own: a random word, so that the owner's page can tell the devices of one person apart
  function dev(){ try{ var d=localStorage.getItem("babyDevId"); if(!d) localStorage.setItem("babyDevId",d=WEB_STORE.newId().slice(0,8)); return d; }catch(e){ return null; } }
  G.info=function(){ var h=HOST&&HOST.info||{}, u=G.unsent&&G.unsent()||{n:0}; return {page:PAGE.n,kind:h.kind||"browser",program:h.program||null,device:h.device||dev(),unsent:u.n,since:u.since||null}; };
  G.heard=[];   // functions that want to know every answer: (word, the one before, the answer)
  G.now=stateMake({ now:function(){ return Date.now(); }, mono:function(){ return performance.now(); }, get:function(k){ return localStorage.getItem(k); }, set:function(k,v){ localStorage.setItem(k,v); }, wait:function(ms){ return new Promise(function(r){ setTimeout(r,ms); }); }, page:{n:PAGE.n,form:PAGE.form}, program:function(){ return HOST&&HOST.info; },
    ask:async function(){ if(HOST) await HOST.ready; var r=await sb.rpc("my_state",{p_info:G.info()}); if(r.error) throw Object.assign(new Error(r.error.message||"no answer"),{status:r.status||0,code:r.error.code}); return r.data; },
    renew:G.renew, changed:function(w,was,r){ G.config=r; G.isAdmin=!!r.owner&&w==="open"; G.profile={name:r.name||""}; G.heard.forEach(function(f){ try{ f(w,was,r); }catch(e){ console.warn("state",e); } }); } });
  // a link to WhatsApp with a text. num = the number (digits with country code); without one the owner's: from the last answer of the server, or the one in the page. "" = no number is known, so there is no button
  G.wa=function(text,num){ var n=num; if(!n){ n=G.now.state&&G.now.state.phone; if(!n) try{ n=localStorage.getItem("babyWa"); }catch(e){} n=n||CFG.wa; } n=String(n||"").replace(/\D/g,""); return n.length>8?"https://wa.me/"+n+"?text="+encodeURIComponent(text||""):""; };
  G.heard.push(function(w,was,r){ if(r&&r.phone) try{ localStorage.setItem("babyWa",r.phone); }catch(e){} });
  G.heard.push(function(w){ timed=true; if(w==="open"&&kept()) keep(""); if(w==="signin") outside(); });
  // may something be sent now ("" = yes)? After any 401 or 403 the account is asked first; only "open" makes it a refusal of the change itself
  G.may=function(){ return G.now.may(); }; G.doubt=function(){ G.now.doubt(); }; G.typedAt=function(o){ return G.now.typedAt(o); };
  G.account=async function(e){ if(!e||+e.status!==403) return "open"; G.now.doubt(); return await G.now.may()||"open"; };
  // A password of his own instead of the one the owner gave him, or of the one he has. old = the present one, the server asks for it.
  // The answer can be lost although the server has saved the new one, and the browser itself sends a request again when a line breaks. So "the present one is not right" is not the end: does the new one count already
  // ("the same as before"), or one that he typed in a try without an answer (unsure)? And in front of the app the account is asked: is he let in, it is saved
  var unsure=null;
  G.choose=async function(pw,old){ var must=G.now.word==="choose", set=async function(was){ var r=await within(sb.auth.updateUser({password:pw,current_password:was})); if(r.error) throw r.error; }, isNot=function(x){ return /^The present password/.test(errText(x)[0]); };
    var from=unsure&&unsure.old===old?unsure:{old:old,tried:[]}, may=[pw].concat(from.tried.filter(function(x){ return x!==pw; }));
    try{ try{ await set(old); }catch(x){ if(!isNot(x)) throw x; for(var i=0, done=false;!done;i++){ if(i===may.length) throw x; done=await set(may[i]).then(function(){ return true; },function(y){ if(/^Please choose another/.test(errText(y)[0])) return true; if(isNot(y)) return false; throw y; }); } } }
    catch(x){ if(!noAnswer(x)) throw x; unsure={old:old,tried:may}; if(!must) throw x; G.now.doubt(); if(!/^(open|waiting|blocked|maintenance|old)$/.test(await G.now.ask(12000)||"")) throw x; }
    unsure=null; given=""; G.now.doubt(); if((DEV.state()||{}).word==="choose") DEV.keep(null); };   // the kept "choose a password" is over
  var given=""; G.given=function(v){ if(v!==undefined) given=v; return given; };   // only in the memory of this page

  // ---- in and out, with and without internet (what this device keeps: web_dev.js) ----
  var pause=function(ms){ return new Promise(function(r){ setTimeout(r,ms); }); };
  var stored=function(){ try{ return JSON.parse(localStorage.getItem("babyboq-auth")).user; }catch(e){ return null; } };
  // every answer of the account is kept, also "blocked" and "signed out": they hold without internet too, until the server says "open" again
  G.heard.push(function(w,was,r){ DEV.keep(r,w); });
  // open: hand the page to the app
  function letIn(){
    if(G.since) return location.reload();   // the app ran in this tab before and was closed: it starts afresh
    G.since=Date.now(); G.open=false; G.mode="app"; document.body.classList.remove("gate","wg");
    $("main").innerHTML="<div class='loading'><div class='spinner'></div> "+esc(tr("Loading your projects…"))+"</div>"; var id=G.user.id;
    resolveCaps(WEB_STORE.makeCaps({uid:id, api:WEB_STORE.sbApi(sb,id,G.who,{home:function(){ return G.now.state&&G.now.state.home; },form:PAGE.form,heard:G.now.hear,said:G.now.said,got:function(){ if(G.got) G.got(); },
      fit:function(p,d){ return G.fit?G.fit(p,d):d; },saved:function(p,rev,was,op){ if(G.onSaved) G.onSaved(p,rev,was,op); }})}));   // web_same.js
  }
  function byWord(w){ if(w==="signin") return showSignIn(); if(w==="choose") return showNewPassword(); if(w!=="open") return showWait(w); letIn(); }
  // -> the word of the server, null = no answer. A sign-in whose pass ran out renews itself here; the renewing can take half a minute without internet, nobody waits for it longer than he wants
  async function askIn(ms){ var s=await sb.auth.getSession(), ses=s.data&&s.data.session; if(!ses) return G.who()===""?"signin":null; G.user=ses.user; return G.now.ask(ms); }
  async function afterSignIn(){
    var u=stored(); if(!u) return showSignIn(); G.user=u; var dev=DEV.open(u.id), back=TWICE.back(u.id); G.now.doubt();
    var q=askIn(20000).catch(function(){ return null; }), w=await Promise.race([q,pause(12000)]); await back; if(w) return byWord(w);
    await dev; if((DEV.state()||{}).word==="signin") DEV.keep(null); if(fromDevice(u.id)) return; showError(new Error("offline")); later(q);   // he has just signed in: a kept "signed out" is over
  }
  // an answer that comes after the page has given up still opens the app
  function later(q){ q.then(function(w){ if(w&&G.open&&G.mode==="error") byWord(w); }); }
  /* No answer: the app opens from this device, when the last answer let him in and is not older than 14 days (devDays in web_dev.js). Everything the server said last still counts: his limits, the oldest page that may be used.
     A maintenance of that time does not lock him out: nothing is sent anyway. -> false: there is nothing to open from */
  function fromDevice(id){ var k=DEV.state(); if(!k) return false; var w=G.now.wordOf(k.r); if(k.r.person==="signed_out"||w==="signin"){ showSignIn(); return true; } if(w!=="open"&&w!=="maintenance"){ G.config=k.r; byWord(w); return true; }
    if(!DEV.days(keys(new RegExp("^babyQe_"+id+"\\|"))>0)) return false;
    G.now.state=k.r; G.now.word=w; G.config=k.r; G.profile={name:k.r.name||""}; G.isAdmin=false; G.fromDevice={at:k.at}; letIn(); return true; }
  // "babyOut" is written first: it tells the other tabs that the person left by hand, so they close; a sign-in that only ran out asks for the password instead
  async function signOut(){
    var id=G.user&&G.user.id; G.leaving=true; try{ if(id) localStorage.setItem("babyOut",JSON.stringify({uid:id,t:Date.now()})); }catch(e){}
    if(id) await DEV.clear(id);
    try{ await Promise.race([sb.auth.signOut({scope:"local"}),pause(4000)]); }catch(e){}
    try{ if(G.who()) localStorage.removeItem("babyboq-auth"); }catch(e){}   // without internet the server cannot be told; this device forgets the sign-in all the same
    try{ Object.keys(localStorage).forEach(function(k){ if(/^baby[CT]_/.test(k)) localStorage.removeItem(k); }); }catch(e){}   // cached copies of this person's data
    location.replace(here());
  }
  // At the start the server is asked for four seconds at the most, and not at all when the device knows that it has no line. An answer that comes later still counts: it opens the page, or the open app hears it (features13.js)
  async function start(){
    G.started=true; G.mode="loading";
    frame("<div class='loading'><div class='spinner'></div> "+esc(tr("Loading…"))+"</div>");
    if(G.recovery) return showNewPassword();
    var u=stored(); if(!u||!u.id){ await sb.auth.getSession(); if(G.recovery) return showNewPassword(); u=stored(); if(!u||!u.id) return showSignIn(); }
    G.user=u; var dev=DEV.open(u.id), back=TWICE.back(u.id); G.now.doubt();
    var q=askIn(20000).catch(function(){ return null; }), w=await Promise.race([q,pause(navigator.onLine?4000:300)]); if(G.recovery) return showNewPassword(); await back;
    try{ if(w) return byWord(w); await dev; if(fromDevice(u.id)) return; }catch(x){ return showError(x); }
    showError(new Error("offline")); later(q);
  }
  G.signOut=signOut; G.start=start; G.frame=frame; G.errText=errText; G.showShut=function(){ showWait(G.now.word==="blocked"?"blocked":"waiting"); };
  G.screens={signIn:showSignIn,newPassword:showNewPassword,wait:showWait,error:showError,signUp:showSignUp,unopened:showShutUp};
  css();
  // after the app's own script has run (its boot() is then waiting on claude.use)
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start); else setTimeout(start,0);
  return G;
})();
