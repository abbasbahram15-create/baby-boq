/* ============================================================
   v28 — SUPPORT
   · Report a problem / suggestion / question (with screenshots and
     the screen's technical details), saved in the sender's own space
     u/<uid>/fb — only the sender and the admin can read it.
   · My reports: status and the admin's replies, follow-ups.
   · Automatic error capture: every failure is kept (u/<uid>/err) and
     the error message offers "Send to support" in one tap.
   · Version number, "What's new" note, WhatsApp support link
     (number set by the admin in cfg/app, readable by everyone).
   · Admin: Reports and Errors tabs, replies, statuses, settings.
   ============================================================ */
/*o:*/const APP_VER=32.3;/*:o*//*w:const APP_VER=WEB_GATE.page.name;   // the online edition counts its own versions (web_version.txt):w*/
/* how a version is shown to people: 30 → "3.0", 29 → "2.9" (the owner's choice). Inside, the app keeps counting 30, 31 …, so update checks keep working */
/* a small fix release adds one more part: 32.1 → "3.2.1" */
const verLabel=v=>{ const n=Number(v); if(!(isFinite(n)&&n>0)) return String(v==null?"":v); const a=Math.floor(n+1e-9), p=Math.round((n-a)*10); return (a/10).toFixed(1)+(p?"."+p:""); };
//@{full
const RELEASES=[
  {v:32.3,items:["🔁 Please close other open tabs of the app: they still run the old version.", "⚡ Faster and calmer: the bill opens in about half the time, apartments and floors are copied and deleted several times faster, and a page keeps its place and what you are typing when something changes. If you choose another language, every word of the page changes.", "🔒 Safer: text, links and files from other people can never run as a program inside the app or its papers. Excel files, alerts and summaries show each person only what he may open in the app. Somebody you take out of the team is out after one or two minutes.", "👥 Two devices in one project: what somebody else changes, money too, appears on your page by itself. If you both change the same entry, the app tells you. The site phones never go back to an older state.", "↩️ “Undo” now also knows what you did while the app was saving in the background.", "🔢 Number boxes read 12,5 and 1,200,000 and Arabic digits. A number that cannot be read turns red and is not saved. Forms say what is wrong, stay open and keep what you typed, and the browser asks before a half-filled one is lost.", "🧾 If an invoice shows another amount than the purchase, the app asks whether to correct the purchase. It also asks about an unusual or missing price; a missing one is marked “Price missing”. Invoices and photos open again.", "💰 A supplier payment can be deleted. Every deletion of money asks first with the name and the amount, and stands in the activity list. “Other income” no longer counts as money from the client.", "🚜 Machines and wages: every machine entry keeps the price of its day. For a new price the app asks: “From today” or “Correct all days”. A deduction is never more than what the worker owes.", "📱 Site phone: attendance and reports go to the right day, also after midnight. A delivery marked on two phones counts once, and a half-typed daily report is still there when the phone reloads the page.", "📦 If two people enter the same quantity of one delivery, the app asks whether it is another one. After a new site link, work that still waits on a phone can be sent to the new link. A percent box you leave empty changes nothing.", "🔔 On the phone, your messages stand above every page: late tasks, answers to your questions, open defects, and a rejected report with the reason and “Send again”.", "📅 Office: a certificate the client rejected stands first in the bell with his words. If a file has the name of an existing drawing, the app asks whether it is a new version. New projects plan their work in the order of building. A client who may only look can now open his link.", "✅ Tasks can be given to everyone who uses the site app. A task without a trade has its own percent and, in the office, a “Done” button. Without a start date the app shows no finish date. New job in the team: “Foreman”.", "📥 Excel files: amounts like 1.500.000, 250,000 IQD or $5,000 come in with the right amount and currency. Every sheet of a file can be chosen, in every language. Rows that are not clear and columns that are not used are shown, not guessed. “Undo import” keeps workers who have days or money.", "🏢 “Expand repeats” and every copy are complete or not there at all. If the connection breaks, the total stays right, and “Finish it” goes on where it stopped.", "🧮 Calculators: m² and m³ are squares and cubes, trying another material keeps your measurements, and above 63 A on one phase the app tells you to ask an electrical engineer.", "🧱 Plans: a wall you move can no longer open or overlap a room, a wall drawn on a wall adds only the new piece, doors and windows must fit their wall and stay when you join two rooms, and a copied floor keeps its walls.", "🏗️ Revit files: a failed import leaves nothing behind. Round walls keep their curve, walls count with their own heights, and an open side between two rooms is not counted as a wall. Shafts and walls that run through two levels are listed before you import."]},
  {v:32.2,items:["🔁 Please close other open tabs of the app: they still run the old version.", "📶 Nothing you enter gets lost: work without signal waits on your device and is sent in order, also with two tabs open. A refused change stands under “Not saved” with the reason.", "🔏 Your first payment certificate fixes the contract. Later changes to rooms, prices or profit no longer change the contract or a certificate you issued.", "🧾 Certificates: the advance, the penalties and the tax stay from one to the next, part payments show what is still owed, and work taken out of the contract is no longer billed.", "✍️ A variation the client approved goes back to him when you change it, and he can approve a corrected one after he refused it.", "💱 A debt in dollars can be paid in dinars, and the other way round, at the rate you enter. Correct a wrong rate with “Change rate”. Changing a project's currencies now misses nothing.", "👷 Workers who left stay on the payroll until they are paid. If days are added after a week was paid, press “Pay the difference”.", "🏗️ On site: a daily report can be corrected or withdrawn for 3 days, concrete is asked for once (ready-mix or mixed on site), and a new site link takes all site records along.", "📊 Progress and the site's lists of materials count repeated apartments as often as they are built. The progress figure can drop once, for the client too.", "📄 “Tender document”: quantity × rate gives the amount on every line, and the client sees the final price only. The Excel bill is for inside the company.", "🧱 Plans: rooms keep their size, doors and windows stay on their walls, and on a phone one slide no longer moves a wall. Press “Edit” once on each plan changed in version 3.2: the app repairs it.", "📏 New projects measure walls along their centre lines. Older projects keep their rule until the manager changes it in “Wall settings”. The walls of a floor with a duplicated apartment count again.", "🔢 Numbers, dates and exchange rates look the same on every phone, late work is called “Late” everywhere, and room names are read in Arabic, Kurdish and Turkish too.", "⚡ Large projects open many times faster, and the app also opens when its Excel part cannot be loaded.", "🔒 Money on “My projects” is shown only to people who may see it, a person you remove from a team sees nothing of the project, and a link you close stays closed."]},
  {v:32.1,items:["🔒 Safety fix: a comment typed in the client link is now always shown as plain text."]},
  {v:32,items:["🧱 Walls lead, like Revit: the plan is made of walls, and rooms are the spaces between them.", "↔️ Drag a wall and the rooms on both sides follow; pick up a room and put it somewhere else; draw, split and delete walls.", "🚪 Doors and windows sit on the walls; drag them along a wall. Wall finishes deduct them on both sides.", "🏢 Walls between apartments on a floor: two leaves, counted single or double with one click.", "📥 Import from Revit (IFC): levels, rooms with numbers and names, walls, doors and windows.", "🧊 The 3D view is built from the walls, with door and window openings."]},
  {v:31,items:["🏠 Plan & 3D: see each apartment and floor from above, and the building in 3D — one room, an apartment, a floor or all of it.", "✏️ Edit the plan like in Revit: drag rooms and walls, type dimensions, add your own dimensions.", "🚪 Make a room from the empty space between rooms (a hall or corridor); it joins the bill.", "🧱 Blockwork can take its length from the plan: each wall counted once; walls between apartments single or double.", "📱 Engineers can look at the plan and the 3D view in the site app."]},
  {v:30,items:["📦 Material requests: an engineer starts a job and asks for its materials in one step; requests for a later day wait for a manager's approval","🛒 The buyer gets a To buy list, can ask cost control to check a price, and records purchases with invoice photos made into one PDF","🏬 The storekeeper receives what was bought (the store goes up then), tells the engineer on WhatsApp and hands out","🧾 Accountants see every invoice and what is owed to each supplier, and pay suppliers — the oldest invoices first","💬 WhatsApp buttons at each step, with the message written and the number filled in","🔔 Late requests, missing invoices and overdue supplier payments in the bell and the daily summary"]},
  {v:29,items:["💱 Rate library per currency: a dinar price and a lira price for the same item no longer replace each other","🔁 Prices saved in another currency are shown with one-click conversion — nothing changes without you","⏰ A reminder when a project's exchange rate is 30 days old, with the latest rate you recorded","🔀 Change an existing project's currencies: every amount is converted at the rates you enter, after a backup","🌐 Company overview: an optional total of all projects in one currency"]},
  {v:28,items:["💱 Each new project chooses its two currencies: IQD, USD, EUR, GBP or Turkish lira","🇹🇷 Turkish language — pick Türkçe in the language menu","⚡ Electrical calculator: points, cables, breakers, boards and the generator line — added to the bill in one step","🏦 Guarantees & deadlines: bank guarantees, insurance, permits and retention, with a warning before they expire","📈 Price tracker: record market prices, see the trend and re-price a bill to today's prices","🗒 Site meetings & minutes: action items go straight to people's tasks and phone app","🛟 Report a problem from the account menu — errors can be sent to support in one tap"]},
  {v:27,items:["📶 Works on weak internet: changes wait on the phone and send themselves when the signal returns","📋 Daily summary of all projects, ready for WhatsApp","❓ RFIs and material approvals, answered by the office or the client","👆 Tabs scroll sideways with a swipe"]},
  {v:26,items:["🔐 Choose what each person can see when you add them","👥 New jobs: engineering and accounting managers, QC, safety, cost control, cashier","✅ QC inspections and safety checks on the phone","📥 Import your Google Sheet or Excel cash book and payroll"]}];
