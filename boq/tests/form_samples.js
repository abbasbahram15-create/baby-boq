// One full record of every kind that form_core.js knows, as the app itself writes it: all its fields at once, copied from the places that write them.
// form_core.test.js: such a record comes through unchanged and has no unknown field. tests_mr/x4_attack.js damages every single one of these fields.
// A new field of a record belongs in here as well as in form_core.js.
const T0=Date.parse('2026-12-01T09:00:00Z'), D='2026-12-01', SITE={by:'hemn.site',uid:'u_eng',createdAt:T0}, OFF={by:'dara.eng',createdAt:T0}, PH=[{id:'a1',url:'/_blob/a1'},{id:'a2',url:'/_blob/a2'}], IQ={amount:250000,cur:'IQD',fx:1450};
const SAID={progress:[{trade:'Tiles',pct:40,prev:10}],materials:[{mat:'Cement',unit:'bag',qty:4,rec:3},{mat:'Rope',unit:'m',qty:5,extra:true}],labour:[{trade:'Tiles',workers:2,days:1}],deliveries:[{mat:'Cement',unit:'bag',qty:10,supplier:'Erbil Cement'}],conc:[{t:'Concrete',g:'C30/37',way:'site'},{t:'Concrete',g:'C25/30',way:''}],note:'Good day'};
const VO={rev:1,title:'Guard house',kind:'add',amount:5000000,cur:'IQD'}, pot={IQD:1000,USD:2};
const FULL={
  'w.r':{kind:'daily',date:D,loc:'pg',locName:'Ground floor',...SAID,photos:PH,status:'ok',...SITE,role:'engineer',again:'r0',rev:2,corrAt:T0+5,hist:[{at:T0,by:'hemn.site',date:D,loc:'pg',locName:'Ground floor',...SAID}],late:1,clk:0,wdAt:T0+9,wdBy:'hemn.site',revNote:'Wrong floor',reviewedBy:'dara.eng',reviewedAt:T0+8},
  'w.s':{type:'req',src:'receipt',pid:'p1',k:'Cement|bag',mat:'Cement',unit:'bag',qty:5,date:D,...SITE,role:'engineer',supplier:'Erbil Cement',note:'n',loc:'pg',locName:'Ground floor',needBy:'2026-12-05',status:'open',readyAt:T0,readyBy:'rebin.store',to:'@hemn.site',reqId:'r1',grp:'g1',job:{loc:'pg',trade:'Concrete',taskId:'t1',conc:[{g:'C30/37',way:'site',vol:3,q:21}]},appr:'approved',v:30,apprBy:'dara.eng',apprAt:T0,qty0:6,rejNote:'too much',inId:'i1',counted:40,cRecv:100,cOut:60,cUsed:55,cLate:{in:5,out:4,used:3,del:2},blind:1,late:1,cancelledBy:'hemn.site',cancelledAt:T0},
  'w.b':{memberId:'m1',username:'hemn.site',role:'engineer',at:T0},
  'w.att':{date:D,by:'hemn.site',at:T0,m_w1:'p',m_w2:''},
  'w.m':{name:'Helper',username:'helper1',job:'assistant',jobTitle:'Helper',perms:['siteReport'],parent:'o7mhe5jd7jf5e7v9d',role:'engineer',createdAt:T0,by:'hemn.site',codeHash:'ab',pv:30,phone:'+964 750 123 4567'},
  'w.ma':{text:'Order the doors',who:'m:o7mhe5jd7jf5e7v9d',whoName:'Hemn',username:'hemn.site',due:'2026-12-20',meet:'MTG-01 Weekly',status:'todo',by:'dara.eng',createdAt:T0,doneAt:null},
  'w.in':{pid:'p1',k:'Cement|bag',mat:'Cement',unit:'bag',qty:50,sup:'Erbil Cement',date:D,by:'shwan.buy',reqIds:['r1'],recvQty:20,createdAt:T0,recvAt:T0,recvBy:'rebin.store',lastRecvAt:T0},
  'w.iv':{name:'Erbil Steel.pdf',url:'/_blob/x1',assetId:'x1',pages:1,size:10,by:'rebin.store',at:T0,inId:null,pid:null,sup:'Erbil Steel',mat:'Steel',k:'Steel|kg',date:D},
  'w.qc':{date:D,loc:'pg',locName:'Ground floor',trade:'Tiles',items:[{t:'Level is right',r:'f',note:'5 mm'},{t:'Joints',r:'p',note:''}],note:'n',fixBy:'2026-12-04',assignee:'Ali',result:'rework',photos:PH,...SITE},
  'w.df':{qcId:'q1',loc:'pg',locName:'Ground floor',trade:'Tiles',text:'Hollow tile',status:'closed',fixBy:'2026-12-04',assignee:'Ali',...SITE,fixedBy:'hemn.site',fixedAt:T0,closedBy:'sara.qc',closedAt:T0,reopened:1},
  'w.sf':{type:'incident',kind:'Fall',sev:'low',people:'Ali',text:'Slipped',action:'First aid',status:'closed',date:D,loc:'p',locName:'Whole site',items:[{t:'Helmets',r:'p',note:''}],note:'n',photos:PH,...SITE,closedBy:'omar.hse',closedAt:T0},
  'w.bq':{mat:'Cement',unit:'bag',qty:5,note:'n',loc:'pg',locName:'Ground floor',status:'pending',doneBy:'dara.eng',doneAt:T0,...SITE},
  'w.rfi':{subject:'Door height',question:'2.1 or 2.4?',ref:'A-101',loc:'pg',locName:'Ground floor',trade:'Doors',due:'2026-12-04',to:'client',status:'answered',prevId:'q0',rev:2,no:3,photos:PH,...SITE,answer:'2.1',answeredBy:'Dara',answeredAt:T0,clientLate:{answer:'2.4',by:'Client',at:T0+5,seen:T0+9}},
  'w.sub':{title:'Floor tile 60x60',maker:'Kale',spec:'A-300',note:'n',trade:'Tiles',due:'2026-12-04',to:'client',status:'approved',prevId:'s0',rev:2,no:3,photos:PH,...SITE,response:'Good',respondedBy:'Dara',respondedAt:T0,clientLate:{decision:'rejected',answer:'Too dark',by:'Client',at:T0+5}},
  'sh.a':{type:'vo',ref:'v1',no:1,rev:1,decision:'approved',note:'Good',answer:'Yes',name:'Client',username:'client1',uid:'u_client',at:T0,amount:5000000,cur:'IQD',kind:'add',title:'Guard house',curs:['IQD','USD']},
  certs:{no:2,status:'issued',date:D,pct:{Tiles:40},createdAt:T0,retentionPct:5,advancePct:10,recoveryPct:10,taxPct:0,mos:0,mosCur:'IQD',penalties:0,penCur:'IQD',advNote:true,issuedAt:T0,cur:'IQD',netP:pot,payP:pot,netToDate:1000,toDate:1200,due:900,payable:900,ct:'c1',by:'dara.eng',byName:'Dara',fxAt:1450,sum:{work:pot},ov:0.1234,pp:{Tiles:10},vos:[{id:'v1',rev:1,no:1,title:'Guard house',kind:'add',amount:5000000,cur:'IQD',pc:50,pp:0,pvP:pot,out:true}],paidAt:T0,paidNote:'cheque',paidBy:'receipt'},
  members:{name:'Shilan',username:'shilan.acc',job:'accountant',jobTitle:'',perms:['prices','cash'],phone:'',pv:30,parent:null,role:'accountant',createdAt:T0,by:'dara.eng',codeHash:'ab'},
  meet:{title:'Weekly',date:D,time:'10:00',place:'Site',att:['Dara','Hemn'],agenda:'a',notes:'n',dec:['Tiling starts on Sunday'],next:'2026-12-08',actions:[{id:'a1',text:'Order the doors',who:'m:x',whoName:'Hemn',due:'2026-12-20',kind:'site',ref:'t1'},{id:'a2',text:'Call',who:'_other',whoName:'Ali',due:'',kind:'other',status:'done'}],no:1,...OFF},
  receipts:{kind:'certificate',certId:'c1',cat:'Advance paid back',workerId:'w1',...IQ,tol:500,date:D,from:'Client',note:'cheque 5',imported:'imp1',...OFF},
  versions:{name:'Tender v1',createdAt:T0,by:'dara.eng',currency:'IQD',curs:['IQD','USD'],direct:100,tender:120,directP:{IQD:100,USD:0},tenderP:{IQD:120,USD:0},markups:{contPct:5,ohPct:5,profitPct:10},lines:[{trade:'Tiles',surface:'floor',desc:'Tile 60x60',unit:'m²',q:12,amt:100,amtP:{IQD:100,USD:0},mat:70,lab:30}]},
  imports:{batch:'imp1',kind:'cash',rows:12,plan:12,src:'Cash book.xlsx',by:'dara.eng',at:T0},
  expenses:{cat:'Fuel',desc:'Diesel',...IQ,date:D,paidTo:'Station',imported:'imp1',...OFF},
  workers:{name:'Ali',trade:'Tiles',phone:'0750',wage:25000,cur:'IQD',otRate:0,active:false,imported:'imp1',createdAt:T0,closedAt:T0,closedBy:'shilan.acc',closedAdv:5000,closedWeeks:{'2026-11-28':3},leftAt:D},
  advances:{workerId:'w1',...IQ,date:D,note:'n',...OFF},
  wagePays:{workerId:'w1',from:'2026-11-28',to:'2026-12-04',days:5.5,ot:2,otRate:4687.5,gross:150000,deduct:10000,net:140000,cur:'IQD',fx:1450,date:D,note:'n',extra:true,imported:'imp1',...OFF},
  invoices:{name:'Erbil Steel.pdf',url:'/_blob/x1',assetId:'x1',pages:1,size:10,from:'store',by:'rebin.store',at:T0,pid:'p1',inId:null,sup:'Erbil Steel',mat:'Steel',k:'Steel|kg',date:D,due:'2026-12-20',...IQ,second:true,checked:true,checkedBy:'shilan.acc',checkedAt:T0,collectedBy:'dara.eng',collectedAt:T0,editedBy:'shilan.acc',editedAt:T0},
  purchases:{k:'Cement|bag',mat:'Cement',unit:'bag',qty:50,price:7000,total:350000,cur:'IQD',fx:1450,supplier:'Erbil Cement',date:D,note:'n',...OFF,v:30,pay:'later',due:'2026-12-20',reqIds:['r1'],inv:'i1',invTodo:false,fixedBy:'shilan.acc',fixedAt:T0},
  supPays:{sup:'Erbil Cement',supKey:'erbilcement',...IQ,tol:500,forCur:'IQD',date:D,method:'cash',ref:'5',note:'n',target:null,...OFF},
  subs:{name:'Tile team',trade:'Tiles',phone:'0750',amount:5000000,cur:'IQD',retPct:5,auto:true,pct:40,scope:'All floors',createdAt:T0},
  subPays:{subId:'s1',...IQ,tol:500,date:D,note:'cash',loc:'pg',...OFF},
  variations:{title:'Guard house',kind:'add',amount:5000000,cur:'IQD',ref:'Letter 5',date:D,status:'pending',no:1,rev:2,ok:{...VO,by:'Client',at:T0,client:1},hist:[{...VO,status:'approved',by:'Client',at:T0,note:'Good',client:1,curs:['IQD','USD']}],clientBy:null,clientAt:null,createdAt:T0},
  equip:{name:'JCB',owned:false,rate:40000,cur:'IQD',per:'hour',olds:[{to:D,rate:35000,cur:'IQD',per:'hour'}],createdAt:T0},
  equipLog:{equipId:'e1',date:D,qty:6,rate:40000,cur:'IQD',per:'hour',fuelL:50,fuelPrice:900,fuelCur:'IQD',fx:1450,loc:'pg',trade:'Concrete',note:'n',...OFF},
  quotes:{k:'Cement|bag',mat:'Cement',unit:'bag',supplier:'Erbil Cement',price:7000,cur:'IQD',date:D,note:'n',...OFF},
  pchecks:{k:'Cement|bag',mat:'Cement',unit:'bag',qty:50,reqIds:['r1'],quotes:[{sup:'Erbil Cement',price:7000,cur:'IQD'}],photo:PH[0],note:'n',status:'ok',by:'shwan.buy',at:T0,ans:'Fair',ansBy:'dara.eng',ansAt:T0},
  otasks:{title:'Enter the receipts',assignee:'m:x',by:'owner',due:'2026-12-04',note:'n',status:'done',meet:true,createdAt:T0,doneAt:T0},
  tasks:{name:'Tiling',loc:'p',trade:'Tiles',start:D,end:'2026-12-08',assignee:'hemn.site',pct:40,createdAt:T0},
  diary:{date:D,weather:'Sunny',workers:12,work:'Tiles',issues:'',photos:PH,...OFF},
  docs:{name:'A-101.pdf',folder:'Drawings',site:true,note:'n',group:'d1',ver:2,url:'/_blob/x1',assetId:'x1',mime:'application/pdf',size:10,by:'dara.eng',at:T0},
  guar:{kind:'advance',ref:'LG-1',bank:'Bank',benef:'Client',amount:5000000,cur:'IQD',issue:D,exp:'2027-12-01',note:'n',commPct:2,fee:50000,margin:10,status:'active',hist:[{from:D,to:'2027-12-01',at:T0,by:'dara.eng'}],closedOn:D,...OFF}
};
const FULLPATH=n=>n.startsWith('w.')?'w/k/x/'+n.slice(2)+'/id':n==='sh.a'?'sh/k/x/a/id':'t/k/x/meta/'+n+'/id';
module.exports={FULL,FULLPATH};
