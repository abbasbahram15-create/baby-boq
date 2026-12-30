/* ============================================================
   B.A.B.Y BOQ, online edition — the locked copy of all accounts on the owner's PC, and bringing back from it (design 6.8). Runs after all app code.
   The file <date>.babycopy is text. First line: {v:1, app:"boq", at, key: finger print of the public key}. Then one line for each piece {t, sig, id, k, i, d}, and the list as the last one:
   · d = AES-256-GCM of gzip(JSON), guarded together with [t,sig,id]; k = its key, locked with RSA-OAEP (3072 bit, SHA-256); i = iv. All in base64
   · id = HMAC of company|project with a secret that stands in the locked list. So nobody reads from the file who is in it; only the day, the sizes and how many pieces there are
   · a piece is {company, project, rows: [[path, data, created_at, created_by, updated_at, updated_by], …]}; project "" = what stands outside of projects: prices, templates, letterheads
   The public half of the key comes into the page with the build (inside.py), the private half has only the owner (wrappers/release/vault.py makes it and opens such a file without the app).
   The first part knows nothing of the page (tests/web_vault.test.js); the page around it is tried in tests_2a/q6_vault.js
   ============================================================ */
const VAULT_RSA={name:"RSA-OAEP",hash:"SHA-256"}, vaultTx=s=>new TextEncoder().encode(s), vaultHex=d=>[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join(""), vaultSha=async b=>vaultHex(await crypto.subtle.digest("SHA-256",b)), vaultBare=s=>String(s).replace(/\s/g,"");
const vaultB64=d=>{ const b=new Uint8Array(d); let s=""; for(let i=0;i<b.length;i+=32768) s+=String.fromCharCode.apply(null,b.subarray(i,i+32768)); return btoa(s); }, vaultBytes=s=>{ const t=atob(s), b=new Uint8Array(t.length); for(let i=0;i<t.length;i++) b[i]=t.charCodeAt(i); return b; };
const vaultPipe=(b,s)=>new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer(), vaultGuard=(t,sig,id)=>vaultTx(JSON.stringify([t,sig,id]));
// the public half, with or without its first and last line. mark = its finger print
async function vaultPub(text){ const m=/-----BEGIN PUBLIC KEY-----([^-]+)/.exec(text), der=vaultBytes(vaultBare(m?m[1]:text)); return {key:await crypto.subtle.importKey("spki",der,VAULT_RSA,false,["encrypt"]),mark:await vaultSha(der)}; }
// the key file as text. An editor may have saved it in the other way of Windows (two bytes for each sign): its first two bytes say so
const vaultText=b=>{ const u=new Uint8Array(b); return new TextDecoder(u[0]===255&&u[1]===254?"utf-16le":u[0]===254&&u[1]===255?"utf-16be":"utf-8").decode(u); };
// the private half out of the key file, null when it is none. Signs that do not belong to a key (invisible ones, those of a quotation) do not count. Its public half is worked out from it, so it can be said at once whether it fits a copy
async function vaultPriv(text){ const m=/-----BEGIN PRIVATE KEY-{5}([^-]+)-----END PRIVATE KEY-{5}/.exec(text); if(!m) return null;   // {5}: written out, the tools that build the programs would take this line for a key and refuse the page
  try{ const key=await crypto.subtle.importKey("pkcs8",vaultBytes(m[1].replace(/[^A-Za-z0-9+\/=]/g,"")),VAULT_RSA,true,["decrypt"]), j=await crypto.subtle.exportKey("jwk",key), pub=await crypto.subtle.importKey("jwk",{kty:j.kty,n:j.n,e:j.e,alg:j.alg,ext:true},VAULT_RSA,true,["encrypt"]);
    return {key,mark:await vaultSha(await crypto.subtle.exportKey("spki",pub))}; }catch(e){ return null; } }
async function vaultLock(pub,t,sig,id,obj){ const raw=crypto.getRandomValues(new Uint8Array(32)), iv=crypto.getRandomValues(new Uint8Array(12)), aes=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt"]);
  const d=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:vaultGuard(t,sig,id)},aes,await vaultPipe(vaultTx(JSON.stringify(obj)),new CompressionStream("gzip")));
  return JSON.stringify({t,sig,id,k:vaultB64(await crypto.subtle.encrypt(VAULT_RSA,pub.key,raw)),i:vaultB64(iv),d:vaultB64(d)}); }