//@}
let SUP={wa:"",name:""}, MYFB=[], ERRS=[], errSent=new Set(), errWrites=0, ADM_FB=[], ADM_ERR=[], admRep="accounts", admFbF="new", supOpen=0;
const FB_ST={new:["warn","New"],working:["","Working on it"],fixed:["ok","Fixed"],closed:["muted","Closed"]};
const FB_TY={problem:["🐞","Problem"],idea:["💡","Suggestion"],question:["❓","Question"]};
const supDb=()=>(typeof rawDb!=="undefined"&&rawDb)||db;
const waDigits=s=>waIntl(s);
//@{full
const supWaLink=(txt)=>"https://wa.me/"+waDigits(SUP.wa)+"?text="+encodeURIComponent(txt||("B.A.B.Y Engineering v"+verLabel(APP_VER)+(profile&&profile.username?" — @"+profile.username:"")+": "));
//@}
//@{boq
const supWaLink=(txt)=>"https://wa.me/"+waDigits(SUP.wa)+"?text="+encodeURIComponent(txt||("B.A.B.Y BOQ v"+verLabel(APP_VER)+(profile&&profile.username?"/*o:*/ — @/*:o*//*w: — :w*/"+profile.username:"")+": "));
//@}
async function loadSupport(){ try{ const d=await db.doc("cfg/app").get(); if(d.exists){ const x=d.data(); SUP={wa:x.wa||"",name:x.name||""}; } }catch(e){} }
async function loadMyFb(){ if(!uid||!profile) return; try{ const s=await supDb().collection("u/"+uid+"/fb").get(); MYFB=s.docs.map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)); }catch(e){ MYFB=[]; } paintSupBadges(); }
const myUnread=()=>MYFB.filter(x=>x.unread).length;
//@{full
function ctxNow(){ return {ver:APP_VER,view,tab:view==="project"&&typeof tab!=="undefined"?tab:"",sc:typeof scView!=="undefined"&&view==="project"&&tab==="control"?scView:"",wkTab:view==="worker"&&wk?wk.tab:"",lang:LANG,screen:innerWidth+"×"+innerHeight,theme:document.documentElement.dataset.theme||"system",online:navigator.onLine,waiting:OQ.waiting.length,notSaved:OQ.bad.length,project:P&&P.name?P.name:"",currencies:P?cursNow().join(" + "):"",role:view==="worker"&&wk&&wk.mem?jobLabel(wk.mem):meMem?jobLabel(meMem):P?"owner":"",browser:navigator.userAgent.slice(0,160)}; }
//@}
//@{boq
function ctxNow(){ return {ver:APP_VER,view,tab:view==="project"&&typeof tab!=="undefined"?tab:"",lang:LANG,screen:innerWidth+"×"+innerHeight,theme:document.documentElement.dataset.theme||"system",online:navigator.onLine,waiting:OQ.waiting.length,notSaved:OQ.bad.length,project:P&&P.name?P.name:"",currencies:P?cursNow().join(" + "):"",role:P?"owner":"",browser:navigator.userAgent.slice(0,160)}; }
//@}
function ctxText(c){ return [["App version",c.ver?verLabel(c.ver):""],["Screen",[c.view,c.tab,c.sc,c.wkTab].filter(Boolean).join(" › ")],["Project",c.project],["Currencies",c.currencies],["Role",c.role],["Language",c.lang],["Window",c.screen],["Theme",c.theme],["Online",c.online?"yes":"no"],["Changes waiting to send",c.waiting],["Changes not saved",c.notSaved],["Browser",c.browser]].filter(r=>r[1]!==""&&r[1]!=null).map(r=>T(r[0])+": "+r[1]).join("\n"); }
/* ---------- automatic error capture ---------- */
const errIgnore=m=>/ResizeObserver|^Script error\.?$|cancel|AbortError|The user aborted|Download was cancelled|NotAllowedError/i.test(m);
function logError(e,src){ try{
  const msg=String(e&&e.message||e||"").slice(0,300); if(!msg||errIgnore(msg)) return; if(typeof netErr==="function"&&netErr(e)&&!navigator.onLine) return;
  const rec={msg,stack:String(e&&e.stack||"").slice(0,1500),src:src||"",at:Date.now(),ctx:ctxNow()}; ERRS.unshift(rec); ERRS=ERRS.slice(0,15);
  if(!uid||!profile||adminViewing||errSent.has(msg)||errWrites>=6) return; errSent.add(msg); errWrites++;
  const d=Object.assign({},rec,{username:profile.username||"",name:profile.name||""});
  supDb().collection("u/"+uid+"/err").add(d).then(()=>supDb().doc("u/"+uid).update({errAt:Date.now(),errN:(profile.errN||0)+1})).then(()=>{ profile.errN=(profile.errN||0)+1; }).catch(()=>{});
}catch(x){} }
// a file that was not saved: a closed window is "cancelled"; a fault of the app while the file is made is said and noted
function dlFail(e){ if(e instanceof TypeError||e instanceof ReferenceError||e instanceof RangeError){ logError(e,"download"); return errToast(e); } toast("Download was cancelled"); }
window.addEventListener("error",ev=>logError(ev.error||ev.message,"page"));
window.addEventListener("unhandledrejection",ev=>logError(ev.reason,"promise"));
{ const _g=guard; guard=async function(fn){ return _g(async()=>{ try{ return await fn(); }catch(e){ if(!(e&&SHUT[e.code])) logError(e,"action"); throw e; } }); }; }
// refused by the app itself, because somebody else was quicker: no fault, nothing to report
const SHUT={issued:"This certificate is already issued. An issued certificate does not change.",rejected:"The office rejected this report, so it was not changed. Send a new report.",/*o:*/later:"This report was corrected on another phone at the same time. Tap the connection badge to choose which one stays."/*:o*//*w:later:"This was changed later on another device. Tap the connection badge to choose which value stays.":w*/,twin:"Another person has already entered a quantity for this. Tap the connection badge to answer.",link:"This link was changed. Ask the office for the new one.",out:"You are not in the team of this site any more. Ask your project manager.",copygone:"This copy was removed on another device before it was finished. Copy again.",curs:"The currencies of this project were changed on another device. This entry was not saved. Enter it again.",nogo:"This project was deleted on another device."};
// what a failed save or read says to the person: [heading, sentence]. null = not an answer of the storage (a fault of the app): that keeps its own text
function errSentence(e){ if(e&&e.say) return e.say; if(e&&SHUT[e.code]) return ["Not saved",e.code==="curs"&&pairRuns?CONV_WAIT:SHUT[e.code]]; const w=!!e&&e.__op==="write"; if(!w&&!(e&&e.__op==="read")) return null; const k=saveErr(e), nw="Not saved", sw="Something went wrong";
  if(k==="net") return w?[nw,"No connection. Try again when the signal returns."]:["No connection","This could not be opened. Try again when the signal returns."];
  if(k==="signin") return [w?nw:sw,/*o:*/typeof WEB_GATE==="undefined"?"Please sign in to Claude again, then reload this page. Your work is kept on this device.":"Your sign-in has ended. Reload this page and sign in again."/*:o*//*w:"Your sign-in has ended. Close the app, open it again and sign in.":w*/];
  if(k==="other") return [w?nw:sw,/*o:*/"Another person is signed in on this device now. Reload this page."/*:o*//*w:"Another person is signed in on this device now. Close the app and open it again.":w*/];
  if(!w) return [sw,"This could not be opened."];
  return [nw,refusedText(e)]; }
