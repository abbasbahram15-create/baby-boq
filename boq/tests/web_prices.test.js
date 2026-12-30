// What has no price yet (web_prices.js): which lines, and how they are put together
const {test}=require('node:test'), A=require('node:assert'), {bare,noPrice}=require('./web_src.js').web('web_prices.js');
const li=(id,o)=>Object.assign({id,itemId:'w_plaster',item:'Cement plaster',unit:'m2',roomId:'r1',quantity:10,unitCost:0,labourRate:0},o);
test('no price: both rates are 0 or no number. One of the two is enough',()=>{
  for(const o of [{},{unitCost:'',labourRate:null},{unitCost:undefined,labourRate:'x'},{unitCost:'0',labourRate:NaN}]) A.equal(bare(li('a',o)),true,JSON.stringify(o));
  for(const o of [{unitCost:5},{labourRate:3},{unitCost:'4500'},{unitCost:-200}]) A.equal(bare(li('a',o)),false,JSON.stringify(o)); });
test('one item in 40 rooms is one row: the order of the bill, the sum and the number of rooms',()=>{
  const L=[li('t0',{itemId:'f_tile',item:'Tile',roomId:'r9'})]; for(let i=0;i<40;i++) L.push(li('p'+i,{roomId:'r'+i,quantity:2.5})); L.push(li('t1',{itemId:'f_tile',item:'Tile',roomId:'r9'}),li('x',{itemId:'c_paint',unitCost:7}));
  const G=noPrice(L); A.deepEqual(G.map(g=>[g.itemId,g.ids.length,g.q,g.rooms]),[['f_tile',2,20,1],['w_plaster',40,100,40]]); A.equal(G[1].ids[39],'p39'); A.equal(noPrice(L,{q:x=>x.quantity*3})[1].q,300); });
test('own items: by name and unit, never together with another',()=>{ const o=(id,item,unit)=>li(id,{itemId:'custom',item,unit,roomId:null});
  A.deepEqual(noPrice([o('a','Gate','No.'),o('b','gate ','No.'),o('c','Gate','m2'),o('d','Fence','No.')]).map(g=>[g.name,g.unit,g.ids.join(),g.rooms]),[['Gate','No.','a,b',0],['Gate','m2','c',0],['Fence','No.','d',0]]);
  A.equal(noPrice([li('a'),li('b',{unit:'mL'})]).length,2,'a price for each m2 is no price for each metre'); });
test('a row that holds different works names them; one row all the same',()=>{ const w=x=>x.w, L=[li('a',{w:'50 mm thick, mix 1:4'}),li('b',{w:'100 mm thick, mix 1:4'}),li('c',{w:'50 mm thick, mix 1:4'})];
  const G=noPrice(L,{what:w}); A.equal(G.length,1); A.deepEqual(G[0].works,[['50 mm thick'],['100 mm thick']]); A.deepEqual(noPrice(L.slice(0,1),{what:w})[0].works,[]); A.deepEqual(noPrice([]),[]); });
