/* ============================================================
   B.A.B.Y BOQ, online edition — every paper carries the engineer's own name (design 6.5). Runs after all app code.
   ============================================================ */
if(typeof WEB_GATE!=="undefined"){
var PAPERS={}; {
  // The name on a paper: his company, else he himself. The name of the app stands only in the small last line
  brandName=function(b){ b=b||brand; return String(b&&b.name||"").trim()||String(profile&&profile.name||"").trim(); };
  brandLines=function(b){ b=b||brand||{}; return [b.tagline,b.address,[b.phone,b.email,b.web].map(x=>String(x||"").trim()).filter(Boolean).join(" · ")].map(x=>String(x||"").trim()).filter(Boolean); };
  // every name and number in a <bdi> of its own: on a page from right to left the full stop of "Baran Co." would stand in front of it, and a phone number would turn round
  letterheadHtml=function(b){ if(!b) brandLate(); b=b||brand||{}; const c=brandColor(b), bdi=(x,ltr)=>"<bdi"+(ltr?" dir='ltr'":"")+">"+h(String(x).trim())+"</bdi>", has=x=>String(x||"").trim(), L=[b.tagline,b.address].filter(has).map(x=>bdi(x)).concat([b.phone,b.email,b.web].filter(has).map(x=>bdi(x,1)).join(" · ")).filter(Boolean);
    return "<div class='lh' style='border-color:"+c+"'>"+(b.logo?"<img src='"+h(mrSafeUrl(b.logo))+"' alt=''>":"")+"<div class='lh-t'><b style='color:"+c+"'>"+bdi(brandName(b))+"</b>"+L.map(l=>"<span>"+l+"</span>").join("")+"</div></div>"; };
  // the request to a supplier as a paper, in the language of the supplier. The program makes a PDF of it
  const letter=(text,lang)=>{ const rtl=isRTL(lang), t=s=>h(trTo(s,lang,true)); return "<!doctype html><html lang='"+lang+"' dir='"+(rtl?"rtl":"ltr")+"'><head><meta charset='utf-8'><title>"+t("Quotation request")+"</title><style>body{font-family:"+(rtl?"'Noto Sans Arabic',":"")+"'Segoe UI',Arial,sans-serif;color:#14202C;margin:0;padding:28px 36px;font-size:13.5px;line-height:1.65}@page{size:A4;margin:16mm}h1{font-size:22px;margin:6px 0 14px}.t{white-space:pre-wrap;overflow-wrap:anywhere}.foot{font-size:10px;color:#5A6878;margin-top:26px}"+LH_CSS+"</style></head><body>"+
      letterheadHtml()+"<h1>"+t("Quotation request")+"</h1><div class='t'>"+h(latinDigits(text))+"</div><p class='foot'>"+t("Made with B.A.B.Y BOQ")+"</p></body></html>"; };
  PAPERS.request=(text,lang,supplier)=>PROG.paper([P.name,"Quotation request",supplier].filter(x=>String(x||"").trim()).map(safeFile).join(" - "),paper(letter(text,lang)));

  // ---------- before the first tender, once for each account: his letterhead, in the window he knows ----------
  // Saved, "Later" or ×: he was asked (asked). ALL: a record that is there already keeps every one of these, so "Later" never empties a letterhead another device has saved meanwhile
  let on=0; const ALL=["name","tagline","address","phone","email","web","color","logo"], open=()=>!!uid&&!(brand&&(brand.asked||hasBrand(brand)));
  PAPERS.first=()=>new Promise(res=>{ const u=uid; if(!open()||!brandKnown()) return res(); editBrand().then(m=>{ if(!m) return res(); const _c=m.close, q=s=>m.box.querySelector(s);
      q("h3").textContent=T("Your papers carry your name."); q(".modal-b .hint").textContent=T("Enter your company name, logo, address and phone. They stand at the top of every paper you give away. You can do it later too."); q("[data-ok]").textContent=T("Save"); q(".modal-f [data-x]").textContent=T("Later");
      // he is asked only this once, so what he typed is not thrown away without a question (__sure: web_prog.js has asked already)
      const X=[...m.box.querySelectorAll("[data-x]")]; X.forEach(x=>{ x.onclick=()=>m.ov.__sure||!winTyped()?m.close():openModal({title:T("Close without saving?"),message:h(T("What you typed in this window is not saved.")),ok:"Close"}).then(y=>{ if(y) m.close(); }); }); m.ov.addEventListener("keydown",e=>{ if(e.key==="Escape"){ e.stopImmediatePropagation(); X[0].click(); } },true);
      m.close=()=>{ _c(); if(on) on=Date.now(); if(uid===u&&!(brand&&brand.asked)){ brand=Object.assign({},brand,{asked:1}); withTO(db.doc("u/"+u+"/s/brand").set(Object.assign({},brand,{updatedAt:Date.now()}),{how:{fill:ALL}}).then(r=>{ if(uid===u&&r&&r.now) brand=r.now; }),4000).catch(()=>{}).then(res); } else res(); }; }); });
  // outside of guard, so that the letterhead can be saved behind the question
  // on: since when a press is at work; a second one meanwhile opens nothing twice (at most 15 seconds, so that nothing can lock the button for good). The project may be read again meanwhile: it is the same one by its number
  { const _t=ACT.tender; ACT.tender=function(){ const x=arguments, p=P&&P.id; if(on&&Date.now()-on<15000) return stillBusy(); if(!open()||!canExport||!downloadsCap||sharedMode||adminViewing) return _t.apply(this,x);
    on=Date.now(); (async()=>{
      if(!noLine()) await withTO(loadBrand(),4000).catch(()=>{});   // another device may have the letterhead already: then nothing is asked
      await PAPERS.first(); while(busy) await new Promise(r=>setTimeout(r,50)); if(P&&P.id===p&&view==="project") guard(()=>_t.apply(this,x)); })().catch(e=>errToast(e)).finally(()=>{ on=0; }); }; }
} }