//@{full
const NO_RIGHT="You do not have permission for this change. Ask your manager.", ODD_SAVE="The change could not be saved. Try again; if it happens again, send it to support.", ERR_SEND="Send to support";
//@}
//@{boq
const NO_RIGHT="You do not have permission for this change. Contact the owner of the app.", ODD_SAVE="The change could not be saved. Try again; if it happens again, report it.", ERR_SEND="Report this problem";
//@}
/*@{web
// the limits of the account stand in the last answer of my_state (web_state.js)
const refusedText=e=>{ const w=refusedWhy(e), c=WEB_GATE.now.company(), n=w==="limit"?c&&c.may:w==="space"?c&&Math.round(c.space/1048576):""; return T(REFUSED[w]||ODD_SAVE).replace("{0}",n||"…"); };
const REFUSED={permission:NO_RIGHT,limit:"Your account can have {0} running projects at the same time. Delete one, or write to the owner of the app.",space:"The place for your data on the server is full ({0} MB). Delete something, or write to the owner of the app. This change is kept on this device.",big:"This record is too large (more than 1 MB). Shorten a text or take a picture out, then try again.",finished:"This project is finished, so it does not change any more. Open it again first.",
  gone:"This record is not there any more, so the change cannot be saved. Copy it if you need it.",content:"The server did not accept this change. Try again; if it happens again, report it."};
//@}*/
//@{old
const refusedText=e=>({permission:NO_RIGHT,gone:"This record is not there any more, so the change cannot be saved. Copy it if you need it.",full:"The storage of the app is full. Nothing new can be saved until the owner of the app makes room. New entries are kept on this device: tap the connection badge to see them.",content:"The server did not accept this change. It may be too large: shorten the text or remove a photo, then try again."}[refusedWhy(e)]||ODD_SAVE);
//@}
let errT=0, goneT=0; const goneSaid=()=>{ const n=Date.now(), had=Math.abs(n-goneT)<20000; goneT=n; return had; };   // that the project was deleted is said once: by the change that was not sent, or by the page that goes Home
function errToast(e){ if(e&&e.code==="nogo") goneSaid(); document.querySelectorAll(".err-toast").forEach(x=>x.remove()); clearTimeout(errT); const s=errSentence(e), shut=!!(e&&SHUT[e.code]), raw=shut?"":String(e&&e.message||e||"").slice(0,300);
  const el=document.createElement("div"); el.className="err-toast"; el.setAttribute("role","alert"); const life=()=>{ clearTimeout(errT); errT=setTimeout(()=>el.remove(),12000); };
  el.innerHTML="<div class='et-t'><b>"+h(T(s?s[0]:"Something went wrong"))+"</b><span>"+h(s?T(s[1]):raw)+"</span>"+(s&&raw?"<details class='et-d'><summary>"+h(T("Details"))+"</summary><code class='notr' dir='ltr'>"+h(raw)+"</code></details>":"")+"</div>";
  const send=document.createElement("button"); send.className="btn small"; send.textContent=T(ERR_SEND); const x=document.createElement("button"); x.className="icon-btn"; x.setAttribute("aria-label",T("Close")); x.textContent="×";
  if(shut||!profile||!baseCanWrite) el.append(x); else el.append(send,x); document.body.appendChild(el); life(); const d=el.querySelector("details"); if(d) d.ontoggle=()=>{ if(d.open) clearTimeout(errT); else life(); };
  el.addNote=t=>{ const n=document.createElement("span"); n.className="et-n"; n.textContent=t; el.querySelector(".et-t>span").after(n); if(!d||!d.open) life(); }; if(e&&e.note) el.addNote(T(e.note));
  x.onclick=()=>{ clearTimeout(errT); el.remove(); }; send.onclick=()=>{ clearTimeout(errT); el.remove(); fbForm({type:"problem",err:ERRS[0]}); }; }
/* ---------- after a refused save the screen shows again what is saved ----------
   Handlers change the copy in memory first. When the server refuses, the open project (or the open site) is read again.
   The reading waits while an action runs, a window is open or a box on the page holds text that is not saved yet. */
let newsSaid={};   // it is said once in ten minutes for a project
let rlOwed=null, rlTimer=0, rlReading=false, rlNews=false, typedBox=null;
document.addEventListener("input",e=>{ typedBox=e.target; },true); document.addEventListener("change",e=>{ const t=e.target; t.__from=t.type==="checkbox"?!t.checked:t.__was!==undefined?t.__was:t.tagName==="SELECT"?([...t.options].find(o=>o.defaultSelected)||t.options[0]||t).value:t.defaultValue; t.__was=t.value; if(e.target===typedBox&&!rlReading) typedBox=null; },true);
const boxDirty=el=>nbRaw(el)!==(el.__was===undefined?el.defaultValue:el.__was);   // differs from what it handed on last, also a number that is not written to its end (1,250,0)
function boxTyping(){ const el=document.activeElement; return !!el&&el===typedBox&&/^(INPUT|TEXTAREA)$/.test(el.tagName)&&!!el.closest("#main")&&boxDirty(el); }
// a box the person began to fill in while the page was being read again: its text goes into the new box in the same place
function keepTyped(){ const el=typedBox; if(!el||el.isConnected||!/^(INPUT|TEXTAREA)$/.test(el.tagName)||el.value===el.defaultValue) return; const sig=x=>x.tagName+"|"+[...x.attributes].filter(a=>a.name!=="value").map(a=>a.name+"="+a.value).join("|");
  const n=[...document.querySelectorAll("#main "+el.tagName)].find(x=>sig(x)===sig(el)); if(!n) return; n.value=el.value; typedBox=n; n.focus({preventScroll:true});
  n.addEventListener("blur",()=>{ if(typedBox===n&&n.isConnected) n.dispatchEvent(new Event("change",{bubbles:true})); }); }   // the browser sends no "change" for a text it did not see being typed
const halfTyped=()=>boxTyping()||!!typedBox&&typedBox.isConnected&&/^(INPUT|TEXTAREA)$/.test(typedBox.tagName)&&!!typedBox.closest("#main")&&boxDirty(typedBox);
// something typed stands in an open window and is not saved yet. A window without Cancel (the converter, a finished message) has nothing to lose. A box that a redraw of the window took away counts by what was typed in it
document.addEventListener("input",e=>{ const t=e.target, o=t.closest&&t.closest(".modal-ov"); if(o&&/^(INPUT|TEXTAREA)$/.test(t.tagName)&&!/^(checkbox|radio|range|file|search)$/.test(t.type)&&!t.dataset.chg) (o.__ty=o.__ty||new Set()).add(t); },true);
const winTyped=()=>[...document.querySelectorAll(".modal-ov")].some(o=>o.__ty&&!!o.querySelector(".modal-f [data-x]")&&[...o.__ty].some(t=>nbRaw(t)!==t.defaultValue));
//@{full
// The phone stays open for days: when it comes to the front or a tab is tapped, and the last reading is older than 2 minutes, the news are read behind the screen.
// Not while something is typed, open or being saved; and what was entered here meanwhile is newer than the reading, so then it waits for the next time
let wkBusy=false, wkHand=null;   // wkHand: the site whose "Try again" is pressed just now (gapAgain below): the page is his, also for a reading that was under way already
function wkClosed(w,shut){ if(shut&&w.miss) w.miss.clear(); if(!!w.shut===shut) return; w.shut=shut; if(wk===w&&view==="worker"){ if(!document.querySelector(".modal-ov")) render(); if(shut) toast(T(SHUT.link),6000); } }
// the office took him out of the team: open windows are closed, and the page for joining takes the place of the site. A window that keeps what is typed (formKeep) goes without Cancel: joined again, he is asked whether he wants to go on with it
function wkOut(w){ if(wk!==w||view!=="worker") return; w.out=true; document.querySelectorAll(".modal-ov").forEach(o=>{ const b=o.querySelector(".modal"); if(b&&b.__keep) o.remove(); else o.querySelectorAll("[data-x]").forEach(x=>x.click()); }); if(busy) return void setTimeout(wkOut,200,w); guard(()=>openWorker(w.key)); }
const wkMay=w=>!wkBusy&&wkIdle(w)&&!document.hidden&&navigator.onLine, wkIdle=w=>!!w&&view==="worker"&&wk===w&&!busy&&!rlOwed&&!document.querySelector(".modal-ov")&&!halfTyped(), wkGaps=w=>!!w&&view==="worker"&&wk===w&&!!w.miss&&w.miss.size>0;
// all: what was missing answers again (wkGap). Its mark (siteMiss) goes only when the list stands on the page
async function wkFresh(all){ const w=wk, hand=()=>wkHand===w, may=()=>hand()?view==="worker"&&wk===w&&!halfTyped():wkIdle(w); if(!w) return; if(all!==true&&Math.abs(Date.now()-w.read)<120000) return wkGaps(w)?wkGap():undefined; if((hand()?wkBusy||!may():!wkMay(w))||!netOnline) return; const M=[...w.miss||[]], still=()=>{ if(M.length) w.miss=new Set(M.concat([...w.miss||[]])); };
  wkBusy=true; const n=tookN, q=OQ.all.length, day=w.attDate, was=missAt; try{ missAt=Date.now()+864e5; const o=await wkRead(w.key); if(!o) return wkClosed(w,true); if(!o.mem) return !may()?undefined:hand()?openWorker(w.key):guard(()=>openWorker(w.key));
    const [reports,QS,RS,store,inc,drops,ma,at]=await Promise.all([wkReps(w.key),loadQS(),loadRS(),loadStore(),mrSiteGet("in"),mrSiteGet("iv"),db.collection("w/"+w.key+"/x/ma").get(),day?db.doc("w/"+w.key+"/x/att/"+day).get():null]);
    if(!may()||!netOnline||n!==tookN||q!==OQ.all.length) return still(); Object.assign(w,{data:o.data,mem:o.mem,at:o.at,was:o.was,S:wkS(o.data),read:Date.now(),reports,QS,RS,store,inc,drops,MA:ma.docs.map(d=>Object.assign({id:d.id},d.data()))}); if(at) w.att=Object.assign({},w.att,{[day]:at.exists?at.data():{}});
    if(w.miss) [...w.miss].forEach(x=>{ if(/\/x\/(ma|att\/[^/]+)$/.test(x)||!o.lost&&/\/x\/m$/.test(x)) siteRead(x); }); w.shut=false; aggCache=null; render(); }catch(e){ still(); console.warn("news",e); }finally{ aheadEnd(); wkBusy=false; missAt=was; } }
