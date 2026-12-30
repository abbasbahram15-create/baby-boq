// v3.2.3 — cash book, workers and wages from a sheet: dates, totals, rates, more than one money column
const test=require('node:test'), assert=require('node:assert'); const R=require('../rules_core.js');
const same=(a,b,m)=>assert.deepStrictEqual(JSON.parse(JSON.stringify(a)),b,m);
const mc=(kind,T,B,fx)=>{ const m=R.sheetCols(kind,T,B), x=R.moneyCols(kind,T,B,m,fx||1450); return {m,pairs:x.pairs.map(p=>[p.k,p.col,p.cur]),unused:x.unused.map(u=>[u.col,u.cur||'',u.sum])}; };
test('dates: the month stands first only when the column proves it',()=>{
  assert.equal(R.dateOrder(['11/25/2026','11/05/2026']).md,1); assert.equal(R.dateOrder(['25/11/2026','05/11/2026']).md,undefined); assert.equal(R.dateOrder(['25/11/2026','11/25/2026']).md,0); assert.equal(R.dateOrder(['05/11/2026','2026-11-25',46000,'']).md,undefined);
  assert.equal(R.sheetDate('11/05/2026',1),'2026-11-05'); assert.equal(R.sheetDate('11/05/2026'),'2026-05-11'); assert.equal(R.sheetDate('11/25/2026',0),''); assert.equal(R.sheetDate('25/11/2026',0),'2026-11-25'); assert.equal(R.sheetDate('2026-11-05',1),'2026-11-05'); });
test('a total row is made of total words, a month, a year',()=>{
  ['Total','TOTAL:','Grand total','Sub-total','Total November 2026','المجموع','المجموع الكلي','الإجمالي','مجموع شهر تشرين الثاني','کۆی گشتی','سەرجەم','کۆی مانگی 11','Toplam','Genel toplam'].forEach(t=>assert(R.onlyTotal(t),t));
  ['Total station rental','TotalEnergies diesel','November rent','2026','','المجموعة الهندسية','کۆنکریت','Summary of works','Total paid to Karwan'].forEach(t=>assert(!R.onlyTotal(t),t)); });
test('the exchange rate against the one of the project',()=>{ same(R.sheetRate('1450',1450),{v:1450}); same(R.sheetRate('145,000',1450),{v:1450,by100:1}); same(R.sheetRate('',1450),{v:0}); same(R.sheetRate(1310,1450),{v:1310});
  assert.equal(R.sheetRate('1.450',1450),null); assert.equal(R.sheetRate(14500,1450),null); assert.equal(R.sheetRate(-1450,1450),null); same(R.sheetRate('1.09',0),{v:1.09}); });
test('two currencies side by side',()=>{
  same(mc('cash',['Date','Description','Received IQD','Received USD','Paid IQD','Paid USD'],[['1/11/2026','a','','',500000,100],['2/11/2026','b',1000000,5000,'','']]).pairs,[['in',3,'USD'],['out',5,'USD']]);
  same(mc('cash',['Date','Details','IQD','USD'],[['1/11/2026','a',500000,''],['2/11/2026','b','',100]]).pairs,[['amount',3,'USD']]);
  same(mc('cash',['التاريخ','البيان','المدفوع دينار','المدفوع دولار'],[['1/11/2026','a',500000,''],['2/11/2026','b','',100]]).pairs,[['out',3,'USD']]); });
test('one amount in two currencies is one amount',()=>{ const x=mc('cash',['Date','Description','Amount USD','Amount IQD'],[['1/11/2026','a',100,145000],['2/11/2026','b',200,290000]]); same(x.pairs,[]); assert.equal(x.unused.length,1); });
test('a money column without a place is named with its sum',()=>{ same(mc('cash',['Date','Description','Payments cash','Payments bank'],[['1/11/2026','a',500000,''],['2/11/2026','b','',300000]]).unused,[[3,'',300000]]); });
test('money under a title that says no more than a currency or a bank is named too',()=>{ same(mc('cash',['Date','Description','Out','Bank out','Remaining'],[['1/11/2026','a',500000,'',100],['2/11/2026','b','',90000,50]]).unused,[[3,'',90000]]); same(mc('cash',['Date','Description','Paid IQD','Equivalent USD'],[['1/11/2026','a',145000,100]]).unused,[[3,'USD',100]]); });
test('ordinary sheets stay quiet',()=>{
  [['cash',['Date','Description','In','Out','Balance'],[['1/11/2026','a',500000,'',500000],['2/11/2026','b','',300000,200000]]],
   ['cash',['Date','Description','Amount','Currency','Exchange rate'],[['1/11/2026','a',500000,'IQD',''],['2/11/2026','b',100,'USD',1450]]],
   ['cash',['Date','Item','Qty','Unit price','Total'],[['1/11/2026','Cement',10,8000,80000]]],
   ['cash',['التاريخ','البيان','وارد','صادر','الرصيد'],[['1/11/2026','a',500000,'',500000]]],
   ['cash',['Date','Description','Out','Bank','Cash account'],[['1/11/2026','a',500000,'Rafidain','Karwan']]],
   ['workers',['Name','Trade','Daily wage','Phone'],[['Ali','Mason',50000,'0750 123 4567']]],
   ['wages',['Worker','Date','Days','Wage','Amount'],[['Ali','1/11/2026',6,50000,300000]]]].forEach(([k,T,B])=>{ const x=mc(k,T,B); same([x.pairs,x.unused],[[],[]],T.join()); }); });
