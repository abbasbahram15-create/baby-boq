/* ============================================================
   UTIL
   ============================================================ */
function h(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
/* ---------- 3.2.3: the gate ----------
   Everything that becomes page passes here (innerHTML, insertAdjacentHTML, outerHTML), and every paper that is saved. Most of what the app shows was stored by other people:
   it may show, but it never runs. The app itself writes no on… attribute, no script, no frame and no address that is a program, so its own pages pass untouched.
   The first line is a quick look at the text; only what looks like a program is taken apart, before the browser sees it. h() stays the rule for every stored value. */
const GATE_RUN=/[\s"'\/]on[a-z]+\s*=|<(?:script|iframe|frame|object|embed|base|meta|link|animate|set)\b|[\s"'\/:](?:href|src|(?:form)?action|srcdoc)\s*=\s*(?:"(?!https?:\/\/|blob:|data:image\/|data:application\/pdf|mailto:|tel:|\/_blob\/|#|")|'(?!https?:\/\/|blob:|data:image\/|data:application\/pdf|mailto:|tel:|\/_blob\/|#|')|(?!["'\s>]|https?:\/\/|blob:|data:image\/|data:application\/pdf|mailto:|tel:|\/_blob\/|#))/i;
// an address people may open: a web page, a file of the app (the storage of claude.ai gives it the address /_blob/<id>), a picture or a PDF. Everything else becomes an empty text
// 3.2.3: a file that can run a program when it is opened (a web page, an SVG picture, a script) is neither sent nor opened. Everything else is sent with a type from this list, so the browser never guesses
const FILE_TYPES={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",gif:"image/gif",heic:"image/heic",heif:"image/heif",bmp:"image/bmp",tif:"image/tiff",tiff:"image/tiff",pdf:"application/pdf",txt:"text/plain",md:"text/plain",csv:"text/csv",zip:"application/zip",mp4:"video/mp4",m4v:"video/mp4",mov:"video/quicktime",webm:"video/webm",
  doc:"application/msword",xls:"application/vnd.ms-excel",ppt:"application/vnd.ms-powerpoint",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",odt:"application/vnd.oasis.opendocument.text",ods:"application/vnd.oasis.opendocument.spreadsheet",odp:"application/vnd.oasis.opendocument.presentation"};
const fileRuns=(name,type)=>/\.(?:[xsp]?html?|xht|mht(?:ml)?|svgz?|xml|xslt?|[mc]?jsx?|tsx?|swf|hta|htc|vbs|wsf|jar|php\d?|aspx?|jsp|exe|msi|bat|cmd|scr|ps1)[\s.]*$/i.test(String(name||""))||/html|svg|xml(?!formats)|script|x-shockwave|x-msdownload|x-sh\b/i.test(String(type||""));
const FILE_NO="This kind of file is not accepted. Send a picture, a PDF, or an Office file.";
const filesOk=L=>[...L].filter(f=>{ if(!fileRuns(f.name,f.type)) return true; toast(T(FILE_NO)+" "+f.name,7000); return false; });
const sentAs=f=>{ const name=String(f.name||""), t=String(f.type||"").split(";")[0].toLowerCase(), e=(/\.([a-z0-9]+)$/i.exec(name)||[])[1], type=e&&Object.prototype.hasOwnProperty.call(FILE_TYPES,e.toLowerCase())?FILE_TYPES[e.toLowerCase()]:Object.values(FILE_TYPES).includes(t)?t:"application/octet-stream"; if(fileRuns(name,f.type)) throw new Error("file type not accepted"); return f.type===type?f:name&&typeof File==="function"?new File([f],name,{type}):new Blob([f],{type}); };
const safeAssets=c=>c&&{upload:async b=>c.upload(sentAs(b)),delete:id=>c.delete(id)};
//@{full
// the address of a stored file, "" when it is one of those. Records of others name them too
const fileUrl=x=>{ const u=x?mrSafeUrl(x.url):""; return u&&!fileRuns(x.name,x.mime)&&!fileRuns(u.split(/[?#]/)[0])&&!/^data:image\/svg/i.test(u)?u:""; };
const fileLink=x=>{ const u=fileUrl(x); return u?" href='"+h(u)+"' target='_blank' rel='noopener noreferrer'":""; };
//@}
const mrSafeUrl=u=>{ u=String(u||"").trim(); return /^(https?:\/\/|blob:|data:image\/|data:application\/pdf|\/_blob\/)/i.test(u)?u:""; };
function gateClean(root){ let n=0; root.querySelectorAll("script,iframe,frame,object,embed,base,animate,set,meta[http-equiv],link,template,noscript,noembed,noframes,xmp,plaintext,math").forEach(e=>{ e.remove(); n++; });
  const ok=u=>{ try{ const x=new URL(u,"https://page.invalid/"); return /^(https?|blob|mailto|tel):$/.test(x.protocol)||/^data:(image\/|application\/pdf)/i.test(x.href); }catch(e){ return false; } };
  const w=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT); for(let e=w.nextNode();e;e=w.nextNode()) for(const t of [...e.attributes]) if(/^on/i.test(t.name)||/^(.*:)?(href|src|action|formaction|srcdoc|from|to|values)$/i.test(t.name)&&!ok(t.value)){ e.removeAttributeNode(t); n++; }
  return n; }
{ const P=Element.prototype, I=Object.getOwnPropertyDescriptor(P,"innerHTML"), O=Object.getOwnPropertyDescriptor(P,"outerHTML"), ins=P.insertAdjacentHTML, SVG="http://www.w3.org/2000/svg";
  const parts=(v,at)=>{ const t=document.createElement("template"), svg=at&&at.namespaceURI===SVG&&at.localName!=="foreignObject"; I.set.call(t,svg?"<svg>"+v+"</svg>":v); gateClean(t.content); return svg?[...t.content.firstChild.childNodes]:[...t.content.childNodes]; };
  const bad=v=>GATE_RUN.test(v), plain=e=>/^(textarea|title|style)$/.test(e.localName), set=(k,d,f)=>Object.defineProperty(P,k,{configurable:true,enumerable:true,get:d.get,set(v){ v=v==null?"":String(v); if(!bad(v)||k==="innerHTML"&&plain(this)) return d.set.call(this,v); f(this,v); }});   // in these three a text stays a text
  set("innerHTML",I,(e,v)=>(e.localName==="template"?e.content:e).replaceChildren(...parts(v,e))); set("outerHTML",O,(e,v)=>e.replaceWith(...parts(v,e.parentNode)));
  P.insertAdjacentHTML=function(where,v){ v=String(v); if(!bad(v)) return ins.call(this,where,v); const w=String(where).toLowerCase(), out=w==="beforebegin"||w==="afterend"; ({beforebegin:"before",afterbegin:"prepend",beforeend:"append",afterend:"after"})[w]&&this[{beforebegin:"before",afterbegin:"prepend",beforeend:"append",afterend:"after"}[w]](...parts(v,out?this.parentNode:this)); }; }
// a paper as a file: looked through whole, and written again only when something had to go. The browser that opens it later may read it differently from this one, so the paper itself also forbids every program
function paper(html){ html=latinDigits(html); const d=new DOMParser().parseFromString(html,"text/html"); if(gateClean(d)) html="<!doctype html>"+d.documentElement.outerHTML;
  return new Blob([html.replace(/<head>|$/,m=>m+"<meta http-equiv='Content-Security-Policy' content=\"script-src 'none'; object-src 'none'; base-uri 'none'\">")],{type:"text/html"}); }
// a stored value used as a class name is printed only when it is on the fixed list; anything else becomes the fallback (3.2.1)
function oneOf(v,list,fb){ return list.indexOf(v)>=0?v:fb; }
function r2(n){ return Math.round(((+n)||0)*100+Number.EPSILON)/100; }
function num(v,d){ const x=parseFloat(v); return isFinite(x)?x:(d==null?0:d); }
//@{web
// a price for one unit as a box shows it: 0.345 $ stays 0.345, only the crumbs of the computer behind the sixth decimal go
function price6(n){ return +num(n).toFixed(6); }
//@}
/* ---------- 3.2.3: boxes for numbers ----------
   They are text boxes with the number keyboard. What a person types stays on the screen as typed (1,200 · 12,5 · ١٢٫٥), and .value gives the plain number to whoever asks (readNum, rules_core.js). A browser's own number box throws a comma away and makes 125 out of 12,5; Arabic digits leave it empty.
   What is no number never reaches the app: the event stops here, the box turns red and a sentence says why; a window does not close over it. */
// SIZEBOX: metres and percentages, where a comma is always the decimal mark. nbox(label): the right one of the two
const NUMBOX="type='text' inputmode='decimal' autocomplete='off' data-n", SIZEBOX=NUMBOX+"='m'", nbox=label=>/\(m\)|[%٪]/.test(label)?SIZEBOX:NUMBOX, nbText=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value");
const isNb=e=>e&&e.nodeName==="INPUT"&&e.hasAttribute("data-n"), nbRead=e=>readNum(nbText.get.call(e),{m:e.dataset.n==="m"}), nbNo=b=>toast(b.dataset.nm?T("Check the number: {0}.").replace("{0}",()=>T(b.dataset.nm)):T(nbBad(b)||"Write the number in digits, for example 12.5."),4000), nbRaw=e=>isNb(e)?nbText.get.call(e):e.value;
// what is wrong with the number in a box, "" = nothing. min='0': a minus makes no sense there; max='100': a percentage. The other limits (at least 1 floor) are put right by the app itself, as before
const nbBad=b=>{ const v=nbRead(b), pct=b.min==="0"&&b.max==="100"; return v===null?"Write the number in digits, for example 12.5.":pct?okPct(v):b.min!==""&&+b.min>=0?okPlus(v):""; };
// Turkish, German and many other browsers and people write 2,350 for 2.35
const nbComma=(()=>{ try{ return new Intl.NumberFormat(navigator.language).formatToParts(1.5).some(p=>p.type==="decimal"&&p.value===","); }catch(e){ return false; } })();
Object.defineProperty(HTMLInputElement.prototype,"value",{configurable:true,enumerable:nbText.enumerable,get(){ return this.hasAttribute("data-n")?nbRead(this)||"":nbText.get.call(this); },set(v){ nbText.set.call(this,v); }});
window.addEventListener("input",e=>{ const b=e.target; if(!isNb(b)) return; if(nbRead(b)===null) e.stopImmediatePropagation(); else b.removeAttribute("aria-invalid"); },true);
window.addEventListener("change",e=>{ const b=e.target; if(!isNb(b)) return; b.__step=false; const was=nbText.get.call(b), v=nbRead(b); if(nbBad(b)){ e.stopImmediatePropagation(); b.setAttribute("aria-invalid","true"); nbNo(b); return; } b.removeAttribute("aria-invalid"); if(was!==v) nbText.set.call(b,v);
  if(e.isTrusted&&b.dataset.n!=="m"&&/^[1-9]\d{0,2}\.\d{3}$/.test(v)) toast(T("{0} is read with a decimal point. For thousands write {1}.").replace("{0}",()=>v).replace("{1}",()=>v.replace(".","")),4000);
  const one=latinDigits(was).trim(); if(e.isTrusted&&b.dataset.n!=="m"&&(nbComma||LANG==="tr")&&/^[1-9]\d{0,2},\d{3}$/.test(one)) toast(T("{0} is read as {1}. For a decimal write {2}.").replace("{0}",()=>one).replace("{1}",()=>v).replace("{2}",()=>one.replace(",",".")),4000); },true);
// in the page it holds everything that works with the figures (pay, issue, print, send); looking round, deleting and Undo go on
const nbFree=a=>CONV_ACTS.has(a)||/^(undo|redo|payWeek)$|^del[A-Z]|Del([A-Z]|$)/.test(a);
window.addEventListener("click",e=>{ if(!e.target.closest) return; const win=e.target.closest(".modal-ov"), ok=e.target.closest(".modal [data-ok]"), act=!win&&e.target.closest("[data-act]"), at=ok?ok.closest(".modal"):act&&!nbFree(act.dataset.act)?document.getElementById("main"):null, b=at&&[...at.querySelectorAll("input[data-n]")].find(x=>x.getClientRects().length&&(nbRead(x)===null||(ok&&x.value!==x.defaultValue||x.hasAttribute("aria-invalid"))&&nbBad(x))); if(b){ e.stopImmediatePropagation(); e.preventDefault(); b.setAttribute("aria-invalid","true"); b.focus(); nbNo(b); } },true);
// the arrow keys count as before: by the step of the box, within its limits; saved when the box is left
window.addEventListener("keydown",e=>{ const b=e.target, up=e.key==="ArrowUp"; if(!up&&e.key!=="ArrowDown"||!isNb(b)||b.readOnly||e.altKey||e.ctrlKey||e.metaKey) return; e.preventDefault(); const lo=b.min===""?-Infinity:num(b.min), hi=b.max===""?Infinity:num(b.max), st=num(b.step)||1, from=isFinite(lo)?lo:0, n=(num(b.value)-from)/st, any=!num(b.step);
  const v=Math.min(hi,Math.max(lo,any?num(b.value)+(up?1:-1):from+st*(up?Math.floor(n+1e-9)+1:Math.ceil(n-1e-9)-1))); if(v===num(b.value)&&b.value!=="") return; nbText.set.call(b,String(+v.toFixed(6))); b.__step=true; b.dispatchEvent(new Event("input",{bubbles:true})); },true);
// a key held down is one key press: a question that opens meanwhile is not answered by it
window.addEventListener("keydown",e=>{ if(e.key==="Enter"&&e.repeat&&e.target.closest&&e.target.closest(".modal")&&e.target.nodeName!=="TEXTAREA") e.preventDefault(); },true);
window.addEventListener("focusout",e=>{ if(isNb(e.target)&&e.target.__step) e.target.dispatchEvent(new Event("change",{bubbles:true})); },true);
function fmt(n,d){ d=(d==null)?2:d; return nf(n,0,d); }
// every text cell of an Excel file in 1, 2, 3 (money cells are numbers and stay as they are)
function latinBook(wb){ wb.SheetNames.forEach(n=>{ const ws=wb.Sheets[n]; for(const k in ws) if(ws[k]&&ws[k].t==="s") ws[k].v=latinDigits(ws[k].v); }); return wb; }
function curCode(){ return (P&&P.currency==="IQD")?"IQD":"USD"; }
function fxRate(){ return num(P&&P.fx,1310)||1310; }
/* Each project has a pair of currencies (e.g. IQD + USD, EUR + GBP, TRY + USD).
   Internally the two "slots" keep the names "IQD" (the weaker currency, A) and
   "USD" (the stronger currency, B) so all stored amounts keep working; the
   project's `curs` = [A, B] says which real currencies they are, and fx means
   1 B = fx A. Old projects have no `curs` and are IQD + USD. */
const CUR_INFO={IQD:{sym:"IQD",dec:0,min:0.5,name:"Iraqi dinar"},TRY:{sym:"₺",dec:2,min:0.005,name:"Turkish lira"},USD:{sym:"$",dec:2,min:0.005,name:"US dollar"},EUR:{sym:"€",dec:2,min:0.005,name:"Euro"},GBP:{sym:"£",dec:2,min:0.005,name:"British pound"}};
const CUR_ORDER=["IQD","TRY","USD","EUR","GBP"];
const CUR_PER_USD={IQD:1310,TRY:42,USD:1,EUR:0.86,GBP:0.75}; // only to pre-fill a new project's rate; the user sets the real rate
let CUR_CTX=null;
function okCurs(c){ return Array.isArray(c)&&c.length===2&&c[0]!==c[1]&&c.every(x=>typeof x==="string"&&Object.prototype.hasOwnProperty.call(CUR_INFO,x))?c:null; }   // two currencies the app knows, or null
function projCurs(p){ return okCurs(p&&p.curs)||["IQD","USD"]; }
function cursNow(){ return CUR_CTX||projCurs(P); }
function curOf(slot){ const c=cursNow(); return slot==="USD"?c[1]:c[0]; }
function slotOf(real){ const c=cursNow(); return real===c[0]?"IQD":real===c[1]?"USD":null; }
function withCurs(curs,fn){ const o=CUR_CTX; CUR_CTX=okCurs(curs); try{ return fn(); } finally{ CUR_CTX=o; } }
function curPair(a,b){ return CUR_ORDER.indexOf(a)<=CUR_ORDER.indexOf(b)?[a,b]:[b,a]; }
function defaultFx(curs){ return r2(CUR_PER_USD[curs[0]]/CUR_PER_USD[curs[1]]); }
function fxFmt(v){ v=num(v); return fmt(v,rateDec(v)); }
// approximate value of a project's main-currency amount in IQD (admin statistics only)
function approxIQD(amount,p){ const cs=projCurs(p), main=cs[p&&p.currency==="USD"?1:0]; if(main==="IQD") return num(amount); if(cs[0]==="IQD"&&cs[1]===main) return num(amount)*num(p.fx,1310); return num(amount)*CUR_PER_USD.IQD/CUR_PER_USD[main]; }
// money from several projects (each with its own pair) as {CODE: amount}
function mOf(pot,p){ const m={}; if(!pot) return m; const cs=projCurs(p); m[cs[0]]=num(pot.IQD); m[cs[1]]=(m[cs[1]]||0)+num(pot.USD); return m; }
function mAdd(a,b){ const o=Object.assign({},a); Object.keys(b||{}).forEach(k=>o[k]=num(o[k])+num(b[k])); return o; }
function mNeg(m){ return Object.keys(m).some(c=>num(m[c])<-CUR_INFO[c].min); }
function mUSD(m){ return Object.keys(m).reduce((s,c)=>s+num(m[c])/CUR_PER_USD[c],0); }
function fmtM(m){ const nb=x=>x.replace(/ /g,"\u00A0"); const a=CUR_ORDER.filter(c=>Math.abs(num(m[c]))>=CUR_INFO[c].min).map(c=>nb(moneyReal(c,m[c]))); return a.length?a.join(" + "):"0"; }
function fxLabel(){ return "1 "+curOf("USD")+" = … "+curOf("IQD"); }
function moneyReal(code,n){ const i=CUR_INFO[code]||CUR_INFO.USD; return i.sym+" "+nf(n,i.dec,i.dec); }
function cur(){ return CUR_INFO[curOf(curCode())].sym; }
function moneyIn(code,n){ return moneyReal(curOf(code==="USD"?"USD":"IQD"),n); }
function money(n){ return moneyIn(curCode(),n); }
function conv(v,from,to){ v=num(v); if(from===to) return v; return to==="IQD"? v*fxRate() : v/fxRate(); }
function baseCur(){ return (P&&(P.baseCur==="IQD"||P.baseCur==="USD"))?P.baseCur:curCode(); }
function normCur(c){ return c==="IQD"||c==="USD"?c:baseCur(); }
/* Money never mixes currencies in totals. Every total is computed once per
   currency ("pot"): with POT="IQD" only dinar prices count, with POT="USD" only
   dollar prices. POT=null converts (only for charts and progress weighting). */
let POT=null;
function dv(v,c){ if(POT) return normCur(c)===POT?num(v):0; return conv(num(v),normCur(c),curCode()); }
function dvx(v,c,fx){ c=normCur(c); v=num(v); if(POT) return c===POT?v:0; const to=curCode(); if(c===to) return v; const r=num(fx,0)>0?num(fx):fxRate(); return to==="IQD"?v*r:v/r; }
function inPot(c,fn){ const o=POT; POT=c; try{ return fn(); } finally{ POT=o; } }
function pots(fn){ return {IQD:inPot("IQD",fn), USD:inPot("USD",fn)}; }
function pk(S,k){ return {IQD:num(S.IQD[k]),USD:num(S.USD[k])}; }
function pZ(){ return {IQD:0,USD:0}; }
function pAdd(a,b){ return {IQD:num(a.IQD)+num(b.IQD),USD:num(a.USD)+num(b.USD)}; }
function pMul(a,k){ return {IQD:num(a.IQD)*k,USD:num(a.USD)*k}; }
function pZero(p){ return Math.abs(num(p.IQD))<CUR_INFO[curOf("IQD")].min && Math.abs(num(p.USD))<CUR_INFO[curOf("USD")].min; }
function fmtPair(p){ const a=[]; const nb=x=>x.replace(/ /g,"\u00A0"); if(Math.abs(num(p.IQD))>=CUR_INFO[curOf("IQD")].min) a.push(nb(moneyIn("IQD",p.IQD))); if(Math.abs(num(p.USD))>=CUR_INFO[curOf("USD")].min) a.push(nb(moneyIn("USD",p.USD))); return a.length?a.join(" + "):moneyIn(curCode(),0); }
function fmtNeg(p){ const s=fmtPair(p); return "− "+(s.indexOf(" + ")>0?"("+s+")":s); }
function M(fn){ return fmtPair(pots(fn)); }
function cellPair(p){ const a=[]; const A=CUR_INFO[curOf("IQD")], B=CUR_INFO[curOf("USD")]; if(Math.abs(num(p.IQD))>=A.min) a.push("<span class='cp'>"+fmt(p.IQD,A.dec)+" "+curTag("IQD")+"</span>"); if(Math.abs(num(p.USD))>=B.min) a.push("<span class='cp'>"+fmt(p.USD,B.dec)+" "+curTag("USD")+"</span>"); return a.length?a.join(""):"0"; }
function cellM(fn){ return cellPair(pots(fn)); }
// conv = dinars whose own rate settled a debt in the second currency
function fxNote(x){ return (normCur(x.cur)==="USD"||x.conv)&&num(x.fx)>0?"<div class='muted small'>@ "+fxFmt(x.fx)+"</div>":""; }
function fxField(v){ return {name:"fx",label:"Exchange rate that day: "+fxLabel(),type:"number",step:"any",value:v||fxRate(),rate:true}; }
// typed upside down or a thousand times too small (1.315 for 1,315): the sentence that asks, else "". One that stood in the box already was agreed to before
function fxOdd(v,was){ const n=num(v), r=fxRate(), k=n/r, L=s=>isRTL()?"\u2066"+s+"\u2069":s; return n>0&&n!==num(was)&&(k>=5||k<=0.2)?T("{0}? The rate of this project is {1}. Save anyway?").replace("{0}",()=>L("1 "+curOf("USD")+" = "+fmt(n,n<0.01?6:4)+" "+curOf("IQD"))).replace("{1}",()=>L(fxFmt(r))):""; }
const FX_NONE="The exchange rate must be above 0.", fxNone=v=>String(v==null?"":v).trim()!==""&&!(num(v)>0);   // an empty box means the rate of the project
async function fxFine(v,was){ const t=fxOdd(v,was); return !t||!!await openModal({title:T("Exchange rate"),ok:T("Save"),cancel:T("No"),message:h(t)}); }
// for the windows drawn by hand: el = the box of the rate; one question at a time, and after "No" the cursor stands in the box
async function fxBox(el,was){ if(el.__asks) return false; if(fxNone(el.value)){ toast(T(FX_NONE)); el.focus(); return false; } el.__asks=true; try{ const ok=await fxFine(el.value,was); if(!ok) el.focus(); return ok; }finally{ el.__asks=false; } }
function pv(p){ p=p||{}; return POT? num(p[POT]) : dv(p.IQD,"IQD")+dv(p.USD,"USD"); }
function pOf(v,c){ const p=pZ(); p[normCur(c)]=num(v); return p; }
function pR(p){ return {IQD:r2(p.IQD),USD:r2(p.USD)}; }
function liCur(li){ return normCur(li&&li.cur); }
function liLabCur(li){ return normCur(li&&(li.labCur||li.cur)); }
function liUC(li){ return dv(li.unitCost,liCur(li)); }
function liLR(li){ return dv(li.labourRate,liLabCur(li)); }
function curTag(c){ return "<span class='cur-tag notr'>"+CUR_INFO[curOf(c==="USD"?"USD":"IQD")].sym+"</span>"; }
function nat(v,c){ c=normCur(c); return fmt(v,CUR_INFO[curOf(c)].dec)+" "+curTag(c); }
//@{web
function natR(v,c){ c=normCur(c); return fmt(v,4)+" "+curTag(c); }   // the price of one unit in the bill: 0.3448 is not 0.34
//@}
const curOptLabel=slot=>{ const r=curOf(slot); return r==="IQD"?"IQD":r+" "+CUR_INFO[r].sym; };
function curSel(id,val,extra){ val=normCur(val||curCode()); return "<select class='cur-sel notr'"+(id?" id='"+id+"'":"")+(extra||"")+" aria-label='Currency'><option value='IQD'"+(val==="IQD"?" selected":"")+">"+curOptLabel("IQD")+"</option><option value='USD'"+(val==="USD"?" selected":"")+">"+curOptLabel("USD")+"</option></select>"; }
function curField(v,label){ return {name:"cur",label:label||"Currency",type:"select",value:normCur(v||curCode()),options:[{value:"IQD",label:curOptLabel("IQD")},{value:"USD",label:curOptLabel("USD")}]}; }
function altMoney(n){ const o=curCode()==="IQD"?"USD":"IQD"; return moneyIn(o,conv(n,curCode(),o)); }
// a day that is stored as text ("2026-12-01") is written like every other day; other texts stay as they are
function dayTx(s){ s=String(s||""); const t=/^\d{4}-\d\d-\d\d$/.test(s)?Date.parse(s+"T12:00:00"):NaN; return isNaN(t)?s:fmtDate(t); }
// the same for the days inside a stored line ("Azad · 2026-11-28 → 2026-12-04"), also when the translator has already turned its digits into Arabic ones; the name of a file stays as it is
const daysIn=s=>String(s==null?"":s).replace(/[٠-٩]{4}-[٠-٩]{2}-[٠-٩]{2}(?!\.\w)/g,d=>d.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632)).replace(/\b(20\d\d-\d\d-\d\d) → (20\d\d-\d\d-\d\d)\b/g,(m,a,b)=>datePair(dayTx(a),dayTx(b))).replace(/\b20\d\d-\d\d-\d\d\b(?!\.\w)/g,d=>dayTx(d));
function fmtDate(ts){ return ts?dayMark(dFmt(ts,{year:"numeric",month:"short",day:"numeric"})):""; }
// a message at the bottom (at the top while a window is open, shell.html). A second one stands above the first, the same words again are one message, a long sentence stays longer, and no tap ends on it
function toast(msg,ms){
  msg=String(msg==null?"":msg); const all=()=>[...document.querySelectorAll("body>.toast")], place=()=>{ let y=0; all().forEach(x=>{ x.style.setProperty("--up",y+"px"); y+=x.offsetHeight+8; }); document.body.style.setProperty("--tst",Math.max(0,y-8)+"px"); };   // the red message stands above them (shell.html)
  all().filter(x=>x.__msg===msg).forEach(x=>x.remove()); all().slice(0,-2).forEach(x=>x.remove());
  const el=document.createElement("div"); el.className="toast"; el.setAttribute("role","status"); el.__msg=msg; el.textContent=msg; document.body.appendChild(el); place(); requestAnimationFrame(place);   // once more when it is translated
  const go=()=>{ el.classList.add("out"); setTimeout(()=>{ el.remove(); place(); },400); }; setTimeout(go,ms||Math.min(7000,2000+60*Math.max(0,msg.length-20)));
}
// used with a finger: no hover, no Ctrl key, a keyboard that covers half of the screen
const byFinger=()=>{ try{ return matchMedia("(pointer:coarse)").matches; }catch(e){ return false; } };
const UNIT_INT = {pcs:1,bag:1,roll:1,"No.":1,set:1};
function qtyOut(q,unit){ return UNIT_INT[unit] ? fmt(Math.ceil(q-1e-9),0) : fmt(q,2); }

/* geometry */
function polyArea(p){ let a=0; for(let i=0;i<p.length;i++){ const A=p[i],B=p[(i+1)%p.length]; a+=A[0]*B[1]-B[0]*A[1]; } return Math.abs(a)/2; }
function polyPerim(p){ let s=0; for(let i=0;i<p.length;i++){ const A=p[i],B=p[(i+1)%p.length]; s+=Math.hypot(B[0]-A[0],B[1]-A[1]); } return s; }
function centroid(p){ let x=0,y=0; p.forEach(q=>{x+=q[0];y+=q[1];}); return [x/p.length,y/p.length]; }
function pip(pt,poly){ let ins=false; const x=pt[0],y=pt[1];
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){ const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];
    if(((yi>y)!==(yj>y)) && (x<(xj-xi)*(y-yi)/(yj-yi)+xi)) ins=!ins; } return ins; }

/* ============================================================
   CAPABILITIES & STATE
   ============================================================ */
let db=null, downloadsCap=null, sampleCap=null, sampleImages=false;
let view="dashboard", tab="building";
let P=null, floors=[], units=[], rooms=[], items=[];
let projects=[], lib={};           // lib: itemId -> {mat, lab, cur}
let canWrite=true, canExport=true, userCap=null, rateView="prices";
let uid=null, isOwnerUser=false, baseCanWrite=true, sharedMode=null, saidYes=false;   // saidYes: the platform itself said that this person may save
const APP_URL="https://claude.ai/artifact/LdQ6JzTF1SZ7ACy39EHCrY";
let sel={type:"project", id:null};
let tracer=null, tracerTarget=null, aiReview=null;
let boqScope="all", boqGroup="trade";

// the letters from outside must not hold up the first picture: the page asks for them as if for printing, and takes them when they are there
{ const l=document.getElementById("fontCss"), on=()=>{ l.media="all"; }; if(l){ if(l.sheet) on(); else l.addEventListener("load",on); } }
async function initCaps(){
  if(typeof claude==="undefined" || !claude.use) return false;
  const [d,dl,sm,us] = await Promise.all([claude.use("db"), claude.use("downloads"), claude.use("sample"), claude.use("user")]);
  db=d; downloadsCap=dl; sampleCap=sm; userCap=us;
  if(userCap){
    try{ const w=await userCap.can("data.write"); saidYes = w===true; canWrite = (w!==false); }catch(e){ canWrite=true; }
    try{ uid = await userCap.id(); }catch(e){ uid=null; }
    try{ isOwnerUser = !!(await userCap.isOwner()); }catch(e){ isOwnerUser=false; }
  } else { canWrite=false; }
  if(!uid) canWrite=false;   // signed in, but unknown here: a person from outside whom nobody invited
  baseCanWrite=canWrite; canExport=canWrite;
  if(sampleCap && sampleCap.limits){
    try{ const lim=await sampleCap.limits(); sampleImages=!!(lim&&lim.images); }catch(e){ sampleImages=false; }
  }
  return !!db;
}

/* ============================================================
   DB HELPERS
   ============================================================ */
/* Storage layout
   u/<userId>                 profile (name, username, age, terms)  — readable by the user and the app owner (admin)
   u/<userId>/p/<projectId>   the user's projects, with floors / units / rooms / lineItems / versions / certs / actuals below
   u/<userId>/lib             the user's rate library;  u/<userId>/s/cons  consumption figures
   t/<key>/x/meta             a team project (editable by everyone who joined with its invite link)
   sh/<key>/x/...             a read-only shared copy                                                   */
let viewUid=null;              // set while the admin is looking at another user's space
let projRoot=null;             // document path of the open project
let profile=null;
const SPACE = () => "u/"+(viewUid||uid);
const B = SPACE;
const ownRoot = pid => SPACE()+"/p/"+pid;
function rootOf(p){ return p && p.kind==="teamref" ? "t/"+p.key+"/x/meta" : ownRoot(p.id); }
const pcol = n => db.collection(projRoot+"/"+n);
let shareDirty=false;
const pdoc = (n,id) => { shareDirty=true; return db.doc(projRoot+"/"+n+"/"+id); };
const projDoc = () => db.doc(projRoot);
// what is asked for belongs to the place that is open now. On a weak line the answer can come after the person opened another project: such a list is dropped (3.2.2)
let visit=0; const here=()=>{ const v=visit; return ()=>v===visit; }, hereIn=()=>{ const on=here(), id=P&&P.id; return ()=>on()&&!!P&&P.id===id; };   // hereIn: the same project is still open
async function getAll(n){ const s=await pcol(n).get(); return s.docs.map(d=>Object.assign({id:d.id},d.data())); }
const bySort = (a,b)=>(a.sortOrder||0)-(b.sortOrder||0) || (a.createdAt||0)-(b.createdAt||0);

// The record of a team project on the list. Three answers: p.gone alone = the server says it is not there any more; p.noAcc = the server refuses this person;
// p.off = no answer that counts (no signal, a part of the record from the waiting list, any other fault). For the last two the card shows what was seen
// last on this device: babyT_<key>, without money, because who may see prices cannot be read then either. Both also carry p.gone, so no total counts them.
async function readTeam(p){ const K="babyT_"+p.key; let d=null, no=false; p.gone=p.off=p.noAcc=false;
  try{ const m=await db.doc(rootOf(p)).get(); if(!m.queueOnly){ if(!m.exists){ p.gone=true; try{ localStorage.removeItem(K); }catch(e){} return; } d=m.data(); } }catch(e){ no=saveErr(e)==="refused"&&/permission|denied|not_granted|forbidden|unauthori/i.test((e&&e.code||"")+" "+(e&&e.message||e)); }
  if(d&&(d.name||d.scope||d.teamOwner)){ Object.assign(p,{name:d.name||p.name||"—",grandTotal:d.grandTotal,grandPair:d.grandPair,totalArea:d.totalArea,roomCount:d.roomCount,currency:d.currency,updatedAt:d.updatedAt,scope:d.scope,teamOwner:d.teamOwner,progressPct:d.progressPct,sum:d.sum,client:d.client,location:d.location,clientKey:d.clientKey,restoredAt:d.restoredAt}); Object.assign(p,{curs:d.curs,fx:d.fx,fxAt:d.fxAt});
    try{ localStorage.setItem(K,JSON.stringify({name:p.name,totalArea:d.totalArea,roomCount:d.roomCount,progressPct:d.progressPct,updatedAt:d.updatedAt,scope:d.scope,client:d.client,location:d.location})); }catch(e){} return; }
  p.gone=true; if(no) p.noAcc=true; else p.off=true; try{ Object.assign(p,JSON.parse(localStorage.getItem(K)||"{}")); }catch(e){} }
const teamOff=()=>infoBox("No connection","This team project cannot be opened without a connection. It is still in your list. Try again when the signal returns.");
let listOff=false;   // the list itself could not be read and nothing is stored: that is not "No projects yet"
async function loadProjects(){
  listOff=true; const s = await db.collection(SPACE()+"/p").get(); if(s.queueOnly) throw noAnswer(); listOff=false;
  projects = s.docs.map(d=>Object.assign({id:d.id},d.data())).filter(p=>p.kind==="project"||p.kind==="teamref"); projects.forEach(p=>{ if(p.restoring) p.gone=true; });   // half a project counts in no total
  // team projects: show their live name and totals
  await Promise.all(projects.filter(p=>p.kind==="teamref").map(readTeam));
  projects.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
}
// The saved prices, and whose they are (libOf). No answer = not known, that is not "none": the ones read before stay, the page says that something is missing and asks again (gapList in features4.js),
// and one price that is typed goes over the others of its material as the server holds them (libWrite). Who changes all prices reads the list first (libFresh)
let libOf=null, libWas={};   // libWas: every record of a material as it was last read or saved here
/* Several values that are typed one by one stand in one record: the prices of a material, his own rates, the prices he watches, his letterhead, his own materials; in the project the prices of the materials, the wages,
   the plan of the trades. It is written whole, but what was typed goes with it (lines, fill: oqData in oq_core.js): just before it is sent the server is asked, and only that is laid over what stands there by then.
   So nothing another device has saved meanwhile is put back, also not by a change that waited for a signal, and what is typed is on this device from the first moment.
   The answer of the save is the record as it stands there now. mixIn: the page takes it over and keeps what was typed here since. was = what this page sent, mine = what it holds now, now = what stands there */
function mixIn(was,mine,now){ const o=Object.assign({},now), a=was||{}, b=mine||{}, s=JSON.stringify; Object.keys(Object.assign({},a,b)).forEach(k=>{ if(s(a[k])===s(b[k])) return; if(b[k]===undefined) delete o[k]; else o[k]=b[k]; }); return o; }
// lists inside the project's record: lines = {list:{entry:value}}, null = the entry goes. more: other fields that are written along. saw: only a currency was chosen (o.saw in oq_core.js), then the page takes over the amounts too
async function projPut(lines,more,saw){ const p=P, up=oqData({data:{},lines},p), b=saw&&p[saw.f]; Object.assign(p,up); const r=await projDoc().update(Object.assign({},up,more),{how:Object.assign({lines},saw?{saw}:null)}); if(r){ Object.keys(up).forEach(n=>{ if(p[n]===up[n]) p[n]=r.now[n]; }); if(saw&&p[saw.f]===b) p[saw.f]=r.now[saw.f]; } return r; }
async function libReady(){ if(libOf===SPACE()) return; await loadLibrary(); if(libOf!==SPACE()) throw Object.assign(noAnswer(),{__op:"write"}); }
async function loadLibrary(){
  const sp=SPACE(), v=visit, L={}, W={};
  try{
    const s=await db.collection(sp+"/lib").get(); if(s.queueOnly) throw noAnswer(); if(SPACE()!==sp) return;
    s.docs.forEach(d=>{ const x=d.data(); libTake(L,x); if(x.itemId&&d.id==="r_"+x.itemId) libTake(W,x); });
    lib=L; libWas=W; libOf=sp;
  }catch(e){ console.warn(e); if(SPACE()!==sp) return; if(libOf!==sp){ lib={}; libWas={}; if(!readErr(e)) libOf=sp; } }
  gotNote(sp+"/lib",libOf===sp,v);
}
// before many prices are changed at once the whole list is read again (no answer: as this page knows it)
async function libFresh(){ await libReady(); await loadLibrary(); }
// one record of the list, also of the versions before
function libTake(L,x){ const id=x.itemId;
      if(id && (x.mats||x.labs)){ const e={mat:curMap(x.mats),lab:curMap(x.labs)}; if(libAny(e)) L[id]=e; }   // every price taken out: the record stays, empty
      else if(id && (x.rate!=null||x.labour!=null)){ const e=L[id]||(L[id]={mat:{},lab:{}}); const c=CUR_INFO[x.cur]?x.cur:"USD", l=CUR_INFO[x.labCur||x.cur]?(x.labCur||x.cur):"USD"; if(num(x.rate)>0) e.mat[c]=num(x.rate); if(num(x.labour)>0) e.lab[l]=num(x.labour); }
      else if(x.item && x.defaultUnitCost!=null){ const m=CATALOG.find(c=>c.name.toLowerCase()===String(x.item).toLowerCase()); if(m && !L[m.id] && num(x.defaultUnitCost)>0) L[m.id]={mat:{USD:num(x.defaultUnitCost)},lab:{}}; }
}
const libAny=e=>Object.keys(e.mat).length+Object.keys(e.lab).length>0;
// what the server holds for one material, before a typed price goes over it: a record of the version before (one rate, one labour rate, their currency) as the lists it is read as
function libNow(d){ if(!d||d.mats||d.labs) return d; const L={}; libTake(L,d); const e=L[d.itemId]; return e?Object.assign(d,{mats:e.mat,labs:e.lab}):d; }
function curMap(m){ const o={}; Object.keys(m||{}).forEach(k=>{ if(CUR_INFO[k]&&num(m[k])>0) o[k]=num(m[k]); }); return o; }
/* Library prices are kept per real currency: lib[itemId] = {mat:{IQD:…,EUR:…}, lab:{…}}.
   A project sees the prices saved in its own two currencies (main currency first). */
function libNative(itemId){ const x=lib[itemId]; if(!x) return null; const cs=cursNow(), main=curOf(curCode()), other=cs[0]===main?cs[1]:cs[0];
  const pick=m=>m&&m[main]!=null?main:m&&m[other]!=null?other:null; const mc=pick(x.mat), lc=pick(x.lab); if(!mc&&!lc) return null;
  return {mat:mc?num(x.mat[mc]):0,lab:lc?num(x.lab[lc]):0,cur:slotOf(mc||lc),labCur:slotOf(lc||mc)}; }
//@{web
// "Apply library rates": a price that the library does not have in the two currencies of the project stays as it is in the line. It became 0
function libFor(li){ const g=libNative(li.itemId), x=lib[li.itemId]||{}, has=m=>!!m&&cursNow().some(c=>m[c]!=null); return g&&{mat:has(x.mat)?g.mat:num(li.unitCost),cur:has(x.mat)?g.cur:liCur(li),lab:has(x.lab)?g.lab:num(li.labourRate),labCur:has(x.lab)?g.labCur:liLabCur(li)}; }
//@}
function libGet(itemId){ const x=libNative(itemId); if(!x) return null; return {mat:conv(x.mat,x.cur,curCode()), lab:conv(x.lab,x.labCur,curCode())}; }
// prices of an item saved only in currencies this project does not use
function libOther(itemId){ const x=lib[itemId]; if(!x) return null; const cs=cursNow(); const pick=m=>Object.keys(m||{}).filter(c=>cs.indexOf(c)<0).map(c=>[c,num(m[c])]);
  const o={mat:pick(x.mat),lab:pick(x.lab)}; return o.mat.length||o.lab.length?o:null; }
// fresh: the list was read a moment ago (libFresh) and every price in it is changed, so nothing is asked. Gives back true when another device had changed this material meanwhile: then the page is drawn again
async function libWrite(itemId,fresh){ const sp=SPACE(), it=CAT_BY_ID[itemId], e=lib[itemId]||{}, was=libWas[itemId]||{}, mats=Object.assign({},e.mat), labs=Object.assign({},e.lab), d={itemId,item:it?it.name:itemId,unit:it?it.unit:"",mats,labs,updatedAt:Date.now()};
  const r=await db.doc(sp+"/lib/r_"+itemId).set(d,...(fresh?[]:[{how:{lines:{mats:oqLines(was.mat,mats),labs:oqLines(was.lab,labs)}}}])), s=r?r.now:d; if(SPACE()!==sp) return false;
  const h=lib[itemId]||{}, x={mat:mixIn(mats,h.mat,s.mats),lab:mixIn(labs,h.lab,s.labs)}; libWas[itemId]={mat:Object.assign({},s.mats),lab:Object.assign({},s.labs)}; if(libAny(x)) lib[itemId]=x; else delete lib[itemId]; return !!(r&&r.more); }
async function saveLibRate(itemId, mat, lab, cc, lc){
  await libReady(); const c=curOf(cc==='IQD'||cc==='USD'?cc:curCode()); const l=lc==='IQD'||lc==='USD'?curOf(lc):c;
  const e=lib[itemId]||(lib[itemId]={mat:{},lab:{}}); e.mat=e.mat||{}; e.lab=e.lab||{};
  if(num(mat)>0) e.mat[c]=num(mat); else delete e.mat[c];
  if(num(lab)>0) e.lab[l]=num(lab); else delete e.lab[l];
  await libWrite(itemId);
}
async function loadCons(){
  const sp=SPACE(), v=visit; try{ const s=await db.doc(sp+"/s/cons").get(); if(s.queueOnly&&!s.exists) throw noAnswer(); if(SPACE()!==sp) return; consOverride = (s.exists && s.data().values) || {}; consMine={sp,v:Object.assign({},consOverride)}; }
  catch(e){ if(SPACE()!==sp) return; if(!readErr(e)&&!(consMine&&consMine.sp===sp)) consMine={sp,v:{}}; consOverride=consMine&&consMine.sp===sp?Object.assign({},consMine.v):{}; }
  gotNote(sp+"/s/cons",!!consMine&&consMine.sp===sp,v);
}
// the rates as last read or saved. Not read yet = not known: then only the one rate just typed goes over what the server holds (all: every rate goes back on purpose)
let consMine=null; const consKnown=()=>!!consMine&&consMine.sp===SPACE();
async function saveCons(all){ const sp=SPACE(), known=!!all||consKnown(), sent=Object.assign({},consOverride), r=await db.doc(sp+"/s/cons").set({kind:"settings",values:sent,updatedAt:Date.now()},...(all?[]:[{how:{lines:{values:oqLines(known?consMine.v:{},sent)}}}])); if(SPACE()!==sp) return false;
  const v=r?r.now.values||{}:sent; consOverride=mixIn(sent,consOverride,v); if(known||r) consMine={sp,v:Object.assign({},v)}; return !!(r&&r.more); }   // true: another device had changed some too
// whole lists only: what the waiting list alone could answer is not the project (features13.js)
async function getWhole(n){ const s=await pcol(n).get(); if(s.queueOnly) throw noAnswer(); return s.docs.map(d=>Object.assign({id:d.id},d.data())); }
/* Reading a project never moves a room of its own accord. Another device may just be copying a floor or removing one, and on a weak line the lists of one reading come from different moments: a room names a
   floor that is not in the list yet. So the lists are read once more, the rooms before the floors. A room that still has no floor is shown on the first one, in memory only. Written is that only for the old
   rooms that name no floor at all, and when a person opens the project, the server says that the floor is gone and nobody is copying. */
async function loadProjectData(){
  const read=(...L)=>Promise.all(L.map(getWhole)), gone=()=>rooms.filter(r=>r.floorId&&!floors.some(f=>f.id===r.floorId)), sorted=()=>[floors,units,rooms].forEach(l=>l.sort(bySort));
  [floors,units,rooms,items] = await read("floors","units","rooms","lineItems");/*w: shownAll(); :w*/
  if(!floors.length||gone().length){ ["rooms","lineItems","floors","units"].forEach(n=>AHEAD.delete("L|"+projRoot+"/"+n)); [rooms,items]=await read("rooms","lineItems"); [floors,units]=await read("floors","units");/*w: shownAll(); :w*/ }
  sorted(); if(P) P.__half=false; const lost=gone(), orphans=rooms.filter(r=>!r.floorId).concat(lost); if(!orphans.length&&floors.length) return;
  let far=canWrite&&opening&&!staying&&!newsOn; if(far&&(lost.length||!floors.length)) try{ far=!floors.concat(units,rooms).some(x=>x.making)&&!(await lifeRead()).length; }catch(e){ far=false; }
  let f0=floors[0];
  if(!f0){ if(canWrite&&!far&&!orphans.length) return; f0={name:"Ground Floor",repeat:1,sortOrder:0,createdAt:Date.now()}; f0=Object.assign({id:far?(await pcol("floors").add(f0)).id:"_g"},f0); floors.push(f0); }
  for(const r of orphans){ const on=canWrite&&f0.id!=="_g"&&(far||!r.floorId); r.floorId=f0.id; r.unitId=null; if(!r.type) r.type=guessRoomType(r.name); if(on)/*w:{ const as={floorId:f0.id, unitId:null, type:r.type};:w*/ await pdoc("rooms",r.id).update(/*o:*/{floorId:f0.id, unitId:null, type:r.type}/*:o*//*w:as:w*/)/*w:.catch(()=>{}); Object.assign(r,as); }:w*/; }
}
async function touch(patch,lines){ if(sharedMode||P.convJob) return; const at=P.__at=Date.now(); await (lines?projPut(lines,{updatedAt:at}):projDoc().update(Object.assign({updatedAt:at},patch||{}))); scheduleShareSync(); }   // __at: the stamp this page knows (linkNow)
async function refreshTotals(){
  const gt = items.reduce((s,li)=>s+liTotal(li),0);
  const area = rooms.reduce((s,r)=>s+num(r.floorAreaM2)*roomMult(r),0);
  const tender=tenderOf(gt).total; P.grandTotal=tender; P.directTotal=gt; P.totalArea=area;
  const gp=pots(()=>tenderOf(items.reduce((s,li)=>s+liTotal(li),0)).total); P.grandPair={IQD:r2(gp.IQD),USD:r2(gp.USD)};
  if(!canWrite||P.convJob) return; if(shutParts().length) return touch();   // the stored total stays the last complete one
  await touch({grandPair:P.grandPair, grandTotal:tender, directTotal:gt, totalArea:area, roomCount:rooms.reduce((a,r)=>a+roomMult(r),0), floorCount:floors.length, unitCount:units.length});
}
refreshTotals=quantFn(refreshTotals);

/* ============================================================
   MODEL LOOKUPS
   ============================================================ */
const F = finder(()=>floors), U = finder(()=>units), R = finder(()=>rooms);
// a copy that is still in the making does not count (making, actions.js). For one that "Expand repeats" makes the original stands, until it is lowered and names the copy (made)
function rep(x){ const m=x&&x.making; if(m){ if(m.hand) return 0; const o=U(m.of)||F(m.of); if(o&&o.made!==x.id) return 0; } return Math.max(1, parseInt(x&&x.repeat,10)||1); }
function roomMult(r){ return r.making?0:rep(F(r.floorId)) * (r.unitId?rep(U(r.unitId)):1); }
function roomsOf(scope){ // scope {type,id}
  if(scope.type==="floor") return rooms.filter(r=>r.floorId===scope.id);
  if(scope.type==="unit") return rooms.filter(r=>r.unitId===scope.id);
  if(scope.type==="room") return rooms.filter(r=>r.id===scope.id);
  return rooms.slice();
}
function liFloorId(li){ if(li.roomId){ const r=R(li.roomId); return r?r.floorId:null; } if(li.unitId){ const u=U(li.unitId); return u?u.floorId:null; } return li.floorId||null; }
function liUnitId(li){ if(li.roomId){ const r=R(li.roomId); return r?r.unitId:null; } return li.unitId||null; }
function liMult(li){ const f=F(liFloorId(li)); const u=U(liUnitId(li)); return (f?rep(f):1)*(u?rep(u):1); }
function liLevel(li){ return li.roomId?"room":(li.unitId?"unit":(li.floorId?"floor":"project")); }
function locLabel(li){
  const f=F(liFloorId(li)), u=U(liUnitId(li)), r=li.roomId?R(li.roomId):null;
  return [f&&f.name, u&&u.name, r&&r.name].filter(Boolean).join(" › ") || (P&&P.name) || "Project";
}

/* room geometry */
// its doors and windows. A damaged record holds something that is no list (3.2.3): then there are none to show, liQtyNow names the room as not counted, and everything else goes on
function opsOf(r){ return r&&Array.isArray(r.openings)?r.openings.filter(o=>o&&typeof o==="object"):[]; }
// the walls of a plan that can be drawn: both ends are points. A damaged one is left out, else no floor with it could be shown, on the phones of the site neither
// 2e7 m: a building with survey coordinates stands up to 10,000 km from 0,0 and is not damaged; nothing on earth is farther
function wallsOf(pl){ return pl&&Array.isArray(pl.wl)?pl.wl.filter(w=>!!w&&typeof w==="object"&&[w.a,w.b].every(p=>Array.isArray(p)&&[p[0],p[1]].every(v=>typeof v==="number"&&Math.abs(v)<2e7))):[]; }
function geo(r){
  const all=opsOf(r), ops=all.filter(o=>o.side!=="other");   // side "other": a neighbour's door/window in a shared wall (v3.2)
  const doors=ops.filter(o=>o.kind==="door"), wins=ops.filter(o=>o.kind!=="door"), cut=all.filter(o=>!o.noDeduct);   // noDeduct: in a wall inside the room, no part of its wall finish (3.2.2)
  return { A:num(r.floorAreaM2), P:num(r.wallPerimeterM), H:num(r.wallHeightM, num(P&&P.wallHeightDefault,2.8)),
    doors, wins, fDoors:cut.filter(o=>o.kind==="door"), fWins:cut.filter(o=>o.kind!=="door"), corners: (r.polygon&&r.polygon.length>=3)?r.polygon.length:4 };
}
function sumOp(list,fn){ return list.reduce((s,o)=>s+fn(o)*(parseInt(o.count,10)||1),0); }
function levelArea(li){
  // area of the rooms that a floor/unit/project-level item covers (one instance; floor/unit multiplier is applied by liMult)
  if(li.unitId) return rooms.filter(r=>r.unitId===li.unitId&&!r.making).reduce((s,r)=>s+num(r.floorAreaM2),0);
  if(li.floorId) return rooms.filter(r=>r.floorId===li.floorId&&!r.making).reduce((s,r)=>s+num(r.floorAreaM2)*(r.unitId?rep(U(r.unitId)):1),0);
  return rooms.reduce((s,r)=>s+num(r.floorAreaM2)*roomMult(r),0);
}

/* option values with defaults */
function optVal(o,k){ const v=o?o[k]:undefined; if(v===undefined||v===null) return OPT_DEFS[k]?OPT_DEFS[k].def:undefined; return v; }
function mergedOpts(it, o){ const out={}; Object.keys(it.opts||{}).forEach(k=>{ out[k]=(o&&o[k]!==undefined&&o[k]!=="")?o[k]:it.opts[k]; }); if(o) Object.keys(o).forEach(k=>{ if(out[k]===undefined) out[k]=o[k]; }); return out; }

/* quantity engine -> {q, f(formula text)} */
/* 3.2.3: one drawing of a screen asks for the same quantity dozens of times (totals, trades, cards, alerts). Inside quantOnce each line is worked out once;
   nothing is kept longer than that one piece of work, and not when other rooms stand in for the project meanwhile (plWith).
   qOnly: only the number is wanted, the sentence that explains it is not written. */
let qOnly=false, qMemo=null;
function quantOnce(fn){ if(qMemo) return fn(); qMemo={m:new Map(),rooms:null,P:null}; try{ return fn(); } finally{ qMemo=null; } }
function quantFn(f){ return function(){ const me=this, a=arguments; return quantOnce(()=>f.apply(me,a)); }; }   // for a function that waits for answers: up to the first one
function quantOf(li){ if(qMemo.rooms!==rooms||qMemo.P!==P) qMemo={m:new Map(),rooms,P}; const M=qMemo.m; let v=M.get(li); if(v===undefined) M.set(li,v=liQtyNow(li)); return v; }
function computeBasis(basis, ctx, o){
  const g=ctx.room?geo(ctx.room):null;
  const n2=x=>qOnly?"":fmt(x,2);
  switch(basis){
    case "floor_area": case "ceiling_area": return {q:g.A, f:"Floor area "+n2(g.A)+" m²"};
    case "floor_upturn": { const hh=num(o.h,0.15); return {q:g.A+g.P*hh, f:"Area "+n2(g.A)+" + perimeter "+n2(g.P)+" × upturn "+n2(hh)+" m"}; }
    case "wall_gross": return {q:g.P*g.H, f:"Perimeter "+n2(g.P)+" × height "+n2(g.H)};
    case "wall_net": { const op=sumOp(g.fDoors,x=>num(x.widthM)*num(x.heightM))+sumOp(g.fWins,x=>num(x.widthM)*num(x.heightM));
      return {q:Math.max(0,g.P*g.H-op), f:"Perimeter "+n2(g.P)+" × height "+n2(g.H)+" − openings "+n2(op)+" m²"}; }
    case "wall_partial": { const hh=Math.min(num(o.h,2.4), g.H||99);
      const d=sumOp(g.fDoors,x=>num(x.widthM)*Math.min(hh,num(x.heightM)));
      const w=sumOp(g.fWins,x=>{ const s=num(x.sillM,0.9); return num(x.widthM)*Math.max(0,Math.min(hh,s+num(x.heightM))-s); });
      return {q:Math.max(0,g.P*hh-d-w), f:"Perimeter "+n2(g.P)+" × "+n2(hh)+" m high − openings "+n2(d+w)+" m²"}; }
    case "perimeter": return {q:g.P, f:"Room perimeter "+n2(g.P)+" m"};
    case "skirting": { const dw=sumOp(g.fDoors,x=>num(x.widthM)); return {q:Math.max(0,g.P-dw), f:"Perimeter "+n2(g.P)+" − door widths "+n2(dw)}; }
    case "corners_h": return {q:g.corners*g.H, f:g.corners+" corners × height "+n2(g.H)};
    case "len": { const L=num(o.len,0); return {q:L, f:"Length "+n2(L)+" m"}; }
    case "len_h": { const L=num(o.len,0); const hh=(o.hh===""||o.hh==null)?(g?g.H:num(P.wallHeightDefault,2.8)):num(o.hh); return {q:L*hh, f:"Length "+n2(L)+" × height "+n2(hh)+" m"}; }
    case "doors_count": { const c=sumOp(g.doors,()=>1); return {q:c, f:c+" door(s) in this room"}; }
    case "doors_count_min1": { const c=Math.max(1,sumOp(g.doors,()=>1)); return {q:c, f:"One per door (min. 1)"}; }
    case "window_area": { const a=sumOp(g.wins,x=>num(x.widthM)*num(x.heightM)); return {q:a, f:"Window area "+n2(a)+" m²"}; }
    case "window_width": { const a=sumOp(g.wins,x=>num(x.widthM)); return {q:a, f:"Total window width"}; }
    case "door_arch": { const a=sumOp(g.doors,x=>2*num(x.heightM)+num(x.widthM))*2; return {q:a, f:"(2 × height + width) × 2 sides, per door"}; }
    case "opening_perimeter": { const a=sumOp(g.doors.concat(g.wins),x=>2*(num(x.widthM)+num(x.heightM))); return {q:a, f:"Perimeter of all doors and windows"}; }
    case "lintel": { const a=sumOp(g.doors.concat(g.wins),x=>num(x.widthM)+0.3); return {q:a, f:"Opening width + 0.3 m bearing"}; }
    case "per_area": { const per=Math.max(0.1,num(o.per,5)); const c=g.A>0?Math.max(1,Math.ceil(g.A/per)):0; return {q:c, f:"1 per "+n2(per)+" m² of "+n2(g.A)+" m² (rounded up)"}; }
    case "area_factor": { const fct=num(o.f,1); return {q:g.A*fct, f:n2(fct)+" m per m² × "+n2(g.A)+" m²"}; }
    case "count": { const c=num(o.count,1); return {q:c, f:"Fixed number"}; }
    case "level_area": { const a=ctx.levelArea||0; return {q:a, f:"Total room area covered "+n2(a)+" m²"}; }
    case "level_area_thk": { const a=ctx.levelArea||0, t=num(o.thk,200); return {q:a*t/1000, f:n2(a)+" m² × "+t+" mm thick"}; }
    default: return {q:null, f:"Entered manually"};
  }
}
function liCtx(li){ return li.roomId ? {room:R(li.roomId)} : {levelArea:levelArea(li),floorId:liFloorId(li),unitId:liUnitId(li)}; }
// a part whose measuring fails must not keep the whole project shut: its lines keep the quantity saved last, and the page names the part (line -> its place)
const liShut=new Map(), shutParts=()=>[...new Set(items.filter(li=>liShut.has(li.id)).map(li=>liShut.get(li.id)))];
function liQty(li){ return qMemo?quantOf(li):liQtyNow(li); }
function liQtyNow(li){
  if(li.roomId){ const r=R(li.roomId); if(r&&r.making) return 0; }   // the copy of a room, still in the making
  if(li.qtyMode==="auto" && li.basis && li.basis!=="manual"){
    const ctx=liCtx(li); if(li.roomId && !ctx.room) return 0;
    const it=CAT_BY_ID[li.itemId]; const o=it?mergedOpts(it,li.opts):(li.opts||{});
    let r; const was=qOnly; qOnly=true; try{ if(ctx.room&&ctx.room.openings&&!Array.isArray(ctx.room.openings)) throw new Error("the doors and windows of a room are no list"); r=computeBasis(li.basis,ctx,o); if(liShut.size) liShut.delete(li.id); }catch(e){ if(!liShut.has(li.id)&&typeof logError==="function") logError(e,"action"); liShut.set(li.id,e.at||locLabel(li)); return num(li.quantity); }finally{ qOnly=was; }
    if(r.q!=null) return r2(r.q);
  }
  return num(li.quantity);
}
function liWastePct(li){ const it=CAT_BY_ID[li.itemId]; const o=it?mergedOpts(it,li.opts):(li.opts||{}); return Math.max(0,num(o.waste,0)); }
function liGross(li){ return liQty(li)*(1+liWastePct(li)/100); }
// material is bought on the gross quantity (net + wastage); labour is paid on the net quantity
function liMat(li){ return liGross(li)*liUC(li); }
function liLab(li){ return liQty(li)*liLR(li); }
function liWasteCost(li){ return liQty(li)*liWastePct(li)/100*liUC(li); }
function liAmount(li){ return liMat(li)+liLab(li); }
function liTotal(li){ return liAmount(li)*liMult(li); }
function liBreakdown(li, q){
  const it=CAT_BY_ID[li.itemId]; if(!it||!it.bd||!BD[it.bd]) return [];
  const o=mergedOpts(it,li.opts); const g=li.roomId&&R(li.roomId)?geo(R(li.roomId)):null;
  try{ return BD[it.bd](q==null?liGross(li):q, o, it.name, it.unit, g) || []; }catch(e){ return []; }
}
function optsDesc(it,o){
  if(!it) return "";
  const parts=[];
  if(o.grade) parts.push(o.grade);
  if(o.dia) parts.push("Ø"+o.dia+" mm");
  if(o.thk && it.basis!=="level_area_thk" && /mortar|selflevel|sandfill|gypplaster/.test(it.bd||"")) parts.push(o.thk+" mm thick");
  if(it.basis==="level_area_thk") parts.push(o.thk+" mm");
  if(o.coats && /paint|putty|liquidwp|epoxy/.test(it.bd||"")) parts.push(o.coats+" coat"+(o.coats>1?"s":""));
  if(o.ratio && it.bd==="mortar") parts.push("mix 1:"+o.ratio);
  if(it.basis==="wall_partial") parts.push("to "+o.h+" m height");
  if(o.tile && !/\d+x\d+ cm/.test(it.name)) parts.push(o.tile+" cm");
  return parts.join(", ");
}

/* ============================================================
   RENDER ROOT
   ============================================================ */
/* ---------- 3.2.3: the page is corrected, not thrown away ----------
   On the same place only what is different is changed. What stays keeps its scroll position, the cursor and the phone's keyboard, what was folded open, its picture; nothing slides in again.
   An element is known by its id, type, name and data-… attributes and never becomes another record: a handler that waits for the server may still read its data-id.
   The page may differ from what was written in three ways, which are looked through here: the translation (i18n.js), the frame around the tabs (data-hs), the added link buttons (data-enh). */
const PT_OWN=/^(data-(count|hs|enh)|aria-invalid)$/, PT_TR=/^(placeholder|title|aria-label)$/;
const ptText=n=>n.__out!==undefined&&n.nodeValue===n.__out?n.__src:n.nodeValue, ptIn=n=>n.nodeType===1&&n.classList.contains("hs-wrap")?n.querySelector(".hs"):n;
const ptAttr=(a,k)=>{ const v=a.getAttribute(k); return PT_TR.test(k)&&a["__a_"+k+"o"]===v?a["__a_"+k]:v; };
const ptIs=n=>{ const q=n.querySelector("[data-id],[data-k],[data-w],[data-t]"); return q?">"+(q.dataset.id||q.dataset.k||q.dataset.w||q.dataset.t):""; };   // whose row it is: the first record named inside
let ptWords=true;   // false while the page changes its language: a heading is another word then, cards are known by their place; the row of a link is made new, for its added buttons
function ptKey(n){ if(n.nodeType!==1) return n.nodeType; if(n.__pin) return n.__pin; const tag=n.nodeName; let k=tag+(n.classList.contains("notr")?"!":""), own=tag==="OPTION"; if(own) k+="|"+n.value;
  for(const t of n.attributes) if(/^(id|type|name)$|^data-/.test(t.name)&&!PT_OWN.test(t.name)){ k+="|"+t.name+"="+t.value; own=true; }
  if(tag==="INPUT"&&n.files&&n.files.length) return k+"|"+Math.random();   // a chosen file: the box starts empty again
  if(n.dataset.enh){ const i=n.querySelector("input"); if(i) k+="|"+(ptWords?i.value:0); } else if(!own&&n.matches(".copy-row")){ const i=n.querySelector("input"); if(i) k+="|"+i.value; }
  if(own) return k; const c=(n.getAttribute("class")||"").split(" ")[0]; k+="."+c;
  if(tag==="TR"||tag==="LI"||c==="tr") k+=ptIs(n); else if(c==="card"&&ptWords){ const q=n.querySelector("h2,h3,h4"); if(q&&q.firstChild) k+=">"+ptText(q.firstChild); }
  return k; }
// a box that is sent with a button of its own (a comment, a reply) stores nothing while one types: what stands in it stays when the page is drawn again for another reason, until it is sent
const HELD={}, hold=k=>" data-hold='"+h(k)+"'"; function heldOff(){ for(const k in HELD) if(k[0]==="~") delete HELD[k]; }   // a key with ~: the box shows what is saved again once its page was left
document.addEventListener("input",e=>{ const k=e.target.dataset&&e.target.dataset.hold; if(k) HELD[k]=e.target.value; });
function ptBox(a,b,mine,was,on){ if(mine||isNb(a)&&a.hasAttribute("aria-invalid")&&nbBad(a)&&was===b.getAttribute("value")) return;   // what cannot be read stays, and stays red, until it is put right or another number is stored
  const t=a.type; a.removeAttribute("aria-invalid"); if(t==="checkbox"||t==="radio"){ if(a.checked!==b.checked) a.checked=b.checked; return; } if(t==="file") return;
  if(a.nodeName==="SELECT"){ if(a.multiple) [...a.options].forEach((o,i)=>{ o.selected=on[i]; }); else if(a.selectedIndex!==on.indexOf(true)) a.selectedIndex=on.indexOf(true); }
  else{ if(a.nodeName==="TEXTAREA"&&a.defaultValue!==b.defaultValue) a.defaultValue=b.defaultValue; if(nbRaw(a)!==nbRaw(b)) a.value=nbRaw(b); } a.__was=nbRaw(a); }
function ptNode(a,b){ if(a.nodeType!==1){ if(ptText(a)!==b.nodeValue) a.nodeValue=b.nodeValue; return; }
  if(a.dataset.keep||a.nodeName==="CANVAS"||a.dataset.enh) return;   // the same key: the same content
  const box=/^(INPUT|TEXTAREA|SELECT)$/.test(a.nodeName), mine=box&&(kept.some(k=>k.el===a)||a===document.activeElement&&a.nodeName!=="SELECT"&&!/^(checkbox|radio)$/.test(a.type)&&boxDirty(a)), v=mine&&a.value, was=box&&a.getAttribute("value");   // it waits for its turn, or it is being typed in
  for(const t of b.attributes){ const k=t.name; if(PT_OWN.test(k)||mine&&k==="value") continue; const w=k==="class"&&a.dataset.hs?t.value+" hs":t.value; if(ptAttr(a,k)!==w){ if(t.namespaceURI) a.setAttributeNS(t.namespaceURI,k,w); else a.setAttribute(k,w); } }
  if(a.attributes.length!==b.attributes.length) for(const t of [...a.attributes]) if(!b.hasAttribute(t.name)&&!PT_OWN.test(t.name)&&!(t.name==="open"&&a.nodeName==="DETAILS")) a.removeAttribute(t.name);
  if(a.nodeName==="DETAILS"&&b.open!==!!a.__open){ a.open=b.open; a.__open=b.open; }   // the app opens or closes it; else it stays as the person left it
  a.__cnt=null;   // it may still be counting up to the figure before
  if(a.nodeName==="B"&&a.classList.contains("num")&&!b.firstElementChild&&[...a.children].every(c=>c.nodeName==="WBR")){ if([...a.childNodes].map(n=>n.nodeType===3?ptText(n):"").join("")!==b.textContent){ a.textContent=b.textContent; numBreaks(a); } return; }
  const on=a.nodeName==="SELECT"&&[...b.options].map(o=>o.selected);   // read before new options move over from b
  if(a.nodeName!=="TEXTAREA") ptKids(a,b); if(box) ptBox(a,b,mine,was,on); if(mine&&a.nodeName==="SELECT"&&a.value!==v) a.value=v; }
// pairs of equal keys in the same order between ka[i0..x) and kb[j0..y): a held box first (ptHold), then the longest run; in very long lists the next equal one
function ptMatch(ka,kb,i0,x,j0,y,out){ const n=x-i0, m=y-j0; if(!n||!m) return out;
  let pin=null; for(let i=i0;i<x;i++) if(ka[i][0]==="!"&&(pin===null||ka[i]<ka[pin])&&kb.indexOf(ka[i],j0)>=0&&kb.indexOf(ka[i],j0)<y) pin=i; if(pin!==null){ const j=kb.indexOf(ka[pin],j0); ptMatch(ka,kb,i0,pin,j0,j,out); out.push([pin,j]); return ptMatch(ka,kb,pin+1,x,j+1,y,out); }
  if(n*m<=250000){ const L=Array.from({length:n+1},()=>new Uint16Array(m+1)); for(let i=n-1;i>=0;i--) for(let j=m-1;j>=0;j--) L[i][j]=ka[i0+i]===kb[j0+j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]); for(let i=0,j=0;i<n&&j<m;) if(ka[i0+i]===kb[j0+j]) out.push([i0+i++,j0+j++]); else if(L[i+1][j]>=L[i][j+1]) i++; else j++; }
  else{ const at=new Map(); for(let i=x-1;i>=i0;i--) (at.get(ka[i])||at.set(ka[i],[]).get(ka[i])).push(i); let from=i0; for(let j=j0;j<y;j++){ const l=at.get(kb[j]); while(l&&l.length&&l[l.length-1]<from) l.pop(); if(l&&l.length&&l[l.length-1]-from<2000){ const i=l.pop(); out.push([i,j]); from=i+1; } } }
  return out; }
// the box a person is typing in, and boxes whose entry still waits for its turn, stay the same boxes wherever their row moves: they and everything around them get a mark that fits only their partners on the new page
function ptHold(main,neu){ const out=[], act=document.activeElement, box=e=>e&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.nodeName)&&main.contains(e), own=e=>[...e.attributes].filter(t=>/^(id|type|name)$|^data-/.test(t.name)&&!PT_OWN.test(t.name)).map(t=>t.name+"="+t.value).sort().join("|"), up=(e,root)=>{ const L=[]; for(;e&&e!==root;e=e.parentNode) if(!e.classList.contains("hs-wrap")) L.push(e); return L; };
  [...new Set([act,...kept.map(k=>k.el)])].filter(box).forEach((el,n)=>{ const k=ptKey(el), twin=[...neu.querySelectorAll(el.nodeName)].filter(x=>x.dataset.chg===el.dataset.chg&&ptKey(x)===k); if(twin.length!==1) return; const A=up(el,main), B=up(twin[0],neu);
    if(A.length!==B.length||A.some((e,i)=>e.nodeName!==B[i].nodeName||own(e)!==own(B[i])||e.nodeName==="TR"&&ptIs(e)!==ptIs(B[i]))) return; A.forEach((e,i)=>{ if(!e.__pin&&!B[i].__pin){ e.__pin=B[i].__pin="!"+(n+1e4)+"."+i; out.push(e,B[i]); } }); });
  return ()=>out.forEach(e=>{ e.__pin=null; }); }
// the children of a become those of b: what has the same key in the same order stays, the rest goes or is new
function ptKids(a,b){ const A=[...a.childNodes], B=[...b.childNodes]; if(!B.length){ if(A.length) a.replaceChildren(); return; } if(!A.length){ a.append(...B); return; }
  const ka=A.map(n=>ptKey(ptIn(n)||n)), kb=B.map(ptKey), pair=(i,j)=>ptNode(ptIn(A[i])||A[i],B[j]); let s=0, x=A.length, y=B.length;
  // several of one kind side by side are a list: there each entry is known by the record it belongs to, not by its place
  const seen=new Set(), many=new Set(); for(const K of [ka,kb]){ seen.clear(); for(const k of K) if(typeof k==="string"){ if(seen.has(k)) many.add(k); seen.add(k); } } if(many.size) [[ka,A],[kb,B]].forEach(([K,N])=>K.forEach((k,i)=>{ if(many.has(k)&&!k.includes(">")) K[i]=k+ptIs(N[i]); }));
  while(s<x&&s<y&&ka[s]===kb[s]) s++; while(x>s&&y>s&&ka[x-1]===kb[y-1]){ x--; y--; }
  for(let i=0;i<s;i++) pair(i,i); for(let i=x,j=y;i<A.length;i++,j++) pair(i,j);
  const end=A[x]||null, stay=ptMatch(ka,kb,s,x,s,y,[]);
  const keep=new Set(stay.map(p=>p[0])); for(let i=s;i<x;i++) if(!keep.has(i)) A[i].remove(); let j=s; for(const [i,k] of stay.concat([[-1,y]])){ const ref=i<0?end:A[i]; if(k>j) ref?ref.before(...B.slice(j,k)):a.append(...B.slice(j,k)); if(i>=0) pair(i,k); j=k+1; } }
//@{full
const ptHere=()=>[view,P&&P.id,tab,sel&&sel.type,sel&&sel.id,view==="worker"&&wk?wk.key+wk.tab:"",view==="client"&&cl?cl.key:""].join("|");
//@}
//@{boq
const ptHere=()=>[view,P&&P.id,tab,sel&&sel.type,sel&&sel.id].join("|");
//@}
let ptAt="", ptBusy=false, ptNext=null, ptTop=null, ptLang="";   // ptTop: the first thing of the page that was drawn last. A card that took its place has thrown it out. ptLang: its language and digits
for(const t of ["change","focusout"]) window.addEventListener(t,e=>{ if(ptBusy) e.stopImmediatePropagation(); },true);   // Chrome lets a box that is taken away with its row hand on its half amount
function paint(html){ if(ptBusy){ ptNext=html; return; } ptBusy=true; try{ paintNow(html); }finally{ ptBusy=false; } if(ptNext!==null){ const x=ptNext; ptNext=null; paint(x); } }
function paintNow(html){ const main=document.getElementById("main"), at=ptHere(), same=at===ptAt&&main.firstChild, words=ptLang===LANG+NUMS; ptAt=at; ptLang=LANG+NUMS;
  if(!same){ main.innerHTML=html; ptTop=main.firstChild; main.querySelectorAll("details").forEach(d=>{ d.__open=d.open; }); return; }
  const t=document.createElement("template"); t.innerHTML=html; t.content.querySelectorAll("details").forEach(d=>{ d.__open=d.open; }); const free=ptHold(main,t.content); ptWords=words; try{ ptKids(main,t.content); }finally{ free(); ptWords=true; ptTop=main.firstChild; } }

/* ---------- 3.2.3: a page that cannot be drawn says so ----------
   One damaged record must not leave a dead button behind. The page keeps its frame and its tabs, a card stands in the place of the content; the error still reaches the browser's list, once for each place. */
const netSeen=new Set();
function netCard(e,text,more){ const k=ptHere()+"|"+(e&&e.message); if(!netSeen.has(k)){ netSeen.add(k); setTimeout(()=>{ throw e; },0); }
  return "<div class='empty-card net-card' role='alert'><h3>"+h(T(text||"This page cannot be shown. One of its records is damaged."))+"</h3><p><code class='notr small muted' dir='ltr'>"+h(String(e&&e.message||e).slice(0,300))+"</code></p><div class='btn-row'><button class='btn' data-act='drawAgain'>"+h(T("Try again"))+"</button><button class='btn ghost' data-act='reportProblem'>"+h(T("Report a problem"))+"</button>"+(more||"")+"</div></div>"; }
function netDraw(f,tabs){ try{ return f(); }catch(e){ let s=""; try{ if(tabs) s=navHtml(); }catch(x){} return s+netCard(e); } }
//@{full
const navHtml=()=>"<nav class='tabs' role='tablist'>"+navTabs()+"</nav>";
//@}
//@{boq
const navHtml=()=>"<nav class='tabs' role='tablist'>"+[["building","Building & rooms"],["boq","Bill of quantities"],["purchase","Purchase list"],["versions","Versions & what-if"],["rates","Rate library"]].filter(t=>!sharedMode||["building","boq","purchase"].indexOf(t[0])>=0).map(t=>tabBtn(t[0],T(t[1]))).join("")+"</nav>";
//@}

function render(){
  const tb=document.getElementById("tbActions"), crumb=document.getElementById("tbCrumb");
  const adminBtn = isOwnerUser && !sharedMode ? "<button class='btn ghost' data-act='admin'>Admin</button> " : "";
//@{full
  if(view==="sitemode"){
    crumb.textContent=P.name;
    tb.innerHTML="";
    paint(netDraw(renderSiteMode));
//@}
//@{full
  } else if(view==="admin"){
//@}
//@{boq
  if(view==="admin"){
//@}
    crumb.textContent="Admin";
    tb.innerHTML="<button class='btn ghost' data-act='home'>My projects</button>";
    paint(renderAdmin());
  } else if(view==="dashboard"){
    crumb.textContent="My projects";
    tb.innerHTML=adminBtn+(baseCanWrite?"<button class='btn ghost' data-act='templates'>My templates</button> <button class='btn' data-act='newProject'>New project</button>":"");
    paint(netDraw(renderDashboard));
  } else {
    crumb.textContent=(sharedMode?"Shared · ":adminViewing?"@"+adminViewing.username+" · ":"")+P.name;
//@{full
    tb.innerHTML=(noAcc||sharedMode?"":"<button class='btn ghost' data-act='siteMode' title='Big-button mode for phones on site'>Site mode</button> "+(adminViewing?"":"<button class='btn ghost' data-act='share'>"+(P.shareKey||P.teamKey?"Shared ✓":"Share")+"</button> "))+"<button class='btn ghost' data-act='home'>"+(adminViewing?"Admin":"My projects")+"</button>";
//@}
//@{boq
    tb.innerHTML="<button class='btn ghost' data-act='home'>"+(adminViewing?"Admin":"My projects")+"</button>";
//@}
    paint(netDraw(renderProject,true));
    if(tab==="building" && tracer) mountTracer();
  }
  applyReadOnly();
  countUp();
}

/* ---------------- DASHBOARD ---------------- */
const SCOPES={room:"Single room",apartment:"Apartment",floor:"Floor",building:"Building"};
//@{full
const HOME_OWN="Your projects are private to you until you share one.";
//@}
//@{boq
const HOME_OWN="Your projects are private to you.";
//@}
function renderDashboard(){
  let s="<section class='intro hero'><div class='bp' aria-hidden='true'></div>"+(profile?"<p class='hello'>"+h(T(/*w:projects.length||listOff?:w*/"Welcome back"/*w::"Welcome":w*/))+", "+h(profile.name.split(" ")[0])+"</p>":"")+"<h1>Bills of quantities</h1><p>Measure rooms from a CAD file, a plan image or typed dimensions, then price every finish, fixture and structural item down to the last bag of cement. "+HOME_OWN+"</p></section>";
  if(!baseCanWrite) s+="<div class='ro-note'>Your access to B.A.B.Y Engineering is view-only, so you can't create projects yet. Ask the app owner to give you Contributor access. Projects shared with you open from their link.</div>";
  if(!projects.length&&listOff) return s+"<div class='empty-card'><h3>No connection</h3><p>This could not be opened. Try again when the signal returns.</p><button class='btn' data-act='home'>Try again</button></div>";
  if(!projects.length){
    return s+"<div class='empty-card'><h3>No projects yet</h3><p>Start with a single room, a whole apartment, one floor or a full building.</p><button class='btn' data-act='newProject'>Create your first project</button></div>";
  }
  s+="<div class='proj-grid'>";
  projects.forEach(p=>{ const before=s; try{
//@{full
    if(p.kind==="siteref"){ s+="<article class='proj-card site-card' data-act='openProject' data-id='"+h(p.id)+"' tabindex='0'><div class='pc-top'><span class='btn-row'><span class='chip team'>Site</span><span class='chip'>"+h(T(ROLES[p.role]||p.role||""))+"</span></span><button class='icon-btn danger' title='Remove' data-act='deleteProject' data-id='"+h(p.id)+"'>×</button></div><h3>"+h(p.name||"—")+"</h3><div class='meta'>"+h(T("Daily reports, progress and tasks"))+"</div><div class='meta small'>Updated "+fmtDate(p.updatedAt)+"</div></article>"; return; }
//@}
//@{full
    const shut=p.off||p.noAcc||p.restoring, price=!shut&&homeSees(p,"price"), unread=shut||!homePerms(p);
//@}
//@{boq
    const shut=p.off||p.noAcc||p.restoring, price=!shut, unread=shut;
//@}
    const code=p.currency==="IQD"?"IQD":"USD"; const a=num(p.totalArea); CUR_CTX=projCurs(p);
    s+="<article class='proj-card' data-act='openProject' data-id='"+h(p.id)+"' tabindex='0'>"+
      "<div class='pc-top'><span class='btn-row'><span class='chip'>"+h(SCOPES[p.scope]||"Project")+"</span>"+/*w:devChip(p)+finChip(p)+:w*/(p.shareKey?"<span class='chip ok'>Shared</span>":"")+(p.kind==="teamref"?"<span class='chip team'>Team</span>":"")+(shut?"<span class='chip "+(p.restoring?p.restoring==="tpl"?"warn'>Not finished":"warn'>Restore not finished":p.off?"warn'>No connection":"bad'>No access")+"</span>":"")+"</span>"+
      (canWrite&&!shut?"<button class='icon-btn danger' title='Delete project' data-act='deleteProject' data-id='"+h(p.id)+"'>×</button>":"")+"</div>"+
      "<h3>"+h(p.name)+"</h3><div class='meta'>"+h([p.client,p.location].filter(Boolean).join(" · ")||"—")+"</div>"+
      (price||unread?(unread?"":"<div class='pc-cap'>"+h(T("Tender price"))+"</div>")+"<div class='pc-total num'>"+h(unread?"—":p.grandPair/*w:&&(num(p.grandPair.IQD)||num(p.grandPair.USD)):w*/?fmtPair(p.grandPair):moneyIn(code,p.grandTotal||0))+"</div>":"")+
      "<div class='pc-stats'><span>"+fmt(a,1)+" m²</span><span>"+num(p.roomCount)+" rooms</span>"+(price&&a>0&&p.grandTotal?"<span>"+h(p.grandPair?fmtPair(pMul(p.grandPair,1/a)):moneyIn(code,p.grandTotal/a))+"/m²</span>":"")+"</div>"+
      (num(p.progressPct)>0?"<div class='pc-prog'>"+bar(p.progressPct)+"<span class='num small'>"+fmt(p.progressPct,0)+"% "+h(T("done"))+"</span></div>":"")+
      /*w:(finChip(p)&&!shut?finBtn(p.id):"")+:w*/"<div class='meta small'>Updated "+fmtDate(p.updatedAt)+"</div></article>"; CUR_CTX=null;
    }catch(e){ CUR_CTX=null; s=before+netCard(e,T("The project {0} cannot be shown. One of its records is damaged.").replace("{0}",()=>String(p.name||"—")),"<button class='btn ghost' data-act='openProject' data-id='"+h(p.id)+"'>"+h(T("Open"))+"</button>"); }   // the others stay
  });
  return s+"</div>";
}

/* ---------------- PROJECT ---------------- */
function renderProject(){
//@{full
  if(noAcc) return noAccHtml();
//@}
  const gt=items.reduce((s,li)=>s+liTotal(li),0);
  const area=rooms.reduce((s,r)=>s+num(r.floorAreaM2)*roomMult(r),0);
  const HS=pots(()=>{ const g=items.reduce((s,li)=>s+liTotal(li),0); return {gt:g, t:tenderOf(g).total, lab:items.reduce((s,li)=>s+liLab(li)*liMult(li),0), wst:items.reduce((s,li)=>s+liWasteCost(li)*liMult(li),0)}; });
//@{full
  let s=(adminViewing?"<div class='ro-note'><b>Admin view.</b> You are looking at @"+h(adminViewing.username)+"'s project, read-only.</div>":"")+(P.teamKey&&!adminViewing&&!sharedMode?"<div class='team-note'>Team project · "+h(meMem?jobLabel(meMem):T("Project manager"))+"</div>":"")+(sharedMode?"<div class='ro-note'><b>Shared with you.</b> You are seeing exactly what the owner shared, view only. It updates when they change the project.</div>":!canWrite&&!adminViewing&&![...myPerms].some(p=>/Edit$/.test(p)||p==="buy"||p==="team")?"<div class='ro-note'>View only.</div>":"")+"<section class='proj-head'>"+
//@}
//@{boq
  let s=(adminViewing?"<div class='ro-note'><b>Admin view.</b> You are looking at @"+h(adminViewing.username)+"'s project, read-only.</div>":"")+(sharedMode?"<div class='ro-note'><b>Shared with you.</b> You are seeing exactly what the owner shared, view only. It updates when they change the project.</div>":!canWrite&&!adminViewing/*w:&&!finOn():w*/?"<div class='ro-note'>View only.</div>":"")+/*w:finBar()+firstRoom()+:w*/"<section class='proj-head'>"+
//@}
    "<div class='ph-fields'>"+
      fld("Project","pName",P.name,"text","w-lg")+fld("Client","pClient",P.client||"","text")+fld("Location","pLoc",P.location||"","text")+
      "<label class='fld w-xs'><span>Main currency</span><select id='pCur' data-chg='projCurrency' class='notr'><option value='IQD'"+(curCode()==="IQD"?" selected":"")+">"+curOptLabel("IQD")+"</option><option value='USD'"+(curCode()==="USD"?" selected":"")+">"+curOptLabel("USD")+"</option></select></label>"+
      "<label class='fld w-sm'><span>"+h(T("Today's rate"))+": "+h(fxLabel())+"</span><input id='pFx' "+NUMBOX+" min='0' step='any' value='"+h(fxRate())+"' data-chg='projFx'></label>"+
      fld("Default wall height (m)","pWallH",P.wallHeightDefault||2.8,"number","w-sm")+
    "</div>"+
    "<div class='ph-kpis'>"+kpiCount("Tender price",pk(HS,"t"),"direct "+fmtPair(pk(HS,"gt")))+kpi("Built area",fmt(area,1)+" m²",(n=>n+(n===1?" room":" rooms"))(rooms.reduce((s,r)=>s+roomMult(r),0)))+kpi("Tender price / m²",area>0?fmtPair(pMul(pk(HS,"t"),1/area)):"—",area>0?"direct "+fmtPair(pMul(pk(HS,"gt"),1/area)):"")+kpi("Labour · Waste",fmtPair(pk(HS,"lab")),"waste "+fmtPair(pk(HS,"wst")))+"</div>"+
  "</section>";
  { const l=shutParts(); if(l.length) s+="<div class='ro-note'><b>"+h(T("This part could not be counted: {0}.").replace("{0}",()=>l.map(x=>T(x)).join(", ")))+"</b> "+h(T("Its lines keep the quantity that was saved last. Everything else works."))+"</div>"; }
  s+=navHtml(); const frame=s;
  try{
  if(tab==="building") s+=renderBuilding();
  else if(tab==="boq") s+=renderBOQ();
  else if(tab==="purchase") s+=renderPurchase();
  else if(tab==="versions") s+=renderVersions();
//@{full
  else if(tab==="site") s+=renderSite();
  else if(tab==="schedule") s+=renderSchedule();
  else if(tab==="control") s+=renderSiteControl();
  else if(tab==="team") s+=renderTeamTab();
  else if(tab==="diary") s+=renderDiary();
  else if(tab==="cash") s+=renderCash();
  else if(tab==="docs") s+=renderDocs();
  else if(tab==="mreq") s+=renderMR();
//@}
  else s+=renderRates();
  }catch(e){ s=frame+netCard(e); }
  return s;
}
function fld(label,id,val,type,cls){ return "<label class='fld "+(cls||"")+"'><span>"+label+"</span><input id='"+id+"' "+(type==="number"?nbox(label)+" min='0'":"type='"+type+"'")+" step='0.1' value='"+h(val)+"' data-chg='projField'></label>"; }
function kpiCount(l,v,sub){ const first=!P.__counted; P.__counted=true; const one=Math.abs(v.USD)<0.005?"IQD":Math.abs(v.IQD)<0.5?"USD":null; return "<div class='kpi hero-kpi'><span>"+l+"</span><b class='num'"+(first&&one?" data-count='"+v[one]+"' data-cc='"+one+"'":"")+">"+h(fmtPair(v))+"</b>"+(sub?"<em class='num'>"+h(sub)+"</em>":"")+"</div>"; }
function kpi(l,v,sub){ return "<div class='kpi'><span>"+l+"</span><b class='num'>"+h(v)+"</b>"+(sub?"<em class='num'>"+h(sub)+"</em>":"")+"</div>"; }
function tabBtn(k,l){ return "<button role='tab' class='tab"+(tab===k?" on":"")+"' data-act='tab' data-tab='"+k+"'>"+l+"</button>"; }

/* ============================================================
   BUILDING TAB  (tree + detail panel)
   ============================================================ */
function renderBuilding(){
  return "<div class='bld'><aside class='tree' aria-label='Building structure'>"+renderTree()+"</aside><section class='panel'>"+renderPanel()+"</section></div>";
}
function treeRow(type,id,label,meta,depth,extra){
  const on = sel.type===type && sel.id===id;
  return "<button class='tr d"+depth+(on?" on":"")+"' data-act='select' data-type='"+type+"' data-id='"+h(id||"")+"'><span class='tr-k'>"+(extra||"")+"</span><span class='tr-l'>"+h(label)+"</span><span class='tr-m num'>"+h(meta)+"</span></button>";
}
function renderTree(){
  let s=treeRow("project",null,P.name,"",0,"<i class='k k-p'>PRJ</i>");
  floors.forEach(f=>{
    const fa=rooms.filter(r=>r.floorId===f.id).reduce((a,r)=>a+num(r.floorAreaM2)*(r.unitId?rep(U(r.unitId)):1),0);
    s+=treeRow("floor",f.id,f.name,(rep(f)>1?"×"+rep(f)+" · ":"")+fmt(fa,1)+" m²",1,"<i class='k k-f'>FL</i>");
    units.filter(u=>u.floorId===f.id).forEach(u=>{
      const ua=rooms.filter(r=>r.unitId===u.id).reduce((a,r)=>a+num(r.floorAreaM2),0);
      s+=treeRow("unit",u.id,u.name,(rep(u)>1?"×"+rep(u)+" · ":"")+fmt(ua,1)+" m²",2,"<i class='k k-u'>APT</i>");
      rooms.filter(r=>r.unitId===u.id).forEach(r=>{ s+=treeRow("room",r.id,r.name,fmt(r.floorAreaM2,1)+" m²",3,""); });
    });
    rooms.filter(r=>r.floorId===f.id && !r.unitId).forEach(r=>{ s+=treeRow("room",r.id,r.name,fmt(r.floorAreaM2,1)+" m²",2,""); });
  });
  s+="<div class='tree-actions'><button class='btn small ghost' data-act='addFloor'>+ Floor</button></div>";
  return s;
}
function renderPanel(){
  if(sel.type==="room" && R(sel.id)) return panelRoom(R(sel.id));
  if(sel.type==="unit" && U(sel.id)) return panelUnit(U(sel.id));
  if(sel.type==="floor" && F(sel.id)) return panelFloor(F(sel.id));
  return panelProject();
}
/*@{web
// A finished project does not change until it is opened again: the server takes nothing into it. FIN: the finished ones, as the server said last (web_bin.js)
const FIN=new Set(), FIN_SAY="This project is finished, so it does not change any more. Open it again first.", finOn=()=>!!P&&FIN.has(P.id)&&!sharedMode&&!adminViewing, finChip=p=>FIN.has(p.id)&&!adminViewing?"<span class='chip warn' data-fin>"+h(T("Finished"))+"</span>":"";
const finBtn=id=>"<button class='btn small' data-act='projReopen' data-id='"+h(id)+"'>"+h(T("Open again"))+"</button>", finBar=()=>finOn()?"<div class='ro-note fin-bar' id='finBar'><span>"+h(T(FIN_SAY))+"</span>"+finBtn(P.id)+"</div>":"";
// a project without a room and without a line: how to add the first room stands over the tab Building, the other ways small below it. It goes with the first room, and while a drawing is being traced
const firstOn=()=>!!P&&tab==="building"&&!rooms.length&&!items.length&&canWrite&&!sharedMode&&!adminViewing&&!tracer&&!aiReview&&!(typeof plOn!=="undefined"&&plOn===P.id);
// the place it goes to: what is open in the list, otherwise the first floor and its first apartment
const firstPlace=()=>{ const u=sel.type==="unit"&&U(sel.id), f=u?F(u.floorId):sel.type==="floor"&&F(sel.id)||floors[0]; return {f,u:u||(sel.type==="floor"?null:units.find(x=>f&&x.floorId===f.id))||null}; };
function firstRoom(){ if(!firstOn()) return ""; const {f,u}=firstPlace(), at=f?" data-floor='"+h(f.id)+"' data-unit='"+h(u?u.id:"")+"'":"", file=(t,acc,k)=>"<label class='btn ghost small'>"+h(T(t))+"<input type='file' accept='"+acc+"' hidden data-chg='firstFile' data-k='"+k+"'"+at+"></label>";
  return "<section class='card first-room' id='firstRoom'><h2 class='notr' dir='auto'>"+h(P.name)+"</h2><p>"+h(T("Start with the first room: type its length and width. The app works out the walls, the floor and the ceiling."))+"</p><button class='btn big' data-act='firstRoom'"+at+">"+h(T("+ Room by dimensions"))+"</button>"+
    (f?"<div class='muted small'>"+h(T("Into {0}")).replace("{0}",()=>"<bdi class='notr'>"+h([f.name,u&&u.name].filter(Boolean).map(x=>T(x)).join(" › "))+"</bdi>")+"</div><div class='btn-row'>"+file("Upload CAD (DXF / DWG)",".dxf,.dwg","dxf")+file("Upload plan image or PDF","image/*,.pdf,application/pdf","img")+(plCanEdit()?"<button class='btn ghost small' data-act='ifcImport'>"+h(T("Import from Revit (IFC)"))+"</button>":"")+"</div>":"")+"</section>"; }
//@}*/
function importBar(floorId, unitId){/*w: if(firstOn()) return "";:w*/
  const tgt = (tracerTarget && tracerTarget.floorId===floorId && (tracerTarget.unitId||null)===(unitId||null));
  return "<div class='card'><div class='card-h'><h3>Add rooms</h3><span class='muted small'>Into "+h([F(floorId)&&F(floorId).name, unitId&&U(unitId)&&U(unitId).name].filter(Boolean).join(" › "))+"</span></div>"+
    "<div class='btn-row'>"+
      "<button class='btn' data-act='addRoom' data-floor='"+h(floorId)+"' data-unit='"+h(unitId||"")+"'>+ Room by dimensions</button>"+
      "<label class='btn ghost'>Upload CAD (DXF / DWG)<input type='file' accept='.dxf,.dwg' hidden data-chg='dxf' data-floor='"+h(floorId)+"' data-unit='"+h(unitId||"")+"'></label>"+
      "<label class='btn ghost'>Upload plan image or PDF<input type='file' accept='image/*,.pdf,application/pdf' hidden data-chg='img' data-floor='"+h(floorId)+"' data-unit='"+h(unitId||"")+"'></label>"+
    "</div>"+
    "<p class='hint'>"+(sampleImages?"CAD: closed polylines become rooms and the text inside each one becomes its name. Image or PDF: Claude reads the written dimensions, or you set the scale and trace corners.":"CAD: closed polylines become rooms and the text inside each one becomes its name. Image or PDF: set the scale, then trace the corners of each room.")+"</p>"+
    (tgt && (tracer||aiReview) ? "<div id='tracerHost'"+(tracer?" data-keep='1'":"")+"></div>" : "")+
  "</div>";
}
function generalItemsCard(level, floorId, unitId){
  const list=items.filter(li=>!li.roomId && (level==="project"?(!li.floorId&&!li.unitId):level==="floor"?(li.floorId===floorId&&!li.unitId):(li.unitId===unitId)));
  let s="<div class='card'><div class='card-h'><h3>"+(level==="project"?"Building-wide items":level==="floor"?"Floor items":"Apartment items")+"</h3>"+
    "<div class='btn-row'><button class='btn small' data-act='addGeneral' data-level='"+level+"' data-floor='"+h(floorId||"")+"' data-unit='"+h(unitId||"")+"'>+ Structure, roof, MEP or site item</button>"+
    "<button class='btn small ghost' data-act='bulkMaterial' data-level='"+level+"' data-floor='"+h(floorId||"")+"' data-unit='"+h(unitId||"")+"'>+ Finish to many rooms</button>"+
    "<button class='btn small ghost' data-act='rebar' data-level='"+level+"' data-floor='"+h(floorId||"")+"' data-unit='"+h(unitId||"")+"'>Rebar calculator</button><button class='btn small ghost' data-act='plumb' data-level='"+level+"' data-floor='"+h(floorId||"")+"' data-unit='"+h(unitId||"")+"'>"+h(T("Water & pipes calculator"))+"</button><button class='btn small ghost' data-act='elec' data-level='"+level+"' data-floor='"+h(floorId||"")+"' data-unit='"+h(unitId||"")+"'>"+h(T("Electrical calculator"))+"</button></div></div>";
  s+= list.length ? itemsTable(list,false) : "<p class='hint'>"+(level==="project"?"Excavation, foundations, lifts, external works and anything that belongs to the whole building.":level==="floor"?"Slab concrete, formwork, rebar, block walls by length, floor networks.":"Apartment distribution board, internal walls by length, and similar.")+"</p>";
  return s+"</div>";
}
function panelProject(){
  let s="<div class='card'><div class='card-h'><h3>Floors</h3><button class='btn small' data-act='addFloor'>+ Add floor</button></div>";
  if(!floors.length) s+="<p class='hint'>Add a floor to start.</p>";
  else{
    s+="<div class='tbl-wrap'><table><thead><tr><th>Floor</th><th class='r'>Repeat</th><th class='r'>Apartments</th><th class='r'>Rooms</th><th class='r'>Area (one)</th><th class='r'>Cost</th></tr></thead><tbody>";
    floors.forEach(f=>{
      const fr=rooms.filter(r=>r.floorId===f.id);
      const fa=fr.reduce((a,r)=>a+num(r.floorAreaM2)*(r.unitId?rep(U(r.unitId)):1),0);
      const fc=pots(()=>items.filter(li=>liFloorId(li)===f.id).reduce((a,li)=>a+liTotal(li),0));
      s+="<tr class='click' data-act='select' data-type='floor' data-id='"+h(f.id)+"'><td><b>"+h(f.name)+"</b></td><td class='r num'>×"+rep(f)+"</td><td class='r num'>"+units.filter(u=>u.floorId===f.id).length+"</td><td class='r num'>"+fr.length+"</td><td class='r num'>"+fmt(fa,2)+" m²</td><td class='r num'>"+fmtPair(fc)+"</td></tr>";
    });
    s+="</tbody></table></div>";
  }
  s+="</div>";
  if(canWrite) s+="<div class='btn-row tpl-row'><button class='btn small ghost' data-act='saveTplProj'>Save project as template</button></div>";
  return s+generalItemsCard("project")+activityCard();
}
function panelFloor(f){
  let s="<div class='card'><div class='card-h'><div class='title-edit'><span class='k k-f'>FL</span><input class='h-input' value='"+h(f.name)+"' data-chg='floorName' data-id='"+h(f.id)+"' aria-label='Floor name'></div>"+
    "<div class='btn-row'><button class='btn small ghost' data-act='dupFloor' data-id='"+h(f.id)+"'>Duplicate floor</button><button class='btn small danger-ghost' data-act='delFloor' data-id='"+h(f.id)+"'>Delete</button></div></div>"+
    "<div class='row-fields'><label class='fld w-sm'><span>Identical floors (repeat)</span><input "+NUMBOX+" min='1' step='1' value='"+rep(f)+"' data-chg='floorRepeat' data-id='"+h(f.id)+"'></label>"+
    "<p class='hint grow'>A typical floor that occurs 6 times? Set repeat to 6 and every quantity on this floor is multiplied by 6.</p></div></div>";
  const us=units.filter(u=>u.floorId===f.id);
  s+="<div class='card'><div class='card-h'><h3>Apartments ("+us.length+")</h3><div class='btn-row'><button class='btn small ghost' data-act='addUnitTpl' data-floor='"+h(f.id)+"'>+ From template</button><button class='btn small' data-act='addUnit' data-floor='"+h(f.id)+"'>+ Apartment</button></div></div>";
  if(us.length){
    s+="<div class='unit-grid'>";
    us.forEach(u=>{ const ur=rooms.filter(r=>r.unitId===u.id); const ua=ur.reduce((a,r)=>a+num(r.floorAreaM2),0); const uc=pots(()=>items.filter(li=>liUnitId(li)===u.id).reduce((a,li)=>a+liAmount(li),0));
      s+="<button class='unit-card' data-act='select' data-type='unit' data-id='"+h(u.id)+"'><b>"+h(u.name)+"</b><span class='muted small'>"+h(u.utype||"")+(rep(u)>1?" · ×"+rep(u):"")+"</span><span class='num'>"+ur.length+" rooms · "+fmt(ua,1)+" m²</span><span class='num strong'>"+fmtPair(uc)+" each</span></button>"; });
    s+="</div>";
  } else s+="<p class='hint'>No apartments. Rooms can also sit directly on the floor (corridors, lobby, shops).</p>";
  s+="</div>";
  const common=rooms.filter(r=>r.floorId===f.id && !r.unitId);
  s+="<div class='card'><div class='card-h'><h3>Common areas on this floor ("+common.length+")</h3></div>"+roomList(common)+"</div>";
  s+=importBar(f.id,null);
  return s+generalItemsCard("floor",f.id);
}
function panelUnit(u){
  const f=F(u.floorId);
  let s="<div class='card'><div class='card-h'><div class='title-edit'><span class='k k-u'>APT</span><input class='h-input' value='"+h(u.name)+"' data-chg='unitName' data-id='"+h(u.id)+"' aria-label='Apartment name'></div>"+
    "<div class='btn-row'><button class='btn small ghost' data-act='saveTplUnit' data-id='"+h(u.id)+"'>Save as template</button><button class='btn small ghost' data-act='dupUnit' data-id='"+h(u.id)+"'>Duplicate apartment</button><button class='btn small danger-ghost' data-act='delUnit' data-id='"+h(u.id)+"'>Delete</button></div></div>"+
    "<div class='row-fields'><label class='fld'><span>Type</span><input value='"+h(u.utype||"")+"' placeholder='e.g. 2-bedroom, Type A' data-chg='unitType' data-id='"+h(u.id)+"'></label>"+
    "<label class='fld w-sm'><span>Identical apartments on this floor</span><input "+NUMBOX+" min='1' step='1' value='"+rep(u)+"' data-chg='unitRepeat' data-id='"+h(u.id)+"'></label>"+
    "<p class='hint grow'>On "+h(f?f.name:"")+(f&&rep(f)>1?" (×"+rep(f)+")":"")+". Total instances: "+(rep(u)*(f?rep(f):1))+"</p></div></div>";
  const ur=rooms.filter(r=>r.unitId===u.id);
  s+="<div class='card'><div class='card-h'><h3>Rooms ("+ur.length+")</h3></div>"+roomList(ur)+"</div>";
  s+=importBar(u.floorId,u.id);
  return s+generalItemsCard("unit",u.floorId,u.id);
}
function roomList(list){
  if(!list.length) return "<p class='hint'>No rooms yet. Use “Add rooms” below.</p>";
  let s="<div class='tbl-wrap'><table><thead><tr><th>Room</th><th>Type</th><th class='r'>Floor m²</th><th class='r'>Perimeter m</th><th class='r'>Wall net m²</th><th class='r'>Items</th><th class='r'>Cost</th></tr></thead><tbody>";
  list.forEach(r=>{ const its=items.filter(li=>li.roomId===r.id); const w=computeBasis("wall_net",{room:r},{}).q;
    s+="<tr class='click' data-act='select' data-type='room' data-id='"+h(r.id)+"'><td><b>"+h(r.name)+"</b></td><td>"+h((ROOM_TYPES[r.type]||ROOM_TYPES.other).label)+(canWrite&&typeHint(r)?" <button class='chip-btn chk-t' data-act='typeCheck' data-id='"+h(r.id)+"'>Check type</button>":"")+"</td><td class='r num'>"+fmt(r.floorAreaM2,2)+"</td><td class='r num'>"+fmt(r.wallPerimeterM,2)+"</td><td class='r num'>"+fmt(w,2)+"</td><td class='r num'>"+its.length+"</td><td class='r num'>"+M(()=>its.reduce((a,li)=>a+liAmount(li),0))+"</td></tr>"; });
  return s+"</tbody></table></div>";
}
function panelRoom(r){
  const g=geo(r); const f=F(r.floorId), u=r.unitId?U(r.unitId):null;
  const wn=computeBasis("wall_net",{room:r},{}).q;
  const typeOpts=Object.keys(ROOM_TYPES).map(k=>"<option value='"+k+"'"+(r.type===k?" selected":"")+">"+ROOM_TYPES[k].label+"</option>").join("");
  const rect = r.shape==="rect";
  let s="<div class='card'><div class='card-h'><div class='title-edit'><input class='h-input' value='"+h(r.name)+"' data-chg='roomField' data-field='name' data-id='"+h(r.id)+"' aria-label='Room name'></div>"+
    "<div class='btn-row'><button class='btn small ghost' data-act='dupRoom' data-id='"+h(r.id)+"'>Duplicate</button><button class='btn small danger-ghost' data-act='delRoom' data-id='"+h(r.id)+"'>Delete</button></div></div>"+
    "<p class='muted small crumbline'>"+h([f&&f.name,u&&u.name].filter(Boolean).join(" › "))+(roomMult(r)>1?" · counted ×"+roomMult(r):"")+" · source: "+h(r.source||"manual")+"</p>"+
    "<div class='row-fields'>"+
      "<label class='fld'><span>Room type</span><select data-chg='roomField' data-field='type' data-id='"+h(r.id)+"'>"+typeOpts+"</select></label>"+
      (wlMeas(r) ? wlSizes(r) : rect ? "<label class='fld w-sm'><span>Length (m)</span><input "+SIZEBOX+" min='0' step='0.01' value='"+h(r.lengthM||"")+"' data-chg='roomDim' data-field='lengthM' data-id='"+h(r.id)+"'></label>"+
              "<label class='fld w-sm'><span>Width (m)</span><input "+SIZEBOX+" min='0' step='0.01' value='"+h(r.widthM||"")+"' data-chg='roomDim' data-field='widthM' data-id='"+h(r.id)+"'></label>"
            : "<label class='fld w-sm'><span>Floor area (m²)</span><input "+NUMBOX+" min='0' step='0.01' value='"+h(r2(r.floorAreaM2))+"' data-chg='roomDim' data-field='floorAreaM2' data-id='"+h(r.id)+"'></label>"+
              "<label class='fld w-sm'><span>Perimeter (m)</span><input "+SIZEBOX+" min='0' step='0.01' value='"+h(r2(r.wallPerimeterM))+"' data-chg='roomDim' data-field='wallPerimeterM' data-id='"+h(r.id)+"'></label>")+
      "<label class='fld w-sm'><span>Wall height (m)</span><input "+SIZEBOX+" min='0' step='0.05' value='"+h(g.H)+"' data-chg='roomDim' data-field='wallHeightM' data-id='"+h(r.id)+"'></label>"+
    "</div>"+wlSizeNote(r)+
    "<div class='geo-strip'><div><span>Floor</span><b class='num'>"+fmt(g.A,2)+" m²</b></div><div><span>Ceiling</span><b class='num'>"+fmt(g.A,2)+" m²</b></div><div><span>Walls (net)</span><b class='num'>"+fmt(wn,2)+" m²</b></div><div><span>Perimeter</span><b class='num'>"+fmt(g.P,2)+" m</b></div><div><span>Volume</span><b class='num'>"+fmt(g.A*g.H,2)+" m³</b></div></div>"+
    "<div class='openings'><span class='lbl'>Doors & windows</span>"+
      opsOf(r).map((o,i)=>"<span class='op-chip'>"+(parseInt(o.count,10)||1)+"× "+(o.kind==="door"?"Door":"Window")+" "+fmt(o.widthM,2)+" × "+fmt(o.heightM,2)+" m<button aria-label='Remove' data-act='rmOpening' data-id='"+h(r.id)+"' data-i='"+i+"'>×</button></span>").join("")+
      "<button class='btn small ghost' data-act='addOpening' data-id='"+h(r.id)+"'>+ Door / window</button></div>"+
  "</div>";
  const its=items.filter(li=>li.roomId===r.id);
  s+="<div class='card'><div class='card-h'><h3>Materials <span class='muted'>· "+M(()=>its.reduce((a,li)=>a+liAmount(li),0))+"</span></h3>"+
    "<div class='btn-row'><button class='btn small' data-act='addMaterial' data-id='"+h(r.id)+"'>+ Add material</button>"+
    ((ROOM_TYPES[r.type]||{}).tpl&&(ROOM_TYPES[r.type].tpl.length)?"<button class='btn small ghost' data-act='applyTemplate' data-id='"+h(r.id)+"'>Fill typical "+h(ROOM_TYPES[r.type].label.toLowerCase())+" items</button>":"")+
    "</div></div>";
  if(!its.length) s+="<p class='hint'>Pick a surface (floor, walls, ceiling…) and only the materials that belong to it are offered. Quantities are measured from the room and update when you change its size.</p>";
  else{
    ROOM_SURFACES.concat(["other"]).forEach(sf=>{
      const grp=its.filter(li=>(li.surface||"other")===sf || (sf==="other" && !SURF[li.surface]));
      if(!grp.length) return;
      s+="<div class='surf-h'><span>"+h((SURF[sf]||{label:"Other"}).label)+"</span><span class='num'>"+M(()=>grp.reduce((a,li)=>a+liAmount(li),0))+"</span></div>"+itemsTable(grp,true);
    });
  }
  return s+"</div>";
}
function itemsTable(list, inRoom){
  let s="<div class='tbl-wrap'><table class='items'><thead><tr><th>Item</th><th class='r'>Net qty</th><th class='r'>Waste</th><th>Unit</th><th class='r'>Material</th><th class='r'>Labour</th><th class='r'>Amount</th><th></th></tr></thead><tbody>";
  list.forEach(li=>{
    const it=CAT_BY_ID[li.itemId]; const o=it?mergedOpts(it,li.opts):{};
    const q=liQty(li); const wp=liWastePct(li); const bd=concFill(liBreakdown(li,liGross(li)),concWay(),concK);
    const desc=optsDesc(it,o);
    const m=liMult(li);
    s+="<tr><td><div class='it-name'>"+h(li.item)+(li.qtyMode==="auto"?"<span class='auto' title='Measured automatically'>AUTO</span>":"")+"</div>"+
      (desc?"<div class='muted small'>"+h(desc)+"</div>":"")+
      (bd.length?"<div class='bd'>"+bd.slice(0,4).map(b=>"<span>"+qtyOut(b[2],b[1])+" "+h(b[1])+" "+h(T(b[0]))+"</span>").join("")+(bd.length>4?"<span>+"+(bd.length-4)+" more</span>":"")+"</div>":"")+
      (li.details?"<div class='muted small'>"+h(li.details)+"</div>":"")+
      "</td><td class='r num'>"+fmt(q,2/*w:+1:w*/)+(!inRoom&&m>1?"<div class='muted small'>×"+m+"</div>":"")+"</td><td class='r num'>"+(wp?fmt(wp,1)+"%<div class='muted small'>+"+fmt(q*wp/100,2)+"</div>":"—")+"</td><td>"+h(li.unit)+"</td><td class='r num'>"+nat/*w:R:w*/(li.unitCost,liCur(li))+"</td><td class='r num'>"+nat/*w:R:w*/(li.labourRate,liLabCur(li))+"</td><td class='r num strong'>"+cellM(()=>liAmount(li))+"</td>"+
      "<td class='acts'><button class='icon-btn' title='Edit' data-act='editItem' data-id='"+h(li.id)+"'>✎</button><button class='icon-btn danger' title='Delete' data-act='delItem' data-id='"+h(li.id)+"'>×</button></td></tr>";
  });
  return s+"</tbody></table></div>";
}

/* ============================================================
   BOQ TAB
   ============================================================ */
function scopeOptions(val){
  let s="<option value='all'"+(val==="all"?" selected":"")+">Whole project</option>";
  floors.forEach(f=>{ s+="<option value='f:"+h(f.id)+"'"+(val==="f:"+f.id?" selected":"")+">"+h(f.name)+"</option>";
    units.filter(u=>u.floorId===f.id).forEach(u=>{ s+="<option value='u:"+h(u.id)+"'"+(val==="u:"+u.id?" selected":"")+">— "+h(u.name)+"</option>"; }); });
  return s;
}
function scopedItems(){
  if(boqScope.startsWith("f:")){ const id=boqScope.slice(2); return items.filter(li=>liFloorId(li)===id); }
  if(boqScope.startsWith("u:")){ const id=boqScope.slice(2); return items.filter(li=>liUnitId(li)===id); }
  return items.slice();
}
function boqRows(list){
  return list.map(li=>{ const it=CAT_BY_ID[li.itemId]; const o=it?mergedOpts(it,li.opts):{}; const q=liQty(li), m=liMult(li);
    const wp=liWastePct(li);
    return {li, it, trade:typeof li.category==="string"&&li.category||(it&&it.trade)||"Other", surface:li.surface, desc:li.item+(optsDesc(it,o)?" — "+optsDesc(it,o):""), unit:li.unit, q, m, wp,
      tq:q*m, wq:q*m*wp/100, gq:q*m*(1+wp/100), rate:liUC(li), lab:liLR(li), rateN:num(li.unitCost), rc:liCur(li), labN:num(li.labourRate), lc:liLabCur(li), amtP:pots(()=>liAmount(li)*m), wP:pots(()=>liWasteCost(li)*m),
      mat:liMat(li)*m, labAmt:liLab(li)*m, wcost:liWasteCost(li)*m, amt:liAmount(li)*m, loc:locLabel(li)}; });
}
const PHASE_ORDER=["site","structure","masonry","roof","floor","wall","ceiling","openings","facade","mep","services","joinery","external","prelims","other"];
function aggregateByTrade(rows){
  const map=new Map();
  rows.forEach(x=>{ const k=x.trade+"|"+x.desc+"|"+x.unit+"|"+x.rateN+x.rc+"|"+x.labN+x.lc+"|"+x.wp; const e=map.get(k)||{trade:x.trade,surface:x.surface,desc:x.desc,unit:x.unit,rate:x.rate,lab:x.lab,rateN:x.rateN,rc:x.rc,labN:x.labN,lc:x.lc,wp:x.wp,tq:0,wq:0,gq:0,mat:0,labAmt:0,wcost:0,amt:0,amtP:pZ(),wP:pZ(),ids:[]}; if(x.li) e.ids.push(x.li.id);
    ["tq","wq","gq","mat","labAmt","wcost","amt"].forEach(f=>e[f]+=x[f]); if(x.amtP){ e.amtP=pAdd(e.amtP,x.amtP); e.wP=pAdd(e.wP,x.wP); } map.set(k,e); });
  const trades=new Map();
  [...map.values()].forEach(e=>{ if(!trades.has(e.trade)) trades.set(e.trade,{trade:e.trade,surface:e.surface,lines:[],amt:0,mat:0,labAmt:0,wcost:0,amtP:pZ(),wP:pZ()}); const t=trades.get(e.trade); t.lines.push(e); t.amt+=e.amt; t.mat+=e.mat; t.labAmt+=e.labAmt; t.wcost+=e.wcost; t.amtP=pAdd(t.amtP,e.amtP); t.wP=pAdd(t.wP,e.wP); });
  return [...trades.values()].sort((a,b)=>PHASE_ORDER.indexOf(a.surface)-PHASE_ORDER.indexOf(b.surface));
}
function renderBOQ(){
  const rows=boqRows(scopedItems());
  const total=rows.reduce((a,x)=>a+x.amt,0);
  let s="<div class='toolbar'><label class='fld'><span>Scope</span><select data-chg='boqScope'>"+scopeOptions(boqScope)+"</select></label>"+
    "<label class='fld'><span>Group by</span><select data-chg='boqGroup'><option value='trade'"+(boqGroup==="trade"?" selected":"")+">Trade (bill format)</option><option value='location'"+(boqGroup==="location"?" selected":"")+">Location (floor › apartment › room)</option></select></label>"+
//@{full
    "<div class='grow'></div>"+(canWrite&&sampleCap?"<button class='btn ai-btn' data-act='aiCheck'>✦ Check with AI</button>":"")+(canWrite?"<label class='btn ghost'>Import Excel BOQ<input type='file' accept='.xlsx,.xls,.csv' hidden data-chg='xlsImport'></label><button class='btn ghost' data-act='adjustRates'>Update prices %</button>":"")+(canWrite&&isPriceRole()?"<button class='btn ghost wa-b' data-act='waBoq'>"+ICO.wa+"WhatsApp</button>":"")+(canExport?"<button class='btn ghost' data-act='tender'>Tender document</button>":"")+exportBtn()+"</div>";
//@}
//@{boq
    "<div class='grow'></div>"+(canWrite&&sampleCap?"<button class='btn ai-btn' data-act='aiCheck'>✦ Check with AI</button>":"")+(canWrite?"<label class='btn ghost'>Import Excel BOQ<input type='file' accept='.xlsx,.xls,.csv' hidden data-chg='xlsImport'></label><button class='btn ghost' data-act='adjustRates'>Update prices %</button>":"")+(canWrite/*w:||finOn():w*/?"<button class='btn ghost wa-b' data-act='waBoq'>"+ICO.wa+"WhatsApp</button>":"")+(canExport?"<button class='btn ghost' data-act='tender'>Tender document</button>":"")+exportBtn()+"</div>";
//@}
  s+=aiCheckCard();
  if(!rows.length) return s+"<div class='empty-card'><h3>Nothing priced yet</h3><p>Add rooms and materials in “Building & rooms”. The bill builds itself here.</p></div>";
  if(boqGroup==="trade"){
    const trades=aggregateByTrade(rows);
    const BS=pots(()=>{ const r=boqRows(scopedItems()); return {tw:r.reduce((a,x)=>a+x.wcost,0), tl:r.reduce((a,x)=>a+x.labAmt,0), tm:r.reduce((a,x)=>a+x.mat,0), total:r.reduce((a,x)=>a+x.amt,0)}; });
    s+="<div class='sum-strip'><div><span>Materials</span><b class='num'>"+fmtPair(pk(BS,"tm"))+"</b></div><div><span>of which wastage</span><b class='num warn-t'>"+fmtPair(pk(BS,"tw"))+"</b></div><div><span>Labour</span><b class='num'>"+fmtPair(pk(BS,"tl"))+"</b></div><div><span>Grand total</span><b class='num'>"+fmtPair(pk(BS,"total"))+"</b></div></div>";
    s+=renderMarkups(pk(BS,"total"));
    s+="<div class='card'><div class='tbl-wrap'><table class='bill'><thead><tr><th class='w-no'>#</th><th>Description</th><th>Unit</th><th class='r'>Net qty</th><th class='r'>Waste %</th><th class='r'>Waste qty</th><th class='r'>Total qty</th><th class='r'>Material rate</th><th class='r'>Labour rate</th><th class='r'>Amount</th></tr></thead><tbody>";
    trades.forEach((t,ti)=>{
      s+="<tr class='bill-h'><td>"+(ti+1)+"</td><td colspan='8'>"+h(t.trade)+(!pZero(t.wP)?" <span class='w-note'>waste "+h(fmtPair(t.wP))+"</span>":"")+"</td><td class='r num'>"+cellPair(t.amtP)+"</td></tr>";
      t.lines.forEach((e,i)=>{ s+="<tr><td class='muted num'>"+(ti+1)+"."+(i+1)+"</td><td>"+h(e.desc)+"</td><td>"+h(e.unit)+"</td><td class='r num'>"+fmt(e.tq,2/*w:+1:w*/)+"</td><td class='r num'>"+(e.wp?fmt(e.wp,1)+"%":"—")+"</td><td class='r num warn-t'>"+(e.wq?fmt(e.wq,2):"—")+"</td><td class='r num strong'>"+fmt(e.gq,2)+"</td><td class='r num'>"+nat/*w:R:w*/(e.rateN,e.rc)+"</td><td class='r num'>"+nat/*w:R:w*/(e.labN,e.lc)+"</td><td class='r num'>"+cellPair(e.amtP)+"</td></tr>"; });
    });
    s+="</tbody><tfoot><tr><td></td><td colspan='8'>Grand total</td><td class='r num'>"+cellPair(pk(BS,"total"))+"</td></tr></tfoot></table></div></div>";
    // summary bars
    s+="<div class='card'><div class='card-h'><h3>Cost by trade</h3><span class='legend'><i class='lg-m'></i>Material <i class='lg-w'></i>Wastage <i class='lg-l'></i>Labour</span></div><div class='bars'>";
    const mx=Math.max(1,...trades.map(t=>t.amt));
    trades.slice().sort((a,b)=>b.amt-a.amt).forEach(t=>{ const pct=total>0?t.amt/total*100:0; const sc=v=>(v/mx*100).toFixed(2)+"%";
      s+="<div class='bar-row'><span class='bar-l'>"+h(t.trade)+"</span><span class='bar-t'><i class='b-m' style='width:"+sc(t.mat-t.wcost)+"'></i><i class='b-w' style='width:"+sc(t.wcost)+"'></i><i class='b-l' style='width:"+sc(t.labAmt)+"'></i></span><span class='bar-v num'>"+fmt(pct,1)+"%</span></div>"; });
    s+="</div></div>";
  } else {
    s+="<div class='card'><div class='tbl-wrap'><table><thead><tr><th>Location</th><th>Surface</th><th>Item</th><th>Unit</th><th class='r'>Net qty</th><th class='r'>×</th><th class='r'>Waste qty</th><th class='r'>Total qty</th><th class='r'>Material</th><th class='r'>Labour</th><th class='r'>Amount</th></tr></thead><tbody>";
    rows.sort((a,b)=>a.loc.localeCompare(b.loc)).forEach(x=>{ s+="<tr><td>"+h(x.loc)+"</td><td>"+h((SURF[x.surface]||{label:"Other"}).label)+"</td><td>"+h(x.desc)+"</td><td>"+h(x.unit)+"</td><td class='r num'>"+fmt(x.q,2/*w:+1:w*/)+"</td><td class='r num'>"+x.m+"</td><td class='r num warn-t'>"+(x.wq?fmt(x.wq,2):"—")+"</td><td class='r num'>"+fmt(x.gq,2)+"</td><td class='r num'>"+nat/*w:R:w*/(x.rateN,x.rc)+"</td><td class='r num'>"+nat/*w:R:w*/(x.labN,x.lc)+"</td><td class='r num'>"+cellPair(x.amtP)+"</td></tr>"; });
    s+="</tbody><tfoot><tr><td colspan='10'>Grand total</td><td class='r num'>"+M(()=>boqRows(scopedItems()).reduce((a,x)=>a+x.amt,0))+"</td></tr></tfoot></table></div></div>";
  }
  return s;
}

/* ---------------- CONCRETE: ONE VOLUME, READY-MIX OR MIXED ON SITE (rules in rules_core.js) ---------------- */
const concK=g=>({bag:C("bag_kg"),kg:C("c_"+g)||350,sand:C("conc_sand"),gravel:C("conc_gravel")});
const concWayName=w=>T(w==="ready"?"Ready-mix":"Mixed on site");
//@{full
const concWk=()=>{ if(!wk.cc||wk.cc.d!==wk.data) wk.cc=Object.assign({d:wk.data},concCopy(wk.data,concK)); return wk.cc; };   // the site app reads the volumes from its price-free copy
const concSite=()=>view==="worker"&&!!wk;
function concWay(){ const w=concSite()?concWk().way:P&&P.concMix; return w==="ready"||w==="site"?w:""; }
const concCan=()=>!concSite()&&baseCanWrite&&!sharedMode&&!adminViewing&&hasPerm("boqEdit");
//@}
//@{boq
function concWay(){ const w=P&&P.concMix; return w==="ready"||w==="site"?w:""; }
const concCan=()=>canWrite&&!sharedMode;
//@}
// every concrete item with its volume (with waste; mult = all copies of a repeated floor or apartment), shared out over what was asked for and what was not
let concMemo=null;
function concParts(mult){ if(!concMemo){ concMemo={}; Promise.resolve().then(()=>{ concMemo=null; }); } const key=mult?1:0; if(concMemo[key]) return concMemo[key]; let rows=[], out;
//@{full
  if(concSite()) rows=concWk().rows.map(r=>mult?Object.assign({},r,{vol:r.vol*repAt(r.loc,wk.S)}):r); else
//@}
  items.forEach(li=>{ const m=mult?liMult(li):1; liBreakdown(li,liGross(li)).forEach(b=>{ const g=concOpen(b[0]); if(g!=null&&b[2]>0) rows.push({loc:"",trade:li.category||"Other",g,vol:b[2]*m,li}); }); });
//@{full
  if(!concSite()) rows.forEach(r=>{ r.loc=liLoc(r.li); });
  const C=repCopies(); out=concShare(rows,sharedMode?[]:concAsks(concSite()?wk.store:storeMoves,concSite()?concWk().k:concK).map(a=>Object.assign(a,{locs:standsFor(a.loc,a.at,C)})),(rl,sub)=>inSub(rl,sub,concSite()?wk.S:undefined));
//@}
//@{boq
  out=concShare(rows,[],()=>false);
//@}
  return concMemo[key]=out; }
// the two buttons; on = the pressed one ("" = none)
const concBtns=(on,label)=>"<div class='cc-b' role='radiogroup' aria-label='"+h(label||T("Ready-mix or mixed on site?"))+"'>"+["ready","site"].map(w=>"<button type='button' role='radio' aria-checked='"+(on===w)+"' data-act='concMix' data-way='"+w+"'>"+(on===w?"<span aria-hidden='true'>✓</span> ":"")+h(concWayName(w))+"</button>").join("")+"</div>";
// where the open line stands and something would be bought, recorded or priced: the choice, or who has to make it
const concAsk=()=>concCan()?concBtns(""):"<span class='muted small'>"+h(T("The office has not chosen yet: ready-mix or mixed on site."))+"</span>";
//@{full
const CONC_USE="Used for the order list and the store. The engineer still chooses for each job.";
//@}
//@{boq
const CONC_USE="Used for the order list.";
//@}
function concCard(){ if(!concParts(true).length) return ""; const w=concWay();
  return "<div class='card cc-card'><div class='cc-h'><b>"+h(T("Concrete comes as"))+(concCan()?"":w?": "+h(concWayName(w)):"")+"</b>"+(concCan()?concBtns(w,T("Concrete comes as")):w?"":concAsk())+"</div><p class='hint'>"+h(T(CONC_USE))+"</p></div>"; }
// under a list of materials to buy, hand out or price: the volume that is not in the list yet
function concNote(mult){ if(concWay()) return ""; const by=new Map(); concParts(mult!==false).forEach(r=>{ const v=r.left+r.both; if(v>1e-9) by.set(r.g,(by.get(r.g)||0)+v); }); if(!by.size) return "";
  return "<div class='cc cc-note'>"+[...by].map(([g,v])=>"<b>"+h(T("Concrete {0} · {1} m³ · ready-mix or mixed on site?").replace("{0}",g).replace("{1}",fmt(v,2)).replace(/  +/g," "))+"</b>").join("")+concAsk()+"</div>"; }
async function concSet(w){ if(!concCan()||concWay()===w) return; await touch({concMix:w,concChk:322}); concMemo=null; P.concMix=w; P.concChk=322; [...rfqSel].forEach(k=>{ const m=k.slice(0,k.lastIndexOf("|")); if(concOf(m)||concOpen(m)!=null||CONC_AGG.includes(m)) rfqSel.delete(k); });
  logAct(w==="ready"?"Concrete: ready-mix":"Concrete: mixed on site",""); render(); }
// the same inside a window: after the choice the list of materials is written again and the concrete in it picked
function concInForm(box,sel,opts){ const n=concNote(); if(!n) return; const w=document.createElement("div"); w.innerHTML=n; sel.closest(".fld").after(w); w.querySelectorAll("[data-way]").forEach(b=>b.onclick=()=>guard(async()=>{ const had=new Set([...sel.options].map(o=>o.value)); await concSet(b.dataset.way); w.remove(); if(!opts) return;
    sel.innerHTML=opts(); const neu=[...sel.options].find(o=>!had.has(o.value)); if(neu){ sel.value=neu.value; sel.dispatchEvent(new Event("input",{bubbles:true})); sel.dispatchEvent(new Event("change",{bubbles:true})); } })); }

/* ---------------- PURCHASE LIST ---------------- */
function purchaseList(list){
  const map=new Map(), put=(b,li)=>{ const k=b[0]+"|"+b[1]; const e=map.get(k)||{mat:b[0],unit:b[1],qty:0,uses:new Set()}; e.qty+=b[2]; e.uses.add(li.item); map.set(k,e); };
  list.forEach(li=>{ const m=liMult(li); liBreakdown(li,liGross(li)).forEach(b=>{ if(concOpen(b[0])==null) put([b[0],b[1],b[2]*m],li); }); });
  const S=new Set(list); concParts(true).forEach(r=>{ if(S.has(r.li)) concRowLines(r,concWay(),concK).forEach(b=>put(b,r.li)); });
  return [...map.values()].sort((a,b)=>a.mat.localeCompare(b.mat));
}
function renderPurchase(){
  const pl=purchaseList(scopedItems());
  let s="<div class='toolbar'><label class='fld'><span>Scope</span><select data-chg='boqScope'>"+scopeOptions(boqScope)+"</select></label><div class='grow'></div>"+(canWrite&&pl.length?"<button class='btn ghost' data-act='rfq'>Request quotation"+(rfqSel.size?" ("+rfqSel.size+")":"")+"</button>":"")+exportBtn()+"</div>";
  s+="<p class='hint'>What to order: bags of cement, tiles, boards, litres of paint and so on, worked out from the total quantity including each item's wastage, using the consumption rates in the Rate library. Counts are rounded up.</p>";
  if(!pl.length) return s+"<div class='empty-card'><h3>No materials to order yet</h3><p>Items such as tiles, plaster, paint, blockwork, gypsum ceilings and concrete produce an order list automatically.</p></div>";
  s+="<div class='card'><div class='tbl-wrap'><table><thead><tr>"+(canWrite?"<th></th>":"")+"<th>Material</th><th class='r'>Quantity</th><th>Unit</th><th>Used for</th></tr></thead><tbody>";
  pl.forEach(e=>{ const k=e.mat+"|"+e.unit; s+="<tr>"+(canWrite?"<td><input type='checkbox' data-chg='rfqPick' data-k='"+h(k)+"'"+(rfqSel.has(k)?" checked":"")+" aria-label='Select'></td>":"")+"<td><b>"+h(e.mat)+"</b></td><td class='r num strong'>"+qtyOut(e.qty,e.unit)+"</td><td>"+h(e.unit)+"</td><td class='muted small'>"+h([...e.uses].slice(0,3).join(", "))+(e.uses.size>3?" +"+(e.uses.size-3):"")+"</td></tr>"; });
  return s+"</tbody></table></div></div>";
}

/* ---------------- RATE LIBRARY ---------------- */
let rateFilter="";
//@{web
// The search of the price library: every word he types stands in the name or the trade, in English or in his language; the letters of the different keyboards count as one
const rateFold=s=>foldTx(s).replace(/[\u064B-\u0652\u0640\u200C\u200D\u0670]/g,"").replace(/[يىێ]/g,"ی").replace(/ك/g,"ک").replace(/[ةەھ]/g,"ه").replace(/[أإآ]/g,"ا").replace(/[ۆؤ]/g,"و").replace(/ڵ/g,"ل").replace(/ڕ/g,"ر").replace(/×/g,"x");
const rateHit=(c,q)=>{ const t=rateFold([c.name,c.trade,T(c.name),T(c.trade)].join(" ")); return rateFold(q).split(/\s+/).every(w=>t.includes(w)); };
//@}
function exportBtn(){ return canExport ? "<button class='btn' data-act='export'>Export to Excel</button>" : "<span class='muted small'>Download is turned off for shared projects.</span>"; }
function renderRates(){
  let s="<div class='seg' role='tablist'><button class='"+(rateView==="prices"?"on":"")+"' data-act='rateView' data-v='prices'>Prices</button><button class='"+(rateView==="cons"?"on":"")+"' data-act='rateView' data-v='cons'>Consumption rates</button></div>";
  if(rateView==="cons") return s+renderCons();
  const CC=(()=>{ const cs=cursNow(), m=curOf(curCode()); return [m, cs[0]===m?cs[1]:cs[0]]; })();
  s+="<div class='toolbar'><label class='fld grow'><span>Search</span><input id='rateSearch' value='"+h(rateFilter)+"' placeholder='/*o:*/e.g. porcelain, rebar, gypsum/*:o*//*w:"+h(T("e.g. porcelain, rebar, gypsum"))+":w*/' data-chg='rateSearch'></label>"+
    "<button class='btn ghost' data-act='adjustRates'>Update prices %</button><button class='btn ghost' data-act='applyRates'>Apply library rates to this project</button><button class='btn ghost' data-act='libFill'>"+h(T("Fill from other currencies"))+"</button></div>"+
    "<p class='hint'>"+h(T("Saved rates are shared by all your projects and fill in automatically when you add an item."))+" "+h(T("Each price is kept in its own currency. This project uses {0} and {1}, so it uses the prices saved in those two.").replace("{0}",CC[0]).replace("{1}",CC[1]))+" "+h(T("Material is per unit bought (wastage included), labour is per net unit installed."))+"</p>";
  const q=rateFilter.toLowerCase()/*w:.trim(); let found=false:w*/;
  PHASE_ORDER.forEach(sf=>{
    const list=CATALOG.filter(c=>c.surface===sf && (!q || c.name.toLowerCase().includes(q) || c.trade.toLowerCase().includes(q)/*w: || rateHit(c,q):w*/));
    if(!list.length) return;/*w: found=true;:w*/
    s+="<div class='card'><div class='card-h'><h3>"+h(SURF[sf].label)+"</h3></div><div class='tbl-wrap'><table class='lib-tbl'><thead><tr><th>Trade</th><th>Item</th><th>Unit</th><th class='r'>Waste</th>"+CC.map(c=>"<th class='r'>"+h(T("Material"))+" <span class='notr'>"+c+"</span></th>").join("")+CC.map(c=>"<th class='r'>"+h(T("Labour"))+" <span class='notr'>"+c+"</span></th>").join("")+"</tr></thead><tbody>";
    list.forEach(c=>{ const e=lib[c.id]||{mat:{},lab:{}}; const o=libOther(c.id);
      const inp=(k,cur)=>"<td class='r'><input class='rate-in num' "+NUMBOX+" step='any' min='0' value='"+(e[k]&&e[k][cur]!=null?h(/*o:*/r2(e[k][cur])/*:o*//*w:price6(e[k][cur]):w*/):"")+"' placeholder='—' data-chg='libSet' data-k='"+k+"' data-c='"+cur+"' data-id='"+h(c.id)+"' aria-label='"+h((k==="mat"?"Material":"Labour")+" "+cur+" "+c.name)+"'></td>";
      s+="<tr><td class='muted small'>"+h(c.trade)+"</td><td>"+h(c.name)+(o?"<div class='muted small lib-oth'>"+h(T("also saved"))+": <span class='notr'>"+[...o.mat.map(x=>moneyReal(x[0],x[1])),...o.lab.map(x=>moneyReal(x[0],x[1])+" "+T("labour"))].map(h).join(" · ")+"</span></div>":"")+"</td><td>"+h(c.unit)+"</td><td class='r num muted'>"+fmt(c.opts.waste,1)+"%</td>"+
        CC.map(cur=>inp("mat",cur)).join("")+CC.map(cur=>inp("lab",cur)).join("")+"</tr>"; });
    s+="</tbody></table></div></div>";
  });/*w: if(!found) s+="<p class='muted'>"+h(T("Nothing matches."))+"</p>";:w*/
  return s;
}
function renderCons(){
  let s="<div class='toolbar'><p class='hint grow'>These figures turn quantities into the purchase list: bags, pieces, litres, rolls. They start at typical values used on Iraqi sites. Change any of them to match your suppliers; your values apply to every project.</p><button class='btn ghost' data-act='consReset'>Reset all to typical values</button></div>";
  const groups=[...new Set(CONS_DEFS.map(r=>r[0]))];
  groups.forEach(g=>{
    s+="<div class='card'><div class='card-h'><h3>"+h(g)+"</h3></div><div class='tbl-wrap'><table><thead><tr><th>Figure</th><th>Unit</th><th class='r'>Typical</th><th class='r'>Your value</th></tr></thead><tbody>";
    CONS_DEFS.filter(r=>r[0]===g).forEach(r=>{ const k=r[1]; const ov=consOverride[k];
      s+="<tr><td>"+h(r[2])+"</td><td class='muted'>"+h(r[3])+"</td><td class='r num muted'>"+fmt(r[4],3)+"</td><td class='r'><input class='rate-in num"+(ov!=null?" changed":"")+"' "+NUMBOX+" min='0' step='any' value='"+(ov!=null?h(ov):"")+"' placeholder='"+h(r[4])+"' data-chg='cons' data-k='"+h(k)+"' aria-label='"+h(r[2])+"'></td></tr>"; });
    s+="</tbody></table></div></div>";
  });
  return s;
}