document.addEventListener("visibilitychange",()=>{ if(!document.hidden) wkFresh(); });
// what this phone has never read (siteMiss) is asked for again by itself, each time after a longer pause. First only what is missing: a weak line is not loaded with everything. When that answers, all the news are read (as gapFill does in the office)
let wkGapT=0, wkGapW=null, wkGapOn=false; function wkGapSoon(ms){ if(wkGapT&&wkGapW===wk) return; clearTimeout(wkGapT); wkGapW=wk; wkGapT=setTimeout(()=>{ wkGapT=0; const w=wk; if(w) w.gapN=(w.gapN||0)+1; wkGap().catch(()=>{}); },ms||Math.min(300000,4000*Math.pow(2,wk&&wk.gapN||0))); }
async function wkGap(hand){ const w=wk; if(!wkGaps(w)||wkGapOn) return; if(!hand&&!wkMay(w)) return wkGapSoon(5000); wkGapOn=true;
  try{ await Promise.all([...w.miss].map(p=>(/\/att\/[^/]+$/.test(p)?db.doc(p):db.collection(p)).fresh().catch(e=>{ if(readErr(e)) throw e; }))); netOnline=true; paintNet(); await wkFresh(true); }catch(e){} finally{ wkGapOn=false; } if(wkGaps(w)) wkGapSoon(); }
// the button in the sentence does the same at once: what stands on the page stays there until something newer has come. Is the page just asking by itself, it waits for that answer; when it was long in coming and did not come, that is the answer to the button too
{ const _g=ACT.gapAgain; ACT.gapAgain=async d=>{ if(view!=="worker") return _g(d); const w=wk, t=Date.now(); w.gapN=0; wkHand=w; try{ while((wkGapOn||wkBusy)&&Date.now()-t<20000) await new Promise(r=>setTimeout(r,100)); if(Date.now()-t<5000) await wkGap(true); }finally{ wkHand=null; } if(wk===w&&wkGaps(w)) throw noAnswer(); }; }
window.addEventListener("online",()=>{ if(!wkGaps(wk)) return; wk.gapN=0; clearTimeout(wkGapT); wkGapT=0; wkGapSoon(1000); });
// before a form on the phone is sent: is the link still the one of the project? If not the window stays open with everything in it
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest(".modal [data-ok]"), w=wk; if(!b||view!=="worker"||!w||b.__go||!navigator.onLine||!netOnline) return; const l=linkAt.get(w.key); if(l&&!l.shut&&Math.abs(Date.now()-l.at)<60000) return;
  e.preventDefault(); e.stopImmediatePropagation(); if(b.disabled) return; b.disabled=true; linkGone(w.key).then(shut=>{ b.disabled=false; if(shut){ toast(T(SHUT[shut==="out"?shut:"link"]),6000); if(shut==="out") return wkOut(w); w.shut=true; return; } if(!b.isConnected) return; b.__go=true; b.click(); b.__go=false; }); },true);
const openPlace=()=>view==="worker"&&wk?"w:"+wk.key:(view==="project"||view==="sitemode")&&P?"p:"+P.id:null;
async function readAgain(){ if(view!=="worker"){ const s=await projDoc().get(); if(s.queueOnly) return false; if(!s.exists){ rlOwed=null; if(!s.kept) projGone(P,projRoot); return false; } await reloadKeep(); return true; }
  const k=wk.key, day=wk.attPick&&wk.attDate; await db.doc("w/"+k+"/x/meta").get(); if(!netOnline) return false; try{ await openWorker(k); }catch(e){ if(view==="worker") render(); throw e; } if(day&&view==="worker"&&wk.attDate!==day){ wk.attDate=day; wk.attPick=true; await wkLoadAtt(day); render(); } return true; }
//@}
//@{boq
const openPlace=()=>view==="project"&&P?"p:"+P.id:null;
async function readAgain(){ const s=await projDoc().get(); if(s.queueOnly) return false; if(!s.exists){ rlOwed=null; if(!s.kept) projGone(P,projRoot); return false; } await reloadKeep(); return true; }
//@}
// somebody else was quicker: the screen shows again what is saved, and nothing was done here
async function movedOn(text){ ugMute++; try{ await readAgain(); }catch(e){ if(!netErr(e)) throw e; gotNote(projRoot,false,visit); }finally{ ugMute--; } render(); toast(T(text||"Changed on another device. Check the list again."),5000); }
function oweReload(){ rlOwed=openPlace(); return payReload(true); }
async function payReload(inAction){ clearTimeout(rlTimer); if(!rlOwed) return; if(openPlace()!==rlOwed){ rlOwed=null; return; }
  if((busy&&!inAction)||document.querySelector(".modal-ov")||boxTyping()){ rlTimer=setTimeout(payReload,300);
    if(inAction&&view!=="worker"){ ugMute++; try{ await loadProjectData(); }catch(e){} finally{ ugMute--; } } return; }   // the copy in memory is put right at once: the next save (width) is calculated from it (length)
  if(!inAction) return guard(()=>payReload(true));
  // no answer: the phone tries again in 5 seconds; a project is read again behind the screen (gapFill in features4.js), nobody waits in front of a dead line
  const later=()=>{ if(view==="worker"||adminViewing) rlTimer=setTimeout(payReload,5000); else { rlOwed=null; gotNote(projRoot,false,visit); } };
  const stamp=()=>P?[P.__at,P.moneyAt||0].join():"", at0=stamp();   // read only because a list was missing (newsHeal): another device is named only when the project itself was changed meanwhile
  ugMute++; rlReading=true; const y=window.scrollY, page=()=>document.getElementById("main").textContent, was=rlNews&&page(); let ok=false;
  try{ if(rlNews){ const d=shareDirty; await reloadKeep(true); shareDirty=d; ok=true; } else ok=await readAgain(); if(ok) rlOwed=null; else if(rlOwed) later(); }catch(e){ if(saveErr(e)==="net") later(); else rlOwed=null; }
  finally{ ugMute--; rlReading=false; }
  if(!ok) return; keepTyped(); window.scrollTo(0,y); if(rlNews){ if((!newsHeal||stamp()!==at0)&&page()!==was&&!(newsSaid.root===projRoot&&Date.now()-newsSaid.at<600000)){ newsSaid={root:projRoot,at:Date.now()}; toast(T("Another device changed this project. The screen shows the newest state.")); } return; } const el=document.querySelector(".err-toast"), t=T("The screen now shows what is saved."); if(el&&el.addNote) el.addNote(t); else toast(t); }
