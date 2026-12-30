const go=require('./lib').go;
const program=q=>Object.assign({hello(){ return {bridge:1,kind:'windows',program:100,programName:'1.0.0',system:'test',device:'PC',page:{n:1,name:'1.0.0',own:true}}; },started:()=>({}),look:()=>({state:'same'}),again:()=>({state:'same'}),restart:()=>({}),copy:()=>({file:'x'}),copies:()=>({list:[]})},q);
go(async W=>{ const {door,wait}=W; let i=0;
  const LEN="#main [data-chg=roomDim][data-id=R0][data-field=lengthM]", WID="#main [data-chg=roomDim][data-id=R0][data-field=widthM]", MK="#main [data-chg=markup][data-k=ohPct]";
  const type=async(d,s,v)=>{ await d.p.click(s); await d.p.evaluate(()=>document.activeElement.select()); await d.p.keyboard.type(String(v)); };
  const mods=d=>d.p.evaluate(()=>[...document.querySelectorAll('.modal-ov')].map(x=>x.innerText.replace(/\s+/g,' ')).concat([...document.querySelectorAll('.toast')].map(x=>'T:'+x.innerText)));
  const say=(...x)=>console.log(...x.map(y=>typeof y==='string'?y:JSON.stringify(y)));
  const part=async(n,f)=>{ if(process.env.ONLY&&!new RegExp(process.env.ONLY).test(n)) return; say('--- '+n); const a=await W.person('P'+(++i)); await W.load(a,'P1',W.big(4,8)); const d=await W.device(a,{prog:program()}); try{ await d.home(); await d.project('P1'); await d.ev("void ACT.select({type:'room',id:'R0'})"); await d.p.waitForSelector(LEN); await wait(600); await f(a,d); }catch(e){ say('STOPPED',String(e.stack).slice(0,700)); } door.slow=0; door.down=false; await d.close(); };
  const again=async(d)=>{ await d.open(); await d.home(); await d.project('P1'); };
  const room=async a=>{ const r=await W.rec(a,'p/P1/rooms/R0'); return r&&[r.lengthM,r.widthM,r.floorAreaM2]; };

  const eur=async a=>{ const P=await W.rec(a,'p/P1'); await W.put(a,'p/P1',Object.assign(P,{currency:'IQD',curs:['IQD','EUR'],fx:1520})); };
  const L=async a=>(await W.recs(a,'p/P1/lineItems/')).map(x=>Object.assign({id:x.path.split('/').pop()},x.data));
  await part('B1 small price, bill, papers',async(a,d)=>{ await eur(a); await W.put(a,'p/P1/lineItems/L1',Object.assign(await W.rec(a,'p/P1/lineItems/L1'),{unitCost:0.345,cur:'USD',labourRate:0,qtyMode:'manual',quantity:1000})); await again(d); await d.ev("void ACT.tab({tab:'boq'})"); await wait(800);
    say(await d.ev("(()=>{ const li=items.find(x=>x.id==='L1'); return [li.item,li.quantity,li.unitCost,liTotal(li)]; })()")); const t=await d.text('#main'); say(t.split('\n').filter(x=>/€/.test(x)).slice(0,30)); 
    say(await d.ev("JSON.stringify(Object.keys(ACT).filter(k=>/tender|export|excel|xls|print|rfq/i.test(k)))"));
    // by per cent
    await d.ev("lib['f_porc60']={mat:{USD:0.345,EUR:0.115,IQD:12345},lab:{IQD:3333}}; void 0");
    const before=await L(a); for(const pc of ['5','-5','0.3']){ await d.ev("void guard(()=>adjustRates())"); await wait(300); await type(d,".modal-ov [data-f='0']",pc); await d.p.click('.modal-ov [data-ok]'); await wait(700); await d.until('!busy'); await d.sent(); say(pc,await mods(d),(await L(a)).map(x=>[x.id,x.unitCost,x.labourRate,x.cur]).slice(0,4)); }
    const P=await W.rec(a,'p/P1'); say('stored total',P.directTotal,P.grandTotal,P.grandPair,await d.ev('[items.reduce((s,li)=>s+liTotal(li),0),tenderOf(items.reduce((s,li)=>s+liTotal(li),0)).total]')); });
  await part('B2 emptied boxes in the Arabic digits',async(a,d)=>{ await d.ev("setNums&&setNums('ar')").catch(e=>say(String(e))); await wait(500);
    await type(d,LEN,'٤٫٢'); await d.p.keyboard.press('Tab'); await wait(900); say(await room(a),await d.ev("document.querySelector(\""+LEN+"\").value")); await d.p.click(LEN); await d.p.keyboard.press('Control+A'); await d.p.keyboard.press('Delete'); await d.p.keyboard.press('Tab'); await wait(900); say('emptied',await room(a),await mods(d));
    await type(d,LEN,'٠'); await d.p.keyboard.press('Tab'); await wait(900); say('typed 0',await room(a),await mods(d));
    await type(d,LEN,'٤٢٠'); await d.p.keyboard.press('Tab'); await wait(500); say('420',await mods(d)); await d.p.click('.modal-ov:last-child .modal-f button'); await wait(900); say(await room(a));
    await type(d,LEN,'٣٫٥'); await d.p.keyboard.press('Tab'); await d.p.keyboard.press('Shift+Tab'); await d.p.keyboard.press('Control+A'); await d.p.keyboard.press('Delete'); await d.p.keyboard.press('Tab'); await wait(1200); say('quick: 3.5 then emptied',await room(a),await mods(d));
    await d.ev("void ACT.tab({tab:'boq'})"); await wait(600); await d.p.click(MK); await d.p.keyboard.press('Control+A'); await d.p.keyboard.press('Delete'); await d.p.keyboard.press('Tab'); await wait(900); say('markup emptied',(await W.rec(a,'p/P1')).ohPct,await mods(d)); await type(d,MK,'0'); await d.p.keyboard.press('Tab'); await wait(900); const P=await W.rec(a,'p/P1'); say('markup 0',P.ohPct,P.directTotal,P.grandTotal,P.profitPct); });
});