async function vaultUnlock(priv,x){ const aes=await crypto.subtle.importKey("raw",await crypto.subtle.decrypt(VAULT_RSA,priv.key,vaultBytes(x.k)),"AES-GCM",false,["decrypt"]);
  return JSON.parse(new TextDecoder().decode(await vaultPipe(await crypto.subtle.decrypt({name:"AES-GCM",iv:vaultBytes(x.i),additionalData:vaultGuard(x.t,x.sig,x.id)},aes,vaultBytes(x.d)),new DecompressionStream("gzip")))); }
async function vaultId(secret,company,project){ const k=await crypto.subtle.importKey("raw",vaultBytes(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]); return vaultHex(await crypto.subtle.sign("HMAC",k,vaultTx(company+"|"+project))); }
/* Which files go: the last 14 stay, and the newest one of each of the last 5 weeks (Monday to Sunday). Nothing older than 35 days stays once there is a newer one:
   what somebody has deleted must be gone from the copies too after that time. Other names are not touched */
function vaultOld(names,day){ const week=d=>Math.floor((Date.parse(d)/864e5+3)/7), lim=new Date(Date.parse(day)-35*864e5).toISOString().slice(0,10), W=week(day), seen=new Set(), F=names.filter(n=>/^\d{4}-\d\d-\d\d\.babycopy$/.test(n)).sort().reverse();
  return F.filter((n,i)=>{ const d=n.slice(0,10), w=week(d), first=!seen.has(w); seen.add(w); return i>0&&(d<lim||i>=14&&!(first&&w>W-5)); }); }

const VAULT_WHY={full:"The disk of this device is full. Make room, then try again.",folder:"The folder for the copies cannot be written. Look whether it is locked, then try again.",program:"The program did not write the copies. Close it, open it again and try once more.",
  reread:"The copy on the disk is not what was written. Try again. If it happens again, the disk of this PC may be damaged.",busy:"Somebody is typing without a pause. Try again in a few minutes.",other:"The copy could not be written. Try again.",key:"This version has no key for the copies yet."};
/* The copy of a day. env: box (WEB_COPY.box), ask(word,data) = the program, pub, day() and now() by the server's clock, get() / set(note) = false when it could not be kept, say() = something to show has changed.
   note: {day, at, file, sum: finger print of that file, secret, folder, err: why the last try did not succeed (net, or a word of VAULT_WHY)} */