// guard's catch: say what happened; after a refused save read the screen again
async function saveFailed(e){ errToast(e); if(e&&e.__op==="write"&&saveErr(e)==="refused"&&openPlace()) await oweReload(); }
/* ---------- report a problem ---------- */
//@{full
const FB_NOTE="Only you and the B.A.B.Y Engineering support team can read your report. You will see our answer under “My reports” in the account menu.", FB_PH=["e.g. When I press Save on the payment certificate nothing happens","e.g. How do I give my accountant access to payroll only?"], FB_GO="Send", FB_APP="B.A.B.Y Engineering";
//@}
//@{boq
// what a person stores here nobody else can read, the owner of the app neither: the report becomes a message that he sends himself
const FB_NOTE="Your report becomes a message. You send it yourself, for example by WhatsApp, to the person who gave you the app.", FB_PH=["e.g. When I press Save in a room nothing happens","e.g. How do I change the price of one item?"], FB_GO="Show the message", FB_APP="B.A.B.Y BOQ";
//@}
const fbMsg=(type,text,expect,err,tech)=>[FB_APP+" v"+verLabel(APP_VER)+" · "+T(FB_TY[type][1]),text,expect&&T("What did you expect to happen? (optional)").replace(/\s*[(（].*$/,"")+" "+expect,err&&T("Error")+": "+err.msg,tech].filter(Boolean).join("\n\n");
function fbForm(pre){ pre=pre||{}; if(!profile) return toast(T("Sign in first."));
  let type=pre.type||"problem"; const c=ctxNow(), tech=ctxText(c)+(ERRS.length?"\n\n"+T("Recent errors")+":\n"+ERRS.slice(0,5).map(e=>"• "+e.msg).join("\n"):""); let files=[];
  const body="<div class='seg' id='fbType'>"+Object.keys(FB_TY).map(k=>"<button type='button' data-ft='"+k+"' class='"+(type===k?"on":"")+"'>"+FB_TY[k][0]+" "+h(T(FB_TY[k][1]))+"</button>").join("")+"</div>"+
    "<label class='fld'><span id='fbQ'></span><textarea id='fbText' rows='4'></textarea></label>"+
    "<label class='fld' id='fbExpW'><span>"+h(T("What did you expect to happen? (optional)"))+"</span><input id='fbExp'></label>"+
    (pre.err?"<div class='fb-err'><b>"+h(T("Error"))+"</b><code>"+h(pre.err.msg)+"</code></div>":"")+
//@{full
    (assetsCap?"<div class='fb-shot'><label class='btn ghost small'>📷 "+h(T("Add screenshots"))+"<input type='file' id='fbShots' accept='image/*' multiple hidden></label><span class='muted small' id='fbShotsN'>"+h(T("A picture of the screen helps us fix it faster."))+"</span></div>":"")+
//@}
    "<label class='chk'><input type='checkbox' id='fbCtx' checked> "+h(T("Include technical details (screen, language, app version, recent errors)"))+"</label>"+
    "<details class='fb-det'><summary>"+h(T("See what is sent"))+"</summary><pre>"+h(tech)+"</pre></details>"+
    "<p class='hint'>"+h(T(FB_NOTE))+"</p>"+
    (SUP.wa?"<p class='hint'>"+h(T("Prefer to talk?"))+" <a class='lnk' target='_blank' rel='noopener noreferrer' id='fbWa'>"+h(T("WhatsApp support"))+"</a></p>":"");
  const m=modalShell(T("Report a problem or idea"),body,{ok:T(FB_GO),wide:true}); const $=q=>m.box.querySelector(q);
  const wa=$("#fbWa"); if(wa) wa.href=supWaLink();
  const sync=()=>{ $("#fbQ").textContent=T(type==="problem"?"What went wrong?":type==="idea"?"What would make the app better for you?":"What is your question?"); $("#fbText").placeholder=T(type==="problem"?FB_PH[0]:type==="idea"?"e.g. Add a calculator for steel staircases":FB_PH[1]); $("#fbExpW").hidden=type!=="problem"; };
  m.box.querySelectorAll("[data-ft]").forEach(b=>b.onclick=()=>{ type=b.dataset.ft; m.box.querySelectorAll("[data-ft]").forEach(x=>x.classList.toggle("on",x===b)); sync(); }); sync();
  if($("#fbShots")) $("#fbShots").onchange=e=>{ files=[...e.target.files].slice(0,3); $("#fbShotsN").textContent=files.length+" "+T(files.length===1?"screenshot":"screenshots"); };
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=m.close); $("#fbText").focus();
  $("[data-ok]").onclick=()=>{ const text=$("#fbText").value.trim(); if(text.length<3) return toast(T("Please describe it in a few words")); const withCtx=$("#fbCtx").checked;
//@{boq
    m.close(); return waModal(T("Report a problem or idea"),fbMsg(type,text.slice(0,4000),type==="problem"?$("#fbExp").value.trim().slice(0,1000):"",pre.err,withCtx&&tech)); };
//@}
//@{full
    m.close(); guard(async()=>{ let shots=[], up; if(files.length){ toast(T("Uploading photos…")); try{ up=await uploadPhotos(files); shots=up.map(p=>({url:p.url,id:p.id||""})); }catch(e){ shots=[]; } }
      const d={type,text:text.slice(0,4000),expect:type==="problem"?$("#fbExp").value.trim().slice(0,1000):"",shots,status:"new",ver:APP_VER,createdAt:Date.now(),username:profile.username||"",name:profile.name||"",replies:[],unread:false,adminUnread:true};
      if(withCtx){ d.ctx=c; d.errs=ERRS.slice(0,5).map(e=>({msg:e.msg,stack:e.stack.slice(0,800),at:e.at,src:e.src})); } else if(pre.err) d.errs=[{msg:pre.err.msg,at:pre.err.at}];
      let r; try{ r=await supDb().collection("u/"+uid+"/fb").add(d); }catch(e){ console.warn("report",e); waModal(T("Report a problem or idea"),fbMsg(type,d.text,d.expect,pre.err,withCtx&&tech)); return toast("The app could not store your report. Send it as a message instead."); }
      MYFB.unshift(Object.assign({id:r.id},d));
      const open=MYFB.filter(x=>x.status==="new").length; try{ await supDb().doc("u/"+uid).update({fbAt:Date.now(),fbOpen:open}); }catch(e){}
      { const tm=modalShell(T("Thank you"),"<div class='fb-ok' aria-hidden='true'>✓</div><p>"+h(T("Your report was sent to the support team. You will see the answer under “My reports” in the account menu."))+"</p>"+(photoMiss(up)?"<p class='hint warn-t'>"+h(photoMiss(up))+"</p>":""),{ok:T("OK"),cancel:false}); tm.box.querySelectorAll("[data-x],[data-ok]").forEach(b=>b.onclick=tm.close); } }); };
