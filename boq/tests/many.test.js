// 3.2.3: the storage holds 25,000 records for all users of the app together. One slip (120 repeats instead of 12, a whole price list instead of a bill) must not fill it
const test=require('node:test'), a=require('node:assert/strict'); const {repeatsAdd,MANY_ROWS,MANY_NEW}=require('../rules_core.js');
const rep=x=>Math.max(1,parseInt(x.repeat,10)||1);
// one floor with 2 lines of its own, one room outside the apartments (1 line), an apartment with one line of its own and a room with 3 lines
const P=(f,u)=>[[{id:'F',repeat:f}],[{id:'A',floorId:'F',repeat:u}],[{id:'s',floorId:'F',unitId:null},{id:'r',floorId:'F',unitId:'A'}],
  [{floorId:'F'},{floorId:'F'},{roomId:'s'},{unitId:'A',floorId:'F'},{roomId:'r'},{roomId:'r'},{roomId:'r'}],rep];
test('what "Expand repeats" adds: first the apartments, then the floors with everything on them',()=>{
  a.deepEqual(repeatsAdd(...P(1,1)),{floors:0,units:0,records:0});
  a.deepEqual(repeatsAdd(...P(1,3)),{floors:0,units:2,records:2*(1+1+1+3)});                    // an apartment = itself, its line, its room, three lines of the room
  a.deepEqual(repeatsAdd(...P(4,1)),{floors:3,units:3,records:3*(1+2+1+1+6)});                  // a floor = itself, 2 lines, the stair with 1 line, the apartment
  a.deepEqual(repeatsAdd(...P(4,3)),{floors:3,units:2+3*3,records:2*6+3*(1+2+1+1+3*6)}); });
test('the same number as when one counts what really stands there afterwards',()=>{ let seed=7; const rnd=n=>(seed=(seed*1103515245+12345)%2147483648)%n;
  for(let t=0;t<200;t++){ const F=[], U=[], R=[], I=[]; let id=0; for(let f=0;f<1+rnd(3);f++){ const fl={id:'f'+id++,repeat:1+rnd(3)}; F.push(fl); for(let i=rnd(3);i>0;i--) I.push({floorId:fl.id}); for(let r=rnd(2);r>0;r--){ const x={id:'r'+id++,floorId:fl.id}; R.push(x); for(let i=rnd(3);i>0;i--) I.push({roomId:x.id}); }
      for(let u=rnd(3);u>0;u--){ const un={id:'u'+id++,floorId:fl.id,repeat:1+rnd(3)}; U.push(un); for(let i=rnd(2);i>0;i--) I.push({unitId:un.id}); for(let r=rnd(3);r>0;r--){ const x={id:'r'+id++,floorId:fl.id,unitId:un.id}; R.push(x); for(let i=rnd(3);i>0;i--) I.push({roomId:x.id,unitId:null}); } } }
    I.push({floorId:null,unitId:null,roomId:null});   // for the whole building: never copied
    // by hand: every apartment counts repeat(floor) x repeat(apartment) times, everything else on a floor repeat(floor) times
    let want=0, nf=0, nu=0; F.forEach(f=>{ nf+=f.repeat-1; const own=1+I.filter(i=>i.floorId===f.id).length+R.filter(r=>r.floorId===f.id&&!r.unitId).reduce((s,r)=>s+1+I.filter(i=>i.roomId===r.id).length,0); want+=(f.repeat-1)*own;
      U.filter(u=>u.floorId===f.id).forEach(u=>{ const one=1+I.filter(i=>i.unitId===u.id).length+R.filter(r=>r.unitId===u.id).reduce((s,r)=>s+1+I.filter(i=>i.roomId===r.id).length,0); want+=(f.repeat*u.repeat-1)*one; nu+=f.repeat*u.repeat-1; }); });
    a.deepEqual(repeatsAdd(F,U,R,I,rep),{floors:nf,units:nu,records:want}); } });
test('the limits leave room for real work and not for a slip',()=>{ a.equal(MANY_ROWS,5000); a.equal(MANY_NEW,10000);
  a.ok(repeatsAdd([{id:'F',repeat:1}],[{id:'A',floorId:'F',repeat:50}],[...Array(9)].map((_,i)=>({id:'r'+i,floorId:'F',unitId:'A'})),[...Array(178)].map((_,i)=>({roomId:'r'+i%9})),rep).records<MANY_NEW);     // 50 villas
  a.ok(repeatsAdd([{id:'F',repeat:120}],[{id:'A',floorId:'F',repeat:1}],[...Array(9)].map((_,i)=>({id:'r'+i,floorId:'F',unitId:'A'})),[...Array(178)].map((_,i)=>({roomId:'r'+i%9})),rep).records>MANY_NEW); }); // 120 floors instead of 12
