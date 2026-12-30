/* Pure rules shared by several screens (3.2.2). No page, no storage in here: every rule has a unit test in tests/rules_core.test.js. */

if(typeof module==="object"&&module&&module.exports) module.exports={};

/* ---- numbers, dates and axis labels (lines 17, 54, 70) ---- */
// a number as text: 273,152,287 and 194.7 on every phone and in every app language (the device's own language is never asked)
// one formatter per shape, made once: making a new one for every number took more than 90 % of the time of a screen in a large project
const nfMade=new Map();
function nf(n,min,max){ const k=min+"|"+max; let f=nfMade.get(k); if(!f) nfMade.set(k,f=new Intl.NumberFormat("en-US",{minimumFractionDigits:min,maximumFractionDigits:max})); return f.format((+n)||0); }
// decimals of an exchange rate: from 100 up only those a person entered (the market quotes 100 dollars: 1,327.5), a worked-out rate stays short
function rateDec(v){ v=Math.abs(+v||0); const c=v*100; return v>=100?(Math.abs(c-Math.round(c))<1e-4?2:0):v>=10?2:4; }
// the record with this id in a list that changes (get gives the list of the moment). The place it was found at is remembered and the record standing there decides; stands another one there, the list is searched again
function finder(get){ let list=null, n=-1, at=new Map(); return id=>{ if(id==null) return undefined; const l=get(); if(l!==list||l.length!==n){ list=l; n=l.length; at=new Map(); for(let i=n-1;i>=0;i--) at.set(l[i].id,i); }
  const i=at.get(id); if(i!==undefined&&l[i]&&l[i].id===id) return l[i]; const j=l.findIndex(x=>x.id===id); if(j<0) return undefined; at.set(id,j); return l[j]; }; }
// the Arabic-numerals switch works on finished text written by nf; latinDigits is the way back, for papers, Excel files and WhatsApp messages. The places {0}, {1} of a dictionary text stay as they are: their value is filled in later
function toArDigits(s){ return s.replace(/(\d)[.](?=\d)/g,"$1٫").replace(/(\d),(?=\d)/g,"$1٬").replace(/\{\d\}|\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[d]||d); }
function latinDigits(s){ return String(s==null?"":s).replace(/[\u0660-\u0669\u06F0-\u06F9]/g,d=>d.charCodeAt(0)&15).replace(/\u066C/g,",").replace(/\u066B/g,"."); }

// a Kurdish date in numbers only, day first, by the phone's own clock: 3/12/2026 · 3/12 · 3/12 07:01 · 12/26 (month and year) · 07:01. o = the options of toLocaleString; a shape it does not know gives the full date
function ckbDate(d,o){ if(isNaN(d)) return ""; o=o||{}; const two=n=>String(n).padStart(2,"0"), D=d.getDate(), M=d.getMonth()+1, Y=d.getFullYear();
  const t=o.hour?two(d.getHours())+":"+two(d.getMinutes()):"";
  const day=o.day&&(o.month||o.weekday)?D+"/"+M+(o.year?"/"+Y:""):o.month&&o.year?M+"/"+(o.year==="2-digit"?two(Y%100):Y):t&&!o.day&&!o.month&&!o.year&&!o.weekday?"":D+"/"+M+"/"+Y;
  return [day,t].filter(Boolean).join(" "); }

// which labels of an axis have room: starts and widths in the same unit, starts rising. The first gives way to the second; a later one gives way to the one before it.
function roomyLabels(at,w){ const out=[]; let end=-Infinity;
  at.forEach((a,i)=>{ if(a<end||(i===0&&at.length>1&&a+w[0]>at[1])) return; out.push(i); end=a+w[i]; }); return out; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{nf,rateDec,finder,toArDigits,latinDigits,ckbDate,roomyLabels});

// a phone number as a WhatsApp link wants it: digits only, with the country. A number written the Iraqi way (07xx xxx xxxx) gets 964
function waIntl(s){ const d=latinDigits(s).replace(/\D+/g,"").replace(/^00/,""); return /^07\d{9}$/.test(d)?"964"+d.slice(1):d; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{waIntl});

/* ---- how far is the work (SI-4) ---- */
// rows: w = value of the work with its repeats, n = how many times it is built, pct = reported %. Nothing priced yet: every copy counts the same.
function progShare(rows){ const sh=k=>{ let t=0,d=0; rows.forEach(r=>{ const x=k(r); t+=x; d+=x*r.pct; }); return t>0?d/t:null; };
  const p=sh(r=>+r.w||0); return p!=null?p:sh(r=>+r.n||1)||0; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{progShare});

/* ---- the tender paper (lines 10, 24) ---- */
// one printed line: net quantity (two decimals, three when it holds a third) x one all-in rate per currency = the amount. e = a line of aggregateByTrade; k = the mark-up factor; dec = decimals of each currency
function tenderLine(e,k,dec){ const rd=(x,d)=>Math.round(+((+x||0)*10**d).toPrecision(13))/10**d||0; const q3=rd(e.tq,3), q=rd(q3,2), qty=Math.abs(q3-q)<1e-9?q:q3, rate={IQD:0,USD:0}, amt={};
  rate[e.rc]+=(+e.rateN||0)*(1+(+e.wp||0)/100)*k; rate[e.lc]+=(+e.labN||0)*k;
  for(const c in rate){ rate[c]=rd(rate[c],dec[c]); amt[c]=rd(qty*rate[c],dec[c]); } return {e,qty,dq:qty===q?2:3,rate,amt}; }
// the whole paper: every trade is the sum of its printed lines; rounding = what is left to the tender price (total) the app shows
function tenderSums(trades,k,dec,total){ const rd=(x,d)=>Math.round(+((+x||0)*10**d).toPrecision(13))/10**d||0, add=(a,b)=>({IQD:rd(a.IQD+b.IQD,dec.IQD),USD:rd(a.USD+b.USD,dec.USD)}); let sum={IQD:0,USD:0};
  const out=trades.map(t=>{ const lines=t.lines.map(e=>tenderLine(e,k,dec)), amt=lines.reduce((a,l)=>add(a,l.amt),{IQD:0,USD:0}); sum=add(sum,amt); return {trade:t.trade,lines,amt}; });
  return {trades:out,rounding:{IQD:rd((+total.IQD).toFixed(dec.IQD)-sum.IQD,dec.IQD),USD:rd((+total.USD).toFixed(dec.USD)-sum.USD,dec.USD)}}; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{tenderLine,tenderSums});

/* ---- a number as people write it (3.2.3) ----
   1,200,000 and 1.200.000 and ١٬٢٠٠٬٠٠٠ are 1200000 · 12,5 and ١٢٫٥ are 12.5 · 1.234,56 is 1234.56 · 5 IQD is 5. One comma before exactly three digits is a thousands mark, as the app writes it itself; one point is the decimal mark. 1250,000 may be a million or a thousand: it is not guessed.
   Gives back the plain number as a text, "" for an empty box and null for everything else: nothing is thrown away silently.
   o.m: a size in metres or a percentage, 3,250 is 3.25 · o.dot3: 250.000 is 250000 (dinars in a sheet) · o.words: a cell of a sheet, a known unit may stand behind it (14 pcs, 250 m2) and brackets are a minus. Any other word may change the amount (5 آلاف, 3 dozen): not clear */