//@}
}
function fbThread(x,who){ return (x.replies||[]).map(r=>"<div class='fb-r "+(r.by==="admin"?"adm":"usr")+"'><b>"+h(r.by==="admin"?(SUP.name||T("Support team")):(who||x.name||"@"+x.username))+"</b><span class='muted small'>"+h(fmtWhen(r.at))+"</span><p>"+h(r.text)+"</p></div>").join(""); }
function myReports(){
  const body=MYFB.length?"<div class='fb-list'>"+MYFB.map(x=>{ const st=FB_ST[x.status]||FB_ST.new; return "<div class='fb-c"+(x.unread?" unread":"")+"'><div class='fb-h'><span>"+FB_TY[x.type||"problem"][0]+"</span><b>"+h(T(FB_TY[x.type||"problem"][1]))+"</b><span class='muted small'>"+h(fmtWhen(x.createdAt))+"</span><span class='grow'></span><span class='chip "+st[0]+"'>"+h(T(st[1]))+"</span></div><p class='fb-t'>"+h(x.text)+"</p>"+photoGrid(x.shots)+fbThread(x,T("You"))+
      (x.status!=="closed"?"<div class='fb-rep'><input data-fbf='"+h(x.id)+"' placeholder='"+h(T("Add more information…"))+"'><button class='btn small ghost' data-fbs='"+h(x.id)+"'>"+h(T("Send"))+"</button></div>":"")+"</div>"; }).join("")+"</div>"
    :"<div class='empty-card'><h3>"+h(T("No reports yet"))+"</h3><p>"+h(T("When something does not work or you have an idea, tell us with “Report a problem” in the account menu."))+"</p></div>";
  const m=modalShell(T("My reports"),body+"<div class='btn-row'><button class='btn small' id='mrNew'>＋ "+h(T("New report"))+"</button>"+(SUP.wa?"<a class='btn small ghost' target='_blank' rel='noopener noreferrer' id='mrWa'>"+h(T("WhatsApp support"))+"</a>":"")+"</div>",{ok:T("Close"),wide:true,cancel:false}); const $=q=>m.box.querySelector(q);
  m.box.querySelectorAll("[data-x],[data-ok]").forEach(b=>b.onclick=m.close); $("#mrNew").onclick=()=>{ m.close(); fbForm(); }; if($("#mrWa")) $("#mrWa").href=supWaLink();
  m.box.querySelectorAll("[data-fbs]").forEach(b=>b.onclick=()=>guard(async()=>{ const id=b.dataset.fbs; const inp=m.box.querySelector("[data-fbf='"+id+"']"); const t=inp.value.trim(); if(!t) return; const x=MYFB.find(y=>y.id===id); if(!x) return;
    const upd={replies:(x.replies||[]).concat([{by:"user",text:t.slice(0,2000),at:Date.now()}]),adminUnread:true}; try{ await supDb().doc("u/"+uid+"/fb/"+id).update(upd); }catch(e){ if(e&&typeof e==="object") e.__op="write"; throw e; } Object.assign(x,upd); try{ await supDb().doc("u/"+uid).update({fbAt:Date.now()}); }catch(e){} m.close(); myReports(); toast(T("Sent")); }));
  const un=MYFB.filter(x=>x.unread); if(un.length){ un.forEach(x=>{ x.unread=false; supDb().doc("u/"+uid+"/fb/"+x.id).update({unread:false}).catch(()=>{}); }); paintSupBadges(); }
}
/*@{web
// the online edition: a report goes to the table of reports on the server (report_send). What cannot go now is kept on this device and goes by itself; another account on this device never sees it. There is no list "My reports": the answer comes by WhatsApp
// mem = there was no room on this device: it is sent as long as the page is open. full = when the server said that twenty of today are there already
const TELL={mem:[],run:null,full:0}, tellKey=()=>"babyRep_"+uid;
const tellRead=()=>{ let L=[]; try{ L=JSON.parse(localStorage.getItem(tellKey())||"[]"); }catch(e){} return (Array.isArray(L)?L:[]).filter(x=>x&&x.id&&x.text).concat(TELL.mem.filter(x=>x.uid===uid)).sort((a,b)=>a.at-b.at); };
// false = no room on this device: it stays in the memory of the page
const tellKeep=x=>{ try{ localStorage.setItem(tellKey(),JSON.stringify(tellRead().filter(y=>!y.uid).concat(x))); return true; }catch(e){ TELL.mem.push(Object.assign({uid},x)); return false; } };
const tellDrop=id=>{ TELL.mem=TELL.mem.filter(x=>x.id!==id); const L=tellRead().filter(x=>!x.uid&&x.id!==id); try{ if(L.length) localStorage.setItem(tellKey(),JSON.stringify(L)); else localStorage.removeItem(tellKey()); }catch(e){} };
// what is being typed and is not sent yet: kept until it goes, however the window was closed. Once it is kept, nothing of it can be lost, so Back and Restart do not ask
const tellDraft=t=>{ const k="babyRepD_"+uid; try{ if(t===undefined) return localStorage.getItem(k)||""; if(t.trim()) localStorage.setItem(k,t); else localStorage.removeItem(k); }catch(e){} return ""; };
// sends what waits, oldest first. One that the server refuses for good does not hold up the others: it is put aside (no) and tried again after a day. "" = all of it is there; full = twenty of today are there already; net = no answer; no = the server answered, but did not take it
const tellAside=x=>{ const m=TELL.mem.find(y=>y.id===x.id), no=Date.now(); if(m) m.no=no; else try{ localStorage.setItem(tellKey(),JSON.stringify(tellRead().filter(y=>!y.uid).map(y=>y.id===x.id?Object.assign(y,{no}):y))); }catch(e){} };
// for the window of Sign out (web_late.js)
const tellLeft=()=>{ const n=tellRead().length; return n?"<p class='wg-note' id='soRep'>"+h(T(n===1?"1 report of a problem is not sent yet. It is sent when you sign in here again.":"{0} reports of a problem are not sent yet. They are sent when you sign in here again.").replace("{0}",n))+"</p>":""; };
const tellSend=()=>TELL.run=TELL.run||(async()=>{ const me=uid, go=async()=>{ for(const x of tellRead()){ if(Math.abs(Date.now()-(x.no||0))<864e5) continue; if(uid!==me||(GATE().who()||me)!==me) return "no"; const r=await withTO(Promise.resolve(GATE().sb.rpc("report_send",{p_kind:"problem",p_text:x.text,p_info:x.info})),30000);
      if(r.error){ const e=Object.assign(new Error(r.error.message||"refused"),{code:r.error.code,status:r.status}); if(r.status>=400&&r.status<500&&![401,402,403,404,405,408,425,429].includes(r.status)&&!GATE().now.whyOf(e)){ tellAside(x); continue; } throw e; } if(r.data==="full"){ TELL.full=Date.now(); return "full"; } tellDrop(x.id); } return ""; };
  try{ return navigator.locks?await navigator.locks.request("babyRep",go):await go(); }catch(e){ return netErr(e)&&!e.status?"net":"no"; }finally{ TELL.run=null; } })();
const tellWaits=()=>{ if(uid&&profile&&!GATE().open&&!noLine()&&Date.now()-TELL.full>36e5&&tellRead().length) tellSend(); };
GATE().heard.push(()=>setTimeout(tellWaits,1500)); { const _cb=continueBoot; continueBoot=async function(){ const r=await _cb.apply(this,arguments); setTimeout(tellWaits,3000); return r; }; }
const TELL_SAY={"":"Sent.",net:"No internet. The text is kept on this device and is sent by itself when the connection is back.",full:"You have sent 20 reports today. This one is kept on this device and is sent tomorrow.",no:"The server did not take it now. The text is kept on this device and is sent later.",lost:"This device has no room to keep the text. Leave the app open until it is sent."};
fbForm=function(pre){ if(!profile) return toast(T("Sign in first.")); const err=pre&&pre.err&&String(pre.err.msg||"").slice(0,200)||"", i=GATE().info(), prog=[{windows:"Windows",android:"Android"}[i.kind],i.program].filter(Boolean).join(" ");
  const info={version:GATE().page.name,page:i.page,kind:i.kind,program:i.program,device:i.device,screen:[view,view==="project"?tab:""].filter(Boolean).join(" "),lang:LANG,size:innerWidth+"x"+innerHeight}; if(err) info.code=err;
  const L=[["Version",info.version],["Program",prog],["Device",i.device],["Screen",info.screen+" · "+info.size],["Language",LANG],["Error",err]].filter(x=>x[1]);
  const m=modalShell(T("Report a problem"),"<label class='fld'><span>"+h(T("What happened?"))+"</span><textarea id='rpText' rows='5' maxlength='4000' placeholder='"+h(T("e.g. When I press Save in a room nothing happens"))+"'></textarea></label>"+(err?"<div class='fb-err'><b>"+h(T("Error"))+"</b><code class='notr' dir='ltr'>"+h(err)+"</code></div>":"")+
    "<label class='chk rp-chk'><input type='checkbox' id='rpInfo' checked> "+h(T("With technical details"))+"</label><details class='fb-det'><summary>"+h(T("See what is sent"))+"</summary><div class='rp-l'>"+L.map(x=>"<div>"+h(T(x[0]))+": <bdi class='notr' dir='ltr'>"+h(x[1])+"</bdi></div>").join("")+"</div></details>",{ok:T("Send")}), $=q=>m.box.querySelector(q), shut=()=>m.close(); m.box.classList.add("tap");
  m.box.querySelectorAll("[data-x]").forEach(b=>b.onclick=shut); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape") shut(); }); $("#rpText").value=tellDraft(); $("#rpText").addEventListener("input",e=>{ const t=e.target; tellDraft(t.value); if(tellDraft()===t.value) t.defaultValue=t.value; }); $("#rpText").focus();
  $("[data-ok]").onclick=async()=>{ const text=$("#rpText").value.replace(/\u0000|[\ud800-\udbff](?![\udc00-\udfff])/g,"").trim(), on=$("#rpInfo").checked; if(text.length<3){ $("#rpText").focus(); return toast(T("Please describe it in a few words")); }
    const x={id:oqId(),at:Date.now(),text,info:on?info:{}}, kept=tellKeep(x), wa=GATE().wa(latinDigits(["B.A.B.Y BOQ · "+T("Report a problem"),text.length>1500?text.slice(0,1500)+"…":text,on&&L.map(y=>T(y[0])+": "+y[1]).join("\n")].filter(Boolean).join("\n\n")));
    tellDraft(""); m.box.querySelector(".modal-b").innerHTML="<p id='rpDone' role='status'>"+h(T("Sending…"))+"</p>"+(wa?"<p class='muted'>"+h(T("For a picture, write to us on WhatsApp."))+"</p><div>"+GATE().waBtn("help","big")+"</div>":""); const a=$("a.wa"); if(a) a.href=wa;
    const c=$(".modal-f [data-x]"), ok=$("[data-ok]"); if(c) c.remove(); ok.textContent=T("Close"); ok.onclick=shut; ok.focus();
    const left=()=>tellRead().some(y=>y.id===x.id); let r=noLine()?(netWhy()?"no":"net"):await tellSend(); if(!r&&left()) r=await tellSend();   // one was on its way already and did not know this one
    const mine=left(); if($("#rpDone")) $("#rpDone").textContent=T(TELL_SAY[!mine?"":!kept?"lost":r||"no"]); }; };
//@}*/
/* ---------- what's new ---------- */
//@{full
function whatsNew(){ const cur=RELEASES[0];
  const body="<div class='wn'><p class='wn-v'>"+h(T("Version {0}").replace("{0}",verLabel(cur.v)))+"</p><ul class='wn-l'>"+cur.items.map(t=>"<li>"+h(T(t))+"</li>").join("")+"</ul>"+
    RELEASES.slice(1).map(r=>"<details class='wn-old'><summary>"+h(T("Version {0}").replace("{0}",verLabel(r.v)))+"</summary><ul class='wn-l'>"+r.items.map(t=>"<li>"+h(T(t))+"</li>").join("")+"</ul></details>").join("")+
    "<p class='hint'>"+h(T("Something not working as expected? Use “Report a problem” in the account menu."))+"</p></div>";
  const m=modalShell(T("What's new"),body,{ok:T("Got it"),cancel:false}); m.box.querySelectorAll("[data-x],[data-ok]").forEach(b=>b.onclick=m.close);
  try{ localStorage.setItem("babyVerSeen",String(APP_VER)); }catch(e){} }
