/* ============================================================
   B.A.B.Y BOQ — the bridge to the program the page runs in (online edition only)
   One call for Windows and Android: HOST.ask(word, data) -> answer. In an ordinary browser HOST is null.
   Words and answers: docs/2026-12-25-step2a-plan.md, Task 5 (hello, started, look, again, restart, paper, copy, copies).
   ============================================================ */
function hostMake(win,ms){
  var W=win&&win.BabyWin, A=win&&win.BabyAndroid, n=0, wait={};
  if(!W&&!A) return null;
  // Android answers through this function: id = number of the question
  win.__babyAnswer=function(id,ok,text){ var w=wait[id]; if(!w) return; delete wait[id]; w[ok?0:1](ok?text:new Error(text||"refused")); };
  var H={info:null, ask:function(word,data){ var t=JSON.stringify(data||{});
    return new Promise(function(y,x){ if(W) return W.ask(word,t).then(y,x); var id=++n; wait[id]=[y,x]; try{ A.ask(id,word,t); }catch(e){ delete wait[id]; x(e); } }).then(function(s){ return JSON.parse(s||"{}"); }); }};
  // ready: the answer to "hello", or null after 2 seconds (a program that says nothing must not hold the page); one that comes later is still kept
  var hello=H.ask("hello").then(function(i){ return H.info=i; }).catch(function(){ return null; });
  H.ready=Promise.race([hello,new Promise(function(y){ setTimeout(function(){ y(null); },ms||2000); })]);
  return H; }
var HOST=hostMake(typeof window==="undefined"?null:window);
if(typeof module!=="undefined"&&module.exports) module.exports={hostMake:hostMake};