function vaultMake(env){ const B=env.box(env.ask), ALL="*"; let N=null, going=null, kept=true, on=null;
  const no=(kind,folder)=>Object.assign(new Error("copy: "+kind),{kind,say:VAULT_WHY[kind],folder}), show=()=>{ if(env.say) env.say(); }, base=f=>String(f).replace(/^.*[\\/]/,"");
  const load=()=>{ if(!N){ let x=null; try{ x=env.get(); }catch(e){} x=x&&typeof x==="object"?x:{}; N={at:+x.at||0}; ["day","file","sum","secret","folder","err"].forEach(k=>{ N[k]=typeof x[k]==="string"?x[k]:""; }); } return N; };
  // is there no room on this device for the note, it is kept as long as the program runs: once a day stays once a day
  const keep=v=>{ Object.assign(load(),v); kept=env.set(N)!==false; };
  // all records of one piece, from one moment. When somebody types meanwhile it is read again, the fourth time in one go. null = it is not there any more
  async function piece(ask,company,project){ for(let i=0;i<4;i++){ const rows=[]; let sig=null, after=null, same=true;
      while(same){ const r=await ask("admin_copy_piece",{p_company:company,p_project:project,p_after:after,p_bytes:i<3?1500000:2e9}); if(!r||r.sig==null) return null; if(sig===null) sig=r.sig; same=sig===r.sig; if(!same) break; r.rows.forEach(x=>rows.push(x)); if(r.next==null) return {sig,rows}; if(r.next===after) break; after=r.next; } }
    throw no("busy"); }
  async function go(rpc){ const n=load(), today=env.day(), name=today+".babycopy"; let on1=0; if(!env.pub) throw no("key");
    const pub=await vaultPub(env.pub), ask=async(f,a)=>{ try{ return await rpc(f,a); }catch(e){ if(e&&!e.kind) try{ e.kind="net"; }catch(x){} throw e; } }, disk=p=>p.catch(e=>{ throw no("program"); });
    const L=await ask("admin_copy_list"), l=await disk(B.list(ALL)), old=new Map(), secret=n.secret||vaultB64(crypto.getRandomValues(new Uint8Array(32))); if(l.folder) n.folder=l.folder;
    // what has not changed is taken over from the last file in its locked form, but only when that file is, sign for sign, the one that was written
    if(n.secret&&n.file&&(l.files||[]).some(f=>f.name===n.file)) try{ const t=await B.read(ALL,n.file), X=t.split("\n"); if(await vaultSha(vaultTx(t))===n.sum&&JSON.parse(X[0]).key===pub.mark) X.slice(1,-2).forEach(s=>{ const x=JSON.parse(s); if(x.t==="piece") old.set(x.id,{sig:x.sig,line:s}); }); }catch(e){ old.clear(); console.warn("[vault]",e&&e.message); }
    const lines=[JSON.stringify({v:1,app:"boq",at:L.at,key:pub.mark})], out=[]; let fetched=0;
    for(const p of L.pieces){ on={i:++on1,n:L.pieces.length}; show(); const id=await vaultId(secret,p.company,p.project), was=old.get(id); if(was&&was.sig===p.sig) lines.push(was.line);
      else{ const g=await piece(ask,p.company,p.project); if(!g) continue; fetched++; p.sig=g.sig; p.n=g.rows.length; lines.push(await vaultLock(pub,"piece",g.sig,id,{company:p.company,project:p.project,rows:g.rows})); } out.push(p); }
    lines.push(await vaultLock(pub,"list",String(L.at),"",Object.assign({},L,{pieces:out,secret}))); const text=lines.join("\n")+"\n";
    const r=await disk(B.send(ALL,name,today,text)); if(r.error) throw no(VAULT_WHY[r.error]?r.error:"other",r.folder); const file=base(r.file||name);
    // read back from the disk and compared, sign for sign. A file that is not right does not stay. It may have taken the place of a good one of this morning: then today has no copy any more
    let back=null; try{ back=await B.read(ALL,file); }catch(e){} if(back!==text){ await B.drop(ALL,[file]).catch(()=>{}); if(n.day===today) n.day=""; throw no("reread",r.folder); }
    keep({secret,file,sum:await vaultSha(vaultTx(text)),folder:r.folder||n.folder});
    await ask("admin_copy_done",{p_info:{accounts:L.accounts.length,records:out.reduce((s,p)=>s+(+p.n||0),0),bytes:text.length,file}}); keep({day:today,at:env.now(),err:""});
    try{ const gone=vaultOld((await B.list(ALL)).files.map(f=>f.name),today); if(gone.length) await B.drop(ALL,gone); }catch(e){ console.warn("[vault]",e&&e.message); }   // old ones go only after a good one
    return {fetched,pieces:out.length,file}; }
  return { due:()=>!going&&load().day!==env.day(), note:()=>{ const n=load(); return {day:n.day,at:n.at,folder:n.folder,err:n.err,kept,on,busy:!!going}; },
    look:async()=>{ const l=await B.list(ALL); if(l.folder&&l.folder!==load().folder){ N.folder=l.folder; show(); } },
    run:rpc=>going||(going=go(rpc).catch(e=>{ keep(Object.assign({err:e&&e.kind||"other"},e&&e.folder?{folder:e.folder}:null)); throw e; }).finally(()=>{ going=on=null; show(); })) }; }

