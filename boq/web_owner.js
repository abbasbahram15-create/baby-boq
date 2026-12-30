/* ============================================================
   B.A.B.Y BOQ, online edition — the owner's page (design 6.6): People, Word, Version, Copies, Problems, Settings. Runs after all app code.
   · only for the owner's account (my_state: owner), and only after the six digits of his authenticator. The server checks both; everybody else has no entry and is refused
   · every step that touches others asks once, in plain words
   · the top part is without a screen (tests/web_owner.test.js), the rest runs only in the page (tests_2a/p9_owner.js, q7_owner.js). The copies themselves are made in web_vault.js
   ============================================================ */
const ownLatin=s=>String(s==null?"":s).replace(/[\u0660-\u0669\u06F0-\u06F9]/g,d=>d.charCodeAt(0)&15).replace(/[\u200e\u200f\u061c\u2066-\u2069\u202a-\u202e]/g,"");
// "١٢٣ ٤٥٦" -> "123456", "" = these are not six digits
const ownCode=s=>{ const c=ownLatin(s).replace(/[\s\u00a0-]/g,""); return /^\d{6}$/.test(c)?c:""; };
// a phone number as WhatsApp wants it: digits with the country in front, 0750 123 4567 -> 9647501234567. "" = this is no number. Without + or 00 it is one of Iraq
const ownPhone=s=>{ let n=ownLatin(s).trim().replace(/\(0\)/g,"").replace(/[\s\u00a0().\/-]/g,"").replace(/^00/,"+"); const plus=n[0]==="+"; if(plus) n=n.slice(1); if(!/^\d+$/.test(n)) return "";
  if(!plus) n=/^07\d{9}$/.test(n)?"964"+n.slice(1):/^7\d{9}$/.test(n)?"964"+n:n;
  if(/^9640/.test(n)) n="964"+n.slice(4);
  return /^964/.test(n)?(/^9647\d{9}$/.test(n)?n:""):/^[1-9]\d{8,14}$/.test(n)&&(plus||n.length>10)?n:""; };
const ownPhoneTx=n=>/^9647\d{9}$/.test(n)?"+964 "+n.slice(3,6)+" "+n.slice(6,9)+" "+n.slice(9):"+"+n;
// two names are the same when they look the same: the letters of the Arabic and of the Kurdish keyboard count as one, signs that nobody sees do not count
const ownBare=s=>ownLatin(s).normalize("NFKC").toLowerCase().replace(/[\p{Cf}\u0640\u0307\u034f\u115f\u1160\u2800\u3164\u064b-\u0652\u0670]/gu,"").replace(/[\u0649\u06cc]/g,"\u064a").replace(/\u06a9/g,"\u0643").replace(/[\u06d5\u06c1\u06be]/g,"\u0647").replace(/\s+/g," ").trim();
const ownSame=(a,b)=>{ const x=ownBare(a); return !!x&&x===ownBare(b); };
const ownSeen=a=>ownBare(a.name)?a.name:"";   // his name, "" = there is none that anybody could see
/* What went wrong, from the answer (or from its absence). ownTrouble: "" = the server is well and said no, line = no answer, rest = asleep, limit = over the free plan, full = the database takes nothing more, down = out of order
   ownMaybe: may the step be done all the same? ownRefused: the sentence for a no. ownOver: his sign-in is over; the sign-in library says so in several ways */
const ownErrTx=e=>String(e&&e.code||"")+" "+String(e&&e.message||e||"");
const ownTrouble=e=>{ const s=+(e&&e.status)||0, t=ownErrTx(e); return s===540?"rest":s===402?(/plan_limit/.test(t)?"":"limit"):s===405||/25006|read-only transaction/.test(t)?"full":s>=500?(/maintenance/i.test(t)?"":"down"):!s&&/fetch|network|offline|timeout|load failed/i.test(t)?"line":""; };
const ownMaybe=e=>/^(line|down)$/.test(ownTrouble(e));
const ownRefused=e=>{ const t=String(e&&e.message||""); return /no such account/.test(t)?"This account is not there any more.":/^invalid: block first/.test(t)?"Block it first, then remove it.":/^invalid: (no such version|lower than)/.test(t)?"This was changed on another device meanwhile. Look at the list, it is new.":/^invalid: this version has an older form/.test(t)?"This version cannot read the projects as they are stored now. Whoever gets it could not work any more, you too. Nothing was changed.":/^invalid: the way back has an older form/.test(t)?"The way back cannot read the projects as they are stored now. First add a version with a newer way back. Nothing was changed.":/^invalid\b/.test(t)||+(e&&e.status)===403?"The server did not accept this. Read the page again and look.":""; };
const ownOver=e=>!!e&&(+e.status===401||+e.status===403||/session.?(is.?)?(missing|not.?found|expired)|refresh.?token/i.test(ownErrTx(e)+" "+(e.name||"")));
const ownSha=async d=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",d))].map(x=>x.toString(16).padStart(2,"0")).join("");
/* The file of a version (wrappers/release/release.py): {v:1, items:[{m, s, data}, the way back]}. Everything that can be checked here is checked before anything is sent.
   known: {top: the highest number there is, releases:[{n, m}]}   -> {items:[{m, s, note, data, there}]} or {bad: a sentence}. there = this one was added before, by a try that broke off */
// was it signed with one of our two keys? keys = the public halves as one line of text each. The signature comes as openssl writes it (two numbers of up to 33 bytes), the browser wants 2 times 32 bytes. "" = this device cannot check
function ownRaw(s){ let b; try{ b=Uint8Array.from(atob(s),c=>c.charCodeAt(0)); }catch(e){ return null; } const out=new Uint8Array(64); let p=2; if(b[0]!==48||b[1]!==b.length-2||b[1]>127) return null;
  for(const end of [32,64]){ const n=b[p+1]; if(b[p]!==2||!n||n>33||p+2+n>b.length) return null; let v=b.subarray(p+2,p+2+n); p+=2+n; if(v.length===33){ if(v[0]) return null; v=v.subarray(1); } out.set(v,end-v.length); } return p===b.length?out:null; }
async function ownSigned(m,s,keys){ const S=typeof crypto!=="undefined"&&crypto.subtle, E={name:"ECDSA",namedCurve:"P-256",hash:"SHA-256"}; if(!S||!S.verify||!S.importKey) return ""; const raw=ownRaw(s);
  for(const k of keys){ let key; try{ key=await S.importKey("spki",Uint8Array.from(atob(k),c=>c.charCodeAt(0)),E,false,["verify"]); }catch(e){ return ""; } if(raw&&await S.verify(E,key,raw,new TextEncoder().encode(m))) return true; } return false; }