const NUM_BESIDE=/^(?:iqd|usd|eur|gbp|try|tl|dinars?|dollars?|د\.?ع\.?|دينار|دینار|دولار|دۆلار|ليرة|لیرە|[$€£₺%٪]|\/-)$/i;
// letters in another shape (ﻣﻠﻴﻮﻥ, ５, ㎡) become the plain ones; ² ½ stay what they are, else 5² would be 52
const plainTx=v=>String(v==null?"":v).replace(/[\u3300-\u33ff\ufb50-\ufdff\ufe70-\ufefc\uff00-\uffef]/g,c=>c.normalize("NFKC")).replace(/\ufeff/g,"");
function readNum(v,o){ o=o||{}; let s=latinDigits(plainTx(v)).replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g,"").replace(/،/g,",").replace(/[−–]/g,"-").replace(/[\u00a0\u2007\u2009\u202f]/g," ").replace(/’/g,"'").trim(); if(!s) return "";
  if(/^-?\d+(?:\.\d+)?e[-+]?\d{1,2}$/i.test(s)) return String(Number(s));
  const p=s.match(/^(\D*?)([-+]? ?[.,]?\d(?:[\d.,' ]*\d)?[.,]?)(\D.*)?$/); if(!p) return null; let a=p[1].trim(), b=p[2].trim(), z=(p[3]||"").trim(), neg=false, dec=false;
  if(o.words&&a.endsWith("(")&&z.startsWith(")")){ neg=true; a=a.slice(0,-1).trim(); z=z.slice(1).trim(); }
  if(a==="-"||a&&/^-/.test(a)&&NUM_BESIDE.test(a.slice(1).trim())){ neg=true; a=a.slice(1).trim(); }
  // sheets from accounting programs: the minus stands behind (200,000-). "5,000/-", "500.-" and "500,-" are only the end of an amount
  if(o.words&&!/[.,]$/.test(b)){ const m=z.match(/^-\s*(?!\d)(.*)$/); if(m&&(!m[1]||/^-/.test(p[3])||NUM_BESIDE.test(m[1]))){ if(neg||/^-/.test(b)) return null; neg=true; z=m[1]; } }
  if(a&&!NUM_BESIDE.test(a)&&!(o.words&&/^[a-z]{1,4}\.?$/i.test(a))) return null;
  if(z&&!NUM_BESIDE.test(z)&&!(o.words&&knownTail(z,o.money))) return null;
  b=b.replace(/^([-+]) ?/,(m,c)=>{ if(c==="-") neg=!neg; return ""; }); if(/[ ']/.test(b)){ if(!/^\d{1,3}(?:[ ']\d{3})+(?:[.,]\d*)?$/.test(b)) return null; b=b.replace(/[ ']/g,""); dec=true; }
  const c=b.split(",").length-1, d=b.split(".").length-1, groups=(x,t)=>new RegExp("^\\d{1,3}(?:\\"+t+"\\d{3})+$").test(x);
  if(c&&d){ const t=b.lastIndexOf(".")>b.lastIndexOf(",")?",":".", i=b.lastIndexOf(t===","?".":","), n=b.slice(0,i); if(!groups(n,t)) return null; b=n.split(t).join("")+"."+b.slice(i+1); }
  else if(c>1||d>1){ const t=c?",":"."; if(!groups(b,t)) return null; b=b.split(t).join(""); }
  else if(c||d){ const [n,f]=b.split(c?",":"."); if(c&&!dec&&!o.m&&f.length===3&&/^[1-9]\d{3,}$/.test(n)) return null; b=!dec&&f.length===3&&/^[1-9]\d{0,2}$/.test(n)&&(c?!o.m:o.dot3)?n+f:n+"."+f; }
  b=b.replace(/^\./,"0.").replace(/\.$/,"").replace(/^0+(?=\d)/,""); return (neg&&Number(b)?"-":"")+b; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{readNum});

/* ---- cells of a sheet that somebody pastes or uploads (3.2.3) ----
   sheetNum: a real Excel number stays as it is. Text is read by readNum after the currency words are cut off: "" = empty (also "-"), null = not clear, then the window shows the row and does not guess.
   o.money: an amount of money, "1.2 M" and "10%" are none · o.dot3: dinars, 250.000 is 250,000. In the other currencies 1.500 can mean both, so it is not clear */
const CUR_SEEN=[["USD",/usd|\$|dollar|دولار|دۆلار|dolar/i],["IQD",/iqd|\bid\b|dinar|د[يی]نار|د\.\s?ع/i],["EUR",/\beur|€|يورو|یۆرۆ|avro/i],["GBP",/gbp|£|\bpounds?\b|sterlin|جنيه|پاوەند/i],["TRY",/\btry\b|₺|\blira|ليرة|لیرە|\btl\b/i]];
// the currencies that a text speaks of; "id", "try", "euro door" are ordinary words there
const curWords=t=>{ t=cellText(t).replace(/\b(?:id|try|lira|pounds?|euro(?!s\b)\w*)\b/gi," "); return CUR_SEEN.filter(x=>x[1].test(t)).map(x=>x[0]); };
const curSeen=t=>{ const c=CUR_SEEN.find(x=>x[1].test(String(t==null?"":t))); return c?c[0]:""; };
const CUR_CUT=/(^|[^a-z])(?:us\s?\$|(?:usd|iqd|id|eur|gbp|try|tl|rs|(?:iraqi\s)?dinars?|(?:us\s)?dollars?|dolar|euros?|avro|pounds?|sterlin|lira)(?![a-z])\.?)|[$€£₺]|د\.\s?ع\.?|د[يی]نار[يی]?(?:\s?(?:عراق[يی]|عێراق[يی]))?|دولار(?:\s?[أا]مر[يی]ك[يی])?|دۆلار|يورو|یۆرۆ|جنيه|پاوەند|ليرة|لیرە/gi;
const cellText=v=>latinDigits(plainTx(v)).replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g,"").trim();
function sheetNum(v,o){ o=o||{}; if(typeof v==="number") return isFinite(v)?v:null; const s=cellText(v).replace(CUR_CUT,(m,a)=>(a||"")+" ").trim(); if(!/[^-–—−.\s]/.test(s)) return ""; if(/^\(?\s*[a-z]/i.test(s)) return null;
  if(o.money&&(/(?:\d\s*(?:m|bn?)|%)\.?$/i.test(s)||!o.dot3&&/^[^\d.,]*[1-9]\d{0,2}\.\d{3}(?![\d.,])/.test(s))) return null; const n=readNum(s,{words:1,dot3:o.dot3,money:o.money}); return n===null||n===""?null:Number(n); }
/* what may stand behind a number: a unit of the building trade behind a quantity (25 pcs, 12 عدد), "/ day" or "per m2" behind an amount, and words that change nothing (cash, only, نقداً) */
const wordKey=s=>foldTx(s).replace(/[\u064b-\u0652\u0640\u200c.\s]/g,"").replace(/[أإآ]/g,"ا").replace(/[ةەه]/g,"ه").replace(/[يىی]/g,"ی").replace(/[كک]/g,"ک").replace(/ڕ/g,"ر").replace(/²/g,"2").replace(/³/g,"3");
let UNIT_WORDS=null, JUST_WORDS=null;
function knownTail(z,money){ if(!UNIT_WORDS){ const W=t=>new Set(t.split(/[\s,]+/).map(wordKey));
    UNIT_WORDS=W("pc pcs pce piece pieces no nos nr num number ea each unit units set sets pair pairs item items job jobs lot lots ls lumpsum sum point points pt pts m mt mtr mtrs metre metres meter meters lm lin.m linm rm rmt m1 m2 m3 sqm sm cum cbm mm cm km cm2 cm3 mm2 squaremeter squaremeters squaremetre squaremetres cubicmeter cubicmeters cubicmetre cubicmetres linearmeter linearmeters linearmetre runningmeter runningmetre ft ft2 ft3 sqft cuft in inch inches yd yd2 yd3 kg kgs kilo kilos kilogram kilograms g gr gram grams t to ton tons tonne tonnes lb lbs l lt ltr ltrs litre litres liter liters ml gal gallon gallons bag bags roll rolls box boxes sheet sheets bundle bundles bar bars can cans drum drums barrel barrels carton cartons ctn pack packs packet packets length lengths board boards plate plates pipe pipes brick bricks block blocks tile tiles door doors window windows room rooms floor floors truck trucks load loads trip trips hr hrs h hour hours day days week weeks month months year years man men worker workers manday mandays shift shifts visit visits "+
      "م م2 م3 م.ط م.طول مط سم كم ملم متر أمتار مترمربع مترمكعب مترطول مترطولي عدد حبة قطعة قطع وحدة وحدات كغم كغ كجم كيلو كيلوغرام غرام غم طن أطنان لتر ليتر كيس أكياس لفة رول علبة صندوق كارتون كارتونة لوح ألواح طبقة طابوقة بلوكة سيت طقم زوج يوم أيام شهر أشهر أسبوع ساعة ساعات سنة مقطوع مقطوعة مقطوعية نقطة نقاط دور سفرة سفرات نقلة سيارة برميل باكيت شيش ربطة فقرة عامل عمال باب شباك غرفة "+
      "دانە مەتر مەتری مەتردووجا مەتریدووجا مەترچوارگۆشە مەتریچوارگۆشە مەترسێجا مەتریسێجا م.د کگم کیلۆ کیلۆگرام گرام تەن تۆن لیتر کیس کیسە ڕۆڵ رۆڵ لوولە ڕۆژ رۆژ مانگ هەفتە کاتژمێر ساڵ پارچە دەست جووت گشتی کارتۆن سندوق تەختە لەوح بەرمیل خاڵ کرێکار کەس یەکە دەرگا پەنجەرە ژوور "+
      "adet ad metre metrekare metreküp metretül tül kilogram litre torba çuval rulo kutu paket takım çift gün ay hafta saat yıl parça levha götürü kişi nokta sefer kamyon palet varil tane");
    JUST_WORDS=W("cash only net nett نقدا نقد نقدي كاش فقط لا غير لاغير صافي د ع دع iq تەنها نەقد کاش نەختینە بەس nakit peşin sadece yalnız /- /= -/ - .-"); }
  const t=z.trim().split(/\s+/).filter(w=>!JUST_WORDS.has(wordKey(w))).join(" "); if(!t) return true; const per=t.match(/^(?:\/|per(?![a-z])|لكل|بۆ هەر|her)\s*(.*)$/i), k=wordKey(per?per[1]:t).replace(/^\((.*)\)$/,"$1");
  return money?per?UNIT_WORDS.has(k):/^(?:ea|each|daily|یومی(?:ا|ه)?|رۆژانه|gunluk)$/.test(k):UNIT_WORDS.has(k); }
/* the unit written behind a quantity against the unit column: "5000 kg" under ton is not clear, "30 م٢" under m2 is the same. One line = words for the same unit. any: "No.", "pcs" and the like say only that something is counted; things = what one counts so (14 doors = 14 pcs) */
const UNIT_SAME=["m mt mtr mtrs metre metres meter meters lm lin.m linm rm rmt m1 linearmeter linearmeters linearmetre runningmeter runningmetre م م.ط م.طول مط متر أمتار مترطول مترطولي مەتر مەتری م.د metretül tül","m2 sqm sm msq sqmt sqmtr sqmeter squaremeter squaremeters squaremetre squaremetres م2 مترمربع مەتردووجا مەتریدووجا مەترچوارگۆشە مەتریچوارگۆشە metrekare","m3 cum cbm cubicmeter cubicmeters cubicmetre cubicmetres م3 مترمكعب مەترسێجا مەتریسێجا metreküp","mm ملم","cm سم","km كم","mm2","cm2","cm3","ml","ft foot feet rft","ft2 sqft","ft3 cuft","in inch inches","yd yard yards","yd2 sqyd","yd3 cuyd",
  "kg kgs kilo kilos kilogram kilograms كغم كغ كجم كيلو كيلوغرام کگم کیلۆ کیلۆگرام","g gr gram grams غرام غم گرام","t to ton tons tonne tonnes طن أطنان تەن تۆن","lb lbs","l lt ltr ltrs litre litres liter liters لتر ليتر لیتر","gal gallon gallons","bag bags كيس أكياس کیس کیسە torba çuval","roll rolls لفة رول ڕۆڵ رۆڵ rulo","box boxes carton cartons ctn علبة صندوق كارتون كارتونة کارتۆن سندوق kutu","can cans علبة kutu","drum drums barrel barrels برميل بەرمیل varil","bundle bundles ربطة","pack packs packet packets باكيت paket","set sets سيت طقم دەست takım","pair pairs زوج جووت çift","ls lot lots job jobs lumpsum sum مقطوع مقطوعة مقطوعية گشتی götürü",
  "hr hrs h hour hours ساعة ساعات کاتژمێر saat","day days manday mandays md يوم أيام ڕۆژ رۆژ gün","week weeks أسبوع هەفتە hafta","month months شهر أشهر مانگ ay","year years سنة ساڵ yıl","shift shifts","truck trucks load loads trip trips نقلة سفرة سفرات سيارة sefer kamyon"], UNIT_THINGS="point points pt pts نقطة نقاط خاڵ nokta sheet sheets board boards plate plates لوح ألواح تەختە لەوح levha bar bars شيش length lengths pipe pipes brick bricks طابوقة block blocks بلوكة tile tiles door doors باب دەرگا window windows شباك پەنجەرە room rooms غرفة ژوور floor floors دور طبقة worker workers man men عامل عمال کرێکار کەس kişi visit visits فقرة", UNIT_COUNT="pc pcs pce piece pieces no nos nr num number ea each unit units item items عدد حبة قطعة قطع وحدة وحدات دانە پارچە یەکە adet ad parça tane";
const UNIT_MEASURES=UNIT_SAME.findIndex(x=>x.startsWith("bag "));   // before it: metres, tons, litres
const unitKey=s=>wordKey(foldTx(s)).replace(/[^\p{L}\p{N}]/gu,""); let UNIT_SETS=null;
function unitOf(t){ if(!UNIT_SETS){ const W=x=>new Set(x.split(" ").map(unitKey)); UNIT_SETS={same:UNIT_SAME.map(W),things:W(UNIT_THINGS),count:W(UNIT_COUNT)}; } const k=unitKey(t), S=UNIT_SETS, L=S.same.map((s,i)=>s.has(k)?i:-1).filter(i=>i>=0); return L.length?L:S.count.has(k)?["n"]:S.things.has(k)?["n",k]:k?["?"+k]:[]; }
// true: the cell of the quantity ends with a unit, the unit column holds one too, and they are not the same ("m2 / م٢" may be written in two languages)
function unitClash(cell,unit){ if(typeof cell==="number") return false; const m=cellText(cell).match(/^[^\p{L}]*\d[\d.,' ]*\)?\s*(\p{L}.*)$/u), a=m?unitOf(m[1]):[]; if(!a.length||a[0][0]==="?") return false; const u=cellText(unit), B=[u].concat(u.split(/[\/|()،,;]+|\s-\s/)).map(unitOf).filter(x=>x.length); if(!B.length) return false;
  if(/^(?:nos?|nr|num|number|ea|each|units?|عدد|وحده|وحدات|یهکه|ad)$/.test(unitKey(m[1]))){ const n=B.flat().filter(x=>typeof x==="number"); if(!n.length||n.some(x=>x>=UNIT_MEASURES)) return false; }   // "2 No." under Set: two sets. Under m2 it is not clear
  return !B.some(b=>b.some(x=>a.includes(x)&&(x!=="n"||a.length===1||b.length===1||a[1]===b[1])||a.length===1&&a[0]==="n"&&String(x)[0]==="?")); }
// titles of columns: small letters without the dots and tails of the Turkish ones. colOf looks for a title in the order of the patterns (the surest first), leaves out what is taken and what matches no
const foldTx=s=>cellText(s).toLowerCase().replace(/i̇|ı/g,"i").replace(/[şçğöü]/g,c=>"scgou"["şçğöü".indexOf(c)]);
function colOf(H,pats,no,used,ok){ for(const re of pats){ const i=H.findIndex((t,n)=>t&&!used.includes(n)&&re.test(t)&&!(no&&no.test(t))&&(!ok||ok(n))); if(i>=0){ used.push(i); return i; } } return -1; }
// the text of a .csv or .txt file: UTF-8, else the letters of an Arabic Excel (Windows-1256); "Unicode text" of Excel is UTF-16
function fileText(u8){ const as=(c,o)=>new TextDecoder(c,o).decode(u8); if(u8[0]===255&&u8[1]===254) return as("utf-16le"); if(u8[0]===254&&u8[1]===255) return as("utf-16be"); try{ return as("utf-8",{fatal:true}); }catch(e){ return as("windows-1256"); } }
// (No "look behind", (?<!…), in any pattern: an iPhone before iOS 16.4 cannot read it, and the whole app stays white. The sign in front is caught in brackets and put back.)
// "Rate (x1000 IQD)", "المبلغ (ألف دينار)", "All prices in thousand IQD": how many times more the numbers below mean. "per 1000" and any other number in the text: 1
const SCALE_ON="\\s*(?:iqd|usd|id|dinars?|dollars?|\\$|د[يی]نار|دولار|دۆلار)", SCALES=[[1e6,/\bmillions?\b|(^|[^\p{L}])(?:ب?ال)?(?:مليون|ملايين)(?!\p{L})|مل[یي][ۆو]ن|\bmilyon\b/gu],[1000,new RegExp("\\bthousands?\\b|\\bk(?="+SCALE_ON+")|[x×*]\\s*1[,.]?000\\b|(^|[^\\d.,])000s?\\b|(^|[^\\d.,])1[,.]?000(?="+SCALE_ON+")|(^|[^\\p{L}])(?:ب?ال)?(?:[أا]لف|[آأا]لاف)(?!\\p{L})|هەزار|\\bbin(?=\\s*(?:tl|try|lira|dinar|dolar|iqd|usd))","gu")]], SCALE_CUT=new RegExp(SCALES.map(x=>x[1].source).join("|"),"gu");
const scaleCut=t=>t.replace(SCALE_CUT,(m,...a)=>a.slice(0,-2).join("")+" ");
// "All prices in thousand IQD" somewhere above the titles
const scaleAbove=cells=>cells.find(v=>scaleOf(v)>1&&(curSeen(v)||BILL_PRICE.test(foldTx(v))||BILL_SUM.test(foldTx(v))||/amount|money|figures|مبلغ|مبالغ|بڕ|پارە|tutar/.test(foldTx(v))));
const scaled=(v,by)=>typeof v==="number"&&by>1?Math.round(v*by*1e6)/1e6:v, scaleOf=v=>{ const t=foldTx(v); if(typeof v==="number"||/\bper\b|لكل|بۆ هەر|\bher\b|\/\s*1[,.]?000/.test(t)) return 1; const s=SCALES.find(x=>t.search(x[1])>=0); return s&&!/\d/.test(scaleCut(t))?s[0]:1; };
/* a bill from Excel. billCols finds the title row; billRead sorts the rows below it: items, headings (no quantity, no price, no amount), totals, and left = every other row, shown to the person with its text.
   A minus quantity (a deduction) is in left with neg and its amount. o: cur (the chosen currency slot), own (a currency written in a row wins), slotOf, curOf, shown (the rows as Excel shows them, for a $ that is only in the format)
   The sheet's own amount is the proof (3.2.3): an item whose quantity x price does not give it has diff = that amount; total = {sheet, here, cur} when no total row agrees with the items; bare = items without a price */
const BILL_NO=/(?:^|[^a-z])(?:no|nr|number|code|ref)(?![a-z])|#|رقم|تسلسل|ژمارە|sira|poz/, BILL_SUM=/total|amount|مجموع|كل[يى]|[إا]جمالي|کۆ|toplam/, BILL_LAB=/labou?r|أجور|اجور|سعر العمل|كلفة العمل|عمالة|مصنعي|کرێ|iscilik/, BILL_MAT=/material|supply|مواد|ماد[ةه]|کەرەست|مەواد|malzeme/, BILL_PRICE=/rate|price|unit cost|سعر|نرخ|fiyat/, CUR_COL=/\bcurr(?!ent)|عملة|دراو(?!ە)|para birimi/;
// two rows of titles: "Unit price | | Amount" above "Material | Labour |", merged or not. The titles read together, or null when the second row is no row of titles
const SUB_TITLE=/^\(?(?:unit |money |cash )?(?:rate|price|amount|total|in|out|debit|credit|received|paid)(?![a-z])|سعر|مبلغ|وارد|صادر|نرخ|بڕ|هاتوو|ڕۆیشتوو|fiyat|tutar|gelen|giden|giren|cikan/;
function twoTitles(up,low){ if(!up||!low||low.some(c=>/\d/.test(cellText(c)))||up.some(c=>/\d/.test(cellText(c)))) return null; const n=Math.max(up.length,low.length), out=[]; let g="", k=0;
  for(let i=0;i<n;i++){ const u=cellText(up[i]), l=cellText(low[i]), t=foldTx(l); if(u) g=u; const sub=l&&g&&(curSeen(l)||BILL_LAB.test(t)||BILL_MAT.test(t)||SUB_TITLE.test(t)); if(sub) k++; if(l&&!sub) g=""; out.push(sub?g+" "+l:l||u); } return k>1?out:null; }
/* a second table beside the first: the title of the description comes again, and each of the two has a quantity or a price behind it. The first one is read, billSpare names the second */
const BILL_QTY=/qty|quant|كمي[ةه]|بڕ(?!گ|ی پارە)|miktar|mkt|metraj/, BILL_DESC=[/desc|particular|وصف|بيان|تفاصيل|وەسف|وردەکاری|aciklama|tanim/,/item|work|فقرة|الفقرات|الأعمال|الاعمال|بڕگە|kalem|imalat/], billDesc=t=>!!t&&!BILL_NO.test(t)&&BILL_DESC.some(re=>re.test(t)), billNum=t=>BILL_QTY.test(t)||BILL_PRICE.test(t);
// weaker words, used only when no better title is there: "العدد" for the quantity, "Material" or "المادة" for the description when words stand below it
const BILL_CNT=/^(?:ال)?عدد$|^دانە$|^nos\.?$|^(?:pcs|pieces|count|adet)\.?$/, BILL_THING=/material|product|goods|article|\bname\b|ماد[ةه]|المواد|صنف|نوع|السلع|[اأإ]سم|بابەت|کەرەست|کاڵا|ناو|malzeme|urun|\bcins/, BILL_OTHER={test:t=>BILL_NO.test(t)||billNum(t)||BILL_SUM.test(t)||BILL_LAB.test(t)};
const cellWords=v=>/\p{L}/u.test(cellText(v))&&!numLike(v)&&!curOnly(v)&&!(v instanceof Date);
// words, also when they begin with a number: "20 cm block wall", "5 طن سمنت". "450,000 IQD", "450 ألف" and "20 cm" are numbers
const cellSays=v=>!(v instanceof Date)&&!sheetDate(v)&&(cellWords(v)||/\p{L}{3}/u.test(cellText(v))&&!curOnly(v)&&sheetNum(v)===null&&sheetNum(v,{money:1,dot3:1})===null);
// beside running numbers under "Item": what else may tell what it is, and who never does
const BILL_KIND=/\bspec|مواصفات|جۆر/, BILL_WHO=/contractor|client|customer|مقاول|زبون|عميل|بەڵێندەر|کڕیار|yuklenici|taseron|musteri/;
const besideAt=H=>H.findIndex((t,i)=>billDesc(t)&&H.slice(i+1).some(billNum)&&H.slice(0,i).some((u,j)=>u===t&&H.slice(j+1,i).some(billNum)));
const billTitles=(rows,m)=>m.up!=null&&twoTitles(rows[m.up],rows[m.hr])||rows[m.hr]||[];
function billCols(rows,only){ let guess=0; const at=(titles,hr,up)=>{ let H=titles.map(foldTx); const side=besideAt(H); if(side>0) H=H.slice(0,side); const used=[], f=(no,...p)=>colOf(H,p,no,used), V=rows.slice(hr+1,hr+300), num=(r,c)=>{ const v=c>=0?sheetNum(r[c],{money:1,dot3:1}):""; return typeof v==="number"&&v?v:0; }, full=c=>{ let n=0, t=0; V.forEach(r=>{ if(cellText(r[c])!==""){ t++; if(sheetNum(r[c],{money:1,dot3:1})!==null) n++; } }); return n*2>=t; };
    const lab=colOf(H,[BILL_LAB],BILL_SUM,used,full), own=/unit (?:price|rate|cost)|سعر (?:ال)?(?:وحد[ةه]|مفرد)|مفرد|birim fiyat/, both={test:t=>BILL_MAT.test(t)&&BILL_PRICE.test(t)};
    let rate=lab>=0?f(BILL_SUM,both,BILL_PRICE):f(BILL_SUM,own,BILL_PRICE); if(rate<0) rate=colOf(H,[/^(?:ال)?فئ[ةه]$/],null,used,c=>full(c)&&V.some(r=>num(r,c))); const mat=lab>=0&&!(rate>=0&&both.test(H[rate]))?colOf(H,[BILL_MAT],BILL_SUM,used,full):-1;
    if(mat>=0){ const L=V.filter(r=>num(r,mat)&&num(r,lab)&&num(r,rate)); if(rate<0||L.length&&L.every(r=>Math.abs(num(r,mat)+num(r,lab)-num(r,rate))<=1)) rate=mat; else used.pop(); }   // Material + Labour + Unit price: the last one is the sum of the two
    let qty=f(null,BILL_QTY,BILL_CNT); const unit=f(/سعر|كلفة|نرخ|fiyat/,/^unit|uom|وحد[ةه]|یەکە|birim/), words=c=>{ const L=V.filter(r=>cellText(r[c])!==""); return !L.length||L.filter(r=>cellSays(r[c])).length*2>=L.length; };
    // running numbers under "Item" (1, 2, A.1) are no description when another column tells what it is
    const tells=c=>{ const L=V.filter(r=>num(r,qty)||num(r,rate)).filter(r=>cellText(r[c])!==""); return !L.length||L.filter(r=>cellSays(r[c])&&!/^\p{L}{0,3}[\s.-]?\d+(?:[.\/-]\d+)*\p{L}?\.?$|^\p{L}$/u.test(cellText(r[c]))).length*2>=L.length; };
    let desc=f(BILL_NO,BILL_DESC[0]); if(desc<0) desc=colOf(H,[BILL_DESC[1]],BILL_NO,used,tells); if(desc<0){ const runs=H.some((t,i)=>BILL_DESC[1].test(t)&&!BILL_NO.test(t)&&!used.includes(i)); desc=colOf(H,runs?[BILL_THING,BILL_KIND]:[BILL_THING],runs?{test:t=>BILL_OTHER.test(t)||COL_PAYEE.test(t)||BILL_WHO.test(t)}:BILL_OTHER,used,words); if(desc<0) desc=f(BILL_NO,...BILL_DESC); else
      // "Bill of Quantities | Project name: Villa" is a letterhead: a weak word in "label: value" is no title, beside nothing but a quantity it needs a number below it, before the next titles
      if(desc>=0&&!only&&!guess&&(/[:：]\s*\S/.test(cellText(titles[desc]))||unit<0&&rate<0&&lab<0&&!V.slice(0,(n=>n<0?V.length:n)(V.findIndex(r=>titleRow(r)&&r.some(v=>billNum(foldTx(v)))))).some(r=>num(r,qty)))) return null; }
    // the quantity and one more title are known, the title of the description is not: the column with the longest words
    if(desc<0&&guess&&qty>=0&&(unit>=0||rate>=0||lab>=0)){ let best=2; V.reduce((n,r)=>Math.max(n,r.length),0)&&[...Array(V.reduce((n,r)=>Math.max(n,r.length),0)).keys()].forEach(c=>{ if(used.includes(c)||BILL_OTHER.test(H[c]||"")||BILL_QUIET.test(H[c]||"")) return; const L=V.filter(r=>cellWords(r[c])).map(r=>cellText(r[c]).length), n=L.reduce((a,x)=>a+x,0)/L.length; if(L.length*2>=V.filter(r=>num(r,qty)).length&&n>best){ best=n; desc=c; } }); if(desc>=0) used.push(desc); }
    if(desc<0||qty<0&&!(guess>1&&rate>=0)) return null;
    // description, unit, ?, price: numbers under an unknown title stand where the quantity always stood
    const q=desc+2; if(qty<0&&rate===q+1&&(unit===q-1||unit<0)&&!BILL_QUIET.test(H[q]||"")&&!COL_PAPER.test(H[q]||"")&&!COL_PLACE.test(H[q]||"")&&!/^\d|year|سنة|ساڵ/.test(H[q]||"")&&full(q)&&V.some(r=>num(r,q))){ qty=q; used.push(q); }
    let amt=f(lab>=0?{test:t=>/qty|quant|كمي/.test(t)||BILL_LAB.test(t)||BILL_MAT.test(t)}:/qty|quant|كمي/,/amount|مبلغ|بڕی پارە|tutar/,/total|مجموع|كل[يى]|[إا]جمالي|کۆ|toplam/,/\bext(?:d|n|ended|ension)?\.? ?(?:cost|price)?$/);
    // "Price" beside "Rate" and no amount: when the one is quantity x the other in every row, it is the amount
    if(amt<0&&lab<0&&rate>=0){ const p=H.findIndex((t,i)=>BILL_PRICE.test(t)&&!used.includes(i)), L=V.filter(r=>num(r,qty)&&num(r,rate)&&num(r,p)), is=(a,b)=>L.some(r=>num(r,qty)!==1)&&L.every(r=>billNear(num(r,qty)*num(r,a),num(r,b))); if(p>=0) if(is(rate,p)) amt=p; else if(is(p,rate)){ amt=rate; rate=p; } }
    return Object.assign({hr,desc,unit,qty,rate,lab,amt},up==null?{}:{up}); };
  for(guess=0;guess<(only?1:3);guess++) for(let i=0;i<Math.min(40,rows.length);i++){ const m=at(rows[i],i); if(!m) continue; const lo=twoTitles(rows[i],rows[i+1]), hi=lo?null:twoTitles(rows[i-1],rows[i]); return lo&&at(lo,i+1,i)||hi&&at(hi,i,i-1)||m; }
  // no titles: the columns B to E, as before. A title of the amount behind them still counts
  return only?null:{hr:0,desc:1,unit:2,qty:3,rate:4,lab:-1,amt:colOf((rows[0]||[]).map(foldTx),[/amount|مبلغ|بڕی پارە|tutar/,/total|مجموع|كل[يى]|[إا]جمالي|کۆ|toplam/],null,[0,1,2,3,4])}; }
/* a second table below the first, with other titles: read with the first ones, money out comes in as money in. The first row of nothing but words that is itself a row of titles (it has what a table needs) and puts something in another column, in or out, or in another currency; -1 = none. The same titles again on the next page are no new table */
const titleRow=r=>{ const V=(r||[]).filter(v=>cellText(v)!==""); return V.length>1&&V.every(v=>typeof v!=="number"&&!(v instanceof Date)&&!numLike(v)); };
function otherTitles(rows,from,own,keys,cur){ const a=own(rows[from]); if(a) for(let i=from+1;i<rows.length;i++){ const b=titleRow(rows[i])?own(rows[i]):null; if(b&&(keys.some(k=>(a[k]==null?-1:+a[k])!==(b[k]==null?-1:+b[k]))||cur.some(k=>b[k]!=null&&+b[k]>=0&&curSeen(rows[from][+b[k]])!==curSeen(rows[i][+b[k]])))) return i; } return -1; }
// what a row of titles needs for each kind of list
const listCols=(kind,r)=>{ const m=sheetCols(kind,r,[]), has=k=>m[k]!=null; return (kind==="cash"?has("date")&&(has("in")||has("out")||has("amount")):kind==="workers"?has("name")&&has("wage"):has("name")&&has("amount")&&has("date"))?m:null; };
// "Cash book of October" stands above the titles: where the row of the titles is, 0 = the first row, as usual. Rows of a table above it (a day or a second number) are never skipped
const headAt=rows=>{ const people=r=>{ const m=sheetCols("workers",r,[]); return m.name!=null&&(m.trade!=null||m.phone!=null); }, fits=r=>!!r&&titleRow(r)&&!r.some(v=>/[:：]\s*\S/.test(cellText(v)))&&(["cash","workers","wages"].some(k=>listCols(k,r))||people(r)), at=i=>fits(rows[i])||fits(twoTitles(rows[i],rows[i+1])); for(let i=0;i<Math.min(15,rows.length);i++){ if(at(i)) return i; const V=rows[i].filter(c=>cellText(c)!==""); if(V.some((c,j)=>(c instanceof Date||sheetDate(c))&&!(j&&/[:：]\s*$/.test(cellText(V[j-1]))))||V.filter(numLike).length>1) return 0; } return 0; };
const tableCut=(kind,rows)=>otherTitles(rows,0,r=>{ const m=listCols(kind,r), H=(r||[]).map(foldTx); if(m&&kind==="cash"&&m.in==null&&m.out==null&&m.type==null) m.way=(cameFrom(H,H.some(t=>COL_SPEND.test(t)))?1:0)+(H.some(t=>COL_PAYEE.test(t)||COL_SPEND.test(t))?2:0); return m; },kind==="cash"?["date","in","out","amount","type","cur","fx","way"]:kind==="workers"?["name","wage","cur"]:["name","date","amount","cur"],["in","out","amount","wage"]);
const billCut=(rows,map)=>{ const L=rows.slice(); L[map.hr]=billTitles(rows,map); return otherTitles(L,map.hr,r=>billCols([r],1),["desc","unit","qty","rate","lab"],["rate","lab"]); };
const BILL_TOTAL=[/^(?:(?:sub|grand|page|section|overall|net|bill)[\s-]*)?totals?(?![a-z])|(?:^|[\s-])(?:sub)?total\s*:?$|^(?:carried|brought) (?:forward|to)/,/^(?:ال)?(?:مجموع|[إا]جمالي)(?![\u0620-\u06d3])/,/^(?:کۆ|کۆی|سەرجەم|سەرجەمی)(?![\u0620-\u06d5])/,/^(?:ara |genel )?toplami?(?![a-z])|\stoplami?\s*:?$|^yekun/];
const billTotal=t=>{ t=foldTx(t); return BILL_TOTAL.some(re=>re.test(t)); };
const billNear=(a,b)=>Math.abs(a-b)<=Math.max(1,Math.abs(b)*.005), DOT3=/^[^\d.,]*[1-9]\d{0,2}\.\d{3}(?![\d.,])/;
const dotless=t=>t.replace(/(^|[^a-z])((?:[a-z][.\s]+){1,2}[a-z])(?![a-z])\.?/gi,(m,a,b)=>a+b.replace(/[.\s]/g,""));   // I.Q.D, U.S.D
const curCell=v=>{ const t=foldTx(v); return curSeen(v)||curSeen(dotless(t))||(/^(?:ال)?عراق[يى]$|^عێراقی$|^iraqi$|^iq$/.test(t)?"IQD":/^[اأ]م[ي]?ر[يى]ك[يى]$|^ئەمریک[یا]*$|^us$|^american$/.test(t)?"USD":""); };   // a cell of a currency column
// a cell that holds a currency and nothing else ("$", "دينار", "USD only"): the currency, else ""
const curOnly=v=>{ const c=typeof v==="number"?"":curCell(v); if(!c) return ""; const t=foldTx(v), r=dotless(cellText(v)).replace(CUR_CUT,"$1 ").trim(); return !/[\p{L}\p{N}]/u.test(r)||knownTail(r,true)||!curSeen(t)&&!curSeen(dotless(t))?c:""; };
// the currency column of a price: the one right behind it, else one that belongs to no price, else the only one. Without a title for it: a free column in which nothing but currencies stands beside the prices
function billCurCols(rows,map){ const H=billTitles(rows,map).map(foldTx), named=H.map((t,i)=>CUR_COL.test(t)?i:-1).filter(i=>i>=0), C=named.length?named:curCols(rows.filter((r,i)=>i>map.hr&&["rate","lab"].some(k=>map[k]>=0&&typeof sheetNum(r[map[k]],{money:1,dot3:1})==="number")),["desc","unit","qty","rate","lab","amt"].map(k=>map[k])), P=["rate","lab","amt"], free=named.filter(i=>!P.some(k=>map[k]>=0&&map[k]+1===i)), at=k=>map[k]<0?-1:C.includes(map[k]+1)?map[k]+1:free.length?free[0]:C.length===1?C[0]:-1; return {rate:at("rate"),lab:at("lab"),amt:at("amt")}; }
function curCols(body,not){ const n=Math.max(0,...body.map(r=>r.length)), out=[]; for(let i=0;i<n;i++) if(!not.includes(i)){ const V=body.map(r=>r[i]).filter(v=>/[^-–—\s]/.test(cellText(v))); if(V.length&&V.every(curOnly)) out.push(i); } return out; }
// a currency that stands alone in a cell of a row and is not the one the row is read in: seen[column] = the currencies
const curMissed=(r,not,used,seen)=>r.forEach((v,j)=>{ const c=not.includes(j)?"":curOnly(v); if(c&&!used.includes(c)&&!(seen[j]=seen[j]||[]).includes(c)) seen[j].push(c); }), curSaw=seen=>Object.keys(seen).filter(j=>seen[j].length).map(j=>[+j,seen[j]]);
/* filled columns of a bill that nobody uses: side = the second table beside the first, cols = numbers without a place (a second price, a second quantity: qty). When the sheet's amounts prove every row, only these two are named; numbers of rows, waste and the sizes behind a quantity never */
const BILL_QUIET=/^(?:ال)?عدد$|^nos\.?$|^adet$|waste|%|\bnet\b|صافي|هدر|نسبة|فير|length|width|height|thick|depth|طول|عرض|[إا]?رتفاع|سمك|درێژی|پانی|بەرزی|ئەستووری|uzunluk|genislik|yukseklik|kalinlik|fire|date|تاريخ|بەروار|tarih|^(?:[lwhd]|boy|en|ت|م|ز|s|sn|s\/n|sr|sl)\.?$/;
function billSpare(rows,map,body,CT,proven){ const H=billTitles(rows,map).map(foldTx), used=["desc","unit","qty","rate","lab","amt"].map(k=>map[k]).concat(CT.rate,CT.lab,CT.amt).filter(c=>c>=0), n=Math.max(H.length,...body.map(r=>r.length)), I=[...Array(n).keys()], full=i=>body.filter(r=>cellText(r[i])!==""), val=(r,i)=>{ const v=numLike(r[i])?sheetNum(r[i],{money:1,dot3:1}):0; return v===null||v===""?0:v; }, nums=i=>{ const V=full(i), k=V.filter(r=>val(r,i)).length; return k>0&&k*2>=V.length; };
  const last=Math.max(...used), two=besideAt(H), s=two>0?two:H.findIndex((t,i)=>i>last&&billDesc(t)); let from=s; while(from>0&&H[from-1]&&!used.includes(from-1)&&H.indexOf(H[from-1])<from-1) from--;
  const side=s>0&&I.some(j=>j>s&&billNum(H[j]||"")&&nums(j))?I.filter(i=>i>=from&&!used.includes(i)&&full(i).length):[], counts=i=>{ const V=full(i).map(r=>val(r,i)); return V.length>1&&V.every((v,k)=>!k||v===V[k-1]+1); };
  const cols=I.filter(i=>{ const t=H[i]||"", price=BILL_PRICE.test(t)&&!BILL_SUM.test(t); if(used.includes(i)||side.includes(i)||!nums(i)||BILL_NO.test(t)||billDesc(t)||BILL_QUIET.test(t)||counts(i)||!t&&full(i).length*2<body.length) return false;
    if(price&&map.lab>=0&&body.every(r=>!val(r,i)||Math.abs(val(r,map.rate)+val(r,map.lab)-val(r,i))<=1)) return false; return !proven||BILL_QTY.test(t)||price&&map.lab<0; });
  return {side,cols,qty:cols.some(i=>BILL_QTY.test(H[i]||""))}; }
function billRead(rows,map,o){ const items=[], missed={}, places=["desc","unit","qty","rate","lab","amt"].map(k=>map[k]), left=[]; let totals=0, notes=0, trade=o.trade||"Imported bill"; const at=(r,k)=>map[k]>=0&&r?r[map[k]]:"", text=v=>v instanceof Date?v.toISOString().slice(0,10):cellText(v), real=v=>v!==null&&v!==""&&v!==0, titles=billTitles(rows,map), CT=billCurCols(rows,map);
  // the currency of a price: null = something stands there that is no currency, "" = one that the project does not have
  const curAt=(i,k)=>{ if(!o.own||map[k]<0) return o.cur; let c=curSeen(at(rows[i],k))||curSeen(at((o.shown||[])[i],k)); if(!c&&CT[k]>=0){ const v=rows[i][CT[k]]; c=curCell(v); if(!c&&/[^-–—\s]/.test(text(v))) return null; } if(c) return o.slotOf(c)||""; c=curSeen(at(titles,k)); return c&&o.slotOf(c)||o.cur; };
  // prices in thousands: said by the title of the price, or by a line above the titles that speaks of prices or money. Multiplied only when the person says so (o.scale)
  const line=scaleAbove(rows.slice(0,map.up!=null?Math.min(map.up,map.hr):map.hr).flat()), said=["rate","lab"].map(k=>at(titles,k)).find(t=>scaleOf(t)>1)||(["rate","lab"].some(k=>map[k]>=0)?line:null), scale=said?{text:cellText(said).slice(0,80),by:scaleOf(said)}:null, by=k=>!o.scale||!scale?1:scaleOf(at(titles,k))>1?scaleOf(at(titles,k)):line===said?scale.by:1;
  const M=(i,k,c)=>scaled(sheetNum(at(rows[i],k),{money:1,dot3:c&&o.curOf(c)==="IQD"}),by(k)), end=billCut(rows,map), heads=[map.hr,map.up].filter(x=>x!=null).map(i=>(rows[i]||[]).map(text).join("|"));
  const L=[]; rows.forEach((r,i)=>{ const all=i>map.hr?r.map(text).filter(Boolean):[]; if(end>0&&i>=end){ if(all.length) left.push({line:i+1,text:all.join(" · ").slice(0,200),why:"a second table with other titles",neg:false,sum:[]}); return; } if(!all.length||heads.includes(r.map(text).join("|"))||text(at(rows[map.hr],"desc"))&&["desc","qty","rate"].every(k=>text(at(r,k))===text(at(rows[map.hr],k)))) return;   // the title row again on the next page
    const cur=curAt(i,"rate"), labCur=curAt(i,"lab"), amtCur=curAt(i,"amt"), x={i,r,all,d:text(at(r,"desc")),unit:text(at(r,"unit")),cur,labCur,amtCur,q:sheetNum(at(r,"qty")),rate:M(i,"rate",cur),lab:M(i,"lab",labCur),amt:M(i,"amt",amtCur)}; const t=x.d||all.find(t=>sheetNum(t)===null)||""; x.only=onlyTotal(t); x.sum=(x.only||billTotal(t))&&!(x.unit&&x.q>0&&real(x.rate)); L.push(x); });
  // own: no currency is written for the price of this row, not in the title and not above it (o.known)
  const unsaid=(i,k)=>o.own&&!o.known&&map[k]>=0&&!(curSeen(at(rows[i],k))||curSeen(at((o.shown||[])[i],k))||CT[k]>=0&&curCell(rows[i][CT[k]])||curSeen(at(titles,k))), other={n:0,ex:[],cur:""}, wide=o.comma?titles.reduce((a,c,j)=>cellText(c)?j+1:a,0):0; let read="";
  const same=x=>real(x.amt)&&(!real(x.rate)||x.cur===x.amtCur)&&(!real(x.lab)||x.labCur===x.amtCur), price=x=>(x.rate||0)+(x.lab||0);
  // "1.250" as a quantity is one and a quarter, or 1250 when the amount of every such row says so
  const D=L.filter(x=>!x.sum&&typeof x.q==="number"&&DOT3.test(text(at(x.r,"qty")))&&typeof at(x.r,"qty")!=="number"); if(D.length&&D.every(x=>same(x)&&price(x)&&billNear(x.q*1000*price(x),x.amt)&&!billNear(x.q*price(x),x.amt))) D.forEach(x=>{ x.q=Math.round(x.q*1000); });
  let run=0; const T=[], sofar=()=>items.reduce((a,x)=>a+x.qty*(x.rate+x.lab),0); for(const {i,all,d,unit,cur,labCur,amtCur,q,rate,lab,amt,sum,only} of L){ const no=(why,neg)=>left.push({line:i+1,text:all.join(" · ").slice(0,200),why,neg:!!neg,sum:neg&&(real(rate)||real(lab))?[[q*(rate||0),cur],[q*(lab||0),labCur]]:real(amt)?[[neg?-Math.abs(amt):amt,amtCur]]:[]});
    if(sum){ totals++; if(real(amt)) T.push([amt,amtCur]); else if(map.amt<0&&(real(rate)||real(lab))) T.push([(rate||0)+(lab||0),real(rate)?cur:labCur]); run=sofar(); continue; }
    if(q===""&&rate===""&&lab===""){ if(real(amt)||amt===null) no("no quantity"); else if(d){ if(d.length<80) trade=d; else notes++; } continue; }
    if(!(typeof q==="number"&&q!==0)||unitClash(at(rows[i],"qty"),unit)&&!(same({rate,lab,amt,cur,labCur,amtCur})&&price({rate,lab})>0&&billNear(q*price({rate,lab}),amt))){ no(q===""||q===0?"no quantity":"the quantity is not clear"); continue; }
    if(rate===null||lab===null||o.comma&&tornNum(rows[i],[map.qty,map.rate,map.lab,map.amt],wide)){ no("the price is not clear"); continue; } if(real(rate)&&cur===null||real(lab)&&labCur===null){ no("the currency is not clear"); continue; } if((real(rate)&&!cur)||(real(lab)&&!labCur)){ no("this currency is not used in the project"); continue; }
    if(only&&items.length&&[0,run].some(v=>billNear(q*((rate||0)+(lab||0)),sofar()-v))){ totals++; T.push([q*((rate||0)+(lab||0)),cur]); run=sofar(); continue; }   // "Sum | LS | 1 | 1,450,000": the sum of what stands above
    if(q<0||rate<0||lab<0){ no("a deduction",true); continue; } if(!d){ no("no description"); continue; }
    const x={trade,desc:d.slice(0,200),unit:unit||"-",qty:q,rate:rate||0,lab:lab||0,cur:cur||o.cur,labCur:labCur||cur||o.cur}; if(same({rate,lab,amt,cur,labCur,amtCur})){ x.amt=amt; if(!billNear(q*(x.rate+x.lab),amt)) x.diff=amt; } /*w:if(o.row) x.row=i; :w*/items.push(x);
    if(real(rate)&&unsaid(i,"rate")||!real(rate)&&real(lab)&&unsaid(i,"lab")){ read=o.curOf(real(rate)?x.cur:x.labCur); const t=[d,unit].find(t=>(w=>w.length&&!w.includes(read))(curWords(t))); if(t){ other.n++; other.cur=read; if(other.ex.length<3) other.ex.push(t.slice(0,60)); } }
    if(o.own) curMissed(rows[i],places.concat(CT.rate,CT.lab,CT.amt),[o.curOf(x.cur),o.curOf(x.labCur)],missed); }
  // the total of the sheet: any total row, or the sum of the subtotals, may agree; else the one that comes nearest is shown. In mixed currencies there is nothing to compare
  const C=new Set(items.flatMap(x=>[real(x.rate)&&x.cur,real(x.lab)&&x.labCur]).filter(Boolean)), c=[...C][0], S=T.filter(t=>t[1]===c).map(t=>t[0]), here=items.reduce((a,x)=>a+x.qty*(x.rate+x.lab),0), sheet=items.reduce((a,x)=>a+(x.amt!=null&&x.diff==null?x.amt:x.qty*(x.rate+x.lab)),0), add=l=>l.reduce((a,v)=>a+v,0);
  const total=C.size===1&&S.length&&!S.concat(add(S),add(S.slice(0,-1))).some(v=>[here,sheet].some(w=>Math.abs(v-w)<=Math.max(1,items.length*.5)))?{sheet:[...S,add(S)].sort((v,w)=>Math.abs(v-here)-Math.abs(w-here))[0],here,cur:c}:null;
  left.sort((a,b)=>a.line-b.line);
  return {items,left,totals,notes,total,scale,cut:end>0?end+1:undefined,spare:billSpare(rows,map,L.filter(x=>!x.sum).map(x=>x.r),CT,items.length>0&&items.every(x=>x.amt!=null&&x.diff==null)),other:other.n?other:null,unsaid:read,lost:curSaw(missed),bare:items.filter(x=>!x.rate&&!x.lab).length}; }
/* the currency of a whole bill: from the titles, else the one that more than half of the prices carry (in the cell, its look or the currency column), else a line above the titles ("All prices are in US Dollars"). above = the lines there that name a currency */
function sheetCur(rows,map,shown){ const titles=billTitles(rows,map), P=["rate","lab","amt"].map(k=>map[k]).filter(c=>c>=0), CT=billCurCols(rows,map); let seen=P.map(c=>curSeen(titles[c])).find(Boolean)||"";
  const k=map.rate>=0?"rate":"lab"; if(!seen&&map[k]>=0){ const n={}; let all=0; rows.slice(map.hr+1).forEach((r,i)=>{ if(!sheetNum(r[map[k]])) return; all++; const c=curSeen(r[map[k]])||curSeen(((shown||[])[map.hr+1+i]||[])[map[k]])||(CT[k]>=0?curCell(r[CT[k]]):""); if(c) n[c]=(n[c]||0)+1; }); seen=Object.keys(n).find(c=>n[c]>all/2)||""; }
  const above=[]; rows.slice(0,map.up!=null?Math.min(map.up,map.hr):map.hr).forEach(r=>r.forEach(v=>{ const t=cellText(v), curs=typeof v==="number"?[]:curWords(t); if(curs.length) above.push({text:t.slice(0,80),curs,all:curs.length===1&&!/\d/.test(t)&&(/price|rate|amount|currenc|cost|figure|[أا]سعار|سعر|مبلغ|مبالغ|عملة|كلف|نرخ|بڕ|پارە|دراو|fiyat|tutar|para/i.test(foldTx(t))||!/\p{L}{3}/u.test(t.replace(CUR_CUT," ")))}); }));
  const L=[...new Set(above.filter(x=>x.all).map(x=>x.curs[0]))]; return {seen:seen||(L.length===1?L[0]:""),above}; }
const numLike=v=>typeof v==="number"||/^[^\p{L}\d]*\d/u.test(cellText(v).replace(CUR_CUT,"$1"))&&!sheetDate(v);
/* which column is which in a cash book, a workers list or old wage payments: English, Arabic, Kurdish and Turkish titles, also those the app prints itself. body = the first rows below the titles: a column of words is never an amount.
   In and out are looked for first. Once one of them is found, a total or a balance is never the amount; "paid to", "paid by" and a balance are never an amount at all */
// "Income / Expense", "المصروف أو الوارد": both directions in one title, whichever stands first
const COL_TWO=(()=>{ const i="(?:ال)?(?:income|receipts?\\b|received|[إا]يراد|وارد|مقبوض|داهات|هاتوو|gelir|giris)", o="(?:ال)?(?:expen|payment|paid|spent|مصروف|مصاريف|مدفوع|صادر|خەرج|[ڕر]ۆیشتوو|gider|cikis)", or="[^\\s\\/]*\\s*(?:\\/|&|-|or |and |أو |او |یان |veya )\\s*"; return new RegExp(i+or+o+"|"+o+or+i); })();
const COL_IN=/^(?:(?:money|cash|amount|iqd|usd|eur|gbp|try)\s)?in(?:\s*\/(?!\s*out).*)?$|income|\breceived\b|\breceipts\b|credit|deposit|وارد|مقبوض|مستلم|داخل|دائن|[إا][يی]راد|(?:^|\s)(?:ال)?دخل|مدخول|مداخيل|^(?:ال)?قبض$|هاتوو|وەرگیراو|وەرگرتن|داهات|gelir|gelen|giren|giris|tahsil|alinan/, COL_OUT=/^(?:(?:money|cash|amount|iqd|usd|eur|gbp|try)\s)?out(?:\s*\/.*)?$|expens|spent|spend|\bpaid\b|payments?\b|debit|withdraw|صادر|مصروف|مصاريف|مدفوع|خارج|مدين|^(?:ال)?صرف$|ڕۆیشتوو|رۆیشتوو|خەرج|دراوە|پارەدراو|پارەدان|gider|giden|cikan|cikis|odenen|odendi|odeme|harcama|harcanan|masraf/;
const COL_DIR={test:t=>COL_TYPES.test(t)||COL_TWO.test(t)}, COL_TYPES=/^type$|in\s*\/\s*out|direction|النوع|جۆر|^tur$|\byon\b|وارد\s*\/\s*صادر|هاتوو\s*\/|giris\s*\/\s*cikis/, COL_WHO=/\b(?:to|by|from|no|nr|number|method|type|balance|date)\b|رصيد|مدفوع له|إلى|الى|من قبل|بواسطة|رقم|تاريخ|باڵانس|دراوە بە|لەلایەن|ژمارە|بەروار|bakiye|kisi|tarih|\bno\b/, COL_SUM=/total|\bsum\b|مجموع|[إا]جمالي|کۆ|toplam/;
// what a row says about its direction: whole words, for "Painting" and "Lighting" are trades. A column "Type" counts when at least one row speaks of money that moves
const DIR_OUT=/^(?![^]*\bfit[\s-]?(?:pay|cash|money)?out$)[^]*\b(?:pay|cash|money)?out$|^(?:pay|cash|money)?out\b|\b(?:cash|money|bank|payment) out\b|\boutgoing|\boutflow|\bexp\b|\bexpen[dsc]|\bpaid\b|\bspent\b|\bdebit|صادر|مصروف|مدفوع|خارج(?!ي)|[ڕر]ۆیشتوو|خەرج|gider|cikis|odeme/, DIR_IN=/^in\b|\b(?:cash|money)?in$|\b(?:cash|money|bank|payment) in\b|\bincom|\binflow|\binc\b|\brec(?:d|eived?)?\b|\brecei|\breciev|\bcredit|وارد|[إا]يراد|مقبوض|داخل(?!ي)|هاتوو|داهات|وەرگیراو|gelir|giris|tahsil/, DIR_MAY=/^.{1,3}$|مدين|دائن|\bpay|transfer|withdraw|deposit|refund|\bcash\b|حوال|دفع|قبض|صرف(?!\s?صحي)|سحب|[إا]يداع|سلفة|پارەدان|وەرگرتن|حەواڵە|havale|cekim|yatir/, COL_TYPE=/^type$|النوع|جۆر|^tur$/;
const payDir=v=>{ const t=foldTx(v); return DIR_OUT.test(t)?"out":DIR_IN.test(t)?"in":null; };
const COL_AMOUNT=/amount|value|\bnet\b|مبلغ|قيمة|بڕ(?!گ)|پارە|tutar|miktar/;
const COLS={date:[/date|تاريخ|بەروار|[ڕر]ێکەوت(?!ن)|^day$|tarih/,/يوم(?!ي)|\bgun\b/],desc:[/desc|detail|bayan|particular|بيان|تفاصيل|وصف|شرح|وردەکاری|ڕوونکردنەوە|وەسف|aciklama|detay/,/item|بابەت|بڕگە|فقرة|kalem/],cat:[/categ|account|حساب|فئة|بند|پۆل|kategori|hesap/],type:[COL_DIR],cur:[/\bcurr(?!ent)|عملة|(?:^|[\s(\/])دراو(?!ە)|ccy|para birimi|doviz(?! kur)/],fx:[/exchange|\bfx\b|سعر (?:ال)?صرف|گۆڕ|\bkur(?:u)?\b|(?:dollar|usd|dolar) rate|نرخی (?:دۆلار|دولار)/],
  name:[/name|[اأإ]سم|ناو|\badi?\b|isim/,/worker|employee|عامل|کرێکار|isci|calisan|personel/],trade:[/trade|job|position|occupation|profession|\bcraft|مهنة|وظيفة|اختصاص|حرف[ةه]|(?:^|نوع |طبيعة )العمل$|پیشە|meslek|gorev|is kalemi/],wage:[/wage|daily|salary|rate\s*(?:\/|per|a)\s*day|day\s*rate|أجر|اجر|راتب|کرێ(?!کار)|مووچە|yevmiye|gundelik|gunluk|ucret|maas|^(?:(?=.*(?:مبلغ|اجور|أجور|پارە))|(?!.*(?:عدد|دوام|عمل|عامل|عمال|کاری)))[^]*(?:يومي(?!ات)|[ڕر]ۆژانە)/],phone:[/phone|mobile|\btel\b|هاتف|موبايل|تەلەفۆن|مۆبایل|telefon|\bgsm\b|\bcep\b/],note:[/note|remark|ملاحظ|تێبینی|^not\b/,/desc|بيان|وصف|وەسف|aciklama/]};
// first the words for a wage; "daily" alone (يومي, ڕۆژانە) may also be the days worked or a daily labourer
const WAGE_SURE=/wage|daily|salary|rate\s*(?:\/|per|a)\s*day|day\s*rate|أجر|اجر|يومية|راتب|کرێ(?!کار)|مووچە|yevmiye|gundelik|gunluk|ucret|maas/;
// no better title for what was bought: the material, then the name of the supplier
const COL_THING=/material|\bgoods\b|\breason|purpose|ماد[ةه]|المواد|الغرض|السبب|کەرەست|کاڵا|مەبەست|هۆکار|malzeme/, COL_PAYEE=/\bpaid to\b|\bpayee\b|\bsuppliers?\b|\bvendor\b|\bbeneficiary\b|(?:bought|purchased) from|مدفوع (?:له|[إا]ل[ىيی])|المورد|المجهز|المستفيد|البائع|دراوە بە|فرۆشیار|دابینکەر|tedarikci|satici|odenen (?:kisi|firma)|\bkime\b/;
// "Expense", "نوع المصروف", "جۆری خەرجی" with words below it: what the money was spent on
const COL_SPEND={test:t=>/expen[sd]|\bspen[dt]\b|purchase(?!r| order|d (?:by|from))|\bpaid for\b|مصروف|مصاريف|نفقات|مشتريات|مدفوعات$|(?:نوع|وجه|جهة|سبب|باب) (?:ال)?صرف|خەرج|کڕین|کڕدراو|gider|harcama|masraf/.test(t)&&!COL_IN.test(t)||/satin al/.test(t)};
// a column that only places a row, while another one says what it was
const COL_ASIDE={test:t=>COL_PAPER.test(t)||COL_PLACE.test(t)||BILL_NO.test(t)||/^day$|\bby\b|name|method|project|status|اليوم|[اأإ]سم|طريقة|مشروع|حالة|^[ڕر]ۆژ$|ناو|شێواز|پڕۆژە|^gun$|isim|yontem|proje|durum/.test(t)};
// a title without its currency: "In (USD)" is "in"; "USD" alone is only a currency
const bareTitle=t=>t.replace(CUR_CUT,"$1 ").replace(/[()\[\]:,–-]/g," ").replace(/\s+/g," ").trim(), curTitle=t=>!!curSeen(t)&&!/\p{L}/u.test(bareTitle(t)), asTitle=re=>({test:t=>re.test(t)||re.test(bareTitle(t))});
// "Amount in IQD" is an amount. Beside an "out" it is money in, and beside what was spent too, unless both stand in one row: then it is the bill and what was paid of it
const AMT_IN=/\bamounts? in\s*\(?\s*[^\s)]/, inTitle=(H,B)=>{ const re=asTitle(COL_IN), num=(r,i)=>sheetNum(r[i],{money:1,dot3:1})||0, outs=H.map((t,i)=>i).filter(i=>!AMT_IN.test(H[i])&&!COL_WHO.test(H[i])&&asTitle(COL_OUT).test(H[i])&&(B||[]).some(r=>num(r,i)));
  const beside=c=>H.some(t=>/\bout\b/.test(t))||outs.some(i=>!B.some(r=>num(r,i)&&num(r,c))); return {test:t=>re.test(t)&&(!AMT_IN.test(t)||beside(H.indexOf(t)))}; };
/* the other columns of money: pairs = one more currency of the same kind ("Received USD" beside "Received IQD"): it gives its own entries. unused = a title of money with numbers that has no place: the window names it.
   "Amount USD | Rate | Amount IQD", where one is the other in dinars, is one amount and no pair. fx: the rate of the project */
const COL_NOT=/price|\brate\b|unit|سعر|نرخ|fiyat|\bkur|qty|quant|كمي|\bnet\b|\bvat\b|\btax\b|\bcount\b|^(?:ال)?عدد$|^nos\.?$|\badet\b/;
// where the money went: small whole numbers under "Floor", "Flat no" or "الشقة" are no money. "Villa 1" beside "Villa 2" may be a column of money for each
const COL_PLACE=/floor|\bflat\b|apartment|\brooms?\b|villa|\bblock\b|\bplot\b|building|\bzone\b|طابق|\s*الدور|شق[ةه]|غرف[ةه]|فيلا|بناي[ةه]|عمار[ةه]|نهۆم|شوقە|ژوور|ڤێلا|باڵەخانە|\bkat\b|daire|\boda\b/;
// a wage per month, week or hour is no day wage; a day wage beside a number of days is not what was paid
const WAGE_NOT=/month|week|hour|شهر|[أا]سبوع|ساع|مانگ|هەفتە|\bay\b|aylik|hafta|saat/, WAGE_DAY=/dai?ly|per day|\/\s*day|day\s*rate|يومي|ڕۆژ|رۆژ|yevmiye|gundelik|gunluk/, COL_DAYS=/\bdays\b|[أا]يام|ڕۆژ|رۆژ|\bgun\b/;
const COL_KIND=/\b(?:in|out|bank|cash)\b|بنك|مصرف|نقد|بانک|کاش|نەختینە|banka|nakit/;   // "Bank out": money, though nobody can say which
// numbers that explain a row and are no money of their own; numbers of papers (named only when all of them look like amounts); advances and loans, which people write beside In and Out
const COL_QUIET=/remain|\brest\b|متبق|باق[يی]|ماوە|kalan|phone|mobile|\btel\b|هاتف|موبايل|تەلەفۆن|مۆبایل|\bage\b|عمر|تەمەن|\byas\b|\bdays?\b|[أا]يام|ڕۆژ|رۆژ|\bgun\b|hour|ساع|کاتژمێر|saat|overtime|\bot\b|[إا]ضافي|wage|salary|daily|أجر|اجر|يومية|راتب|کرێ|مووچە|yevmiye|gundelik|ucret|maas|month|year|week|شهر|سنة|[أا]سبوع|مانگ|ساڵ|هەفتە|\bay\b|\byil\b|hafta|exchange|\bfx\b|صرف|گۆڕ|percent|%|weight|length|width|height|وزن|طول|عرض|کێش|^(?:ت|م|ز|s|sn|s\/n|sr|sl|sira)\.?$/, COL_PAPER=/\bid\b|code|\bref|invoice|voucher|receipt|\bbill\b|cheque|\bcheck\b|page|serial|فاتورة|وصل|سند|قيد|صك|رمز|كود|صفحة|تسلسل|پسوول|وەسڵ|وەسل|کۆد|fatura|makbuz|\bfis\b|\bkod|sayfa/, COL_LENT=/advance|\bloans?\b|deduct|\bbonus|\bdebt|سلف|قرض|دي?ون|دين(?!ار)|خصم|مكاف|پێشین|پێشەک|قەرز|داشکان|پاداشت|avans|\bborc|kesinti|prim\b/;
function moneyCols(kind,titles,body,map,fx){ const H=(titles||[]).map(foldTx), taken=Object.keys(map).filter(k=>map[k]!=="").map(k=>+map[k]), pairs=[], unused=[], by=H.map(scaleOf), num=(r,i)=>{ const v=sheetNum(r[i],{money:1,dot3:1}); return typeof v==="number"?v*(by[i]||1):0; }, sums=map.amount!=null&&COL_SUM.test(H[+map.amount]||"");
  if(kind==="workers") H.forEach((t,i)=>{ if(taken.includes(i)||!(body||[]).some(r=>numLike(r[i])&&num(r,i))) return;
    // a column of numbers that is no wage by its title: named when it speaks of money, or when no wage was found at all
    if(!COLS.wage[0].test(t)&&!COL_LENT.test(t)){ const V=body.filter(r=>cellText(r[i])!==""), N=V.map(r=>num(r,i)), k=map.wage==null||map.wage===""; if(N.filter(v=>v).length*2<V.length||BILL_NO.test(t)||COL_QUIET.test(t)||COL_PAPER.test(t)||COL_PLACE.test(t)||N.length>1&&N.every((v,q)=>!q||v===N[q-1]+1)||!(k&&t||BILL_PRICE.test(t)||COL_AMOUNT.test(t)||curSeen(t))) return; unused.push({col:i,cur:curSeen(t),sum:0}); return; }
    const c=curSeen(t), day=COLS.wage[0].test(t)&&(!WAGE_NOT.test(t)||WAGE_DAY.test(t)), j=map.wage!=null&&map.wage!==""?+map.wage:-1;
    if(day&&c&&j>=0&&c!==curSeen(H[j])) pairs.push({k:"wage",col:i,cur:c}); else unused.push({col:i,cur:c,sum:day&&!c?0:(body||[]).reduce((a,r)=>a+num(r,i),0)}); });   // the wage in the other currency: for a worker who has only that one
  else H.forEach((t,i)=>{ if(COL_TYPE.test(t)&&kind==="cash"&&map.amount!=null&&map.in==null&&map.out==null&&!taken.includes(i)&&(body||[]).some(r=>cellText(r[i])!=="")) unused.push({col:i,cur:"",sum:0}); if(taken.includes(i)||COL_WHO.test(t)||COL_TYPES.test(t)||COL_TWO.test(t)&&!(body||[]).some(r=>num(r,i))||COL_NOT.test(t)||COL_SUM.test(t)&&!sums) return; const c=curSeen(t), k=kind==="cash"&&inTitle(H,body).test(t)?"in":kind==="cash"&&asTitle(COL_OUT).test(t)?"out":curTitle(t)||COL_AMOUNT.test(t)||COL_OUT.test(t)||COL_SUM.test(t)?"amount":""; const plain=!c&&(kind==="wages"||!k&&!COL_KIND.test(t)); if(plain&&(COL_QUIET.test(t)&&!COL_LENT.test(t)||COL_PLACE.test(t)&&!/\d/.test(t)&&(body||[]).every(r=>Number.isInteger(num(r,i))&&Math.abs(num(r,i))<1e4))) return;
    const V=(body||[]).filter(r=>cellText(r[i])!==""), n=V.filter(r=>numLike(r[i])&&num(r,i)!==0||numLike(r[i])&&sheetNum(r[i],{money:1,dot3:1})===null).length; if(!n||n*2<V.length||!t&&(n<2||n*2<body.length||map.date==null)) return; if(plain){ const N=V.map(r=>num(r,i)); if(!COL_LENT.test(t)&&(N.length>1&&N.every((v,q)=>!q||v===N[q-1]+1)||COL_PAPER.test(t)&&!N.every(v=>v%250===0))) return; unused.push({col:i,cur:"",sum:COL_LENT.test(t)||COL_AMOUNT.test(t)?N.reduce((a,v)=>a+v,0):0}); return; }
    const j=map[k]!=null&&map[k]!==""?+map[k]:-1, both=j<0?[]:V.filter(r=>num(r,i)&&num(r,j)), same=both.filter(r=>{ const a=Math.abs(num(r,i)), b=Math.abs(num(r,j)), x=Math.max(a,b), y=Math.min(a,b), f=map.fx!=null&&map.fx!==""&&num(r,+map.fx)||fx||0; return f>0&&(Math.abs(x/y-f)<=f*.2||Math.abs(x/f-y)<=1); }).length*2>both.length;   // 2,000 IQD beside 2 USD: rounded to whole dollars
    if(k&&c&&j>=0&&!same) pairs.push({k,col:i,cur:c}); else unused.push({col:i,cur:c,sum:V.reduce((a,r)=>a+num(r,i),0)}); });
  return {pairs,unused}; }
// "Rate" or "نرخ" alone is the price of one, unless there is no quantity and most of its numbers lie near the rate of the project (fx), or near 100 times that beside a column of currencies
const FX_MAYBE=/\brates?\b|نرخ|^(?:ال)?صرف$/, FX_NO=/unit|\bper\b|\/|dai?ly|hour|یەکە|ڕۆژ|رۆژ/, COL_QTY=/qty|quant|\bcount\b|كمي[ةه]|العدد|بڕ(?!گ|ی پارە)|miktar|adet/;
// the title of the day a second time, with money behind it: from there on it is a second table, beside the first one
const nextTable=(H,date,all)=>{ const c=date==null||date===""?-1:H.indexOf(H[+date],+date+1); return c>0&&H.slice(c+1).some(t=>!COL_WHO.test(t)&&[COL_AMOUNT,COL_SUM,COL_IN,COL_OUT].some(re=>re.test(t))||curTitle(t))?c:all; };
function sheetCols(kind,titles,body,fx){ const H=(titles||[]).map(foldTx), used=[], out={}, L=(body||[]).slice(0,50), cells=c=>L.map(r=>r[c]).filter(v=>cellText(v)!=="");
  const nearFx=c=>{ const V=cells(c).map(v=>sheetNum(v)).filter(v=>v!==0&&v!==1), near=V.filter(v=>{ const x=v/fx; return x>1/3&&x<3||out.cur&&x>=50&&x<=200; }).length; return near*2>V.length; }, HOURS={test:t=>/hour|\bhrs?\b|ساع|کاتژمێر|saat/.test(t)&&!/wage|rate|pay|salary|أجر|اجر|راتب|کرێ|مووچە|ucret|maas|yevmiye/.test(t)};
  const near=()=>nextTable(H,out.date,L.reduce((n,r)=>Math.max(n,r.length),H.length));
  const beside=c=>{ const V=L.filter(r=>cellText(r[c])!==""); return V.filter(r=>r.some((v,j)=>j!==c&&numLike(v)&&[COL_IN,COL_OUT,COL_AMOUNT].some(re=>re.test(H[j]||"")))).length*2>V.length; };   // a rate stands beside an amount, money spent stands alone
  const nums=c=>{ const V=cells(c), n=V.filter(v=>sheetNum(v,{money:1,dot3:1})!==null).length; return !V.length||n*2>=V.length||(n>0||kind!=="cash")&&V.filter(numLike).length*2>=V.length; }, put=(k,no,ok,...p)=>{ const i=colOf(H,p,no,used,ok); if(i>=0) out[k]=String(i); return i>=0; }, plain=ks=>ks.forEach(k=>{ if(put(k,k==="desc"||k==="name"?BILL_NO:k==="wage"?{test:t=>WAGE_NOT.test(t)&&!WAGE_DAY.test(t)||HOURS.test(t)}:null,k==="fx"||k==="wage"?nums:null,...(k==="wage"?[WAGE_SURE]:[]),...COLS[k])) return; if(k==="desc"){ const words=c=>cells(c).some(cellSays); put(k,COL_NOT,words,COL_THING)||!H.some(t=>COL_FROM.test(t)&&!COL_PAYEE.test(t))&&put(k,null,c=>c<near()&&words(c),COL_PAYEE); } if(k!=="cur") return; const C=curCols(body||[],used.filter(i=>out.cat!==String(i))); if(C.length===1){ out.cur=String(C[0]); if(out.cat===out.cur) delete out.cat; else used.push(C[0]); } });   // no title of a currency: the one free column that holds nothing but currencies
  if(kind==="cash"){ put("date",null,null,...COLS.date); put("type",null,c=>!cells(c).length||!nums(c)&&(!COL_TYPE.test(H[c])||body.some(r=>payDir(r[c])||DIR_MAY.test(foldTx(r[c]))))&&!((COL_SPEND.test(H[c])||COL_TWO.test(H[c]))&&cells(c).filter(payDir).length*2<cells(c).length),COL_DIR); const no={test:t=>COL_WHO.test(t)||COL_DIR.test(t)}, i=put("in",no,nums,inTitle(H,L)), o=put("out",no,c=>nums(c)&&!(/^(?:ال)?صرف$/.test(bareTitle(H[c]))&&nearFx(c)&&beside(c)),asTitle(COL_OUT));
    if(!(i&&o)) put("amount",i||o?{test:t=>COL_WHO.test(t)||COL_SUM.test(t)}:COL_WHO,nums,...(i||o?[COL_AMOUNT]:[{test:t=>COL_AMOUNT.test(t)&&!COL_SUM.test(t)},COL_AMOUNT,COL_SUM,{test:curTitle}]));
    if(!i&&!o&&out.amount==null) put("amount",null,c=>nums(c)&&[1,-1].every(m=>cells(c).some(v=>sheetNum(v,{money:1,dot3:1})*m>0)),COL_TWO); plain(["desc","cat","cur","fx"]);
    // no title of a description: the words under "Expense", else the free column with the longest words. No text of a row is dropped
    const wordy=c=>{ const V=cells(c); return V.filter(cellSays).length*2>V.length; }; if(out.date!=null&&(i||o||out.amount!=null)){ const end=near(); if(!out.desc&&!put("desc",BILL_NO,c=>c<end&&wordy(c),COL_SPEND)){ let at=-1, best=0; for(let c=0;c<end;c++){ if(used.includes(c)||COL_NOT.test(H[c]||"")||!wordy(c)) continue; const V=cells(c).filter(cellSays), n=V.reduce((a,v)=>a+cellText(v).length,0)/V.length*(COL_ASIDE.test(H[c]||"")?1e-3:1); if(n>best){ best=n; at=c; } } if(at>=0){ out.desc=String(at); used.push(at); } } if(!out.cat) put("cat",BILL_NO,c=>c<end&&wordy(c),COL_SPEND); }
    if(!out.fx&&fx>0&&!H.some((t,n)=>COL_QTY.test(t)&&(i||o||out.amount!==String(n)))) put("fx",FX_NO,nearFx,FX_MAYBE); }
  else if(kind==="workers") plain(["name","trade","wage","cur","phone"]);
  else { plain(["name","date"]); put("amount",COL_WHO,nums,{test:t=>/\bpaid\b|مدفوع|پارەدراو|odenen/.test(t)},COL_AMOUNT,COL_SUM,{test:t=>COLS.wage[0].test(t)&&!WAGE_DAY.test(t)&&!H.some(x=>COL_DAYS.test(x))}); plain(["cur","note"]); }
  return out; }
/* a day as people write it, day first: 05/12/2026 is 5 December (md, from dateOrder: 1 = the month stands first in this column, 0 = what fits only month first is not clear). Months may be English words. "" = no day, a day that does not exist (30/02), or a year outside 2000 to 2100 (a Hijri year) */
const MONTHS=["january","february","march","april","may","june","july","august","september","october","november","december"], MON="([a-z]{3,9})\\.?", DSEP="[\\s\\-/.,]*", DAYN="(\\d{1,2})(?:st|nd|rd|th)?", WDAY="^(?:[a-z]{3,9},?\\s+)?";
const DAY_WORDS=[[new RegExp(WDAY+DAYN+DSEP+MON+DSEP+"(\\d{4}|\\d{2})(?!\\d)","i"),3,2,1],[new RegExp(WDAY+MON+DSEP+DAYN+"[\\s\\-/.,]+(\\d{4})(?!\\d)","i"),3,1,2],[new RegExp("^(\\d{4})[\\s\\-/.]+"+MON+DSEP+DAYN+"(?!\\d)","i"),1,2,3]];
const DMY=/^(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{4}|\d{2})(?!\d)/;
// a whole column of days: 11/25/2026 and nothing like 25/11/2026 = American, the month stands first in every row (ex: the row that proves it)
function dateOrder(cells){ let ex="", days=0; for(const v of cells){ const m=typeof v==="string"&&cellText(v).match(DMY); if(!m||!sheetDate(v)) continue; if(+m[2]>12) ex=ex||cellText(v); else if(+m[1]>12) days++; } return {md:ex?days?0:1:undefined,ex}; }
/* a total row in a sheet of money: nothing but total words, a month, a year, a number ("Total November 2026", "المجموع الكلي"). A longer text that begins like a total counts only when its amount is the sum (features12) */
let TOTAL_WORDS=null;
// under: something stands above the row, then a balance is one too (on top of the sheet it is money that was there)
function onlyTotal(t,under){ if(!TOTAL_WORDS){ const W=x=>x.split(" ").map(wordKey); TOTAL_WORDS=[new Set(W("total totals subtotal sum sums پوختە مجموع المجموع إجمالي الإجمالي کۆ کۆی سەرجەم سەرجەمی toplam toplamı yekün")),new Set(W("sub grand overall general final month monthly year for of the كلي الكلي الكلية عام العام نهائي النهائي شهر الشهر لشهر سنة لسنة گشتی مانگ مانگی ساڵ ساڵی بۆ genel ara ay ayı yıl iqd usd دينار دولار دینار دۆلار "+MONTHS.join(" ")+" jan feb mar apr jun jul aug sep sept oct nov dec "+
    "كانون الثاني الأول شباط آذار نيسان أيار مايس حزيران تموز آب أيلول تشرين يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر کانوونی یەکەم دووەم شوبات ئازار نیسان ئایار مایس حوزەیران تەمموز تەموز ئاب ئەیلوول تشرینی ocak şubat mart nisan mayıs haziran temmuz ağustos eylül ekim kasım aralık")),new Set(W("balance closing رصيد الرصيد باڵانس bakiye"))]; }
  const w=wordKey(foldTx(t).replace(/[^\p{L}\p{N}\p{M}]+/gu,"_")).split("_").filter(Boolean); return w.some(x=>TOTAL_WORDS[0].has(x)||under&&TOTAL_WORDS[2].has(x))&&w.every(x=>/^\d+$/.test(x)||TOTAL_WORDS.some(s=>s.has(x))); }
// the exchange rate of a row against the one of the project: 145,000 is the rate for 100 dollars, more than 3 times away is not clear (null). {v: 0 = none written, by100}
function sheetRate(cell,project){ const v=sheetNum(cell); if(v===null||v<0) return null; if(!v||!(project>0)) return {v:v||0}; const x=v/project; return x>=50&&x<=200?{v:+(v/100).toFixed(6),by100:1}:x>3||x<1/3?null:{v}; }
/* the numbers of a line that commas have torn: Date,Description,In,Out / 18/08/2026,Cement,,1,200,000. The line has more filled cells than titles (wide), and behind the 1 of a money cell (cols) stand exactly three digits; "000" says it alone. Gives back the number as it stood there, "" = nothing torn */
function tornNum(r,cols,wide){ const T=r.map(cellText), last=ok=>T.reduce((a,c,j)=>c&&ok(c,j)?j+1:a,0), n=last(()=>1), m=last((c,j)=>j<wide||/\d/.test(c));   // 800,250,yellow: quantity and price stand under their own titles, only the remark has none
  for(const j of cols){ if(j<0||!/^\D{0,4}[1-9]\d{0,2}$/.test(T[j])||!/^\d{3}(?:\.\d+)?(?!\d)\D*$/.test(T[j+1]||"")||(cols.includes(j+1)?m:n)<=wide&&T[j+1][0]!=="0") continue; let e=j+1; while(/^\d{3}(?!\d)/.test(T[e+1]||"")) e++; return T.slice(j,e+1).join(","); } return ""; }
/* 26/08/05 with the year in front is a day of the last two years; read day first it is in 2005. dayOdd: such a cell. In a column that has one, every date that can be read with the year in front is not clear (yearFirst) */
const yearsOff=(t,n)=>(+t.slice(0,4)+n)+t.slice(4), yearFirst=(v,today)=>{ const m=typeof v==="string"&&cellText(v).match(DMY), d=m&&m[1].length===2&&m[3].length===2?sheetDate("20"+m[1]+"-"+m[2]+"-"+m[3]):""; return d&&d<=today&&d>=yearsOff(today,-2)?d:""; }, dayOdd=(v,today)=>{ const d=yearFirst(v,today)&&sheetDate(v); return !!d&&d<yearsOff(today,-5); };
// "Paid by" or "Supplier" with names, or a quantity and a price, beside one column of amounts: a list of what was spent. A minus among the amounts says that both directions stand in it
const COL_PAYER=/\bpaid by\b|\bpayer\b|دفو?ع\p{L}* (?:من|بواسطة)|الدافع|(?:دراو|پارەدان|پارەی? ?دراو)\p{L}* لەلایەن|لەلایەن\p{L}* .*درا|odemeyi yapan/u, COL_FROM=/received|from|مستلم|من (?:قبل )?(?:ال)?(?:عميل|زبون|زبائن|مالك|صاحب)|وەرگیراو|alinan/;
// "Received from / Paid to", "Supplier / Client": one column for both directions
const COL_BOTH=/received|مستلم|وەرگیراو|alinan|client|customer|زبون|عميل|کڕیار|musteri/;
// money that came from somebody. Beside what was spent, "Received by", "المستلم" and "From" only say who got it, or from which box
const COL_GOT=/received from|مستلم\p{L}* من|من (?:قبل|(?:ال)?(?:عميل|زبون|زبائن|مالك|صاحب))|وەرگیراو\p{L}* لە(?!لایەن)|^alinan/u, cameFrom=(H,spent)=>H.some(t=>COL_FROM.test(t)&&!COL_PAYEE.test(t)&&!(spent&&!COL_GOT.test(t)));
const paidList=(titles,body,map)=>{ const T=(titles||[]).map(foldTx), H=T.slice(0,nextTable(T,map.date,T.length)), B=body||[], has=k=>map[k]!=null&&map[k]!=="", num=(r,i)=>sheetNum(r[i],{money:1,dot3:1}), names=re=>H.some((t,i)=>re.test(t)&&B.some(r=>/\p{L}/u.test(cellText(r[i])))), counts=re=>H.some((t,i)=>re.test(t)&&B.some(r=>num(r,i)>0));
  return has("amount")&&!["in","out","type"].some(has)&&(names(COL_PAYER)||names(COL_PAYEE)||names(COL_SPEND)||counts(COL_QTY)&&counts(BILL_PRICE))&&!cameFrom(H,names(COL_SPEND))&&!H.some(t=>COL_PAYEE.test(t)&&COL_BOTH.test(t))&&!B.some(r=>num(r,+map.amount)<0); };
function sheetDate(v,md){ const day=(y,m,d)=>{ if(y<100) y+=2000; const t=new Date(Date.UTC(y,m-1,d)); return y>=2000&&y<=2100&&t.getUTCMonth()===m-1&&t.getUTCDate()===+d?t.toISOString().slice(0,10):""; }, iso=t=>day(...new Date(t).toISOString().slice(0,10).split("-").map(Number));
  if(v instanceof Date) return isNaN(v)?"":iso(v.getTime()-v.getTimezoneOffset()*6e4); if(typeof v==="number") return v>20000&&v<80000?iso(Math.round((v-25569)*864e5)):"";
  const s=cellText(v); let m=s.match(/^(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})(?!\d)/); if(m) return day(+m[1],+m[2],+m[3]);
  m=s.match(DMY); if(m){ const a=+m[1], b=+m[2]; return md===1||md!==0&&b>12&&a<=12?day(+m[3],a,b):day(+m[3],b,a); }
  for(const [re,y,mo,d] of DAY_WORDS){ m=s.match(re); const n=m?MONTHS.findIndex(x=>x.startsWith(m[mo].toLowerCase())):-1; if(n>=0) return day(+m[y],n+1,+m[d]); } return ""; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{sheetNum,curSeen,sheetCols,sheetDate,foldTx,colOf,billCols,billRead,billTotal,sheetCur,billTitles,twoTitles,fileText,dateOrder,onlyTotal,sheetRate,moneyCols,curCell,curOnly,curMissed,curSaw,payDir,scaleOf,tableCut,unitClash,billSpare,curWords,tornNum,yearFirst,dayOdd,paidList,headAt,scaleAbove});

/* ---- what a form accepts (3.2.3): "" when it is right, else the sentence the window shows ---- */
const okAmount=(v,free)=>String(v==null?"":v).trim()===""&&free?"":parseFloat(v)>0&&isFinite(v)?"":"Type an amount above 0.";
const okPct=v=>String(v==null?"":v).trim()===""||parseFloat(v)>=0&&parseFloat(v)<=100?"":"Type a percent from 0 to 100.";
const okPlus=v=>String(v==null?"":v).trim()===""||parseFloat(v)>=0&&isFinite(v)?"":"This number cannot be below 0.";
// a day: written, in this century, not more than a year ahead; past = it must have come already (attendance, an accident, an inspection)
function okDay(v,past,now){ v=String(v==null?"":v); if(!/^\d{4,6}-\d\d-\d\d$/.test(v)) return "Choose a date."; const t=now==null?Date.now():now; if(v.length>10||v<"2000-01-01"||v>siteDay(t+366*864e5)) return {text:"Check the date: {0}.",v}; return past&&v>siteDay(t)?{text:"This day has not come yet: {0}.",v}:""; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{okAmount,okPct,okPlus,okDay});

/* ---- daily reports: the site's day, which report counts, how long the sender may change it (SI-6) ---- */
const REP_C0=Date.parse("2026-11-01T00:00:00Z"), REP_OFF=6e5, REP_FAR=12*36e5, REP_FIX=3*864e5;   // older than any site report · minutes a clock may be off · hours after which a time that has not come is a wrong clock (less may be the reader's own clock: a wrong time zone, morning for evening) · 3 days
// the day in Iraq (UTC+3, no summer time), whatever the phone's time zone is set to
function siteDay(ts){ return new Date((+ts||0)+3*36e5).toISOString().slice(0,10); }
// clk = when an office screen first saw a report whose sending time lay far in the future: the clock of that phone was ahead; 0 = a person in the office said its time is right
const repClk=r=>r.clk>=REP_C0?r.clk:0;
function repBad(r,now){ return !!repClk(r)||(r.createdAt||0)>now+REP_FAR; }
function repTime(r,now){ return Math.min(r.createdAt||0,repClk(r)||now,now); }
// the day a report counts on: the typed one, never later than the day it was sent
function repDay(r,now){ const cap=siteDay((r.createdAt||0)<REP_C0?now:repTime(r,now)), d=String(r.date||""); return /^\d{4}-\d\d-\d\d$/.test(d)&&d<cap?d:cap; }
// a report with a wrong clock stands behind every report with a good one; then the day, then the moment of sending
const repKey=(r,now)=>[repBad(r,now)?0:1,repDay(r,now),repTime(r,now),r.createdAt||0];
function repCmp(a,b){ for(let i=0;i<4;i++) if(a[i]!==b[i]) return a[i]<b[i]?-1:1; return 0; }
// the reports that count, oldest first: the last one with a % for a place and trade is the progress there
function repOrder(list,now){ return list.filter(r=>r.status!=="rejected").map(r=>({r,k:repKey(r,now)})).sort((a,b)=>repCmp(a.k,b.k)).map(x=>x.r); }
// "Expand repeats" made real floors, apartments and rooms out of one that stood for several: each copy remembers cp=[id of the original, when].
// A report written before that was the average of all of them, so it goes on counting for every copy: progress the same, quantities and costs in equal shares
function placeCopies(src){ const m=new Map(); [["fg","floors"],["ug","units"],["r","rooms"]].forEach(([t,c])=>(src[c]||[]).forEach(x=>{ if(!Array.isArray(x.cp)) return; const k=t+":"+x.cp[0], L=m.get(k)||[]; L.push([t+":"+x.id,+x.cp[1]||0]); m.set(k,L); })); return m; }
function standsFor(loc,at,C){ const L=[loc]; if(C.size) for(let i=0;i<L.length;i++) (C.get(L[i])||[]).forEach(c=>{ if((at||0)<c[1]&&L.indexOf(c[0])<0) L.push(c[0]); }); return L; }
// the newest report that stands before d in the eyes of the progress (same place, one of these trades), or null; C = placeCopies
function repOver(list,d,now,trades,C){ let k=repKey(d,now), o=null;
  list.forEach(r=>{ if((C?standsFor(r.loc,repTime(r,now),C).indexOf(d.loc)<0:r.loc!==d.loc)||r.status==="rejected"||(r.id&&r.id===d.id)||!(r.progress||[]).some(p=>!trades||trades.indexOf(p.trade)>=0)) return; const q=repKey(r,now); if(repCmp(q,k)>0){ o=r; k=q; } });
  return o; }
function repFixable(r,now){ return r.status!=="rejected"&&now-repTime(r,now)<=REP_FIX; }
// how late it is at least: the newest time that a second phone confirms (one phone's own clock proves nothing)
function repNewest(list){ const L=list.filter(r=>!repClk(r)); return repSure(L,0)||L.map(r=>r.createdAt||0).sort((a,b)=>b-a)[1]||0; }
// the same for reading and sending, stricter: only what two of them agree on, two senders or one and the project (at = when it was last saved)
function repSure(list,at){ const by={}; list.forEach(r=>{ if(!repClk(r)) by[r.uid]=Math.max(by[r.uid]||0,r.createdAt||0); }); return Object.values(by).concat(at||[]).sort((a,b)=>b-a)[1]||0; }
// the sending time of a new report: never before the reports its sender could see, also when the clock of his phone is behind
function repStamp(list,now,sure){ let t=Math.max(now,sure||0); const top=t+REP_FAR; list.forEach(r=>{ if(r.status!=="rejected"&&!repClk(r)&&r.createdAt>=t&&r.createdAt<=top) t=r.createdAt+1; }); return t; }
// r lies in the future for this reader: is his own clock behind? Yes when the project or another sender is later too
function repBehind(list,r,now,at){ return Math.max(at||0,...list.map(x=>x.uid!==r.uid&&!repClk(x)&&x.createdAt||0))>now+REP_OFF; }
// the reports an office screen must mark; none while its own clock is the doubtful one. known = the newest time in the project
function repMark(list,now,known){ if(now<REP_C0||now<(known||0)||now<repNewest(list)) return []; return list.filter(r=>r.clk!==0&&!repClk(r)&&repBad(r,now)); }
// why a date cannot be sent: "future", "clock" (this phone's clock is wrong) or ""
function repDateErr(date,now,known){ if(now<REP_C0) return "clock"; if(/^\d{4}-\d\d-\d\d$/.test(date)&&date<=siteDay(now)) return ""; return (known||0)>now+REP_OFF?"clock":"future"; }
// what is in the store of one material: received and corrected, less the larger of handed out and used in the reports. A count remembers the three figures of its moment (cRecv, cOut, cUsed): the store is then what was counted and
// what came after it, by the same rule; what was handed out and not used yet at that moment lies on the floor and is used up first. Counts of 3.2.2 and older remember nothing and go on as corrections. blind: counted without a signal, so the phone did not know what others had moved before it: receipts, hand-outs and what the daily reports used or brought (e.mv, repMoves) with an earlier time lie before the count too. A count made with a signal knew everything but what was still waiting on a phone: only a record that arrived late (late, oq_core.js) and has an earlier time is added to what it remembers, less the late ones it knew already (cLate, lateSum). e: the figures of now · adjs: the corrections and counts of this material
function stockOf(e,adjs){ const L=adjs.slice().sort((a,b)=>(+a.createdAt||0)-(+b.createdAt||0)), n=x=>+x||0; let i=L.length-1; while(i>=0&&(L[i].counted==null||L[i].cRecv==null)) i--;
  let c=L[i]||{counted:0,cRecv:0,cOut:0,cUsed:0}; const t=n(c.createdAt), sum=(k,late)=>(e.mv||[]).reduce((a,m)=>a+(m.type===k&&n(m.createdAt)<t&&(!late||m.late)?n(m.qty):0),0), was=(q,...ks)=>Math.max(n(q),...ks.map(k=>c.blind?sum(k):Math.min(sum(k),n(q)+Math.max(0,sum(k,1)-n((c.cLate||{})[k])))));
  if(c.blind||(e.mv||[]).some(m=>m.late)) c=Object.assign({},c,{cRecv:was(c.cRecv,"in","del"),cOut:was(c.cOut,"out"),cUsed:was(c.cUsed,"used")});
  const more=L.slice(i+1).reduce((a,m)=>a+n(m.qty),0), recv=n(e.recv)-n(c.cRecv);
  return n(c.counted)+(i<0?recv:Math.max(0,recv))+more-Math.max(0,n(e.out)-n(c.cOut),n(e.used)-n(c.cUsed)-Math.max(0,n(c.cOut)-n(c.cUsed))); }
// the late records from before a count that are known when it is made: {in, del, out, used}, or null
function lateSum(mv,t){ const S={}; (mv||[]).forEach(m=>{ if(m.late&&(+m.createdAt||0)<t) S[m.type]=(S[m.type]||0)+(+m.qty||0); }); return Object.keys(S).length?S:null; }
// what the daily reports used and brought, for each material, with the time they were sent: a report put right later still tells of its own day, a rejected one counts nothing (siteAgg)
function repMoves(list,key){ const M={}, put=(k,type,q,r)=>{ if(q) (M[k]=M[k]||[]).push(Object.assign({type,qty:q,createdAt:r.createdAt},r.late?{late:1}:null)); }; list.forEach(r=>{ if(r.status==="rejected") return; (r.materials||[]).forEach(m=>put(key(m.mat,m.unit),"used",+m.qty||0,r)); (r.deliveries||[]).forEach(d=>{ if(d.k) put(d.k,"del",+d.qty||0,r); }); }); return M; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{stockOf,lateSum,repMoves});
// the name of a drawing without its revision, date, last (2) and file ending: two files with the same rest may be one drawing. r: the revision (rev B, v2, -R01, نوسخەی ٢, مراجعة 2), d: the date, p: the number of a second download.
// alt: the rest without a last letter after a number (A-201_C). It may as well be the name of a sheet, so it counts only against a file that has a letter in the same place
function docKey(name){ const x={r:"",d:"",p:"",l:"",alt:""}, dig=s=>s.replace(/[\u0660-\u0669\u06f0-\u06f9]/g,c=>c.charCodeAt(0)&15), put=(k,v)=>{ if(!x[k]) x[k]=v; return " "; };
  let s=dig(String(name||"").toLowerCase().replace(/\.[a-z0-9]{1,5}$/,"").replace(/\u200c/g,""));
  s=s.replace(/(^|[^a-z0-9])(?:rev(?:ision)?[\s._-]*([a-z]\d{0,2}|\d{1,3}[a-z]?)|v(?:er(?:sion)?)?[\s._-]*(\d{1,3}))(?=$|[^a-z0-9])/g,(m,b,q,v)=>b+put("r",q||v))
    .replace(/(^|[^a-z0-9\u0620-\u06d3\u06d5])(?:ال)?(?:نوسخ[ەه][یيى]?|و[ەه]شان[یيى]?|مراجع[ةه]|نسخ[ةه]|[إا]صدار)[\s._-]*(?:(?:رقم|ژمار[ەه])[\s._-]*)?(\d{1,3})(?=$|[^a-z0-9\u0620-\u06d3\u06d5])/g,(m,b,q)=>b+put("r",q))
    .replace(/(^|\D)(?:(20\d\d)[-._ ]?([01]\d)[-._ ]?([0-3]\d)|([0-3]?\d)[-._ ]([01]?\d)[-._ ](20\d\d))(?!\d)/g,(m,b,y,o,t,t2,o2,y2)=>b+put("d",(y||y2)+(o||o2).padStart(2,"0")+(t||t2).padStart(2,"0")))
    .replace(/\s*\((\d{1,3})\)[\s._-]*$/,(m,q)=>put("p",q)); if(!x.r) s=s.replace(/[_-]r(\d{1,3})(?=$|[\s_])/,(m,q)=>put("r",q));
  const rest=t=>t.replace(/[\s._()\[\],-]+/g," ").trim(); x.key=rest(s); const e=x.r?null:/^(.*\d)[_-]([a-z])[\s._-]*$/.exec(s); if(e){ x.alt=rest(e[1]); x.l=e[2]; } return x; }
function docSame(a,b){ a=docKey(a); b=docKey(b); return !!a.key&&(a.key===b.key||!!a.alt&&a.alt===b.alt); }
// is file a older than file b by the marks in their names? Marks that cannot be compared (rev C and rev 0, P03 and C01) say nothing
function docOlder(a,b){ a=docKey(a); b=docKey(b); const cut=v=>{ const m=/^([a-z]?)(\d*)([a-z]?)$/.exec(v)||[]; return [m[1]||"",+m[2]||0,m[3]||""]; };
  for(const k of ["r","l","d","p"]){ if(!a[k]||!b[k]||a[k]===b[k]) continue; const x=cut(a[k]), y=cut(b[k]); if(!x[0]!==!y[0]||(x[0]==="p"&&x[1]>0)!==(y[0]==="p"&&y[1]>0)) continue; for(let i=0;i<3;i++) if(x[i]!==y[i]) return x[i]<y[i]; } return false; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{docKey,docSame,docOlder});
/* the storage holds 25,000 records for all users of the app together: one slip (120 repeats instead of 12, a whole price list instead of a bill) must not fill it */
const MANY_ROWS=5000;
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{MANY_ROWS});
//@{full
// "Expand repeats": the most records it adds in one step
const MANY_NEW=10000;
// what it adds: first the apartments, then the floors with everything that stands on them. rep(x) = how often x is built
function repeatsAdd(floors,units,rooms,items,rep){ const n={}, up=k=>{ n[k]=(n[k]||0)+1; }, R={}, out={floors:0,units:0,records:0};
  rooms.forEach(r=>{ R[r.id]=r; up(r.unitId?"u"+r.unitId:"f"+r.floorId); }); items.forEach(li=>{ const r=li.roomId&&R[li.roomId]||li; if(r.unitId) up("u"+r.unitId); else if(r.floorId) up("f"+r.floorId); });
  floors.forEach(f=>{ const k=Math.max(1,rep(f)); let all=1+(n["f"+f.id]||0), on=0; units.forEach(u=>{ if(u.floorId!==f.id) return; const m=Math.max(1,rep(u)), one=1+(n["u"+u.id]||0); all+=m*one; on+=m; out.units+=m-1; out.records+=(m-1)*one; });
    out.floors+=k-1; out.units+=(k-1)*on; out.records+=(k-1)*all; });
  return out; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{MANY_NEW,repeatsAdd});
//@}
// the clock of this phone is behind: others have saved something on a later day than the phone says it is. A clock that runs ahead cannot be told from a site where nothing was saved for some days
const clkLate=(now,known)=>now<REP_C0||siteDay(known)>siteDay(now)&&known>now+REP_OFF;
// the day of an entry on the site: one that a person picked stays, one that was "today" when it was set moves on with the day
const entryDay=(day,picked,now)=>picked&&day?day:siteDay(now);
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{clkLate,entryDay,siteDay,repTime,repBad,repDay,repOrder,repOver,repFixable,repDateErr,repNewest,repMark,repSure,repStamp,repBehind,placeCopies,standsFor});

/* ---- Home and the cash book (lines 20, 30, 26) ---- */
// an amount rounded to exactly what the screen shows (dinar whole, dollar cents): figures that are added up must be the figures a person reads
function rCur(v,dec){ v=+v||0; const r=+(Math.round(+(Math.abs(v)+"e"+dec))+"e-"+dec)||0; return v<0&&r?-r:r; }
// 1 from = ? to, by a project's own rate (pair [A,B], 1 B = fx A); null when the two are not this project's pair
function ownRate(pair,fx,from,to){ if(!(fx>0)) return null; return from===pair[1]&&to===pair[0]?fx:from===pair[0]&&to===pair[1]?1/fx:null; }
// what Home may show of one project to a person with these permissions; perms null = they could not be read, so nothing
function homeCan(perms,what){ const s=new Set(perms||[]);
  return what==="recv"||what==="spent"||what==="bal"?s.has("cash"):what==="contract"||what==="unpaid"?s.has("certs"):what==="price"?s.has("prices"):what==="guar"?s.has("prices")&&(s.has("certs")||s.has("cash")):false; }
// late = more than 15 points behind plan: the one rule for trade rows, the bell, Home and the schedule's header
function isLate(done,plan){ return plan-done>15; }
// the header of the schedule: the worst of its parts. t = dictionary text, {0} = number of late trades
function schedState(done,plan,lateTrades){ return isLate(done,plan)?{cls:"bad",t:"Late"}:lateTrades>0?{cls:"warn",t:lateTrades===1?"1 trade late":"{0} trades late"}:{cls:"ok",t:done-plan>=5?"Ahead of plan":"On plan"}; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{rCur,ownRate,homeCan,isLate,schedState});

/* ---------- the answers to a save (line 6 and the online version) ----------
   net      no signal or a busy server: the change stays on the device and is tried again
   signin   the sign-in has run out: nobody refused the change
   other    another person is signed in in this browser
   refused  the server answered "no" (a blocked account answers the same: the online version then asks for the person's own profile)
   The status counts before the words: "permission denied" is a refusal with 403 and a sign-in that is gone with 401.
   The full app gets no status; there the words decide. */
/*@{web
// The answers of our own server, by their number and the word that comes with it:
//   net      no answer, or "not now": a full or sleeping database, closed for maintenance, over the limits of Supabase, too many at once. It waits and is tried again
//   signin   the pass is over · other: another person is signed in on this device · choose: he has to choose a password first · old: this page is too old for the server
//   refused  the server said no to this change, with one of its own codes. A 403 says it of the person: then my_state is asked before it counts (account in features13.js)
//   Any other answer with a number comes from something in between (the net of a hotel, a function that is just being renewed, two saves that met in the database): that is no "no", so it waits as well
function saveErr(e,online){ const o=e&&typeof e==="object"?e:{}, st=o.status===0||o.status>=400?+o.status:null, c=String(o.code||""), t=[o.name,c,o.message||(e===o?"":e)].join(" "); if(online===undefined) online=typeof navigator==="undefined"||navigator.onLine!==false;
  if(/^(changed|later)$/.test(c)) return "net"; if(/owner_mismatch/.test(t)) return "other"; if(/choose_password/.test(t)) return "choose"; if(st===426) return "old"; if(c==="no_place") return "refused"; if(o.status>0&&o.status<400) return "net";   // a good number with something else in it than our answer
  if(st===0||st===405||st===408||st===429||st>=500||c==="25006"||st===402&&!/plan_limit/.test(t)) return "net";
  if(st===401||/PGRST30[1-3]|jwt expired|signed_out|auth session missing|refresh token/i.test(t)) return "signin"; if(st) return st===413||/^(PT4\d\d|42501|2[23][0-9A-Z]{3})$/.test(c)?"refused":"net";
  return !online||/network|fetch|offline|timeout|timed out|unavailable|failed to|load failed|abort|cancel|connection|disconnect|ECONN/i.test(t)?"net":"refused"; }
// why it was refused, for the sentence: limit (too many running projects) · space (the place of this account is full) · big (one record too large) · finished (the project is finished) · gone · permission · content · other
function refusedWhy(e){ const o=e&&typeof e==="object"?e:{}, st=+o.status, t=(o.code||"")+" "+(o.message||e);
  if(/plan_limit/.test(t)) return "limit"; if(/storage limit/i.test(t)) return "space"; if(st===413||/too large/i.test(t)) return "big"; if(st===423||/project_finished/.test(t)) return "finished";
  if(st===404||/NOT_FOUND/.test(t)) return "gone"; if(st===403) return "permission"; return st===400||/invalid/i.test(t)?"content":"other"; }
//@}*/
//@{old
function saveErr(e,online){
  if(online===undefined) online=typeof navigator==="undefined"||navigator.onLine!==false;
  const o=e&&typeof e==="object"?e:{}, st=o.status===0||o.status>=400?+o.status:null, t=[o.name,o.code,o.message||(e===o?"":e)].join(" ");
  if(st===0||st===408||st===429||st>=500||!st&&/rate.?limit|too many requests|throttl|slow down/i.test(t)) return "net";   // too many saves at once: it waits and is sent again
  if(/documents_path_owner|owner_mismatch/i.test(t)) return "other";
  if(st===401||/PGRST30[1-3]|jwt expired|unauthenticated|not signed in|session expired|auth session missing/i.test(t)) return "signin";
  if(st||/permission|denied|not_granted|forbidden|unauthori|invalid|too large|quota/i.test(t)) return "refused";
  return !online||/network|fetch|offline|timeout|timed out|unavailable|failed to|load failed|abort|cancel|connection|disconnect|ECONN|\b50[234]\b/i.test(t)?"net":"refused";
}
// a refused change, for the sentence the person reads: "permission", "full" (the storage of the app takes nothing new), "content" (not accepted or too large), "gone" (the record is not there any more) or "other"
function refusedWhy(e){ const o=e&&typeof e==="object"?e:{}, t=(o.code||"")+" "+(o.message||e);
  if(o.status===403||/permission|denied|not_granted|forbidden|unauthori|row-level security|42501/i.test(t)) return "permission";
  if(/NOT_FOUND|not-found|no document to update/i.test(t)) return "gone";
  if(/quota|storage limit|limit reached|resource.?exhausted|(storage|database|disk)[^.]{0,20}\bfull\b/i.test(t)) return "full";
  return o.status===400||o.status===413||/invalid|too large|too long|quota|exceed|maximum/i.test(t)?"content":"other"; }
//@}
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{saveErr,refusedWhy});

/*@{web
// A sheet that the app itself wrote ("BOQ by Trade", "BOQ by Location"): it is known by its titles, in any of the four languages, alone or two beside each other ("Waste % / الهدر %").
//   ownCols(titles, words) gives the places of its columns, null = a sheet from somebody else. words(t) = the title t in every language.
//   ownLine(row, shown, own, price) gives {n, w} = the net quantity and the waste in per cent that count. The app writes the quantity in several cells of a row, so after a change in Excel they do not agree any more:
//   the amount that still stands there tells which of them are the old ones, and the changed one counts. When nothing tells it, the net quantity and the waste % count. price = {rate, lab, cur, labCur}: the prices of the row as they were read
function ownCols(titles,words){ const fold=t=>foldTx(t).replace(/\s+/g," ").trim(), H=titles.map(t=>cellText(t).replace(/\s*\([A-Z]{3}\)\s*$/,"").split(/\s\/\s/).map(fold)), W=t=>words(t).map(fold), find=(t,from)=>{ const L=W(t); return H.findIndex((p,i)=>i>=(from||0)&&p.some(x=>L.includes(x))); };
  const o={one:find("Net qty (one)"),rep:find("Repeat"),net:find("Net qty"),trade:find("Trade")}; let last=o.net; for(const [k,t] of [["wp","Waste %"],["wq","Waste qty"],["gq","Total qty"],["rate","Material rate"],["lab","Labour rate"]]){ o[k]=last<0?-1:find(t,last+1); last=o[k]; } if(last<0||[o.rate,o.lab].some(i=>find("Currency",i)!==i+1)) return null;
  const A=W("Amount"); o.amt=H.map((p,i)=>i>last&&p.some(x=>A.includes(x))?[i,(cellText(titles[i]).match(/\(([A-Z]{3})\)\s*$/)||[])[1]||""]:null).filter(Boolean); return o; }
const ownFine=(...v)=>v.every(x=>Math.abs(x*100-Math.round(x*100))<1e-6)?.005:.00005;   // half of the last place in the sheet: the older files are rounded on two decimals
// does q with w per cent of waste give the amounts of the row? null = there is nothing to compare
function ownAgrees(row,own,p,q,w){ const g=q*(1+w/100), uq=ownFine(q), ur=x=>x%1?ownFine(x):0; let some=null; for(const [i,cur] of own.amt){ const a=sheetNum(row[i],{money:1}); if(typeof a!=="number") continue; const m=p.cur===cur?p.rate:0, l=p.labCur===cur?p.lab:0, is=g*m+q*l; if(!is&&!a) continue;
  if(Math.abs(is-a)>.0051+uq*((1+w/100)*m+l)+g*ur(m)+q*ur(l)) return false; some=true; } return some; }
function ownLine(row,shown,own,p){ const v=k=>{ const x=own[k]>=0?sheetNum(row[own[k]]):""; return typeof x==="number"?x:null; }, six=x=>Math.round(x*1e6)/1e6, fits=(q,w)=>ownAgrees(row,own,p,q,w);
  let n=v("net"), w=v("wp"); const wq=v("wq"), gq=v("gq"), one=v("one"), rep=v("rep"), T=one!=null&&rep!=null?six(one*rep):null; if(w!=null&&typeof row[own.wp]==="number"&&/%\s*$/.test(cellText((shown||[])[own.wp]))) w=six(w*100);   // a cell that Excel shows as 10 % holds 0.1
  if(n==null){ if(cellText(row[own.net])!=="") return null; n=T!=null?T:gq!=null?six(gq/(1+(w||0)/100)):null; if(n==null) return null; }
  if(w==null) w=gq!=null&&n>0&&gq>n?six((gq/n-1)*100):0;
  const u=ownFine(n,one||0), near=(a,b)=>Math.abs(a-b)<=.00501+u*(1+w/100);
  if(T!=null&&Math.abs(T-n)>(rep===1?1e-9:u*(1+Math.abs(rep))+1e-9)){ const a=fits(n,w), b=fits(T,w), old=gq!=null&&wq!=null?gq-wq:null; if(a!==b&&(a||b)?a:old!=null&&Math.abs(n-old)<=Math.abs(T-old)) n=T; }
  else if(gq!=null&&wq!=null&&n>0&&!(near(n*w/100,wq)&&near(n*(1+w/100),gq))){ const a=fits(n,w), W_=near(n*w/100,wq), G=near(n*(1+w/100),gq);
    if(a||a===null&&W_&&!G&&T!=null){ if(W_) n=six(gq/(1+w/100)); else if(G||near(gq-wq,n)) w=six(wq/n*100); else if(wq>=0&&gq>wq){ n=six(gq-wq); w=six(wq/n*100); } } }
  if(w<0){ n=six(n*(1+w/100)); w=0; } return {n,w}; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{ownCols,ownLine,ownAgrees});
//@}*/
/* ---- the type of a room from its name (line 16) ----
   roomTypeOf(name) gives a key of ROOM_TYPES. A wrong type is worse than no type: it fills a room with the wrong items.
   1 fold the name, 2 drop a Turkish "-li / -lu" or Kurdish "-دار" word ("with ..."), 3 if the name holds a joining word try the part before it,
   4 pair rows, 5 ordered rows, first hit wins. The table of names is in tests/rules_rooms.test.js. */
const roomTypeOf=(()=>{
const fold=s=>String(s==null?'':s)
  .replace(/[\u064B-\u0652\u0640\u200C\u200D\u0670]/g,'')   // small marks, lengthening line, hidden joiners
  .replace(/[İIı]/g,'i').toLowerCase()
  .replace(/ş/g,'s').replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o')
  .replace(/[يىێ]/g,'ی').replace(/ك/g,'ک').replace(/[ةە]/g,'ه').replace(/[أإآ]/g,'ا')
  .replace(/ۆ/g,'و').replace(/ڵ/g,'ل').replace(/ڕ/g,'ر')
  .replace(/ھ/g,'ه').replace(/ؤ/g,'و').replace(/و{2,}/g,'و')   // the other Kurdish h; hamza on waw; one waw for two
  .replace(/\s+/g,' ').trim();
// Word lists as people write them; they are folded here, so one spelling per word is enough.
//  la    Latin-letter words: must begin a word          ar / ku   Arabic / Kurdish words: read anywhere in the name
//  start Arabic-script words that must begin a word (the article ال may stand before them)
//  not   the row gives no type when the name also holds one of these
const W={
 bathroom:{la:["bath","wc","w\\.c","w/c","water closet","toilet","toilte","shower","wash ?room","restroom","lav","powder","en[- ]?suite","banyo","tuvalet","duş\\b","lavabo"],
           ar:["حمام(?!(?:ات)? ?(?:ال)?سباح)","مرحاض","مراحيض","تواليت","دور(?:ة|ات) (?:ال)?مياه","مغاسل","مغسلة","صحيات","مرافق(?![يوة])","مجموعة (?:ال)?صحية","مجاميع (?:ال)?صحية","وحدة (?:ال)?صحية","ميضأة","وضوء"],
           start:["دوش"],
           ku:["حەمام","گەرماو","تەوالێت","ئاودەست","دەستشۆر","سەرئاو","مەرافق"]},
 kitchen:{la:["kitch","kichen","ketchen","kit\\b","pantry","cook(?!['’]?s? ?room)","mutfa[kg]","kiler","çay ocağı"],ar:["مطبخ","مطابخ"],ku:["چێشت ?خانە","مەتبەخ","موتبەخ","ئاشپەزخانە"]},
 stair:{la:["stair","stiar","merdiven"],start:["درج","سلم(?=$|[\\s)\\-/0-9٠-٩])","سلالم","ادراج"],ku:["پەیژە","پلیکانە","پلەکان","پێپلکە","قادرمە","قاڵدرمە","دەرەجە"]},
 balcony:{la:["balc","belcon","terrace","terace","veranda","porch","balkon","teras"],ar:["بلكون","بالكون","تراس","تيراس","طارمة"],start:["شرفة","شرفات"],ku:["باڵکۆن","بەلەکۆن","بەلکۆن","هەیوان","تەراس","تێراس"]},
 corridor:{la:["corr","corid","lobby","loby","passage","entr","enter[ae]nce","foyer","hallway","vestibule","koridor","antre\\b","giriş","rüzgarlık","hol(?:ü)?\\b"],
           ar:["ممر(?!ض)","مدخل","لوبي","كليدور","موزع"],
           start:["داڵان"],                                   // داڵان stands inside منداڵان (children)
           ku:["ڕاڕەو","چوونە ?ژوور","کۆریدۆر","ڕێڕەو","مەمەڕ","لۆبی","مەدخەل"]},
 store:{la:["stor(?!e?y)","stock","laund","loundry","util","closet","wic\\b","w\\.i\\.c","depo\\b","depolama","sandık odası","kömürlük","çamaşır"],
        ar:["مخزن","مخازن","خزن","خزين","مستودع","كيلر","غسيل(?! ?(?:ال)?(?:كلى|سيارات))","غسالة"],ku:["کۆگا","عەمبار","ئەمبار","جلشۆر","جلشتن","مەخزەن"]},
 living:{la:["liv","leaving ?room","setting ?room","lounge","recep","recip","resepsiyon","sitting","majlis","majles","diwan","oturma","yaşam","tv\\b","misafir oda"],
         ar:["معيشة","استقبال","جلوس","مجلس(?! ?(?:ال)?ادار)","ديوخانة","مضيف","كعدة","غرفة (?:ال)?عائلة"],start:["ديوان"],
         ku:["دانیشتن","دیوەخان","دیواخان","میوانخانە","پێشوازی","ژوو?ری خێزان"]},
 dining:{la:["dining","dinning","daining","diner","dinner","yemek"],ar:["طعام","سفرة","غرفة (?:ال)?اكل"],ku:["خواردن(?!ەوە)","ژوو?ری نان"],not:["تحضير","اعداد","ئامادەکردن"]},
 hall:{la:["salon","saloon","hall\\b","family(?! ?bed)"],ar:["صالة","صالون"],ku:["ساڵۆن"],start:["هول"]},   // هول also stands for هۆڵ / هۆل once folded
 office:{la:["office","ofice","study","work(?:room|space|stations?)?\\b","library","manager","admin","ofis","çalışma","büro","müdür","kütüphane"],
         ar:["مكتب","مكاتب","مكتبة","مدير","ادارة","محاسب","سكرتارية"],start:["دراسة"],not:["مجلس (?:ال)?ادار","قاعة"],
         ku:["نووسینگە","ئۆفیس","ژوو?ری کار(?:کردن)?(?=$|[\\s0-9٠-٩)])","ژوو?ری کارگێڕی","ژوو?ری خوێندن(?!گ)","کتێبخانە","فەرمانگە","بەڕێوەبەر"]},
 bedroom:{la:["bed","badroom","master(?! ?(?:control|plan|switch|panel|meter))","mbr\\b","nursery(?! ?(?:class|school))","kid(?:s|['’]s)?(?: ?room| ?\\d|$)","child(?:ren)?(?:['’]?s)?(?: ?room| ?\\d|$)","bab(?:y|ies)(?:['’]?s)?(?: ?room| ?\\d|$)","maid","servant","yatak","y\\. ?odas","çocuk odası","bebek","ebeveyn odası","genç odası","hizmetçi"],
          ar:["نوم","منام","غرفة? ?(?:ال)?أطفال","^(?:ال)?أطفال ?[0-9٠-٩]*$","ماستر","خادمة","خدامة","شغالة","غرفة? ?(?:ال)?(?:اولاد|بنات|والدين|خدم|عرسان)"],
          ku:["نوستن","ژوو?ری خەو","خەوتن","ژوو?ری منداڵ","^منداڵ(?:ان)? ?[0-9٠-٩]*$","ژوو?ری مناڵ","ماستەر","کارەکەر","ژوو?ری (?:کچان|کوڕان|خزمەتکار)"]},
 guest:{la:["guest","misafir"],ar:["ضيوف","ضيف","خطار"],ku:["میوان"],not:["parking","car ?park","garage","otopark","garaj","كراج","موقف","پارک"]}
};
// a hall for one of these uses is no living room: the hall row gives no type
const STOP={la:["meeting","conference","prayer","gym","sport","wedding","event","exhibition","lecture","multi","banquet","assembly","exam","fitness","games","function","party","lift","elevator","waiting","operati","theat","cinema","billiard","ball","dance","mosque","church","class","training","seminar","town","city","municipal","beauty","hair","barber",
                "spor","toplantı","düğün","konferans","sergi","çok amaçlı","nikah","oyun","namaz","ibadet","sinema","bekleme","tören","bilardo","ameliyat","güzellik","kuaför","antrenman"],
            ar:["رياض","عرض","اجتماع","مؤتمر","أفراح","مناسبات","محاضر","صلاة","مصلى","عمليات","ولادة","طوارئ","امتحان","احتفالات","اعراس","العاب","متعددة","انتظار","بلياردو","لياقة","حديد","سينما","مطعم","حلاقة","تجميل"],
            ku:["کۆبوونەوە","وەرزش","ئاهەنگ","کۆنفرانس","پێشانگا","پێشانگە","نوێژ","بۆنە","شایی","تاقیکردنەوە","نەشتەرگەری","لەشجوانی","سیمینار","چاوەڕوانی","یاری","سینەما","مزگەوت","ئارایشت","سەرتاش"]};
// Joining words. After a WITH word the part behind is never read ("Room with bathroom" is a room, not a bathroom).
const WITH=["with","w/","w","ile","مع","ذات","فيها","بها","لەگەڵ","لە گەڵ","بە","خاوەن"];
const AND=["and","ve","و"];                                // and the signs + & / , ، ( and a dash with spaces
// a first part that is a room or a unit of its own: when it gives no type, the name gets no type
const UNIT={la:["room","oda","shop","dükkan","suite","unit","apartment","flat","daire"],ar:["غرفة","محل","شقة"],ku:["ژوور","دوکان","شوقە"]};
const LB="(?:^|[^a-z0-9])";                               // a Latin word must begin a word
const AB="(?:^|[\\s(\\-/])(?:ال)?";                       // "must begin a word" for Arabic / Kurdish words that need it
const plain=x=>/^[\p{L} ]+$/u.test(x);
// Kurdish ە is often typed on an Arabic keyboard as ه followed by a space: allow that space inside plain Kurdish words
const kuFold=x=>plain(x)?fold(x).replace(/ه(?=\S)/g,'ه ?'):fold(x);
const laRe=a=>new RegExp(LB+"(?:"+a.map(fold).join("|")+")");
const anyRe=a=>new RegExp(a.join("|"));
const mk=w=>{ const parts=[]; if(w.la&&w.la.length) parts.push(laRe(w.la));
  const any=[...(w.ar||[]).map(fold),...(w.ku||[]).map(kuFold)]; if(any.length) parts.push(anyRe(any));
  if(w.start) parts.push(new RegExp(AB+"(?:"+w.start.map(fold).join("|")+")"));
  const no=w.not?new RegExp(w.not.map(fold).join("|")):null;
  return n=>parts.some(r=>r.test(n))&&!(no&&no.test(n)); };
const T={}; for(const k in W) T[k]=mk(W[k]);
const stopT=(()=>{ const a=laRe(STOP.la), b=anyRe([...STOP.ar,...STOP.ku].map(fold)); return n=>a.test(n)||b.test(n); })();
const unitT=mk(UNIT);
// the name itself says bedroom: that wins over the office words (Manager bedroom, Study bedroom, غرفة نوم المدير)
const bedT=mk({la:["bed ?room","badroom","yatak oda"],ar:["غرفة? ?(?:ال)?نوم"],ku:["ژوو?ری نوستن","ژوو?ری خەو"]});
// every listed Arabic-script word, for و and ب written joined to the next word (غرفة نوم وحمام, غرفة نوم بحمام)
const ALLAR=[]; for(const k in W){ for(const x of [...(W[k].ar||[]).map(fold),...(W[k].ku||[]).map(kuFold),...(W[k].start||[]).map(fold)]) if(x.indexOf("^")<0) ALLAR.push(x); }
const WITHRE=new RegExp("^\\sو?(?:"+WITH.map(fold).join("|")+")\\s$|^\\sبه?$");
const JRE=new RegExp("\\sو?(?:"+[...WITH,...AND].map(fold).join("|")+")\\s|\\s*[+&/]\\s*|\\s-\\s|[,،]\\s*|\\s*\\(|\\sو(?=(?:ال)?(?:"+ALLAR.join("|")+"))|\\sبه?(?=(?:ال)?(?:"+ALLAR.join("|")+"))");
// Kurdish "-دار" = "with": ژووری نوستنی حەمامدار is a bedroom
const DAR=new RegExp("(^|\\s)(?:"+ALLAR.join("|")+")دار(?=\\s|$)","g");
// "ensuite" tells that a room has its own bathroom, or is that bathroom itself ("Ensuite", "Ensuite of bedroom 2")
const ENS=/(?:^|[^a-z0-9])ensuite(?=[^a-z0-9]|$)(?! (?:of|to|for) )/, AROOM=/(?:^|[^a-z0-9])(?:room|oda)/;
function detect(n){
  if(ENS.test(n)){ const rest=n.replace(ENS," ").replace(/\s+/g," ").trim(), t=rest?detect(rest):"other"; return t==="bedroom"||AROOM.test(rest)?t:"bathroom"; }
  if(T.store(n)&&(T.stair(n)||T.kitchen(n))) return "store";   // a store under the stairs; the kitchen's store
  if(T.balcony(n)&&T.kitchen(n)) return "balcony";    // the kitchen's balcony
  for(const k of ["bathroom","kitchen","stair","balcony","corridor","store","living","dining"]) if(T[k](n)) return k;
  if(T.hall(n)&&!stopT(n)) return "living";
  if(bedT(n)) return "bedroom";
  for(const k of ["office","bedroom"]) if(T[k](n)) return k;
  if(T.guest(n)) return "living";                     // where guests sit (the owner's answer)
  return "other";
}
function typeOfFolded(n){
  // Turkish "-li / -lu" = "with": "Banyolu yatak odası" is a bedroom; the word is dropped before reading
  // (only a word whose stem is itself a listed room word is dropped, so "çok amaçlı" stays)
  const s=n.replace(/(^|\s)([a-z]{3,})l[iu](?=\s|$)/g,(all,sp,stem)=>detect(stem)!=="other"?" ":all).replace(DAR," ").replace(/\s+/g,' ').trim();
  if(s&&s!==n) return typeOfFolded(s);
  const m=JRE.exec(n);
  if(m&&m.index>0){ const first=n.slice(0,m.index), a=detect(first); if(a!=="other") return a;
    if(WITHRE.test(m[0])||unitT(first)) return "other"; }
  if(!m){ const i=n.indexOf("-"); if(i>0){ const a=detect(n.slice(0,i)), b=detect(n.slice(i+1)); if(a!=="other"&&b!=="other") return a; } }
  return detect(n);
}
const seen=new Map();                                     // the rooms table asks for the same names at every drawing
return name=>{ const raw=String(name==null?"":name); let t=seen.get(raw);
  // Kurdish نۆم / نهۆم (storey) must not be read as the Arabic نوم (sleep) once folded
  if(t==null){ const n=fold(raw.replace(/نۆم/g,"نۆ§م")).replace(/\ben[- ]suite\b/g,"ensuite"); t=n?typeOfFolded(n):"other"; if(seen.size>2000) seen.clear(); seen.set(raw,t); }
  return t; };
})();
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{roomTypeOf});

/* ---- wages: unpaid days and advances (lines 12, OF-10, OF-11) ---- */
// the Saturday that starts the pay week of a day
function payWeek(date){ const t=Date.parse(date+"T00:00:00Z"); return new Date(t-((new Date(t).getUTCDay()+1)%7)*864e5).toISOString().slice(0,10); }
// one walk over all marks and payments: worker id -> {days, marked, pays, imp by week, last: his last marked week}. Imported payments carry no days, so their week is never compared
function wageBooks(att,pays){ const B={}, of=id=>B[id]||(B[id]={days:{},marked:{},pays:{},imp:{},last:""}), V={p:1,h:0.5};
  for(const date in att||{}){ if(!/^\d{4}-\d\d-\d\d$/.test(date)) continue; const wk=payWeek(date), d=att[date]; for(const k in d){ if(k.slice(0,2)!=="m_"||!d[k]) continue; const b=of(k.slice(2)); b.days[wk]=(b.days[wk]||0)+(V[d[k]]||0); b.marked[wk]=true; if(wk>b.last) b.last=wk; } }
  (pays||[]).forEach(x=>{ const b=of(x.workerId); (b.pays[x.from]=b.pays[x.from]||[]).push(x); if(x.imported&&x.from) b.imp[payWeek(x.from)]=true; });
  return B; }
const NO_WAGES={days:{},marked:{},pays:{},imp:{},last:""};
// days of attendance less days paid in one week: above 0 not paid yet, below 0 paid too much. b.shut = {week: days} that were closed with his account: they are finished, only what was marked on top of them is open
function weekGap(b,week){ if(b.imp[week]) return 0; const r=v=>Math.round(v*100)/100, g=r((b.days[week]||0)-(b.pays[week]||[]).reduce((s,x)=>s+(+x.days||0),0)); return g>0&&b.shut?Math.max(0,r(g-(+b.shut[week]||0))):g; }
// all weeks with days that are not paid yet, oldest first
function openWeeks(b){ return Object.keys(b.days).sort().map(from=>({from,days:weekGap(b,from)})).filter(o=>o.days>0); }
// what closing his account finishes: all days without a payment, by week
function shutWeeks(b){ const o={}; openWeeks(Object.assign({},b,{shut:null})).forEach(x=>{ o[x.from]=x.days; }); return o; }
// what is left of his advances in the currency of his wage (to; dec = its decimals): entries {amount,cur,fx,k: 1 given, -1 deducted or paid back}. settle = mrSettle.
// An entry without a rate is not counted (no); a rest below the smallest unit is 0
function advanceRest(list,to,dec,settle){ let v=0; const no=[], conv=[]; (list||[]).forEach(e=>{ const s=settle(e.amount,e.cur,to,e.fx); if(!s.ok){ if(+e.amount) no.push(e); return; } if(e.cur!==to&&+e.amount) conv.push(Object.assign({amt:s.amount},e)); v+=e.k*s.amount; });
  return {bal:v<Math.pow(10,-dec)-1e-6?0:rCur(v,dec),no,conv}; }
// a worker who left stays on the payroll of a week in which he worked or was paid, and, while something is open, from his last week on
function leftOnPayroll(b,week,settled,last){ return !!(b.marked[week]||b.pays[week])||(!settled&&week>=(b.last||last||"")); }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{payWeek,wageBooks,NO_WAGES,weekGap,openWeeks,shutWeeks,advanceRest,leftOnPayroll});

/* ---- concrete (SI-1): the bill knows one volume. Ready-mix or mixed on site is chosen by the engineer for every job he asks for and by the office for the rest; until the office has chosen, the rest is ONE open line with its volume ---- */
const CONC_ASK=" · ready-mix or mixed on site?", CONC_RM="Ready-mix alternative ", CONC_AGG=["Fine sand","Coarse gravel 20 mm"];   // stored names: they stay, purchases and reports of older versions are kept under them
const concName=g=>("Concrete "+(g||"")).trim()+CONC_ASK;
// the grade of an open line ("" = no grade); null for every other material
function concOpen(m){ const s=String(m||""); return s.startsWith("Concrete")&&s.endsWith(CONC_ASK)?s.slice(8,-CONC_ASK.length).trim():null; }
// what a stored material name says: {g, way}. Sand and gravel carry no grade, so they say nothing
function concOf(m){ const s=String(m||""), c=/^Cement \(([\d.]+) kg bag\) for (.+)$/.exec(s); if(s.startsWith(CONC_RM.trim())) return {g:s.slice(CONC_RM.length).trim(),way:"ready"}; return c?{g:c[2]==="concrete"?"":c[2],way:"site",bag:+c[1]}:null; }
// k = {bag: kg in a bag, kg: cement kg/m³, sand, gravel: m³ per m³}
function concLines(way,g,vol,k){ if(way==="ready") return [[CONC_RM+(g||""),"m3",vol]]; if(way!=="site") return [[concName(g),"m3",vol]];
  return [["Cement ("+k.bag+" kg bag) for "+(g||"concrete"),"bag",vol*k.kg/k.bag],[CONC_AGG[0],"m3",vol*k.sand],[CONC_AGG[1],"m3",vol*k.gravel]]; }
function concFill(lines,way,kOf){ return [].concat(...lines.map(b=>{ const g=concOpen(b[0]); return g==null?[b]:concLines(way,g,b[2],kOf(g)); })); }
// the volumes asked for in live requests: [{loc,trade,g,way,vol}]. A request made before 3.2.2 counts once per grade (the bigger of ready-mix and cement); when it holds both, nobody knows the way
function concAsks(moves,kOf){ const G=new Map(), out=[]; (moves||[]).forEach(m=>{ if(m.type!=="req") return; const id=m.grp||m.id, l=G.get(id)||[]; l.push(m); G.set(id,l); });
  G.forEach(L=>{ const live=L.filter(m=>m.status!=="cancelled"&&m.appr!=="rejected"); if(!live.length) return; const job=live[0].job||{}, base={loc:live[0].loc||"",at:live[0].createdAt||0,trade:job.trade||""};
    if(job.conc) return job.conc.forEach(c=>{ const main=live.find(m=>{ const o=concOf(m.mat); return !!o&&o.g===(c.g||"")&&o.way===c.way; });
      const f=main?+main.qty/(+c.q||+main.qty0||+main.qty||1):c.way==="site"&&live.some(m=>CONC_AGG.includes(m.mat))?1:0; if(f>0&&+c.vol>0) out.push(Object.assign({g:c.g||"",way:c.way,vol:c.vol*f},base)); });
    const by={}; live.forEach(m=>{ const o=concOf(m.mat); if(!o) return; const e=by[o.g]=by[o.g]||{ready:0,site:0}; e[o.way]+=o.way==="ready"?+m.qty||0:(+m.qty||0)*o.bag/kOf(o.g).kg; });
    Object.keys(by).forEach(g=>{ const e=by[g], vol=Math.max(e.ready,e.site); if(vol>0) out.push(Object.assign({g,way:e.ready&&e.site?"":e.ready?"ready":"site",vol},base)); }); });
  return out; }
// the grades one request asks for in both ways (3.2.1 did that to everybody)
function concTwice(lines){ const w={}; lines.forEach(l=>{ const o=concOf(l.mat); if(o) (w[o.g]=w[o.g]||new Set()).add(o.way); }); return Object.keys(w).filter(g=>w[g].size>1); }
// rows = the needs [{loc,trade,g,vol}]; each comes back with ready, site, both (asked for, way not known) and left (not asked for). More than the need is never counted; a request for a wider place, or for one that "Expand repeats" has made several of since (a.locs), is spread over what is still open in it
function concShare(rows,asks,inside){ const out=rows.map(r=>Object.assign({},r,{ready:0,site:0,both:0,left:r.vol}));
  (asks||[]).map(a=>({a,R:out.filter(r=>r.g===a.g&&(!a.trade||a.trade===r.trade)&&(!a.loc||(a.locs||[a.loc]).some(l=>inside(r.loc,l))))})).sort((x,y)=>x.R.length-y.R.length).forEach(({a,R})=>{
    const room=R.reduce((s,r)=>s+r.left,0); if(!(room>1e-9)) return; const f=Math.min(1,a.vol/room); R.forEach(r=>{ const v=r.left*f; r.left-=v; r[a.way||"both"]+=v; }); });
  out.forEach(r=>{ const w=["ready","site","both"].sort((a,b)=>r[b]-r[a])[0]; if(r[w]>0&&r.left<0.0051){ r[w]+=r.left; r.left=0; } });   // the volume box is rounded to 0.01
  return out; }
function concRowLines(r,way,kOf){ const v={ready:r.ready,site:r.site,open:0}; v[way||"open"]+=r.left+r.both; return [].concat(...["ready","site","open"].map(w=>v[w]>1e-9?concLines(w==="open"?"":w,r.g,v[w],kOf(r.g)):[])); }
// the price-free site copy: concrete as volumes, the other materials beside it. A copy written by 3.2.1 has only the names, volume and recipe are read back from them
function concCopy(d,kDef){ const rows=[], mats={}, C=d.conc||null, kg=Object.assign({},C&&C.kg), old={vol:0,sand:0,gravel:0,bag:0}; const n=x=>+x||0;
  Object.keys(d.locs||{}).forEach(rl=>{ const l=d.locs[rl], M=l.mats||[], add=[];
    if(l.conc) l.conc.forEach(c=>add.push({loc:rl,trade:c.trade,g:c.grade||"",vol:n(c.vol)}));
    else M.forEach(m=>{ const o=concOf(m.mat); if(!o||o.way!=="ready") return; const vol=n(m.qty), c=M.find(x=>{ const y=concOf(x.mat); return x.trade===m.trade&&y&&y.way==="site"&&y.g===o.g; });
      add.push({loc:rl,trade:m.trade,g:o.g,vol}); if(c&&vol>0){ old.bag=concOf(c.mat).bag; kg[o.g]=n(c.qty)*old.bag/vol; } });
    const tr=new Set(add.map(r=>r.trade)); if(!l.conc) M.forEach(m=>{ if(!tr.has(m.trade)) return; if(m.mat===CONC_AGG[0]) old.sand+=n(m.qty); if(m.mat===CONC_AGG[1]) old.gravel+=n(m.qty); });
    if(!l.conc) old.vol+=add.reduce((a,r)=>a+r.vol,0);
    rows.push(...add); mats[rl]=M.filter(m=>l.conc?!m.c:!(tr.has(m.trade)&&(concOf(m.mat)||CONC_AGG.includes(m.mat)))); });
  return {rows,mats,way:C&&C.way||"",k:g=>{ const z=kDef(g); return C?{bag:C.bag||z.bag,kg:kg[g]||z.kg,sand:n(C.sand)||z.sand,gravel:n(C.gravel)||z.gravel}:{bag:old.bag||z.bag,kg:kg[g]||z.kg,sand:old.vol&&old.sand?old.sand/old.vol:z.sand,gravel:old.vol&&old.gravel?old.gravel/old.vol:z.gravel}; }}; }
// one look at an older project: "ready" or "site" when only that one was ever bought, moved or reported. A request or report of 3.2.2 is a choice for one job and says nothing about the project
function concFirst(purchases,moves,reports){ const w=new Set(), own=new Set((moves||[]).filter(m=>m.job&&m.job.conc).map(m=>m.id)), pOwn=new Set((purchases||[]).filter(p=>(p.reqIds||[]).some(id=>own.has(id))).map(p=>p.id));
  const see=m=>{ const o=concOf(m.mat); if(o) w.add(o.way); };
  (purchases||[]).forEach(p=>{ if(!pOwn.has(p.id)||p.id==null) see(p); });
  (moves||[]).forEach(m=>{ if(own.has(m.id)||own.has(m.reqId)||(m.pid&&pOwn.has(m.pid))||m.status==="cancelled"||m.appr==="rejected") return; see(m); });
  (reports||[]).forEach(r=>{ if(r.conc||r.status==="rejected") return; (r.materials||[]).forEach(m=>{ if(+m.qty>0) see(m); }); });
  return w.size===1?[...w][0]:""; }
if(typeof module==="object"&&module&&module.exports) Object.assign(module.exports,{concName,concOpen,concOf,concLines,concFill,concAsks,concTwice,concShare,concRowLines,concCopy,concFirst});
