/* ============================================================
   B.A.B.Y BOQ, online edition — the daily copy on the person's own device, inside a program only (design 6.8). Runs after all app code.
   · once a day every project that changed goes into a file of its own, the same file as "Download project backup"; prices, templates and letterhead into one more
   · what changed is seen by one small question for each project (how many records, the highest revision), not by reading it
   · one slow project does not hold up the others; what did not go is tried again after an hour
   · nothing is deleted before a whole day went well: then copies older than 14 days, but never the newest of a project that is still there
   What is remembered on the device (babyCopies_<account>): {who: his folder, day, at: the last whole day, born, p: {project: {sig, b: its name, s: [names its files had], f: the newest file}}, own: {sig, f}, slow: [what did not go the last time: it comes last]}
   The first part knows nothing of the page (tests/web_copy.test.js). WEB_COPY.box is also the way for others to send a big text in pieces, to list, read and delete
   ============================================================ */
var WEB_COPY=(()=>{ const PIECE=400000, DAYS=14, DAY=864e5, OWN="Prices and letterhead", MINE=/^(\d{4}-\d\d-\d\d) (.+)\.json$/i, obj=x=>!!x&&typeof x==="object"&&!Array.isArray(x), low=s=>String(s).normalize("NFC").toLowerCase();
  // as both programs clean a name; short enough for every device
  const clean=(s,n)=>{ s=String(s==null?"":s).normalize("NFC").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,"").replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g,"_").replace(/(\.(json|babycopy))+$/i,"").replace(/^[. ]+/,""); let o=""; for(const c of s){ if((o+c).length>n) break; o+=c; } return o.replace(/[. ]+$/,""); };
  const who=(name,id)=>(clean(name,40)+" "+String(id).slice(0,6)).trim();
  // the program's words copy and copies. Every answer has a time limit, a program that says nothing must not hold the page
  function box(ask,o){ const ms=o&&o.ms||60000, say=(q,d)=>new Promise((y,x)=>{ const t=setTimeout(()=>x(new Error("the program does not answer")),ms); ask(q,d).then(v=>{ clearTimeout(t); y(v||{}); },e=>{ clearTimeout(t); x(e); }); });
    const B={ list:w=>say("copies",{who:w,do:"list"}), drop:(w,names)=>say("copies",{who:w,do:"drop",names}),
      // the whole text, or each part to "on"
      async read(w,name,on){ let from=0, all=""; for(;;){ const r=await say("copies",{who:w,do:"read",name,from,bytes:PIECE}); if(r.error||typeof r.text!=="string") throw new Error(r.error||"no such copy"); if(on) await on(r.text); else all+=r.text; if(r.end) return all; if(!(r.next>from)) throw new Error("no such copy"); from=r.next; } },
      // a text that grows: add gives null, or what the program refused: {error: full | folder | other, folder}; end gives {file, folder} or the refusal
      write(w,name,day){ let buf="", first=true, bad=null; const put=async(text,more)=>{ const d={who:w,name,day,text}; if(first) d.first=true; if(more) d.more=true; first=false; const r=await say("copy",d); if(r.error) bad=r; return r; };
        return { async add(t){ buf+=t; while(!bad&&buf.length>PIECE){ let n=PIECE; if(/[\ud800-\udbff]/.test(buf[n-1])) n--; const x=buf.slice(0,n); buf=buf.slice(n); await put(x,true); } return bad; }, async end(){ return bad||put(buf,false); } }; },
      // stop() -> true: given up between two pieces, null comes back and no file is there
      async send(w,name,day,text,stop){ const f=B.write(w,name,day); for(let i=0;i<text.length;i+=PIECE){ if(stop&&stop()) return null; if(await f.add(text.slice(i,i+PIECE))) break; } return stop&&stop()?null:f.end(); } }; return B; }

  /* env: now() = the server's clock, day(t), me() = {id,name}, get() / set(note) = false when it could not be kept, projects() = [{id,name,createdAt,busy}], sig(id) and text(id) ("" = prices and letterhead), gone() = the line is really gone,
     stop(), ask(word,data), say({name,i,n}) for the window */
  function make(env){ const B=box(env.ask); let N=null, kept=true, going=null, halt=false, tried=0, rest=0, res=null; const stop=()=>halt||env.stop(), said=x=>console.warn("[copy]",x&&x.message);
    const keep=()=>{ kept=env.set(N)!==false; };
    function note(){ if(N) return N; const m=env.me(); if(!m) return null; let x=null; try{ x=env.get(); }catch(e){} x=obj(x)?x:{}; const p={}, t=v=>typeof v==="string"?v:""; if(obj(x.p)) Object.keys(x.p).forEach(k=>{ const e=x.p[k]; if(obj(e)) p[k]={sig:t(e.sig),b:t(e.b),s:Array.isArray(e.s)?e.s.filter(t):[],f:t(e.f),...(t(e.gone)?{gone:e.gone}:{})}; });
      return N={who:t(x.who)||who(m.name,m.id),day:t(x.day),at:+x.at||0,born:+x.born||env.now(),p,own:obj(x.own)?{sig:t(x.own.sig),f:t(x.own.f)}:{sig:"",f:""},slow:Array.isArray(x.slow)?x.slow.filter(k=>typeof k==="string"):[],...(x.other?{other:1}:{})}; }
    // one name belongs to one project for as long as copies of it lie there; capital and small letters are the same, as on Windows
    function nameFor(id,name){ const e=N.p[id], w=clean(name,56)||"Project", nth=i=>i>1?w+" ("+i+")":w; if(e&&e.b&&(e.b===w||e.b.indexOf(w+" (")===0&&/^\d+\)$/.test(e.b.slice(w.length+2)))) return e.b;
      const no=new Set([low(OWN)]); Object.keys(N.p).forEach(k=>{ if(k!==id) N.p[k].s.concat(N.p[k].b||[]).forEach(b=>no.add(low(b))); }); let i=1; while(no.has(low(nth(i)))) i++; return nth(i); }
    async function go(){ const r={done:0,bad:[],end:""}, n=note(); if(!n) return Object.assign(r,{end:"stop"}); let L, files, row=0, miss=0; tried=env.now(); const today=env.day(tried), end=why=>{ r.end=why; };
      const slow=new Set(n.slow), fail=(id,name)=>{ r.bad.push(name); slow.delete(id); slow.add(id); };
      try{ const l=await B.list(n.who); files=new Set((l.files||[]).map(f=>low(f.name))); }catch(e){ said(e); end("program"); }
      if(!r.end) try{ L=await env.projects(); }catch(e){ said(e); end(await env.gone()?"line":"slow"); }
      if(!r.end){ const live=new Map(L.map(p=>[p.id,p])); Object.keys(n.p).forEach(k=>{ const e=n.p[k]; if(live.has(k)) delete e.gone; else e.gone=e.gone||today; });
        const all=L.filter(p=>!p.busy).sort((a,b)=>(+a.createdAt||0)-(+b.createdAt||0)||(a.id<b.id?-1:1)).map(p=>p.id).concat(""), last=n.slow.filter(k=>all.includes(k)), list=all.filter(k=>!last.includes(k)).concat(last);
        for(let i=0;i<list.length&&!r.end;i++){ const id=list[i], name=id?live.get(id).name||"":OWN, e=id?n.p[id]:n.own; if(stop()){ end("stop"); break; } env.say({name:id?name:"",i:i+1,n:list.length}); let sig, text, a;
          // one count that does not come is left out; the second one says that this is no time for copies
          try{ sig=await env.sig(id); }catch(x){ said(x); if(await env.gone()){ end("line"); break; } fail(id,name); if(++miss>1) end("slow"); continue; }
          if(!id&&/^0-/.test(sig)||e&&e.sig===sig&&files.has(low(e.f))){ slow.delete(id); continue; }
          // one slow project does not stop the others, two in a row do
          try{ text=await env.text(id); }catch(x){ if(x&&x.code==="deleted") continue; said(x); if(await env.gone()){ end("line"); break; } fail(id,name); if(++row>1) end("slow"); continue; }
          if(stop()){ end("stop"); break; } const b=id?nameFor(id,name):OWN;
          try{ a=await B.send(n.who,today+" "+b,today,text,stop); }catch(x){ said(x); end("program"); break; }
          if(!a){ end("stop"); break; } if(a.folder) r.folder=a.folder; if(a.error==="full"||a.error==="folder"){ end(a.error); break; } if(a.error){ fail(id,name); if(++row>1) end("program"); continue; }
          row=0; r.done++; slow.delete(id); if(a.own) n.other=1; else delete n.other; const f=String(a.file||today+" "+b+".json").replace(/^.*[\\/]/,""), m=MINE.exec(f);
          if(id) n.p[id]={sig,b,s:[...new Set([...(e?e.s:[]),b,...(m?[m[2]]:[])])],f}; else n.own={sig,f}; n.slow=[...slow]; keep(); }
        n.slow=[...slow]; if(!r.end&&!r.bad.length){ n.day=today; n.at=env.now(); try{ await tidy(today,live); }catch(e){ said(e); } } }
      keep(); rest=r.end==="line"||r.end==="stop"?3e5:36e5; return res=Object.assign(r,{t:env.now()}); }
    // files with a name that nobody has count as a project that is gone, from today on. What is not named like a copy is his own and stays
    async function tidy(today,live){ const at=new Map(), F={}, lim=new Date(Date.parse(today)-DAYS*DAY).toISOString().slice(0,10), drop=[]; Object.keys(N.p).forEach(k=>N.p[k].s.concat(N.p[k].b||[]).forEach(b=>at.set(low(b),k))); const sort=l=>{ (l.files||[]).forEach(f=>{ const m=MINE.exec(f.name); if(!m) return; let k=at.get(low(m[2]));
        if(k===undefined&&(low(m[2])===low(OWN)||low(m[2]).indexOf(low(OWN)+" (")===0)) k=""; if(k===undefined){ k="?"+low(m[2]); at.set(low(m[2]),k); N.p[k]={sig:"",b:m[2],s:[m[2]],f:f.name,gone:today}; } (F[k]=F[k]||[]).push({name:f.name,day:m[1]}); }); };
      sort(await B.list(N.who)); Object.keys(F).forEach(k=>{ const e=k?N.p[k]:N.own, l=F[k].sort((a,b)=>a.day<b.day?1:-1); if(k&&!live.has(k)){ if(e.gone<lim) drop.push(...l); return; } const top=l.find(f=>low(f.name)===low(e.f))||l[0]; drop.push(...l.filter(f=>f!==top&&f.day<lim)); });
      let left=[]; if(drop.length) left=((await B.drop(N.who,drop.map(f=>f.name))).files||[]).map(f=>low(f.name)); Object.keys(N.p).forEach(k=>{ if(!live.has(k)&&N.p[k].gone<lim&&!(F[k]||[]).some(f=>left.includes(low(f.name)))) delete N.p[k]; }); }
    return { run:()=>going||(going=go().finally(()=>{ going=null; env.say(null); })),
      // once a day by the server's date. What did not go whole is tried again after an hour, after a broken line sooner
      due(){ const n0=N, n=note(); if(!n) return false; if(!n0) keep(); const t=env.now(); return !going&&!halt&&n.day!==env.day(t)&&(!tried||Math.abs(t-tried)>rest); },
      state(){ const n=note(); return {at:n?n.at:0,late:!!n&&env.now()-(n.at||n.born)>3*DAY,kept,other:!!(n&&n.other),running:!!going,res}; },
      where:()=>B.list(note().who),
      // his copies on this device go; what is still there is counted. A copy that runs ends first
      async wipe(){ halt=true; try{ if(going) await going; const n=note(), my=l=>(l.files||[]).filter(f=>MINE.test(f.name)).map(f=>f.name); let l=await B.list(n.who); if(my(l).length) l=await B.drop(n.who,my(l)); const left=my(l).length; if(!left){ env.set(null); N=res=null; tried=0; } return {left,folder:l.folder||""}; }finally{ halt=false; } } }; }

  // the file with prices, templates and letterhead: only what is missing here comes back. here = {lib, ph, tpl, s: {record: its data}}
  function fill(d,here){ const put=[], c=obj(d&&d.cols)?d.cols:{}, rows=k=>(Array.isArray(c[k])?c[k]:[]).filter(x=>obj(x)&&typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,64}$/.test(x.id)&&obj(x.data)), add=(k,id,data)=>put.push({path:k+"/"+id,data}), more=(a,b)=>Object.assign({},obj(b)?b:null,obj(a)?a:null), size=x=>obj(x)?Object.keys(x).length:0;
    const fields=(mine,x,L)=>{ const o=Object.assign({},mine); let any=false; L.forEach(f=>{ const m=more(mine[f],x[f]); if(size(m)>size(mine[f])){ o[f]=m; any=true; } }); return any&&o; }, list=(a,b,key)=>{ const has=new Set(a.map(key)), n=b.filter(v=>!has.has(key(v))&&has.add(key(v))); return n.length&&a.concat(n); };
    rows("lib").forEach(x=>{ const m=here.lib[x.id]; if(!m) return add("lib",x.id,x.data); const o=fields(m,x.data,["mats","labs"]); if(o) add("lib",x.id,o); }); ["ph","tpl"].forEach(k=>rows(k).forEach(x=>{ if(!here[k][x.id]) add(k,x.id,x.data); }));
    const s={}; rows("s").forEach(x=>{ s[x.id]=x.data; }); const arr=v=>Array.isArray(v)?v:[];
    ["cons","watch","mymats","brand"].forEach(id=>{ const x=s[id], m=here.s[id]; if(!x) return; if(!m) return add("s",id,x); let o=null;
      if(id==="cons") o=fields(m,x,["values"]); else if(id==="watch"){ const k=list(arr(m.keys),arr(x.keys),v=>v); o=fields(m,x,["custom"]); if(k) o=Object.assign(o||Object.assign({},m),{keys:k}); }
      else if(id==="mymats"){ const l=list(arr(m.list).filter(obj),arr(x.list).filter(obj),v=>low(v.name||"").trim()+"|"+(v.surface||"")); if(l) o=Object.assign({},m,{list:l}); } else if(!Object.keys(m).some(k=>!/^(asked|updatedAt)$/.test(k)&&m[k])) o=Object.assign({},x,m);
      if(o&&JSON.stringify(o)!==JSON.stringify(m)) add("s",id,o); }); return {put}; }
  return {make,box,who,fill}; })();