function maybeWhatsNew(){ let seen=0; try{ seen=+(localStorage.getItem("babyVerSeen")||0); }catch(e){ return; }
  if(seen>=APP_VER) return; if(!profile||!projects.length||Date.now()-num(profile.createdAt)<36e5){ try{ localStorage.setItem("babyVerSeen",String(APP_VER)); }catch(e){} return; }
  setTimeout(()=>{ if(document.querySelector(".modal-ov")||view==="worker") return; whatsNew(); },1400); }
//@}
/* ---------- badges, footer, account menu ---------- */
//@{full
const GUIDE_URL="https://claude.ai/artifact/VQXfwT9duGP7fquoXKvcvW";
//@}

function paintSupBadges(){
  const ab=document.querySelector("#tbActions [data-act=admin]"); if(ab){ let n=ab.querySelector(".sup-n"); if(supOpen>0){ if(!n){ n=document.createElement("span"); n.className="sup-n"; ab.appendChild(n); } n.textContent=supOpen; ab.title=T("New reports from users")+": "+supOpen; } else if(n) n.remove(); }
  const acc=document.querySelector("[data-act=account]"); if(acc){ let d=acc.querySelector(".acc-dot"); const u=myUnread(); if(u){ if(!d){ d=document.createElement("span"); d.className="acc-dot"; acc.appendChild(d); } d.title=T("New answer from support"); } else if(d) d.remove(); }
//@{full
  const f=document.querySelector("footer.foot"); if(f&&!f.querySelector(".foot-ver")){ const s=document.createElement("span"); s.className="foot-ver"; s.innerHTML="v"+verLabel(APP_VER)+" · <button class='linkbtn' data-act='whatsNew'>"+h(T("What's new"))+"</button> · <button class='linkbtn' data-act='reportProblem'>"+h(T("Report a problem"))+"</button> · <a class='linkbtn' href='"+GUIDE_URL+"' target='_blank' rel='noopener noreferrer'>"+h(T("User guides (PDF)"))+"</a>"; f.appendChild(s); }
//@}
//@{boq
  const f=document.querySelector("footer.foot"); if(f&&!f.querySelector(".foot-ver")){ const s=document.createElement("span"); s.className="foot-ver"; s.innerHTML="v"+verLabel(APP_VER)+" · <button class='linkbtn' data-act='reportProblem'>"+h(T("Report a problem"))+"</button>"; f.appendChild(s); }
//@}
}
{ const _r=render; render=function(){ _r(); try{ paintSupBadges(); }catch(e){} }; }
async function countAdminOpen(){ if(!isOwnerUser) return; try{ const s=await db.collection("u").get(); supOpen=s.docs.reduce((a,d)=>a+num(d.data().fbOpen),0)+s.docs.filter(d=>{ const x=d.data(); return x.fbAt&&x.fbAt>(+localStorage.getItem("babyAdmSeen")||0)&&!num(x.fbOpen); }).length; }catch(e){} paintSupBadges(); }
{ const _cb=continueBoot; continueBoot=async function(){ starting=true; try{ return await _cb.apply(this,arguments); } finally{ starting=false; } }; }   // a link pasted meanwhile waits (hashGo in actions.js)
//@{full
{ const _cb=continueBoot; continueBoot=async function(){ const r=await _cb.apply(this,arguments); try{ await loadSupport(); }catch(e){} setTimeout(()=>{ loadMyFb(); countAdminOpen(); },1500); try{ maybeWhatsNew(); }catch(e){} return r; }; }
//@}
//@{boq
{ const _cb=continueBoot; continueBoot=async function(){ const r=await _cb.apply(this,arguments); try{ await loadSupport(); }catch(e){} return r; }; }
//@}
// account menu: new items (the menu is built in openAccountMenu; we add ours just before "Sign out")
{ const _om=openAccountMenu; openAccountMenu=function(btn){ _om(btn); const m=document.getElementById("accMenu"); if(!m) return; const sep=m.querySelector(".am-sep"); if(!sep) return;
  const ic=p=>"<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>"+p+"</svg>";
  const u=myUnread(); let s="<div class='am-sep'></div>";
  if(profile) s+="<button role='menuitem' data-am2='report'>"+ic("<path d='M12 9v4M12 17h.01'/><path d='M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z'/>")+h(T("Report a problem"))+"</button>";
//@{full
  if(profile) s+="<button role='menuitem' data-am2='mine'>"+ic("<path d='M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z'/>")+h(T("My reports"))+(u?"<span class='am-badge'>"+u+"</span>":"")+"</button>";
//@}
  if(SUP.wa) s+="<a role='menuitem' class='am-a' target='_blank' rel='noopener noreferrer' data-am2='wa'>"+ic("<path d='M3 21l1.7-5A8.5 8.5 0 1112 20.5a8.4 8.4 0 01-4-1z'/><path d='M9 9.5c.5 2 2.5 4 4.5 4.5l1-1.2 2 .9c-.3 1.2-1.3 1.8-2.4 1.6C11 14.6 9.4 13 8.7 10.2 8.5 9.1 9.1 8.1 10.3 7.8l.9 2z'/>")+h(T("WhatsApp support"))+"</a>";
//@{full
  s+="<a role='menuitem' class='am-a' target='_blank' rel='noopener noreferrer' data-am2='guide' href='"+GUIDE_URL+"'>"+ic("<path d='M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5z'/><path d='M4 19.5A2.5 2.5 0 006.5 22H20v-5'/>")+h(T("User guides (PDF)"))+"</a>";
//@}
//@{full
  s+="<button role='menuitem' data-am2='new'>"+ic("<path d='M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z'/>")+h(T("What's new"))+"</button><div class='am-ver'>B.A.B.Y Engineering · "+h(T("Version {0}").replace("{0}",verLabel(APP_VER)))+"</div>";
//@}
//@{boq
  s+="<div class='am-ver'>B.A.B.Y BOQ · "+h(T("Version {0}").replace("{0}",verLabel(APP_VER)))+"</div>";
//@}
  sep.insertAdjacentHTML("beforebegin",s); const wa=m.querySelector("[data-am2=wa]"); if(wa) wa.href=supWaLink();
//@{full
  m.querySelectorAll("[data-am2]").forEach(b=>b.addEventListener("click",e=>{ e.stopPropagation(); const k=b.dataset.am2; if(k==="guide"){ setTimeout(closeAccountMenu,0); return; } closeAccountMenu(); if(k==="report") fbForm(); else if(k==="mine") myReports(); else if(k==="new") whatsNew(); }));
//@}
//@{boq
  m.querySelectorAll("[data-am2]").forEach(b=>b.addEventListener("click",e=>{ e.stopPropagation(); const k=b.dataset.am2; closeAccountMenu(); if(k==="report") fbForm(); }));
//@}
  { const r=btn.getBoundingClientRect(); const mb=m.getBoundingClientRect(); if(mb.bottom>innerHeight-8){ m.style.maxHeight=(innerHeight-r.bottom-16)+"px"; m.style.overflow="auto"; } } }; }