async function ownBundle(text,known){
  const NO={what:"There is no version of B.A.B.Y BOQ in this file.",part:"This file is not complete. Fetch it once more and try again.",hurt:"This file is damaged. Fetch it once more and try again.",app:"This file belongs to another app.",old:"This version is older than the newest one, or the same. Nothing was added.",there:"This version is there already.",big:"This file is too large (more than 8 MB).",kind:"This file needs a newer version of the app.",other:"This file was not made by us. Ask for the right one and try again."}, no=k=>({bad:NO[k]});
  let f; try{ f=JSON.parse(text); }catch(e){ return no(/^\s*\{\s*"v"/.test(text)?"part":"what"); }
  if(!f||typeof f!=="object"||!f.v||!Array.isArray(f.items)||f.items.length<1||f.items.length>2) return no("what"); if(f.v!==1) return no("kind");
  const whole=(x,most)=>Number.isInteger(x)&&x>0&&x<=(most||2147483647), out=[];
  for(const [i,x] of f.items.entries()){ let j; try{ j=JSON.parse(x.m); }catch(e){ return no("part"); }
    if(!j||typeof j!=="object") return no("part"); if(j.app!=="boq") return no("app"); if(j.bytes>8388608) return no("big");
    if(!whole(j.n)||typeof j.name!=="string"||!j.name||j.name.length>40||!/^[a-z0-9.-]{8,80}$/.test(j.file||"")||!whole(j.bytes)||!/^[0-9a-f]{64}$/.test(j.sha256||"")||!whole(j.bridge)||!whole(j.form)||(j.back===true)!==(i===1)||i&&j.n<=out[0].note.n) return no("part");
    if(typeof x.s!=="string"||x.s.length<20||x.s.length>500||typeof x.data!=="string") return no("part");
    let d; try{ const b=atob(x.data); d=new Uint8Array(b.length); for(let k=0;k<b.length;k++) d[k]=b.charCodeAt(k); }catch(e){ return no("hurt"); }
    if(d.length!==j.bytes||await ownSha(d)!==j.sha256) return no("hurt");
    if(known.keys&&known.keys.length&&await ownSigned(x.m,x.s,known.keys)===false) return no("other");
    out.push({m:x.m,s:x.s,note:j,data:d,there:(known.releases||[]).some(r=>r.m===x.m)}); }
  if(out.every(x=>x.there)) return no("there"); if(out.some(x=>!x.there&&x.note.n<=(known.top||0))) return no("old");
  return {items:out}; }
// who waits stands first (the longest waiting on top), then who was here last, the blocked at the end
const ownPeople=L=>{ const k=a=>a.blocked?2:a.approved?1:0, t=s=>Date.parse(s||0)||0; return L.slice().sort((a,b)=>k(a)-k(b)||(k(a)?t(b.seen)-t(a.seen):t(a.made)-t(b.made))); };
// the line on his first page: [sentence, number]. The copy of all accounts is made by the program on his PC once he has typed the six digits there, so both sentences send him to that page
const ownNote=(n,now)=>{ if(!n) return []; const L=[], days=n.copy_at?Math.floor((now-Date.parse(n.copy_at))/864e5):0; if(n.copy_at===null) L.push(["There is no copy of all accounts yet. Open the owner's page on your PC.",0]); if(days>=2) L.push(["Last copy {0} days ago. Open the owner's page on your PC.",days]);
  if(n.waiting>0) L.push([n.waiting===1?"1 person waits.":"{0} people wait.",n.waiting]); if(n.problems>0) L.push([n.problems===1?"1 problem.":"{0} problems.",n.problems]); if(n.db_bytes>=300*1048576) L.push(["The database is filling up.",0]); return L; };
// the same numbers as my_state gives, from the list that was just read
const ownNoteOf=st=>({copy_at:st.copy&&st.copy.at||null,waiting:st.accounts.filter(a=>!a.approved&&!a.blocked).length,problems:st.reports.filter(x=>x.kind!=="save").length,db_bytes:st.database_bytes});
const ownInside={1:"1.0.0"};   // every version that ever came inside a program (web_version.txt): number and name. It is in no list of the server
/* all = the version of everybody (null = the one inside the programs), next = the newest one that not everybody has, nextBack = its way back.
   trying = he has "next" alone, gaveUp = he went back from it, mine = an older one that he still tries, mineBack = his own way back from what he tries, goBack = the way back for everybody. A program never takes a lower number: the way back is the last good page once more, one number higher */
const ownVersions=(st,page)=>{ const L=st.releases||[], c=st.config||{}, top=c.page_newest||0, at=n=>L.find(r=>r.n===n)||null, back=n=>{ const r=at(n+1); return r&&r.back?r:null; }, all=at(top);
  const next=L.filter(r=>!r.back&&r.n>top).sort((a,b)=>b.n-a.n)[0]||null, nextBack=next&&back(next.n), trying=!!next&&c.page_try===next.n, gaveUp=!!nextBack&&c.page_try===nextBack.n, own=at(c.page_try), mine=own&&!own.back&&own.n>top&&!trying?own:null;
  return {all,next,nextBack,trying,gaveUp,mine,mineBack:trying?nextBack:mine?back(mine.n):null,goBack:all&&!all.back?back(top):null,nameOf:n=>n==null?"":n===page.n?page.name:at(n)?at(n).name:ownInside[n]||"no. "+n}; };
// the size of the database for him: whole MB, red from 300 (the free plan ends at 500 and then nobody can save)
const ownDb=bytes=>({mb:Math.floor((+bytes||0)/1048576),red:+bytes>=300*1048576});
// how old the last copy is: red after two days, and when there is none
const ownLate=(c,now)=>!c||!c.at||Date.parse(now)-Date.parse(c.at)>2*864e5;
/* what people reported, the newest first. Trouble with saving stands with the person, as a number.
   What the program wrote itself has no text of a person: own = [sentence, name of the version] */
const ownReports=st=>{ const V={program:"The program on this device is too old for version {0}.",wrong:"Version {0} could not be used on this device."}, t=s=>Date.parse(s)||0;
  return (st.reports||[]).filter(r=>r.kind!=="save").sort((a,b)=>t(b.at)-t(a.at)).map(r=>{ const i=r.info||{}; return {id:r.id,who:st.accounts.find(a=>a.id===r.person)||null,at:r.at,n:+r.n||1,text:r.text||"",version:i.version||i.ver||"",device:i.device||"",own:r.kind==="page"?[V[String(i.code||"").split(" ")[0]]||"A new version did not start: {0}",i.what||i.code||""]:null}; }); };
const ownTry=(now,all)=>now>all?now:null;
const ownWhen=(d,now)=>{ d=new Date(d); now=new Date(now); if(d.toDateString()===now.toDateString()) return "time"; const x=now-d; return x>0&&x<6.5*864e5?"weekday":"date"; };
if(typeof module!=="undefined"&&module.exports) module.exports={ownCode,ownPhone,ownPhoneTx,ownBundle,ownPeople,ownNote,ownVersions,ownTry,ownWhen,ownSame,ownSeen,ownTrouble,ownMaybe,ownRefused,ownOver,ownNoteOf,ownDb,ownLate,ownReports};

if(typeof WEB_GATE!=="undefined"){ const G=WEB_GATE,PUBS="%%BOQ_PUBS%%"; let W=null, half=null;   // W = the open page, half = an authenticator that was begun on this page and not finished
  const isOwner=()=>{ const r=G.now.state; return !!(r&&r.owner&&r.person==="open"); };
  const css=document.createElement("style"); css.id="ownCss"; css.textContent=
    ".own-top{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}.own-top .seg{margin:0;max-width:100%;flex-wrap:wrap}.own-top .muted{margin-inline-start:auto}"+
    ".own-body{display:flex;flex-direction:column;gap:10px;min-height:180px}.own-body p{margin:0;line-height:1.55}.own-body h4{margin:0;font-size:15px}"+
    ".own-p{border:1px solid var(--line);border-radius:var(--r);padding:12px 14px;display:flex;flex-direction:column;gap:8px;min-width:0}.own-p.wait{border-color:var(--warn)}.own-p .fld{flex:0 0 auto}"+
    ".own-h{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;min-width:0}.own-h b{font-size:15px;overflow-wrap:anywhere}.own-facts{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center;font-size:13px}"+
    ".own-ltr{direction:ltr;unicode-bidi:isolate;overflow-wrap:anywhere}[dir=rtl] .own-ltr{text-align:right}.own-dev{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;font-size:13px;line-height:1.5}"+
    ".own-key{font-family:var(--f-mono);font-size:clamp(21px,6.6vw,32px);font-weight:700;letter-spacing:.04em;text-align:center;direction:ltr;user-select:all;border:1px dashed var(--line);border-radius:8px;padding:12px 6px;background:var(--surface-2);white-space:nowrap}.own-key.long{font-size:15px;white-space:normal;overflow-wrap:anywhere;font-weight:600}.own-key.off{opacity:.5}"+
    ".own-qr{align-self:center;line-height:0}.own-qr svg{border-radius:8px;border:1px solid var(--line);max-width:100%;height:auto}.own-six{font-family:var(--f-mono);font-size:22px!important;letter-spacing:.2em;text-align:center;direction:ltr}.own-steps{margin:0;padding-inline-start:20px;line-height:1.6;display:flex;flex-direction:column;gap:10px}.own-steps>li>*{margin-top:8px}"+
    ".own-form{display:flex;flex-direction:column;gap:12px}.own-form .fld{flex:0 0 auto}.own-form p,.own-form .su-err{margin:0}"+
    ".own-red{border-color:var(--danger)}.own-bad{color:var(--danger);font-weight:600}.own-shut{justify-content:space-between}.own-said{overflow-wrap:anywhere;font-size:15px}.own-p textarea{width:100%;resize:vertical;min-height:76px}#ownSee .wg-say{border:1px solid var(--line);border-radius:8px}#ownSee .wg-say .icon-btn{flex:none}.own-line{display:block;width:100%;min-height:44px;margin:0 0 16px;padding:10px 14px;text-align:start;background:var(--warn-bg);color:var(--warn);border:1px solid var(--warn);border-radius:var(--r);font-weight:600;cursor:pointer}"+
    "@media (max-width:640px),(pointer:coarse){.own-w .btn,.own-w .seg button,.own-w input:not([type=file]){min-height:44px}.own-w .icon-btn{min-width:44px;min-height:44px}.own-w .seg{display:flex;width:100%}.own-w .seg button{flex:1 1 30%;padding:7px 6px}}";
  document.head.appendChild(css);

  // ---------- small helpers ----------
  const STOP=new Error("stop"), late=(p,ms)=>Promise.race([p,new Promise((y,n)=>setTimeout(()=>n(new Error("timeout")),ms))]);
  const ltr=(s,c)=>"<bdi class='notr own-ltr"+(c?" "+c:"")+"' dir='ltr'>"+h(s)+"</bdi>", nam=s=>"<bdi class='notr'>"+h(s)+"</bdi>";
  // a sentence with things in it that are never translated: names, addresses, numbers of versions. v = ready pieces of the page
  const fill=(t,...v)=>h(T(t)).replace(/\{(\d)\}/g,(m,i)=>v[i]==null?"":v[i]), p=(t,...v)=>"<p>"+fill(t,...v)+"</p>";
  const time=d=>dFmt(d,{hour:"2-digit",minute:"2-digit"}), when=(d,now)=>{ const k=ownWhen(d,now); return k==="time"?T("Today")+" "+time(d):fmtDate(Date.parse(d)); };
  const since=(d,now)=>{ const k=ownWhen(d,now); return k==="time"?time(d):k==="weekday"&&LANG!=="ckb"?dFmt(d,{weekday:"long"}):fmtDate(Date.parse(d)); };
  const btn=(o,t,c,x)=>"<button type='button' class='btn "+(c||"")+"' data-o='"+o+"'"+(x||"")+">"+h(T(t))+"</button>";
  const waA=(url,t,c)=>url?"<a class='btn wa "+(c||"")+"' href='"+h(url)+"' target='_blank' rel='noopener noreferrer'>"+ICO.wa+"<span>"+h(T(t||"WhatsApp"))+"</span></a>":"";
  // why something did not go, for him who owns the server: also what he does about it. The server's own words are for the console
  const WHY={rest:"The server is resting. Nothing is lost. Open the Supabase page, choose the project and press “Restore”. After a few minutes everything works again.",limit:"The server has reached the limit of its free plan. Nothing is lost. Open the Supabase page and look what is used up there.",full:"The database of the server is full and takes nothing more. Nothing is lost. Open the Supabase page and look there, or ask for help.",down:"The server does not work properly at the moment. Nothing is lost. Try again in a few minutes."};
  const words=e=>{ if(/setItem|QuotaExceeded/i.test((e&&e.name||"")+" "+(e&&e.message||""))) return T("The storage of this device is full. Make room on it, then try again."); const k=ownTrouble(e); if(e&&e!==STOP) console.warn("owner's page",e.status||"",e.message||e); return T(WHY[k]||ownRefused(e)||G.errText(e)[0]); };
  const sayIt=t=>Object.assign(new Error("said"),{say:t});
  // a window of this page. q.go = what the button does (true = close it), q.gone = it was closed, by whatever way
  const win=(title,body,q)=>{ const m=modalShell(T(title),"<form class='own-form' id='"+q.id+"' novalidate>"+body+"<p class='su-err' role='alert'></p></form>",{ok:T(q.ok),cancel:q.cancel===false?false:T(q.cancel||"Cancel"),danger:q.danger}), ok=m.box.querySelector("[data-ok]");
    let shut=false; const close=v=>{ if(shut) return; shut=true; m.close(); if(q.gone) q.gone(v); }; m.box.classList.add("own-w"); m.ov.__stay=!!q.stay; m.$=s=>m.box.querySelector(s); m.shut=close; m.err=t=>{ m.$(".su-err").textContent=t||""; };
    // the window comes back to the front: was the sign-in ended meanwhile (the lock was set up on another device), he is asked for the password now and not after his digits
    if(q.look){ const see=async()=>{ if(!m.ov.isConnected){ window.removeEventListener("focus",see); return; } try{ const r=await late(G.sb.auth.getUser(),30000); if(r.error&&ownOver(r.error)&&!ok.disabled) close(true); }catch(e){} }; window.addEventListener("focus",see); }
    m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=()=>close()); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape"&&!q.stay) close(); }); ok.setAttribute("form",q.id);
    m.$("form").addEventListener("submit",async e=>{ e.preventDefault(); if(ok.disabled) return; ok.disabled=true; m.err(""); try{ const v=q.go?await q.go(m):true; if(v) return close(v); }catch(x){ m.err(words(x)); } ok.disabled=false; }); return m; };
  // asks once before a step that touches others: what will happen, in plain words
  const ask=(title,msg,ok,danger)=>openModal({title:T(title),message:msg,ok:T(ok),cancel:T("Cancel"),danger:!!danger,after:b=>b.classList.add("own-w")}).then(r=>r!==null);

  // ---------- the second lock ----------
  // the question had no answer: is it the line or the server?
  const noAnswer=async()=>{ try{ const r=await late(G.sb.rpc("app_now"),12000); if(r.error) return Object.assign(new Error(r.error.message||"no answer"),{status:r.status||0,code:r.error.code}); }catch(e){ return e; } return new Error("offline"); };
  // -> true: this sign-in has the code. false: he closed the window, or this is not the owner's account any more
  const unlock=async ()=>{ let signed=false;
    for(let i=0;i<8;i++){ G.now.doubt(); const w=await G.now.ask(12000), r=G.now.state; if(!w||!r) throw await noAnswer();
      if(w==="signin"){ if(signed||!await signIn()) return false; signed=true; continue; }
      if(!r.owner||r.person!=="open") return false; if(r.factor) hold(null); if(r.unlocked) return true;   // finished, perhaps by a try whose answer was lost: the key stays nowhere
      if(!await (r.factor?codeBox():setupBox())) return false; }
    return false; };
  G.unlock=unlock;   // a new password for this account needs the digits too (web_late.js)
  // his sign-in is over: the window of the app asks for the password (web_late.js), the page stays open behind it
  const signIn=async ()=>{ errToast(Object.assign(new Error("JWT expired"),{status:401})); await new Promise(r=>setTimeout(r,50)); if(!document.getElementById("wgAgainForm")) return false;
    while(document.getElementById("wgAgainForm")) await new Promise(r=>setTimeout(r,150)); return G.who()===uid; };
  const six=()=>"<label class='fld'><span>"+h(T("Six digits"))+"</span><input class='own-six notr' name='six' inputmode='numeric' autocomplete='one-time-code' maxlength='20' dir='ltr'></label>";
  const NEWEST="If B.A.B.Y BOQ stands there more than once, only the newest one is right. Delete the older ones.";
  // sends the six digits. true = right, "gone" = this authenticator is not known any more, false = said in the window
  const check=async (m,x)=>{ const el=m.$("[name=six]"), c=ownCode(el.value), no=(...t)=>{ m.err(t.map(T).join(" ")); el.focus(); el.select(); return false; }; if(!c) return no("Please type the six digits.");
    const r=await late(G.sb.auth.mfa.challengeAndVerify({factorId:x.id,code:c}),30000); if(!r.error) return true; const e=r.error, t=(e.code||"")+" "+e.message;
    if(/mfa_verification_failed|invalid totp/i.test(t)) return no("These six digits are not right. Wait until new ones appear and type those. The clock of your phone must be right.",...(x.twice?[NEWEST]:[])); if(/factor_not_found/i.test(t)) return "gone"; if(ownOver(e)) return true; throw e; };   // over: unlock() sees it and asks for the password
  const others=()=>"<p class='hint'>"+h(T("Devices on which you have not typed these digits ask you to sign in again."))+"</p>";
  const codeBox=async ()=>{ const f=await late(G.sb.auth.mfa.listFactors(),30000); if(f.error){ if(ownOver(f.error)) return true; throw f.error; } const x=(f.data.totp||[])[0]; if(!x) return true;
    return new Promise(done=>{ const m=win("Your code","<p>"+h(T("Open the authenticator on your phone and type the six digits for B.A.B.Y BOQ. This is asked once for each sign-in."))+"</p>"+six()+others(),{id:"ownCode",ok:"Continue",look:true,gone:v=>done(!!v),go:async m=>!!await check(m,x)}); m.$("[name=six]").focus(); }); };
  // no authenticator yet. What was begun on this device and not finished is used again, also after a restart: on the phone itself he leaves the app to enter the key. What another device left is removed, so it can never lock him out
  const HALF="babyOwnSet_", hold=x=>{ half=x; try{ if(x) localStorage.setItem(HALF+uid,JSON.stringify(x)); else localStorage.removeItem(HALF+uid); }catch(e){} return x; };
  const begin=async ()=>{ if(!half) try{ half=JSON.parse(localStorage.getItem(HALF+uid)||"null"); }catch(e){} const f=await late(G.sb.auth.mfa.listFactors(),30000); if(f.error) throw f.error; const open=f.data.all.filter(x=>x.status!=="verified"); if(half&&open.some(x=>x.id===half.id)) return half;
    for(const x of open){ const r=await late(G.sb.auth.mfa.unenroll({factorId:x.id}),30000); if(r.error&&+r.error.status!==404) throw r.error; }
    const r=await late(G.sb.auth.mfa.enroll({factorType:"totp",issuer:"B.A.B.Y BOQ",friendlyName:"B.A.B.Y BOQ "+Date.now().toString(36)}),30000); if(r.error) throw r.error; return hold({id:r.data.id,uri:r.data.totp.uri,key:r.data.totp.secret,twice:open.length>0}); };
  const setupBox=()=>{ return new Promise(done=>{ let x=null;
      const show=async(m,note)=>{ const b=m.$("#ownSet"), ok=m.$("[data-ok]"); ok.disabled=true; b.innerHTML="<div class='loading'><div class='spinner'></div></div>";
        try{ x=await begin(); }catch(e){ if(ownOver(e)) return m.shut(true); b.innerHTML="<p>"+h(words(e))+"</p>"+btn("again","Try again","ghost"); b.querySelector("[data-o=again]").onclick=()=>show(m); return; }
        b.innerHTML=(note?"<p class='wg-note'>"+h(T(note))+"</p>":"")+"<ol class='own-steps'><li>"+h(T("Install an authenticator on your phone, for example Google Authenticator."))+"</li><li>"+h(T("Open it, press + and scan this picture."))+"<div class='own-qr'>"+qrSvg(x.uri,210)+"</div>"+
          "<div>"+h(T("Are you on the phone itself? Then copy this key and enter it there by hand."))+"</div><div class='own-key long notr'>"+h(x.key.replace(/(.{4})(?=.)/g,"$1 "))+"</div>"+btn("key","Copy the key","ghost small")+"</li><li>"+h(T("Type the six digits that it shows now."))+six()+"</li></ol>"+
          (x.twice?"<p class='hint'>"+h(T(NEWEST))+"</p>":"")+"<p class='hint'>"+h(T("Keep this phone safe. Without its digits nobody can open this page, not even you."))+"</p>"+others();
        b.querySelector("[data-o=key]").onclick=()=>copyText(x.key); ok.disabled=false; if(!byFinger()) m.$("[name=six]").focus(); };
      const m=win("Lock for your page","<p>"+h(T("This page decides about everybody's accounts. So it gets a second lock: six digits from your phone, new every half minute."))+"</p><div id='ownSet'></div>",{id:"ownSetup",ok:"Continue",look:true,gone:v=>done(!!v),
        go:async m=>{ if(!x) return false; const r=await check(m,x); if(r==="gone"){ hold(null); await show(m,"The set-up was begun again on another device. Here is a new picture."); return false; } if(r) hold(null); return r; }});
      show(m); }); };

  // ---------- talking to the server ----------
  // a refusal in the middle (the sign-in ended, the code is needed again): he gives it, then the same step goes on
  const guarded=async (f,again)=>{ try{ return await f(); }catch(e){ const s=+e.status; if(again||s!==401&&s!==403) throw e; if(s===401) await G.renew(); if(!await unlock()) throw STOP; return guarded(f,true); } };
  const call=(f,a,ms)=>guarded(async()=>{ const r=await late(G.sb.rpc(f,a),ms||30000); if(r.error) throw Object.assign(new Error(r.error.message||"no answer"),{status:r.status||0,code:r.error.code}); return r.data; });
  // a step that changes something. No answer came: perhaps it was done all the same. Then the list is read again by itself and he is told; fails that too, nothing old stays in sight (w.old). Refused: the list was old, it is read again and shows why
  const UNSURE="Not sure whether this was done. Press “Refresh”.";
  const change=async (f,a,said)=>{ const w=W; try{ return await call(f,a); }catch(e){ if(e===STOP||W!==w) throw e; const maybe=ownMaybe(e); if(!maybe&&!ownRefused(e)) throw e; try{ await read(); }catch(x){ if(maybe) w.old=said||UNSURE; throw maybe?e:x===STOP?x:e; } throw maybe?sayIt(said||"No answer came. The list was read again. Look whether this was done."):e; } };
  const oldCard=t=>"<div class='empty-card'><p>"+h(T(t))+"</p>"+btn("read","Refresh")+"</div>";
  const folder=()=>G.sb.storage.from("app"), fErr=e=>{ const t=e.message||"", s=+e.statusCode||+e.status||0; return Object.assign(new Error(t),{status:/row-level|jwt/i.test(t)?403:s}); };
  // a file that is there already comes from a try that broke off: it is compared, and only a wrong one is replaced
  const put=x=>guarded(async()=>{ const n=x.note.file, up=()=>late(folder().upload(n,x.data,{contentType:"application/octet-stream"}),300000); let r=await up(); if(!r.error) return; const e=fErr(r.error); if(e.status!==409&&!/exists|duplicate/i.test(e.message)) throw e;
    const d=await late(folder().download(n),300000); if(d.error) throw fErr(d.error); const b=new Uint8Array(await d.data.arrayBuffer()); if(b.length===x.note.bytes&&await ownSha(b)===x.note.sha256) return;
    const o=await late(folder().remove([n]),30000); if(o.error) throw fErr(o.error); r=await up(); if(r.error) throw fErr(r.error); });

  // ---------- the page ----------
  // three stand in one row on a phone, the next ones under them
  const TABS=[["people","People"],["word","Word"],["version","Version"],["copy","Copies"],["problems","Problems"],["settings","Settings"]];
  const say=t=>{ const e=W&&W.m.box.querySelector("#ownErr"); if(e){ e.textContent=t||""; if(t) e.scrollIntoView({block:"nearest"}); } };
  const lock=on=>{ if(W) W.m.box.querySelectorAll(".modal-b button,.modal-b input,.modal-b textarea,.modal-b a").forEach(b=>{ b.disabled=b.inert=on; }); };   // the WhatsApp links too: while a new word is made, the old one is not sent any more
  // old = the lists are not to be trusted: the sentence that stands in their place. typed, msg = the number and the message that he typed and has not saved
  const ownerPage=()=>{ if(W&&W.m.ov.isConnected||!isOwner()) return; const w=W={tab:"people",st:null,at:0,old:"",typed:null,msg:null,busy:false,bundle:null};
    w.m=modalShell(T("Owner's page"),"<div class='own-top'><div class='seg'>"+TABS.map(x=>"<button type='button' data-tab='"+x[0]+"'>"+h(T(x[1]))+"</button>").join("")+"</div><span class='muted small' id='ownAt'></span>"+btn("read","Refresh","ghost small")+"</div><p class='su-err' id='ownErr' role='alert'></p><div class='own-body' id='ownBody'><div class='loading'><div class='spinner'></div></div></div>",{wide:true,ok:T("Close"),cancel:false});
    w.m.box.classList.add("own-w"); w.m.box.id="ownPage"; const close=()=>{ w.m.close(); if(W===w) W=null; }; w.close=close; w.m.box.querySelectorAll("[data-x],[data-ok]").forEach(b=>b.onclick=close); w.m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") close(); });
    w.m.box.addEventListener("click",e=>{ const t=e.target.closest("[data-tab]"), o=e.target.closest("[data-o]"); if(t&&!w.busy){ w.tab=t.dataset.tab; say(""); paint(); if(!t.isConnected){ w.m.box.querySelector(".modal-b").scrollTop=0; w.m.box.querySelector(".own-top .on").focus(); } } if(o&&o.dataset.o==="file"&&!w.busy) return w.m.box.querySelector("#ownFile").click(); if(o&&DO[o.dataset.o]) run(()=>DO[o.dataset.o](o)); });
    w.m.box.querySelector(".seg button").focus(); run(read); };
  // one step at a time. What goes wrong is said at the top; what is on the screen stays
  const run=async (f)=>{ const w=W; if(!w||w.busy) return; w.busy=true; say(""); lock(true); let bad=null; try{ await f(); }catch(e){ bad=e; }
    w.busy=false; if(W!==w) return; if(bad===STOP&&!w.st) return w.close(); lock(false); paint(); if(!w.m.box.contains(document.activeElement)&&!w.m.ov.nextElementSibling) (w.m.box.querySelector(".seg .on")||w.m.box.querySelector(".seg button")).focus({preventScroll:true}); if(bad&&bad!==STOP){ if(!w.st) none(bad); else say(bad.say?T(bad.say):words(bad)); } };
  const none=e=>{ const off=ownTrouble(e)==="line"; W.m.box.querySelector("#ownBody").innerHTML="<div class='empty-card'><h3>"+h(T(off?"No connection":"This could not be read"))+"</h3><p>"+h(off?T("This page needs the internet. Try again when the signal returns."):words(e))+"</p>"+btn("read","Try again")+"</div>"; };
  const read=async()=>{ const w=W; if(!w) return; if(!w.st&&!await unlock()) throw STOP; const st=await call("admin_state"); if(W!==w) return; w.st=st; w.at=Date.now(); w.old=""; G.now.state.note=ownNoteOf(st); tell(); };
  // after a step the lists are read once more; when only this reading fails, the step itself is done and that is said
  const again=async()=>{ const w=W; try{ await read(); }catch(e){ w.old="This is done, but the list could not be read again. Press Refresh."; throw e; } };
  const said=()=>String(W.st.config.message||"").trim(), saved=()=>{ const n=W.st.config.phone||""; return n==="-"?"":n; };   // "-" = he took the number away
  const paint=()=>{ const w=W; if(!w||!w.st) return; const B=w.m.box, b=B.querySelector("#ownBody"), at=B.querySelector(".modal-b"), top=at.scrollTop;
    B.querySelectorAll(".own-top [data-tab]").forEach(x=>{ const on=x.dataset.tab===w.tab; x.classList.toggle("on",on); x.setAttribute("aria-pressed",on); });
    B.querySelector("#ownAt").innerHTML=fill("Read at {0}",nam(time(w.at))); b.innerHTML=w.old?oldCard(w.old):(w.st.config.maintenance&&w.tab!=="settings"?"<div class='wg-note own-h own-shut'><span>"+h(T("The app is closed for everybody else."))+"</span>"+btn("reopen","Open the app again","ghost small")+"</div>":"")+VIEW[w.tab](w.st); at.scrollTop=top; if(w.old) return;
    const n=b.querySelector("#ownPhone"), num=x=>ownPhone(x)||x.trim(); if(w.typed!==null&&num(w.typed)===num(saved())) w.typed=null; if(n){ if(w.typed!==null) n.value=w.typed; n.oninput=()=>{ w.typed=n.value; }; }
    if(n) n.onkeydown=e=>{ if(e.key==="Enter"&&!e.isComposing){ e.preventDefault(); b.querySelector("[data-o=phone]").click(); } };
    const g=b.querySelector("#ownMsg"); if(g){ if(w.msg!==null&&w.msg.trim()===said()) w.msg=null; if(w.msg!==null) g.value=w.msg; const see=()=>{ const t=g.value.trim(); b.querySelector("#ownSee").innerHTML=t?p("This is how it looks for everybody:")+"<div class='wg-say'><span class='notr' dir='auto'>"+h(t)+"</span><span class='icon-btn' aria-hidden='true'>×</span></div>":p("Nobody sees a message."); }; g.oninput=()=>{ w.msg=g.value; see(); }; see(); }
    if(w.tab==="copy"&&G.vault&&G.vault.here()){ G.vault.paint(); if(!G.vault.note().folder) G.vault.look(); }
    const f=b.querySelector("#ownFile"); if(f) f.onchange=()=>{ const x=f.files[0]; if(x) run(()=>add(x).finally(()=>{ f.value=""; })); }; };

  // ---------- people ----------
  const who=a=>ownSeen(a)?nam(a.name):ltr(a.email||""), chip=(c,t)=>"<span class='chip "+c+"'>"+h(T(t))+"</span>", nl=t=>h(t).replace(/\n/g,"<br>");
  const KIND={windows:"<bdi class='notr'>Windows</bdi>",android:"<bdi class='notr'>Android</bdi>"};   // names of systems, never translated: "Windows" is also a word of the bill
  const people=(st)=>{ const now=st.now, wait=st.accounts.filter(a=>!a.approved&&!a.blocked).length, V=ownVersions(st,G.page);
    const device=d=>"<li>"+[KIND[d.kind]||h(T("Device")),d.page?fill("version {0}",ltr(V.nameOf(d.page))):"",d.program?fill("program {0}",ltr(d.program)):"",d.unsent>0?"<b>"+(d.since?fill("{0} not sent since {1}",d.unsent,h(since(d.since,now))):fill("{0} not sent",d.unsent))+"</b>":""].filter(Boolean).join(" · ")+"</li>";
    return p(wait===1?"1 person waits.":wait?"{0} people wait.":"Nobody waits.",wait)+ownPeople(st.accounts).map(a=>{ const w=!a.approved&&!a.blocked, n=ownPhone(a.phone), x=" data-id='"+h(a.id)+"'", R=st.reports.filter(r=>r.person===a.id&&r.kind!=="save").length;
      return "<section class='own-p"+(w?" wait":"")+"' data-acc='"+h(a.id)+"'><div class='own-h'><b>"+who(a)+"</b>"+(a.owner?chip("","Owner"):a.blocked?chip("bad","Blocked"):w?chip("warn","Waiting"):chip("ok","Approved"))+(a.by_word?"<span class='muted small'>"+h(T("came in with the word"))+"</span>":"")+"</div>"+
        "<div class='own-facts'>"+ltr(a.email||"")+(a.phone?ltr(n?ownPhoneTx(n):a.phone):"")+(n&&!a.owner?waA(G.wa("",n),"","ghost small"):"")+"</div>"+
        "<div class='own-facts muted'><span>"+(a.seen?fill("Last seen: {0}",h(when(a.seen,now))):h(T("Was not here yet")))+"</span><span>"+fill("Projects: {0}",(+a.running||0)+(+a.finished||0))+"</span>"+(+a.save_problems?"<span>"+fill("Problems with saving in the last 7 days: {0}",+a.save_problems)+"</span>":"")+"</div>"+
        (a.must_choose?"<p class='hint'>"+h(T("This person has not chosen a password of his own yet."))+"</p>":"")+(a.devices.length?"<ul class='own-dev'>"+a.devices.filter((d,i)=>i<4||d.unsent>0).map(device).join("")+"</ul>":"")+
        (R?"<div class='btn-row'><button type='button' class='btn ghost small own-sign' data-tab='problems'>"+fill(R===1?"1 problem.":"{0} problems.",R)+"</button></div>":"")+
        (a.owner?"":"<div class='btn-row'>"+(w?btn("approve","Approve","small",x):"")+(a.blocked?btn("unblock","Unblock","small",x):btn("pass","New password","ghost small",x)+btn("block","Block","ghost small",x))+(w||a.blocked?btn("remove","Remove","ghost small danger",x):"")+"</div>")+"</section>"; }).join(""); };
  const account=async(a,k,t)=>{ await change("admin_account",{p_target:a.id,p_do:k}); toast(T(t)); await again(); };
  const passBox=(a,pw)=>{ const mail=a.email||"", n=ownPhone(a.phone), text=[T("Your new password for B.A.B.Y BOQ:"),pw,T("Your e-mail for signing in:"),mail,T("After you sign in, you choose a password of your own.")].join("\n");
    return new Promise(done=>{ const m=win("New password",p("The new password of {0}. You see it only now, so send it before you close this window.",who(a))+"<div class='own-key notr' id='ownPass'>"+h(pw)+"</div><div class='fld'><span>"+h(T("E-mail"))+"</span>"+ltr(mail)+"</div>"+(n?"<div class='fld'><span>"+h(T("Phone"))+"</span>"+ltr(ownPhoneTx(n))+"</div>":"")+
      waA(n?G.wa(text,n):"","Send on WhatsApp")+"<button type='button' class='btn ghost' data-copy>"+h(T("Copy the message"))+"</button>"+(mail?"":p("This account has no e-mail.")),{id:"ownNew",ok:"Close",cancel:false,stay:true,gone:done}); m.$("[data-copy]").onclick=()=>copyText(text); }); };

  // ---------- word ----------
  const wordText=w=>[T("B.A.B.Y BOQ, the test version for engineers"),"","1. "+T("Install the file that I send you. For the PC it is the one for Windows, for the phone the one for Android."),"2. "+T("Open the app and press “Create an account”."),"3. "+T("Where it asks for the invitation word, enter this word:"),w,"",T("Never uninstall the app. A new file goes over the old one, and your work stays. If something is wrong, write to me.")].join("\n");
  const word=(st)=>{ const w=st.word, left=Math.max(0,w.places-w.used);
    return "<section class='own-p'><h4>"+h(T("Invitation word"))+"</h4>"+(w.is_on?(left?p("Whoever creates an account and enters this word gets in at once, without your approval."):"")+"<div class='own-key notr' id='ownWord'>"+h(w.word)+"</div>"+p(left?"{0} of {1} places are left.":"All {1} places are taken. New people wait for your approval.",left,w.places)+
        "<div class='btn-row'>"+waA("https://wa.me/?text="+encodeURIComponent(wordText(w.word)),"Send on WhatsApp","small")+btn("wcopy","Copy the message","ghost small")+btn("wnew","New word","ghost small")+btn("woff","Switch off","ghost small")+"</div>"
      :p("Nobody gets in with a word now. New people wait for your approval.")+(w.word?"<div class='own-key notr off' id='ownWord'>"+h(w.word)+"</div>":"")+"<div class='btn-row'>"+btn("won","Switch on","small")+"</div>")+"</section>"; };

  // ---------- version ----------
  const version=(st)=>{ const V=ownVersions(st,G.page), v=s=>ltr(s), x=V.next, B=W.bundle, half=!!x&&!!B&&B.items.some(i=>i.note.n===x.n), inside=V.nameOf(Math.max(...Object.keys(ownInside)));
    return "<section class='own-p'>"+p("You have {0}. Everybody has {1}.",v(G.page.name),v(V.all?V.all.name:inside))+(V.goBack?"<div class='btn-row'>"+btn("back","Go back for everybody","ghost small danger")+"</div>":"")+"</section>"+
      (V.mine?"<section class='own-p'>"+p("You are trying {0}. Nobody else has it.",v(V.mine.name))+(V.mineBack?"<div class='btn-row'>"+btn("mineback","Go back","ghost small")+"</div>":"")+"</section>":"")+
      (B?"<section class='own-p wait'>"+p("The version {0} is not added completely yet. Nothing is lost: press “Go on”.",v(B.items[0].note.name))+"<div class='btn-row'>"+btn("goon","Go on","small")+btn("drop","Leave it","ghost small")+"</div></section>":"")+
      (x&&!half?"<section class='own-p'><h4>"+fill("Version {0}",v(x.name))+"</h4>"+(V.gaveUp?p("You went back from this version, so it is not given to anybody. Add the next version when it is ready.")
        :p(V.trying?(G.page.n===x.n?"You have it, nobody else. When everything works, give it to everybody.":"It is set for you alone. Your devices fetch it by themselves and show it with the next restart of the app."):"It is added, and nobody has it yet. Try it yourself first.")+(V.nextBack?"":p("There is no way back from this version yet. Was it not added completely? Then choose its file once more."))+"<div class='btn-row'>"+(V.trying?"":btn("mine","For me","small"))+btn("all","For everybody",V.trying?"small":"ghost small")+(V.mineBack&&V.trying?btn("mineback","Go back","ghost small"):"")+"</div>")+"</section>":"")+
      (B?"":"<section class='own-p'><h4>"+h(T("Add version"))+"</h4>"+p("Choose the file of the new version that you were sent. It is checked first, and nobody gets it before you say so.")+"<div class='btn-row'>"+btn("file","Choose the file","small")+"</div><input type='file' id='ownFile' hidden></section>")+"<p class='muted' id='ownStep' role='status'></p>"; };
  const step=t=>{ const e=W&&W.m.box.querySelector("#ownStep"); if(e) e.textContent=t; };
  const add=async (file)=>{ const w=W; step(T("The file is being checked…")); if(file.size>4*8388608) throw sayIt("This file is too large (more than 8 MB)."); let t; try{ t=await file.text(); }catch(e){ throw sayIt("This file could not be read. Choose it once more."); }
    const L=w.st.releases, B=await ownBundle(t,{top:Math.max(...Object.keys(ownInside),...L.map(r=>r.n)),releases:L,keys:PUBS.split(",").filter(Boolean)}); if(W!==w) throw STOP; if(B.bad) throw sayIt(B.bad); w.bundle=B; await send(); };
  // one after the other, each file first and then its note. A line that drops leaves the rest standing for "Go on"; a no for good ends it, unless another device was quicker with the same version
  const send=async ()=>{ const w=W, B=w.bundle, name=B.items[0].note.name; for(const [i,x] of B.items.entries()){ if(x.there) continue; step(T("Sending {0} of {1}…").replace("{0}",i+1).replace("{1}",B.items.length));
      try{ await put(x); if(W!==w) throw STOP; await call("admin_release",{p:{m:x.m,s:x.s}}); }catch(e){ if(e===STOP||W!==w||ownTrouble(e)||!ownRefused(e)&&+e.status!==413) throw e; await read(); if(W!==w) throw STOP; if(!w.st.releases.some(r=>r.m===x.m)){ w.bundle=null; console.warn("owner's page",e.message); throw sayIt("The server does not take this version. Ask for a newer file and add that one."); } }
      if(W!==w) throw STOP; x.there=true; if(!w.st.releases.some(r=>r.m===x.m)) w.st.releases.unshift({n:x.note.n,name:x.note.name,m:x.m,s:x.s,back:x.note.back===true}); }   // the list knows it at once, also when the rest does not arrive
    w.bundle=null; toast(T("Version {0} is added.").replace("{0}",()=>name)); await again(); };
  const give=async(c,t)=>{ try{ await change("admin_config",{p:c}); }finally{ G.now.doubt(); G.now.ask(12000); } if(t) toast(T(t)); await again(); };   // his own programs hear of it with the next answer of the server
  // before a question about versions the list is read, and once more after his Yes: another device may have gone on meanwhile, also while the question stood open. Then he looks first, and nothing is asked or done
  const fresh=async()=>{ const k=()=>{ const V=ownVersions(W.st,G.page); return JSON.stringify([V.all,V.next,V.nextBack,V.mine,V.mineBack,V.goBack].map(r=>r&&r.n).concat(V.trying,V.gaveUp)); }, was=k(); await read(); if(!W) throw STOP; if(k()!==was) throw sayIt("This was changed on another device meanwhile. Look at the list, it is new."); return ownVersions(W.st,G.page); };

  // ---------- copies (made and opened in web_vault.js) ----------
  const stamp=(d,now)=>{ const t=Date.parse(d); return siteDay(t)===siteDay(Date.parse(now))?T("today {0}").replace("{0}",()=>time(t)):devWhen(t); };
  const copy=(st)=>{ const c=st.copy, i=c&&c.info||{}, here=!!G.vault&&G.vault.here(), late=ownLate(c,st.now);
    return "<section class='own-p"+(late?" own-red":"")+"'><div class='own-h'><h4>"+h(T("Copy of all accounts"))+"</h4>"+(late?chip("bad",c?"older than 2 days":"missing"):"")+"</div><p id='ownLast'"+(late?" class='own-bad'":"")+">"+(c?fill("Last copy: {0}, {1} accounts, {2} records",h(stamp(c.at,st.now)),nf(i.accounts,0,0),nf(i.records,0,0)):h(T("There is no copy yet.")))+"</p>"+
      p(here?"Once a day this program writes a copy of all accounts into a folder on this PC. It is locked: only your key file opens it.":"The copies are made by the program on your Windows PC, once a day, after you have typed your six digits there.")+(here?"<div class='own-facts' id='ownVault'></div><div class='btn-row'>"+btn("copynow","Copy now","small")+"</div>":"")+"</section>"+
      "<section class='own-p'><h4>"+h(T("Bring back"))+"</h4>"+p("Brings a project, or a whole account, back from a copy. You need the file with the copy and your key file.")+"<div class='btn-row'>"+btn("bring","Bring back","ghost small")+"</div></section>"; };

  // ---------- problems ----------
  const ownTx=r=>T(r.own[0]).replace("{0}",()=>r.own[1]);   // the same sentence for WhatsApp
  const problems=(st)=>{ const L=ownReports(st); if(!L.length) return "<div class='empty-card'><h3>"+h(T("Nobody has reported a problem"))+"</h3></div>";
    return L.map(r=>{ const a=r.who, n=a&&!a.owner?ownPhone(a.phone):"", text=[T("Your message about B.A.B.Y BOQ:"),r.own?ownTx(r):r.text.slice(0,500)].join("\n");
      return "<section class='own-p' data-rep='"+(+r.id)+"'><div class='own-h'><b>"+(a?who(a):"?")+"</b>"+(r.n>1?chip("",T("{0} times").replace("{0}",r.n)):"")+"</div><p"+(r.own?">"+fill(r.own[0],ltr(r.own[1])):" class='notr own-said' dir='auto'>"+nl(r.text))+"</p>"+
        "<div class='own-facts muted'><span>"+h(stamp(r.at,st.now))+"</span>"+(r.version?"<span>"+fill("version {0}",ltr(r.version))+"</span>":"")+(r.device?ltr(r.device):"")+"</div><div class='btn-row'>"+waA(n?G.wa(text,n):"","","ghost small")+btn("done","Done","ghost small"," data-id='"+(+r.id)+"'")+"</div></section>"; }).join(""); };

  // ---------- settings ----------
  const settings=(st)=>{ const num=ownPhone(saved()), D=ownDb(st.database_bytes), shut=!!st.config.maintenance;
    return "<section class='own-p'><h4>"+h(T("Message to everybody"))+"</h4><label class='fld'><span>"+h(T("Your message. Leave it empty if there is nothing to say."))+"</span><textarea id='ownMsg' class='notr' dir='auto' rows='3' maxlength='500'>"+h(said())+"</textarea></label><div id='ownSee' class='own-form'></div><div class='btn-row'>"+btn("msg","Save","small")+"</div></section>"+
      "<section class='own-p"+(shut?" wait":"")+"'><div class='own-h'><h4>"+h(T("Close for maintenance"))+"</h4>"+(shut?chip("warn","Closed now"):"")+"</div>"+p(shut?"Nobody except you can open or save anything now. What people type stays on their devices and is sent when you open the app again.":"For repairs. Everybody else then sees that the app is closed, together with your message. You can still work.")+"<div class='btn-row'>"+(shut?btn("reopen","Open the app again","small"):btn("shut","Close the app","ghost small danger"))+"</div></section>"+
      "<section class='own-p'><h4>"+h(T("Your WhatsApp number"))+"</h4>"+p("Everybody who needs help sees a WhatsApp button. It writes to this number.")+"<label class='fld'><span>"+h(T("WhatsApp number"))+"</span><input id='ownPhone' class='notr' type='tel' dir='ltr' inputmode='tel' maxlength='40' value='"+h(num?ownPhoneTx(num):saved())+"' placeholder='0750 123 4567'></label><div class='btn-row'>"+btn("phone","Save","small")+"</div></section>"+
      "<section class='own-p"+(D.red?" own-red":"")+"'><div class='own-h'><h4>"+h(T("Database"))+"</h4>"+(D.red?chip("bad","filling up"):"")+"</div><p id='ownSize'"+(D.red?" class='own-bad'":"")+">"+fill("Size of the database: {0} MB of {1} MB",nf(D.mb,0,0),500)+"</p>"+(D.red?p("From 500 MB on nobody can save anything any more. Do not wait: ask for help."):"")+"</section>"; };
  const VIEW={people,word,version,copy,problems,settings};

  // ---------- what the buttons do ----------
  const quote=t=>"<p class='wg-note notr' dir='auto'>"+h(t)+"</p>", one=id=>W.st.accounts.find(a=>a.id===id);
  const DO={ read,
    approve:async b=>{ const a=one(b.dataset.id); if(await ask("Approve this account?",p("{0} can then use the app at once.",who(a)),"Approve")) await account(a,"approve","Account approved"); },
    block:async b=>{ const a=one(b.dataset.id); if(await ask("Block this account?",p("{0} cannot open or save anything any more, on every device. The projects stay as they are, and you can unblock the account at any time.",who(a)),"Block",true)) await account(a,"block","Account blocked"); },
    unblock:async b=>{ const a=one(b.dataset.id); if(await ask("Unblock this account?",p(a.approved?"{0} can work again, with all projects as before.":"{0} then waits until you approve the account.",who(a)),"Unblock")) await account(a,"unblock","Account unblocked"); },
    remove:async b=>{ const a=one(b.dataset.id), name=ownSeen(a), by=name||a.email||"", r=await openModal({title:T("Remove this account?"),message:p("The account of {0} is removed for good, with all its projects. This cannot be undone.",who(a)),fields:[{name:"by",label:T(name?"Type the name to confirm":"Type the e-mail to confirm"),placeholder:by}],check:v=>ownSame(v.by,by)?"":{text:name?"This is not the same name.":"This is not the same e-mail.",field:"by"},ok:T("Remove"),cancel:T("Cancel"),danger:true,after:x=>{ x.classList.add("own-w"); const i=x.querySelector("[data-f]"); i.classList.add("notr"); i.dir=name?"auto":"ltr"; i.autocomplete="off"; }}); if(r) await account(a,"remove","Account removed"); },
    pass:async b=>{ const a=one(b.dataset.id); if(!await ask("Make a new password?",p("The old password of {0} does not work any more, and all sign-ins of this person end. Work that is not sent yet stays on the device.",who(a)),"New password")) return;
      const pw=await change("admin_password",{p_target:a.id},"No answer came. The old password may not work any more. Press “New password” once more."); await passBox(a,pw); await again(); },
    done:async b=>{ await change("admin_report_done",{p_id:+b.dataset.id}); await again(); },
    won:async()=>{ const w=W.st.word; if(await ask("Switch on the word?",w.used<w.places?p("Whoever enters the word then gets in without your approval, until all {0} places are taken.",w.places):p("All {1} places are taken. New people wait for your approval.","",w.places),"Switch on")){ await change("admin_word",{p_on:true}); await again(); } },
    woff:async()=>{ if(await ask("Switch off the word?",p("New people then wait until you approve them. Whoever is in already stays in."),"Switch off")){ await change("admin_word",{p_on:false}); await again(); } },
    wnew:async()=>{ if(await ask("Make a new word?",p("The old word does not work any more. Whoever has it and has not used it yet needs the new one."),"New word")){ await change("admin_word",{p_new:true}); await again(); } },
    wcopy:()=>copyText(wordText(W.st.word.word)),
    phone:async()=>{ const t=W.m.box.querySelector("#ownPhone").value, n=ownPhone(t), was=saved(), off=!t.trim()&&!!was; if(!n&&!off) throw sayIt("This is not a phone number. Example: 0750 123 4567"); if(n&&n===was){ W.typed=null; return toast(T("Saved")); }
      if(!await (off?ask("Take the number away?",p("Then nobody sees the WhatsApp button."),"Remove",true):ask("Change the WhatsApp number?",p("Whoever presses the WhatsApp button in the app then writes to {0}.",ltr(ownPhoneTx(n))),"Save"))) return; await change("admin_config",{p:{phone:n||"-"}}); if(W) W.typed=null; toast(T("Saved")); G.now.ask(12000); await again(); },
    // what everybody reads: it asks once, with the words as they are sent
    msg:async()=>{ const w=W, t=w.m.box.querySelector("#ownMsg").value.trim(); if(t===said()){ w.msg=null; return toast(T("Saved")); }
      if(!await (t?ask("Show this message?",p("Everybody sees this message at the top of the app until they close it.")+quote(t),"Show it"):ask("Take the message away?",p("Then nobody sees a message."),"Take it away"))) return; await change("admin_config",{p:{message:t}}); if(W) W.msg=null; toast(T("Saved")); G.now.ask(12000); await again(); },
    // closing asks twice: it stops the work of all the others. The second question shows what they will read
    shut:async()=>{ const t=said(); if(!await ask("Close the app for maintenance?",p("Nobody except you can open or save anything until you open the app again. What people type meanwhile stays on their devices."),"Close the app",true)) return;
      if(!await ask("Really close it now?",t?p("Everybody else reads this:")+quote(t):p("Everybody else reads only that the app is closed for a short time. You have written no message."),"Close the app",true)) return; await change("admin_config",{p:{maintenance:true}}); G.now.doubt(); G.now.ask(12000); toast(T("The app is closed for everybody else.")); await again(); },
    reopen:async()=>{ if(!await ask("Open the app again?",p("Everybody can work again. Your message stays until you take it away."),"Open the app again")) return; await change("admin_config",{p:{maintenance:false}}); G.now.doubt(); G.now.ask(12000); toast(T("The app is open again.")); await again(); },
    copynow:async()=>{ await G.vault.now(); toast(T("The copy is made and checked.")); await again(); },
    bring:()=>G.vault.bring(),
    goon:async()=>{ await read(); W.bundle.items.forEach(x=>{ x.there=x.there||W.st.releases.some(r=>r.m===x.m); }); await send(); },
    drop:()=>{ W.bundle=null; },
    mine:async()=>{ const x=(await fresh()).next; await give({page_try:x.n}); },
    all:async()=>{ const V=await fresh(), x=V.next; if(await ask("Give it to everybody?",(G.page.n===x.n?"":"<p class='strong'>"+h(T("You have not tried this version yourself yet."))+"</p>")+p("Everybody gets version {0} with the next restart of the app. Their projects stay as they are.",ltr(x.name))+(V.nextBack?"":p("This version has no way back.")),"For everybody",G.page.n!==x.n)&&await fresh()) await give({page_newest:x.n,page_try:ownTry(W.st.config.page_try,x.n)},"Everybody gets this version now."); },
    back:async()=>{ const x=(await fresh()).goBack; if(await ask("Go back for everybody?",p("Everybody gets the last good version {0} again, with the next restart of the app. Their projects stay as they are.",ltr(x.name)),"Go back",true)&&await fresh()) await give({page_newest:x.n,page_try:ownTry(W.st.config.page_try,x.n)},"Everybody gets the last good version now."); },
    mineback:async()=>{ const x=(await fresh()).mineBack; if(await ask("Go back?",p("You get the last good version {0} again, with the next restart of the app. Nobody else notices anything.",ltr(x.name))+p("After that this version cannot be given to anybody any more."),"Go back")&&await fresh()) await give({page_try:x.n}); } };

  // for the copies of all accounts (web_vault.js, it runs later): the windows, the words and the way to the server of this page
  G.own={STOP,late,ltr,nam,fill,p,btn,chip,win,ask,call,passBox,tell:e=>e===STOP?"":e.say?T(e.say):words(e),maybe:ownMaybe,refresh:()=>{ if(W&&!W.busy) run(read); }};

  // ---------- the two ways in ----------
  { const _oam=openAccountMenu; openAccountMenu=function(){ _oam.apply(this,arguments); const m=document.getElementById("accMenu"); if(!m||!isOwner()) return;
      const b=document.createElement("button"); b.setAttribute("role","menuitem"); b.id="amOwner"; b.innerHTML="<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='9' cy='8' r='3.5'/><path d='M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5'/><path d='M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .7 3.2 2.3 3.5 5'/></svg>"+h(T("Owner's page"));
      b.addEventListener("click",e=>{ e.stopPropagation(); closeAccountMenu(); ownerPage(); }); m.insertBefore(b,m.querySelector(".am-sep")); }; }
  // the app is closed for maintenance and he is not in it: that screen (web_gate.js) shows him a button. The digits, then the app opens for him
  let atDoor=false; G.ownerDoor=async()=>{ if(atDoor) return; atDoor=true; const b=document.getElementById("wgDoor"), say=t=>{ const e=document.getElementById("wgErr"); if(e) e.textContent=t; }; if(b) b.disabled=true; say("");
    try{ if(await unlock()||G.now.word!=="maintenance") await G.start(); }catch(x){ say(words(x)); }finally{ atDoor=false; if(b) b.disabled=false; } };
  // the line on his first page. It needs no code: only numbers stand there. It is painted new with every answer of the server and with every list that his page reads. It asks when the last answer is older than five minutes: on coming to the first page and, as long as that is in sight, by itself. When the window comes back to the front, one minute is enough
  let heard=0; const line=()=>{ const L=isOwner()?(G.now.state.maintenance?[["The app is closed for everybody else.",0]]:[]).concat(ownNote(G.now.state.note,G.now.serverNow())):[]; return L.length?"<button type='button' class='own-line' id='ownLine'>"+L.map(x=>fill(x[0],x[1])).join(" ")+"</button>":""; };
  { const _rd=renderDashboard; renderDashboard=function(){ const s=_rd.apply(this,arguments), i=s.indexOf("</section>"); if(isOwner()&&Date.now()-heard>3e5){ heard=Date.now(); G.now.ask(12000); } return i<0?s:s.slice(0,i+10)+"<div id='ownNote'>"+line()+"</div>"+s.slice(i+10); }; }
  const tell=()=>{ heard=Date.now(); const e=document.getElementById("ownNote"), s=line(); if(e&&e.dataset.s!==s){ e.dataset.s=s; e.innerHTML=s; } }; G.heard.push(tell);
  const fetchLine=ms=>{ if(!document.hidden&&isOwner()&&document.getElementById("ownNote")&&Date.now()-heard>ms){ heard=Date.now(); G.now.ask(12000); } };
  setInterval(()=>fetchLine(3e5),15000); window.addEventListener("focus",()=>fetchLine(6e4)); document.addEventListener("visibilitychange",()=>fetchLine(6e4));
  document.addEventListener("click",e=>{ if(e.target.closest&&e.target.closest("#ownLine")) ownerPage(); });
}
