// A size typed in centimetres or millimetres: which readings are possible, and which numbers change with them (web_size.js)
const {test}=require('node:test'), A=require('node:assert'), {szRead}=require('./web_src.js').web('web_size.js');
const r=(...L)=>{ const x=szRead(L.map(([k,v,o])=>Object.assign({k,v,typed:true},o))); return x&&[x.said,x.ways.map(w=>w.u+' '+w.v.join(' '))]; };
test('nothing is asked about a size that can be metres',()=>{ for(const L of [[['side',4.2],['side',3.6],['room',2.8]],[['side',99.9]],[['room',30]],[['op',0.9],['op',2.1],['sill',0]],[['op',29.9]],[['side',0]],[['side',420,{typed:false}]],[['side',420,{no:true}]]]) A.equal(r(...L),null,JSON.stringify(L)); });
test('centimetres and millimetres',()=>{
  A.deepEqual(r(['side',420],['side',360],['room',2.8]),[[420,360],['cm 4.2 3.6','mm 0.42 0.36']]);
  A.deepEqual(r(['side',4200],['side',3600]),[[4200,3600],['cm 42 36','mm 4.2 3.6']]);
  A.deepEqual(r(['room',280]),[[280],['cm 2.8']]); A.deepEqual(r(['room',2800]),[[2800],['mm 2.8']]);
  A.deepEqual(r(['op',90],['op',210],['sill',0]),[[90,210],['cm 0.9 2.1']]); A.deepEqual(r(['op',900],['op',2100]),[[900,2100],['mm 0.9 2.1']]);
  A.deepEqual(r(['op',1.2],['op',1.2],['sill',90]),[[90],['cm 0.9','mm 0.09']]); });
test('the upturn of a waterproofing is low: 15 or 20 there is centimetres',()=>{ A.equal(r(['low',0.15]),null); A.equal(r(['low',2]),null); A.deepEqual(r(['low',20]),[[20],['cm 0.2']]); A.deepEqual(r(['low',150]),[[150],['cm 1.5','mm 0.15']]); });
test('one unit for the whole window: what is 30 or more goes with it, and it is said',()=>{ A.deepEqual(r(['side',420],['side',90],['room',2.8]),[[420,90],['cm 4.2 0.9','mm 0.42 0.09']]); A.deepEqual(r(['side',420],['side',360],['room',280]),[[420,360,280],['cm 4.2 3.6 2.8']]); });
test('no reading fits',()=>{ A.deepEqual(r(['side',99999999]),[[99999999],[]]); A.deepEqual(r(['side',100],['room',90000]),[[100,90000],[]]); A.deepEqual(r(['side',62000]),[[62000],[]]); });
test('no crumbs behind the point',()=>{ A.deepEqual(r(['side',413.7]),[[413.7],['cm 4.137','mm 0.4137']]); A.deepEqual(r(['side',579]),[[579],['cm 5.79','mm 0.579']]); });
