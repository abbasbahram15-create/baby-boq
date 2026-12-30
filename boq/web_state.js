/* ============================================================
   B.A.B.Y BOQ, online edition — what the page knows of the account and of the server's clock
   · one question tells everything: my_state (who is he, is he let in, his company, the newest page, is the app closed)
   · after any refusal of the person nothing is sent before that question says "open"
   · a change carries the moment it was typed. The clock of a device can be wrong, so it is corrected by what the server's answers say of the time
   Nothing here touches the page: the clock, the storage and the question come in through env (web_gate.js; tests/web_state.test.js).
   ============================================================ */
function stateMake(env){
  var S={state:null, word:"", why:"", onWhy:null, onSaid:null, dirty:true, heard:0, skew:0, old:""}, running=null, kept=0, at=null, noSave=false;
  // word: open | waiting | blocked | choose | signin | old | maintenance ("" = never asked)     why: "" | resting | maintenance = why there was no answer
  var LIST={open:"",waiting:"closed",blocked:"closed",choose:"choose",signin:"signin",old:"old",maintenance:"net"};
  try{ var k=String(env.get("babyNow")||"").split("|").map(Number); if(k[0]>0&&k[1]>0){ S.heard=k[0]; S.skew=k[0]-k[1]; } }catch(e){}
  // S.old: what of this device is older than the server still takes: "" | page (or the form of its records) | program (the installed file)
  function oldOf(o){ var h=env.program&&env.program()||{}; return h.kind&&+h.program>0&&+o[h.kind]>+h.program?"program":+o.page>env.page.n||+o.form>env.page.form?"page":""; }
  function wordOf(r){ var p=r.person; S.old=oldOf(r.oldest||{});
    if(p==="signed_out") return "signin"; if(p==="choose_password") return "choose"; if(p!=="open") return p==="waiting"?"waiting":"blocked";
    if(S.old) return "old"; return r.maintenance&&!(r.owner&&r.unlocked)?"maintenance":"open"; }
  S.oldOf=oldOf; S.wordOf=wordOf;   // also for the answer this device kept (web_gate.js)
  // every answer brings the server's time along; t0, t1 = this device's time when it asked and when the answer came
  // an answer that took longer than 20 seconds (the device slept meanwhile) says nothing about the clock when a good one is known
  S.hear=function(now,t0,t1){ var n=Date.parse(now); if(!(n>0)) return; if(at!==null&&t1-t0>20000){ S.heard=Math.max(S.heard,n); return; } at=env.mono?t1-env.mono():null; S.skew=n-(t0+t1)/2; S.heard=Math.max(S.heard,n); if(Math.abs(t1-kept)>5000||S.heard>n){ kept=t1; S.heard=n; try{ env.set("babyNow",n+"|"+Math.round((t0+t1)/2)); }catch(e){} } };
  S.serverNow=function(){ return env.now()+S.skew; };
  S.take=function(r){ var was=S.word; S.state=r; S.word=wordOf(r); if(S.why==="maintenance") noSave=false; S.said(null,true); S.dirty=S.word!=="open"; env.changed(S.word,was,r); return S.word; };
  // what the last answer said (e = the refusal, null = it was a good one): why nothing goes although there is a line. The next change waits until the account has answered again. S.onWhy: the page paints it, S.onSaid: hears every answer
  // whyOf(e): the server rests (asleep, out of its limits, takes nothing new) | it is closed for maintenance | "" = neither
  var readOnly=function(e){ return !!e&&(+e.status===405||/25006/.test((e.code||"")+" "+(e.message||""))); };
  S.whyOf=function(e){ var s=+(e&&e.status)||0, t=e?(e.code||"")+" "+(e.message||""):""; return readOnly(e)||s===540||s===402&&!/plan_limit/.test(t)?"resting":s===503&&/maintenance/i.test(t)?"maintenance":""; };
  // read: a question was answered well. That says nothing about saving: a database that takes nothing new still answers every question. So a reason that is only about saving (noSave) stands until a change is taken
  S.said=function(e,read){ var w=S.whyOf(e);
    if(e||!read||!noSave){ noSave=readOnly(e)||w==="maintenance"; if(w) S.dirty=true; if(w!==S.why){ S.why=w; if(S.onWhy) S.onWhy(); } } if(S.onSaid) S.onSaid(e,!!read); };
  // -> the word, or null when there is no answer in time (ms). One question at a time; an answer that comes later still counts, after 20 seconds it is given up
  S.ask=function(ms){
    var once=async function(){ var t0=env.now(), r=await env.ask(); if(r&&r.now) S.hear(r.now,t0,env.now()); return r; };
    var all=async function(){ try{ return await once(); }catch(e){ if(+e.status!==401) throw e; var x=await env.renew(); if(x==="ok") return once(); if(x==="net") throw new Error("offline"); return Object.assign({},S.state,{person:"signed_out"}); } };
    if(!running){ var me=running=Promise.race([all(),env.wait(20000).then(function(){ return null; })]).then(function(r){ return r?S.take(r):null; },
      function(e){ S.said(e,true); return null; }).finally(function(){ if(running===me) running=null; }); }
    return Promise.race([running,env.wait(ms||4000).then(function(){ return null; })]); };
  // something said no to the person, or the app was opened without internet: what is known may be old
  S.doubt=function(){ S.dirty=true; };
  // the clock of this device went on evenly since the last answer (at = the clock minus the time this page has been running). Was it moved, the server is asked for the time before anything goes out
  S.steady=function(){ return at===null||Math.abs(env.now()-env.mono()-at)<60000; };
  S.can=function(){ return S.word==="open"&&!S.dirty&&S.steady(); };
  // may something be sent now? "" = yes, otherwise the state of the list (oq_core.js)
  S.may=async function(){ if(S.can()) return ""; var w=await S.ask(12000); return w===null?"net":LIST[w]; };
  // When was this change typed, by the server's clock? o.t = by this device's clock, o.y = when he decided "mine stands", o.h = the server's time in the last answer before that.
  // It lies between that answer and now. When it does not, the clock of the device was moved meanwhile; then it counts as typed right after that answer: he is rather asked once too often than another's work written over
  // o.yh belongs to o.y like o.h to o.t: what he decided after an answer was decided after everything that answer knew
  S.typedAt=function(o){ var now=S.serverNow(), x=(o.y||o.t)+S.skew, h=o.y&&o.yh||o.h; if(h&&(x>now+60000||x<h-60000)) x=h; if(o.y&&h) x=Math.max(x,h); return new Date(Math.max(0,Math.min(x,now))).toISOString(); };
  // how many more projects fit: null = not known. here: how many this page has in its list
  S.company=function(){ var r=S.state; return r&&(r.companies||[]).find(function(x){ return x.id===r.home; })||null; };
  S.places=function(here){ var c=S.company(); return c&&c.may!=null?{may:+c.may,left:Math.max(0,+c.may-Math.max(+c.running||0,here||0))}:null; };
  return S; }
if(typeof module!=="undefined"&&module.exports) module.exports={stateMake:stateMake};