/* A copy and the key file, both as text -> {bad: a sentence} or {list, pieces: [{company, project, name, n, bytes, row, bad}], rows(piece)}. Every piece is opened once to see whether it is whole; its records are read anew when they are needed */
async function vaultOpen(text,key){ const L=String(text).split("\n"), bad=t=>({bad:t}); let head=null, last=null, list; try{ head=JSON.parse(L[0]); }catch(e){} if(!head||head.app!=="boq"||head.v!==1) return bad("This is not a copy of all accounts. Its name ends in .babycopy.");
  const priv=await vaultPriv(key); if(!priv) return bad(/PRIVATE KEY-{5}/.test(key)?"This key file is damaged or not complete. Take your other copy of it.":"This is not the key file. Its name is “B.A.B.Y copy key.txt”."); if(priv.mark!==head.key) return bad("This key does not belong to this copy. Choose the other key file.");
  if(L.length>2&&L[L.length-1]==="") try{ last=JSON.parse(L[L.length-2]); }catch(e){} if(!last||last.t!=="list") return bad("This copy is not complete. Choose another one."); try{ list=await vaultUnlock(priv,last); }catch(e){ return bad("This copy is damaged. Choose another one."); }
  const at=new Map(), pieces=[], open=i=>vaultUnlock(priv,JSON.parse(L[i])); L.slice(1,-2).forEach((s,i)=>{ const m=/^\{"t":"piece","sig":"[^"]*","id":"([^"]*)"/.exec(s); if(m) at.set(m[1],i+1); });
  for(const p of list.pieces){ const i=at.get(await vaultId(list.secret,p.company,p.project)), q={company:p.company,project:p.project,name:p.project,n:p.n,bytes:+p.bytes||0,row:p.row,bad:true,i}; pieces.push(q);
    if(i) try{ const o=await open(i), r=p.project&&o.rows.find(x=>x[0]==="p/"+p.project); q.bad=o.company!==p.company||o.project!==p.project||o.rows.length!==p.n; if(r&&r[1]&&r[1].name) q.name=String(r[1].name); }catch(e){} }
  delete list.secret; return {list,pieces,rows:async p=>{ if(p.bad) throw new Error("damaged"); return (await open(p.i)).rows; }}; }
// the records of one person outside of projects
const vaultOwn=(rows,id)=>rows.filter(r=>r[0]==="u/"+id||r[0].startsWith("u/"+id+"/"));
// everybody in the copy. here = the account that he has now: the same number, or the same address after he was made new. One that still waits is none: bringing back lets him in
const vaultPeople=(o,all)=>{ const low=s=>String(s||"").toLowerCase(), accounts=all.filter(x=>x.approved); return o.list.accounts.map(a=>({a,here:accounts.find(x=>x.id===a.id)||accounts.find(x=>a.email&&low(x.email)===low(a.email))||null,projects:o.pieces.filter(p=>p.company===a.home&&p.project),own:o.pieces.find(p=>p.company===a.home&&!p.project)||null})); };
if(typeof module!=="undefined"&&module.exports) module.exports={vaultPub,vaultPriv,vaultText,vaultLock,vaultUnlock,vaultId,vaultOld,vaultMake,vaultOpen,vaultOwn,vaultPeople};
if(typeof WEB_GATE!=="undefined"){ const G=WEB_GATE, O=G.own, PUB="%%COPY_KEY%%", MB=1048576;
  const css=document.createElement("style"); css.textContent="#bbList{display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}.bb-row{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding:6px 0;min-width:0}.bb-row+.bb-row{border-top:1px solid var(--line)}.bb-row .bb-name{flex:1 1 150px;min-width:0;overflow-wrap:anywhere}.bb-row .btn{margin:0;min-height:44px}#bbForm .bb-row .btn{min-width:150px}#bbTop{position:sticky;top:-1px;z-index:1;background:var(--surface);padding:4px 0}#bbSay,#bbErr,#bbStep{margin:0}#bbSay{font-weight:600}#bbSay:empty,#bbErr:empty,#bbStep:empty{display:none}#ownVault{flex-direction:column;align-items:flex-start}#ownVault span{overflow-wrap:anywhere}#ownVault .own-bad{font-size:13px}"; document.head.appendChild(css);
  /* ---------- the copy of the day: only in the Windows program of the owner, and only when he has given his six digits in this sign-in ---------- */
  let C=null, whose=""; const here=()=>!!HOST&&!!HOST.info&&HOST.info.kind==="windows"&&!!uid, mine=()=>{ if(whose!==uid){ whose=uid; const key="babyVault_"+uid; C=vaultMake({box:WEB_COPY.box,ask:(q,d)=>HOST.ask(q,d),pub:PUB,day:()=>siteDay(G.now.serverNow()),now:()=>G.now.serverNow(),say:()=>paint(),
    get:()=>JSON.parse(localStorage.getItem(key)||"null"),set:n=>{ try{ localStorage.setItem(key,JSON.stringify(n)); return true; }catch(e){ return false; } }}); } return C; };
  const paint=()=>{ const el=document.getElementById("ownVault"); if(!el||!here()) return; const n=mine().note(), L=[];
    if(n.busy) L.push("<span role='status'>"+h(T("Copying…"))+(n.on?" <span class='num'>"+n.on.i+" / "+n.on.n+"</span>":"")+"</span>"); if(n.folder) L.push(O.ltr(n.folder));
    if(!n.busy){ const w=!PUB?"key":n.err; if(w) L.push("<span class='own-bad'>"+h(T(VAULT_WHY[w]||"The last try did not succeed. It is tried again by itself."))+"</span>"); }
    if(!n.kept) L.push("<span class='own-bad'>"+h(T("The storage of this device is full, so the app cannot remember what is copied. After each start it copies everything once more."))+"</span>"); el.innerHTML=L.join(""); };
  // by itself no question is asked: a server that wants the digits again waits until he opens his page. After a try that did not succeed it waits an hour, after a broken line five minutes
  const quietly=async(f,a)=>{ const r=await O.late(G.sb.rpc(f,a),90000); if(r.error) throw Object.assign(new Error(r.error.message||"no answer"),{status:r.status||0,code:r.error.code}); return r.data; };
  let tried=-1e9; G.vault={ after:120000, here, paint, note:()=>here()?mine().note():{folder:"",err:""}, busy:()=>!!C&&C.note().busy, look:()=>mine().look().catch(e=>console.warn("[vault]",e&&e.message)),
    tick:()=>{ const s=G.now.state; if(!here()||!PUB||performance.now()<G.vault.after||!s||!s.owner||!s.unlocked||G.leaving||noLine()||!navigator.onLine||MYCOPY&&MYCOPY.state().running) return null; const c=mine(), t=performance.now(); if(!c.due()||t-tried<(c.note().err==="net"?3e5:36e5)) return null;
      tried=t; const p=c.run(quietly).then(()=>{ tried=-1e9; G.now.ask(12000); O.refresh(); },e=>console.warn("[vault]",e&&e.message)); return p; },
    // [Copy now] on his page: here he may be asked for the digits
    now:()=>{ const p=mine().run((f,a)=>O.call(f,a,90000)); paint(); return p; }, bring:()=>bring() };
  setInterval(()=>G.vault.tick(),20000);

  /* ---------- bringing back: the copy and the key file, then the people and the names of their projects. Key and names leave the memory with the window ---------- */
  // no kind of file is asked for on the phone: Android does not know these and would show none
  const bring=()=>{ const any=!!HOST&&!!HOST.info&&HOST.info.kind==="android", row=(id,b,name,kind)=>"<div class='bb-row'><button type='button' class='btn ghost' data-pick='"+id+"'>"+h(T(b))+"</button><span class='bb-name muted'>"+O.ltr(name)+"</span><input type='file' id='"+id+"'"+(any?"":" accept='"+kind+"'")+" hidden></div>";
    const m=O.win("Bring back from a copy",O.p("The copies are on your Windows PC, in this folder:")+"<p>"+O.ltr("Documents \u203a B.A.B.Y BOQ \u203a All accounts")+"</p>"+O.p("You keep the key file yourself.")+"<div>"+row("bbCopy","Choose the copy",siteDay(G.now.serverNow())+".babycopy",".babycopy")+row("bbKey","Choose the key file","B.A.B.Y copy key.txt",".txt")+"</div><p class='hint' id='bbStep' role='status'></p>",{id:"bbForm",ok:"Open",go:open});
    m.box.querySelectorAll("[data-pick]").forEach(b=>{ const f=m.$("#"+b.dataset.pick); b.onclick=()=>f.click(); f.onchange=()=>{ if(!f.files[0]) return; const n=b.parentNode.querySelector(".bb-name"); n.classList.remove("muted"); n.innerHTML=O.ltr(f.files[0].name); m.err(""); }; }); };
  const open=async m=>{ const a=m.$("#bbCopy").files[0], b=m.$("#bbKey").files[0], step=m.$("#bbStep"), no=t=>{ m.err(t); return false; }; if(!a||!b) return no(T("Choose both files.")); step.textContent=T("The copy is being opened…");
    try{ const o=await vaultOpen(await a.text(),b.size>1e5?"":vaultText(await b.arrayBuffer())); if(o.bad) return no(T(o.bad)); if(!m.ov.isConnected) return false;
      // that he looked into it is written down on the server first. When that cannot be done, no names are shown
      const st=await O.call("admin_state"); await O.call("admin_copy_opened",{p_at:o.list.at}); if(!m.ov.isConnected) return false; list(o,st); return true; }catch(e){ return no(O.tell(e)); }finally{ step.textContent=""; } };
  const wait=ms=>new Promise(r=>setTimeout(r,ms)), NONE="No answer came. The list was read again. Look whether this was done.";
  // the answer may be lost although the step was done: the same step is sent again. gone = the words of the server that say it was done before. They can come at the first try too: when a line breaks, the browser underneath sends a question again by itself
  const sure=async(f,a,gone)=>{ for(let i=0;;i++){ try{ return await O.call(f,a,120000); }catch(e){ if(gone&&gone.test(String(e.message))) return "done"; if(e===O.STOP||!O.maybe(e)) throw e; if(i>=3) throw Object.assign(new Error("no answer"),{say:NONE}); await wait(1000*(i+1)); } } };
  function list(o,st){ const day=dFmt(Date.parse(o.list.at),{day:"numeric",month:"short"}), whole=devWhen(Date.parse(o.list.at)), Q={id:"bbPeople",ok:"Close",cancel:false,gone:()=>{ o=st=null; O.refresh(); }}, NAME="Prices and templates"; let busy=false, all=[];
    const m=O.win("Bring back from a copy","<div id='bbTop'><p>"+O.fill("Copy of {0}",h(whole))+" · "+O.fill("{0} accounts, {1} records",nf(o.list.accounts.length,0,0),nf(o.pieces.reduce((s,p)=>s+(+p.n||0),0),0,0))+"</p><p id='bbSay' role='status'></p><p id='bbErr' class='su-err' role='alert'></p></div><div id='bbList'></div>",Q), $=s=>m.box.querySelector(s);
    const say=t=>{ const e=$("#bbSay"); if(e) e.innerHTML=t||""; }, err=t=>{ const e=$("#bbErr"); if(e) e.textContent=t||""; }, count=n=>"<span class='muted small'>"+O.fill("{0} records",nf(n,0,0))+"</span>", key=(q,t,x)=>O.btn(q,t,"ghost small"," data-k"+(x||""));
    const STATE={finished:"finished",deleted:"deleted"};
    const line=(x,p,i)=>"<div class='bb-row'><span class='bb-name'>"+(p.project?O.nam(p.name):h(T(NAME)))+" "+(p.bad?O.chip("bad","damaged"):p.row&&STATE[p.row.state]?O.chip("",STATE[p.row.state]):"")+"</span>"+count(p.n)+(x.here&&!p.bad?key("put","Bring back"," data-i='"+i+"'"):"")+"</div>";
    const show=()=>{ const at=m.box.querySelector(".modal-b"), top=at.scrollTop; all=vaultPeople(o,st.accounts); $("#bbList").innerHTML=all.map(x=>"<section class='own-p"+(x.here?"":" wait")+"' data-who='"+h(x.a.id)+"'><div class='own-h'><b>"+(x.a.name?O.nam(x.a.name):O.ltr(x.a.email||""))+"</b>"+(!x.here?O.chip("warn","no account now"):x.here.blocked?O.chip("bad","Blocked"):"")+"</div><div class='own-facts'>"+O.ltr(x.a.email||"")+"</div>"+
        (x.here?"":O.p("First his account comes back. Then his projects.")+"<div class='btn-row'>"+key("acc","Bring the account back")+"</div>")+(x.own?line(x,x.own,"own"):"")+(x.projects.length?x.projects.map((p,i)=>line(x,p,"p"+i)).join(""):O.p("No projects"))+"</section>").join(""); at.scrollTop=top; };
    // one step at a time. As long as records are on the way the window stays: half a project would be seen by nobody, and he must see how it ended
    const hold=on=>{ busy=Q.stay=on; m.box.querySelectorAll("[data-k],[data-x],[data-ok]").forEach(b=>{ b.disabled=on; }); };
    const step=async f=>{ if(busy) return; hold(true); say(""); err(""); let t="", bad=null; try{ t=await f(); }catch(e){ bad=e; } say(t||""); if(bad) err(O.tell(bad)); hold(false); };
    const fresh=async()=>{ st=await O.call("admin_state"); show(); m.box.querySelectorAll("[data-k],[data-x],[data-ok]").forEach(b=>{ b.disabled=true; }); };
    // his name as he reads it now
    const who=x=>O.nam(x.here&&x.here.name||x.a.name||x.a.email);
    const put=async(x,p)=>{ const own=!p.project, id=x.a.id; await fresh(); x=all.find(y=>y.a.id===id); if(!x.here) return ""; const a=x.here, name=own?"":T("{0} (copy of {1})").replace("{0}",()=>p.name).replace("{1}",()=>day), mb=n=>nf(Math.floor(n/MB*10)/10,0,1);
      // a project comes back also when there is no more room for it: it is his. But that nothing can be saved afterwards is said before
      const full=!own&&+a.space>0&&(+a.bytes||0)+p.bytes>=a.space-0.1*MB;
      if(!await O.ask(own?"Bring prices and templates back?":"Bring this project back?",own?O.p("{0} gets the prices, templates and letterhead of {1}. What he has now goes to “Deleted” and stays there for 30 days.",who(x),h(day)):O.p("{0} gets it as one more project: {1}. What he has now stays as it is.",who(x),O.nam(name))+(full?"<p class='own-bad'>"+O.fill("{0} then has {1} of {2} MB and cannot save anything more until something is deleted.",who(x),mb((+a.bytes||0)+p.bytes),mb(+a.space))+"</p>":""),"Bring back",own)) return "";
      let rows=await o.rows(p); if(own) rows=vaultOwn(rows,id); if(!rows.length) return O.fill("Brought back: {0} records.",0);
      const parts=[[]]; let size=0; rows.forEach(r=>{ const n=JSON.stringify(r).length; if(size&&size+n>1e6){ parts.push([]); size=0; } parts[parts.length-1].push(r); size+=n; }); const key="back-"+vaultHex(crypto.getRandomValues(new Uint8Array(10)));
      for(let i=0;i<parts.length;i++){ say(O.fill("Sending {0} of {1}…",i+1,parts.length+1)); await sure("admin_back_put",{p_step:key,p_n:i,p_rows:parts[i]}); } say(O.fill("Sending {0} of {1}…",parts.length+1,parts.length+1));
      // once its records are taken over, the server has none of this step any more: then the first time went through and only its answer was lost
      await sure("admin_back_project",{p_step:key,p_company:a.company,p_from:own?"u/"+id:p.project,p_name:name||null,p_person:a.id},/no records were sent/); return O.fill("Brought back: {0} records.",nf(rows.length,0,0)); };
    const account=async x=>{ const a=x.a, co=(o.list.companies||[]).find(c=>c.id===a.home); if(!await O.ask("Bring this account back?",O.p("{0} can sign in again. You get a new password for him that you send to him.",who(x)),"Bring the account back")) return ""; let id=null, pw="";
      say(h(T("Sending"))); try{ id=await sure("admin_back_account",{p:{id:a.id,email:a.email,name:a.name,phone:a.phone,home:a.home,company:co&&co.name||a.name,blocked:false,by_word:!!a.by_word}}); pw=await sure("admin_password",{p_target:id}); }finally{ if(o) await fresh().catch(()=>{}); }
      await O.passBox(st.accounts.find(y=>y.id===id)||a,pw); return h(T("The account is there again.")); };
    m.box.addEventListener("click",e=>{ const b=e.target.closest("[data-k]"); if(!b||busy) return; const x=all.find(y=>y.a.id===b.closest("[data-who]").dataset.who); step(()=>b.dataset.o==="acc"?account(x):put(x,b.dataset.i==="own"?x.own:x.projects[+b.dataset.i.slice(1)])); }); show(); }
}