if(typeof module!=="undefined"&&module.exports) module.exports={WEB_COPY};
if(typeof WEB_GATE!=="undefined"){
/* ---------- the page: once a day behind the screen, a line in the account menu, a window ---------- */
// read straight from the server: an answer of this device would be an old state with the date of today, and a slow answer must not set the whole app offline. A long list comes in parts: it is given up when none comes for 30 seconds, not because all of them together take longer than a person would wait
// What comes in is kept on this device too, as when the app reads it itself (features13.js): after one daily copy every project opens without internet, also one that he never opened here
const cpRead=async(root,p)=>{ const at=root+p, end=/\/log$/.test(p)?null:DEV.ask(at), n=tookN; try{ const r=await withLine(rawDb[at.split("/").length%2?"collection":"doc"](at).get(),30000,6e5);
  if(end){ heard(at,r.docs?r.docs.map(d=>({id:d.id,data:d.data()})):{exists:!!r.exists,data:r.exists?r.data():null},n); end(true); } return r; }catch(e){ if(end) end(false); throw e; } }, cpHead=kind=>({app:"B.A.B.Y Engineering",kind,v:1,exportedAt:new Date(WEB_GATE.now.serverNow()).toISOString(),by:profile?profile.username:""});
async function cpText(id){ const root="u/"+uid, cols={}, got=[]; let n=0; const lists=async(at,L)=>{ await atOnce(L,async(c,i)=>{ got[i]=(await cpRead(at,"/"+c)).docs.map(d=>({id:d.id,data:d.data()})); }); L.forEach((c,i)=>{ if(got[i].length){ cols[c]=got[i]; n+=got[i].length; } }); };
  if(!id){ await lists(root,["lib","ph","tpl","s"]); if(cols.s) cols.s=cols.s.filter(d=>/^(cons|watch|mymats|brand)$/.test(d.id)); return JSON.stringify(Object.assign(cpHead("own-backup"),{records:n,cols})); }
  const base=root+"/p/"+id, end=DEV.ask(base); try{ const m=await cpRead(root,"/p/"+id); if(!m.exists) throw Object.assign(new Error("deleted"),{code:"deleted"}); await lists(base,BK_COLS);   // end: the record and all lists go into the store of this device in one piece
    if(!DEV.whole(base)) DEV.mark(base,BK_COLS.filter(c=>c!=="log"&&c!=="versions").map(c=>base+"/"+c)); return JSON.stringify(Object.assign(cpHead("project-backup"),{records:n,project:bkMeta(m.data()),cols})); }finally{ end(true); } }
// how many records and the highest revision: a change gives a higher one, a deletion a smaller number. A question that is given up is taken back, or the next one would wait for its answer
async function cpSig(id){ let q=WEB_GATE.sb.from("documents").select("rev",{count:"exact"}).eq("company",WEB_GATE.now.state.home); q=id?q.eq("project",id).gte("path","p/"+id).lt("path","p/"+id+"0"):q.in("parent",["lib","ph","tpl","s"].map(c=>"u/"+uid+"/"+c)); const c=new AbortController(); let r; try{ r=await withLine(Promise.resolve(q.order("rev",{ascending:false}).limit(1).abortSignal(c.signal)),20000); }catch(e){ c.abort(); throw e; } if(r.error) throw r.error; return (r.count||0)+"-"+(r.data[0]?r.data[0].rev:0); }
var MYCOPY=HOST?WEB_COPY.make({now:()=>WEB_GATE.now.serverNow(), day:siteDay, me:()=>uid&&profile?{id:uid,name:profile.name}:null, sig:cpSig, text:cpText, ask:(q,d)=>HOST.ask(q,d),
  get:()=>JSON.parse(localStorage.getItem("babyCopies_"+uid)||"null"), set:n=>{ try{ if(n) localStorage.setItem("babyCopies_"+uid,JSON.stringify(n)); else localStorage.removeItem("babyCopies_"+uid); return true; }catch(e){ return false; } },
  projects:async()=>(await cpRead("u/"+uid,"/p")).docs.map(d=>Object.assign({},d.data(),{id:d.id})).filter(p=>p.kind==="project").map(p=>({id:p.id,name:p.name,createdAt:p.createdAt,busy:!!p.restoring})),
  // one late answer is no lost line: the server is asked a short question first
  gone:async()=>{ await lineTry(); return noLine(); }, stop:()=>WEB_GATE.leaving||!uid||WEB_GATE.mode!=="app", say:x=>{ MYCOPY.on=x; cpPaint(); }}):null;
if(MYCOPY){ Object.assign(MYCOPY,{on:null,after:120000,outWait:15000,box:WEB_COPY.box((q,d)=>HOST.ask(q,d))});
  MYCOPY.tick=()=>{ if(performance.now()<MYCOPY.after||!uid||!profile||sharedMode||WEB_GATE.mode!=="app"||WEB_GATE.leaving||!WEB_GATE.now.state||noLine()||!navigator.onLine||OQ.all.length||!quiet()||!MYCOPY.due()) return null; return MYCOPY.run(); };
  setInterval(()=>{ MYCOPY.tick(); },20000); }
const cpWhen=t=>siteDay(t)===siteDay(WEB_GATE.now.serverNow())?T("today {0}").replace("{0}",()=>dFmt(t,{hour:"2-digit",minute:"2-digit"})):devWhen(t), cpLine=s=>s.at?T("Last copy on this device: {0}").replace("{0}",()=>cpWhen(s.at)):T("There is no copy on this device yet.");
const CP_END={line:"No connection. The rest is copied by itself when the signal is back.",slow:"The connection is too slow at the moment. The rest is copied later by itself.",full:"The disk of this device is full. Make room, then try again.",folder:"The folder for the copies cannot be written. Look whether it is locked, then try again.",program:"The program did not write the copies. Close it, open it again and try once more.",stop:"The copy was stopped. The rest is copied later by itself."};
// the same for every copy window, also one that was opened while the copy was already running
function cpPaint(){ const el=id=>document.getElementById(id), last=el("cpLast"); if(!last||!MYCOPY) return; const s=MYCOPY.state(), r=s.res, x=MYCOPY.on, E=[]; last.textContent=cpLine(s); last.className=s.late?"cp-late":"";
  el("cpOn").innerHTML=s.running?h(T("Copying…"))+(x?" <span class='num'>"+x.i+" / "+x.n+"</span> <bdi class='notr'>"+h(x.name)+"</bdi>":""):r&&!r.end&&!r.bad.length?h(r.done?T("Files written: {0}").replace("{0}",r.done):T("Nothing has changed since the last copy.")):"";
  if(!s.running&&r){ if(r.end) E.push(h(T(CP_END[r.end]||CP_END.program))); if(r.bad.length) E.push(h(T("Not copied this time: {0}. It is tried again later.")).replace("{0}",()=>r.bad.slice(0,5).map(n=>"<bdi class='notr'>"+h(n)+"</bdi>").join(", ")+(r.bad.length>5?" …":""))); }
  if(!s.kept) E.push(h(T("The storage of this device is full, so the app cannot remember what is copied. After each start it copies everything once more.")));
  el("cpErr").innerHTML=E.map(t=>"<span style='display:block'>"+t+"</span>").join(""); const b=el("cpNow"); if(b) b.disabled=s.running; }
// not in guard: he goes on working while it copies
async function cpNow(){ if(!MYCOPY.state().running){ if(noLine()||!navigator.onLine) await lineTry(); if(OQ.waiting.length&&!noLine()) await withTO(OQ.flush(),5000).catch(()=>{}); } const p=MYCOPY.run(); cpPaint(); await p; cpPaint(); cpWhere(); }
function cpWhere(){ const at=document.getElementById("cpAt"); if(at) MYCOPY.where().then(l=>{ at.textContent=l.folder||""; },()=>{}); }
function copyWindow(){ if(document.getElementById("cpLast")) return; const and=HOST.info&&HOST.info.kind==="android", s=MYCOPY.state(), li=t=>"<li>"+h(T(t))+"</li>";
  const m=modalShell(T("Copies on this device"),"<div class='cp-w'><p id='cpLast' role='status'></p><p id='cpOn' role='status'></p><p id='cpErr' class='su-err f-bad' role='alert'></p><ul class='cp-l' style='margin-top:10px'>"+li("Once a day every project that changed is written into a file on this device, and your prices, templates and letterhead into one more.")+li("Copies older than 14 days are deleted. The newest copy of a project always stays.")+
    li(s.other?"This device does not let the program write into the usual folder. The copies are in the program's own folder:":and?"You find them in the files of the phone: menu, Downloads, B.A.B.Y BOQ, Copies. They stay there when the app is removed.":"You find them in Documents, B.A.B.Y BOQ, Copies:")+"</ul><span id='cpAt' class='cp-path notr' dir='ltr'></span>"+
    (baseCanWrite&&!sharedMode?"<div class='btn-row' style='margin-top:12px'><button type='button' class='btn ghost' id='cpBack'>"+h(T("Bring a project back"))+"</button></div>":"")+"</div>",{ok:T("Make a copy now"),cancel:T("Close")});
  m.box.classList.add("cp-w"); const ok=m.box.querySelector("[data-ok]"), back=m.box.querySelector("#cpBack"); ok.id="cpNow"; ok.onclick=()=>{ cpNow().catch(errToast); }; if(back) back.onclick=()=>{ m.close(); pickBackup(); };
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") m.close(); }); cpPaint(); cpWhere(); ok.focus(); }
if(MYCOPY){ const _om=openAccountMenu; openAccountMenu=function(btn){ _om(btn); const m=document.getElementById("accMenu"), sep=m&&m.querySelector(".am-sep"); if(!sep||!uid||!profile||sharedMode) return; const s=MYCOPY.state();
    (m.querySelector("[data-am=restore]")||sep.previousElementSibling||sep).insertAdjacentHTML("afterend","<button role='menuitem' data-am5='copies'><svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><rect x='8' y='8' width='12' height='12' rx='2'/><path d='M16 8V4H4v12h4'/></svg><span"+(s.late?" class='cp-late'":"")+">"+h(cpLine(s))+"</span></button>");
    m.querySelector("[data-am5]").addEventListener("click",e=>{ e.stopPropagation(); closeAccountMenu(); copyWindow(); }); }; }
/* ---------- Restore from backup reads three kinds: a project, the file with prices, templates and letterhead, and anything else is refused ---------- */
// before the choice of the file nobody is sent away for lack of room: the file with the prices needs none. A project asks for its room when it is read (web_late.js)
pickBackup=function(){ if(!baseCanWrite||sharedMode) return toast("View only. Ask the owner for edit access."); const i=document.createElement("input"); i.type="file"; i.accept=".json,application/json"; i.style.display="none"; document.body.appendChild(i);
  i.addEventListener("change",()=>{ const f=i.files&&i.files[0]; i.remove(); if(f) guard(()=>restoreBackup(f)); }); i.click(); };
{ const _r=restoreBackup; restoreBackup=async function(file){ const no=()=>toast(T("That file is not a B.A.B.Y BOQ backup.")); if(file.size>40*1024*1024) return no();
    if(!/"kind"\s*:\s*"project-backup"/.test(await file.slice(0,400).text())){ let d=null; try{ d=JSON.parse(await file.text()); }catch(e){} if(d&&d.kind==="own-backup"&&d.cols&&typeof d.cols==="object") return ownBack(d); if(!d||d.kind!=="project-backup") return no(); }
    return _r.apply(this,arguments); };
  async function ownBack(d){ const root="u/"+uid, here={s:{}}, none=()=>{ if(noLine()||!navigator.onLine) throw noAnswer(); };
    none(); for(const c of ["lib","ph","tpl","s"]){ const q=await db.collection(root+"/"+c).get(); if(q.queueOnly) throw noAnswer(); here[c]={}; q.docs.forEach(x=>{ here[c][x.id]=x.data(); }); } none();
    const r=WEB_COPY.fill(d,here); if(!r.put.length) return toast(T("Nothing is missing here. All that the file holds is already in your account."),5000);
    if(await openModal({title:T("Restore backup?"),ok:T("Restore"),message:"<div class='bk-sum'><b>"+h(T("Prices, templates and letterhead"))+"</b><span>"+h(T("Saved"))+" "+h(fmtDate(Date.parse(d.exportedAt)||0))+"</span><span>"+h(T("Missing here: {0}").replace("{0}",r.put.length))+"</span></div><p class='hint'>"+h(T("Only what is missing here is added. What you have now stays as it is."))+"</p>"})===null) return;
    await atOnce(r.put,x=>db.doc(root+"/"+x.path).set(x.data));
    PH=WATCH=null; brandOf=null; await Promise.all([loadLibrary(),loadCons(),loadBrand(),loadTemplates()]); render(); toast(T("Added from the file: {0}").replace("{0}",r.put.length)); } }
/* ---------- signing out: the copies stay, except when he ticks that they go. He is signed out only when they are gone, or when he says "anyway" ---------- */
if(MYCOPY){ const _s=signOutDialog; signOutDialog=function(){ _s.apply(this,arguments); const ov=document.querySelector("#modal-root .modal-ov:last-child"), ok=ov&&ov.querySelector("[data-ok]"); if(!ok) return; const go=ok.onclick, name=ok.textContent; ov.classList.add("cp-w");
    ov.querySelector(".modal-b").insertAdjacentHTML("beforeend","<label class='cp-tick'><input type='checkbox' id='soCopies'><span>"+h(T("Delete the copies on this device too?"))+"</span></label><p id='soOn' class='hint' role='status'></p><div id='soErr' role='alert'></div>");
    const $=id=>ov.querySelector("#"+id), tick=$("soCopies"), any=document.createElement("button"); any.type="button"; any.className="btn ghost"; any.textContent=T("Sign out anyway"); any.hidden=true; any.onclick=go; ok.before(any);
    tick.onchange=()=>{ $("soErr").innerHTML=""; any.hidden=true; ok.textContent=name; };
    ok.onclick=async()=>{ if(!tick.checked) return go(); ok.disabled=tick.disabled=true; any.hidden=true; $("soErr").innerHTML=""; $("soOn").textContent=T("Deleting the copies…"); let r=null, t=0; try{ r=await Promise.race([MYCOPY.wipe(),new Promise(y=>{ t=setTimeout(y,MYCOPY.outWait,null); })]); }catch(e){ console.warn("[copy]",e&&e.message); } clearTimeout(t);
      if(!ov.isConnected) return; if(r&&!r.left) return go(); ok.disabled=tick.disabled=false; $("soOn").textContent=""; ok.textContent=T("Try again"); any.hidden=false;
      $("soErr").innerHTML="<p class='su-err f-bad'>"+h(r?T("Copies that could not be deleted: {0}. Close the program that has them open and try again, or delete the folder yourself:").replace("{0}",r.left):T("The copies are not deleted yet: the program does not answer. Try again, or delete the folder yourself."))+"</p>"+(r?"<span class='cp-path notr' dir='ltr'>"+h(r.folder)+"</span>":""); }; }; }
}