/* ---------- admin: reports, errors, support settings ---------- */
async function loadAdminReports(){ ADM_FB=[]; ADM_ERR=[];
  await Promise.all(adminUsers.filter(u=>u.fbAt||u.errAt).map(async u=>{
    if(u.fbAt){ try{ const s=await db.collection("u/"+u.id+"/fb").get(); s.docs.forEach(d=>ADM_FB.push(Object.assign({id:d.id,uid:u.id,uname:u.username,uName:u.name},d.data()))); }catch(e){} }
    if(u.errAt){ try{ const s=await db.collection("u/"+u.id+"/err").get(); s.docs.forEach(d=>ADM_ERR.push(Object.assign({id:d.id,uid:u.id,uname:u.username},d.data()))); }catch(e){} } }));
  ADM_FB.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)); ADM_ERR.sort((a,b)=>(b.at||0)-(a.at||0));
  supOpen=ADM_FB.filter(x=>x.status==="new"||x.adminUnread).length; try{ localStorage.setItem("babyAdmSeen",String(Date.now())); }catch(e){} }
{ const _oa=openAdmin; openAdmin=async function(){ await _oa(); if(view!=="admin") return; await loadAdminReports(); render(); }; }
function errGroups(){ const g={}; ADM_ERR.forEach(e=>{ const k=e.msg; (g[k]=g[k]||{msg:k,list:[],users:new Set(),vers:new Set()}); g[k].list.push(e); g[k].users.add(e.uname); if(e.ctx&&e.ctx.ver) g[k].vers.add(e.ctx.ver); }); return Object.values(g).sort((a,b)=>b.list[0].at-a.list[0].at); }
function admRepBody(){
  if(admRep==="errors"){ const gs=errGroups();
    if(!gs.length) return "<div class='empty-card'><h3>"+h(T("No errors recorded"))+"</h3><p>"+h(T("When something fails on a user's screen it appears here automatically, even if they do not report it."))+"</p></div>";
    return "<p class='hint'>"+h(T("Errors are grouped by message. Clear a group once it is fixed."))+"</p>"+gs.map((g,i)=>{ const e=g.list[0]; const c=e.ctx||{}; return "<div class='card fb-c'><div class='fb-h'><b class='num'>×"+g.list.length+"</b><code class='er-m'>"+h(g.msg)+"</code><span class='grow'></span><button class='btn small ghost' data-act='admErrClear' data-i='"+i+"'>"+h(T("Clear"))+"</button></div>"+
      "<span class='muted small'>"+h(T("Users")+": "+[...g.users].map(u=>"@"+u).join(", ")+" · "+T("last")+" "+fmtWhen(e.at)+" · v"+[...g.vers].map(verLabel).join(", v"))+"</span><span class='small'>"+h(T("Screen")+": "+[c.view,c.tab,c.sc,c.wkTab].filter(Boolean).join(" › ")+(c.project?" · "+c.project:"")+(c.lang?" · "+c.lang:"")+(c.screen?" · "+c.screen:""))+"</span>"+
      (e.stack?"<details class='fb-det'><summary>"+h(T("Technical details"))+"</summary><pre>"+h(e.stack)+"</pre></details>":"")+"</div>"; }).join(""); }
  const list=ADM_FB.filter(x=>admFbF==="all"||(admFbF==="new"?(x.status==="new"||x.adminUnread):x.status===admFbF));
  let s="<div class='card sup-set'><div class='card-h'><h3>"+h(T("Support contact"))+"</h3></div><div class='row-fields'><label class='fld'><span>"+h(T("WhatsApp number for support"))+"</span><input id='supWa' inputmode='tel' value='"+h(HELD["~supWa"]==null?SUP.wa:HELD["~supWa"])+"'"+hold("~supWa")+" placeholder='+964 750 123 4567'></label><label class='fld'><span>"+h(T("Name shown on replies"))+"</span><input id='supName' value='"+h(HELD["~supName"]==null?SUP.name:HELD["~supName"])+"'"+hold("~supName")+" placeholder='"+h(T("Support team"))+"'></label><button class='btn' data-act='supSave'>"+h(T("Save"))+"</button></div><p class='hint'>"+h(T("Everyone sees a “WhatsApp support” link in the account menu when a number is set. Only you can change it."))+"</p></div>";
  s+="<div class='seg'>"+[["new","New"],["working","Working on it"],["fixed","Fixed"],["all","All"]].map(f=>"<button class='"+(admFbF===f[0]?"on":"")+"' data-act='admFbF' data-v='"+f[0]+"'>"+h(T(f[1]))+" <span class='num'>"+(f[0]==="all"?ADM_FB.length:f[0]==="new"?ADM_FB.filter(x=>x.status==="new"||x.adminUnread).length:ADM_FB.filter(x=>x.status===f[0]).length)+"</span></button>").join("")+"</div>";
  if(!list.length) return s+"<div class='empty-card'><h3>"+h(T("Nothing here"))+"</h3><p>"+h(T("Reports from users appear here, newest first."))+"</p></div>";
  return s+list.map(x=>{ const st=FB_ST[x.status]||FB_ST.new; const ty=FB_TY[x.type||"problem"]; const c=x.ctx;
    return "<div class='card fb-c"+(x.adminUnread?" unread":"")+"'><div class='fb-h'><span>"+ty[0]+"</span><b>"+h(T(ty[1]))+"</b><button class='lnk' data-act='adminUser' data-id='"+h(x.uid)+"'>@"+h(x.uname)+"</button><span class='muted small'>"+h((x.uName||"")+" · "+fmtWhen(x.createdAt)+" · v"+(x.ver?verLabel(x.ver):"?"))+"</span><span class='grow'></span>"+
      "<select data-chg='admFbSt' data-uid='"+h(x.uid)+"' data-id='"+h(x.id)+"' aria-label='"+h(T("Status"))+"'>"+Object.keys(FB_ST).map(k=>"<option value='"+k+"'"+(x.status===k?" selected":"")+">"+h(T(FB_ST[k][1]))+"</option>").join("")+"</select></div>"+
      "<p class='fb-t'>"+h(x.text)+"</p>"+(x.expect?"<p class='small'><b>"+h(T("Expected"))+":</b> "+h(x.expect)+"</p>":"")+photoGrid(x.shots)+
      (c?"<details class='fb-det'><summary>"+h(T("Technical details"))+"</summary><pre>"+h(ctxText(c)+((x.errs||[]).length?"\n\n"+T("Recent errors")+":\n"+x.errs.map(e=>"• "+e.msg+(e.stack?"\n"+e.stack.split("\n").slice(0,4).join("\n"):"")).join("\n"):""))+"</pre></details>":"")+
      fbThread(x)+"<div class='fb-rep'><textarea rows='2' data-fbr='"+h(x.id)+"'"+hold("fb"+x.id)+" placeholder='"+h(T("Write a reply to the user…"))+"'>"+h(HELD["fb"+x.id]||"")+"</textarea><button class='btn small' data-act='admFbReply' data-uid='"+h(x.uid)+"' data-id='"+h(x.id)+"'>"+h(T("Send reply"))+"</button></div></div>"; }).join("");
}
async function admFbUpdate(x,upd){ await db.doc("u/"+x.uid+"/fb/"+x.id).update(upd); Object.assign(x,upd); const open=ADM_FB.filter(y=>y.uid===x.uid&&y.status==="new").length; try{ await db.doc("u/"+x.uid).update({fbOpen:open}); }catch(e){} supOpen=ADM_FB.filter(y=>y.status==="new"||y.adminUnread).length; }
{ const _ra=renderAdmin; renderAdmin=function(){ const s=_ra(); if(adminSel) return s; const n=ADM_FB.filter(x=>x.status==="new"||x.adminUnread).length, ne=errGroups().length;
  const seg="<div class='seg adm-seg'><button class='"+(admRep==="accounts"?"on":"")+"' data-act='admRep' data-v='accounts'>"+h(T("Accounts"))+"</button><button class='"+(admRep==="reports"?"on":"")+"' data-act='admRep' data-v='reports'>"+h(T("Reports"))+(n?" <span class='sup-n'>"+n+"</span>":"")+"</button><button class='"+(admRep==="errors"?"on":"")+"' data-act='admRep' data-v='errors'>"+h(T("Errors"))+(ne?" <span class='num'>("+ne+")</span>":"")+"</button></div>";
  const i=s.indexOf("</section>"); const head=i>0?s.slice(0,i+10):""; if(admRep==="accounts") return head+seg+(i>0?s.slice(i+10):s); return head+seg+admRepBody(); }; }
//@{full
Object.assign(ACT,{ reportProblem:()=>fbForm(), whatsNew:()=>whatsNew(), myReports:()=>myReports(),
//@}
//@{boq
Object.assign(ACT,{ reportProblem:()=>fbForm(), myReports:()=>myReports(),
//@}
  admRep:d=>{ admRep=d.v; heldOff(); render(); }, admFbF:d=>{ admFbF=d.v; render(); },
  admFbReply:async d=>{ const x=ADM_FB.find(y=>y.id===d.id&&y.uid===d.uid); if(!x) return; const ta=document.querySelector("[data-fbr='"+d.id+"']"); const t=ta&&ta.value.trim(); if(!t) return toast(T("Write the reply first"));
    const replies=(x.replies||[]).concat([{by:"admin",text:t.slice(0,3000),at:Date.now()}]); await admFbUpdate(x,{replies,unread:true,adminUnread:false,status:x.status==="new"?"working":x.status}); delete HELD["fb"+d.id]; render(); toast(T("Reply sent")); },
  admErrClear:async d=>{ const g=errGroups()[+d.i]; if(!g) return; for(const e of g.list){ try{ await db.doc("u/"+e.uid+"/err/"+e.id).delete(); }catch(x){} } ADM_ERR=ADM_ERR.filter(e=>e.msg!==g.msg); render(); toast(T("Cleared")); },
  supSave:async()=>{ const wa=document.getElementById("supWa").value.trim(), nm=document.getElementById("supName").value.trim(); if(wa&&waDigits(wa).length<8) return toast(T("Enter the full number with country code, e.g. +964 750 123 4567")); SUP={wa,name:nm}; await db.doc("cfg/app").set({wa,name:nm,updatedAt:Date.now()}); heldOff(); render(); toast(T("Saved")); } });
Object.assign(CHG,{ admFbSt:async el=>{ const x=ADM_FB.find(y=>y.id===el.dataset.id&&y.uid===el.dataset.uid); if(!x) return; await admFbUpdate(x,{status:el.value,adminUnread:false,unread:true}); render(); } });
["reportProblem","whatsNew","myReports","admRep","admFbF","admFbReply","admErrClear","supSave"].forEach(a=>RO_ACTS.add(a)); RO_CHG.add("admFbSt");
