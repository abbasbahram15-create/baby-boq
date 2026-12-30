// 3.2.3: what a form accepts, and the sentence it shows when it does not
const test=require('node:test'), a=require('node:assert/strict'); const {okAmount,okPct,okPlus,okDay}=require('../rules_core.js');
const now=Date.parse('2026-12-23T22:30:00Z');   // half past one at night in Erbil: already the 24th
test('an amount is above 0',()=>{ for(const v of ['1','0.5',12,'1e3']) a.equal(okAmount(v),''); for(const v of ['','0','-5',null,undefined,'abc','Infinity',0]) a.equal(okAmount(v),'Type an amount above 0.'); a.equal(okAmount('',true),''); a.notEqual(okAmount('-5',true),''); });
test('a percent stays between 0 and 100, empty is allowed',()=>{ for(const v of ['','0','5','100',null]) a.equal(okPct(v),''); for(const v of ['-1','101','500']) a.equal(okPct(v),'Type a percent from 0 to 100.'); });
test('a day is written, in this century and not more than a year ahead',()=>{ a.equal(okDay('2026-12-24',false,now),''); a.equal(okDay('2027-12-20',false,now),''); a.equal(okDay('',false,now),'Choose a date.'); a.equal(okDay('24.12.2026',false,now),'Choose a date.');
  for(const v of ['2062-12-05','0026-12-05','20266-12-05','1999-12-31']) a.deepEqual(okDay(v,false,now),{text:'Check the date: {0}.',v},v); });
test('attendance and accidents: the day must have come, and the day is the one in Iraq',()=>{ a.equal(okDay('2026-12-24',true,now),''); a.deepEqual(okDay('2026-12-25',true,now),{text:'This day has not come yet: {0}.',v:'2026-12-25'}); a.equal(okDay('2026-12-25',false,now),''); });
test('a number that is not below 0, empty is allowed',()=>{ for(const v of ['','0','5',null]) a.equal(okPlus(v),''); for(const v of ['-1','abc','Infinity']) a.equal(okPlus(v),'This number cannot be below 0.'); });
