// 3.2.3, list F3: a side of a room is open only when a room of the same level lies on its other side
const test=require('node:test'), assert=require('node:assert'), C=require('../walls_core.js'), I=require('../ifc_core.js');
const near=(a,b,m,e)=>assert.ok(Math.abs(a-b)<=(e||0.005),m+': expected '+b+', got '+a);
const W=(id,a,b,t,o)=>Object.assign({id,a,b,t:t===undefined?.2:t},o||{}), box=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]], S=(id,a,b,o)=>W(id,a,b,0,Object.assign({c:1,sep:1},o||{}));
// rooms by their points: perimeter that is counted, open metres
const measure=(ws,pts)=>{ const F=C.wcFaces(ws), at=pts.map(p=>C.wcRoomAt(ws,p,F)), used=new Set(at); return at.map(f=>({f,P:f.perim-C.wcOpen(f,F,used),open:C.wcOpen(f,F,used),bare:C.wcBare(f,F,used,1.5)})); };
const imp=(walls,outs,tall)=>{ const fit=C.wcFitRooms(walls,outs.map(o=>({outline:o})),{tall}).walls; return {fit,r:measure(fit,outs.map(o=>C.wcInsidePoint(o)))}; };

test('a line with a room behind it is open, without one it counts as wall',()=>{ const ws=[W('s',[0,0],[8,0]),W('e',[8,0],[8,4]),W('n',[8,4],[0,4]),W('w',[0,4],[0,0]),S('m',[4,0],[4,4])];
  let r=measure(ws,[[2,2],[6,2]]); near(r[0].open,3.8,'open'); near(r[0].P,2*3.9+3.8,'the perimeter'); near(r[0].bare,0,'nothing without a wall');
  r=measure(ws,[[2,2]]); near(r[0].open,0,'no room behind'); near(r[0].P,2*(3.9+3.8),'all of it'); near(r[0].bare,3.8,'the length without a wall'); });
test('a line where a wall of a lower level passes counts as wall, also between two rooms, and keeps its mark when it is cut',()=>{ const ws=[W('s',[0,0],[8,0]),W('e',[8,0],[8,4]),W('n',[8,4],[0,4]),W('w',[0,4],[0,0]),S('m',[4,0],[4,4],{tall:1})];
  const r=measure(ws,[[2,2],[6,2]]); r.forEach(x=>{ near(x.open,0,'not open'); near(x.P,2*(3.9+3.8),'the whole perimeter'); near(x.bare,0,'no word about it'); });
  const c=C.wcSplit(ws,'m',2).filter(w=>w.sep); assert.equal(c.length,2); assert.ok(c.every(w=>w.tall===1),'both parts have it');
  const d=C.wcDraw(ws,[4,0],[4,2],.2); assert.ok(d.some(w=>!w.sep&&!w.tall&&Math.abs(w.a[0]-4)<1e-6&&Math.abs(w.b[0]-4)<1e-6&&w.t===.2),'the drawn wall has no mark'); assert.ok(d.some(w=>w.sep&&w.tall),'the part of the line that is left has it'); });
test('an opening without a door in a wall: the thickness of the wall between the two rooms does not close it, a shaft does',()=>{ const at=(t,o)=>{ const ws=[W('s',[0,0],[8,0]),W('e',[8,0],[8,4]),W('n',[8,4],[0,4]),W('w',[0,4],[0,0]),W('m1',[4,0],[4,1],t),W('m2',[4,3],[4,4],t),...[[-1,'l'],[1,'r']].flatMap(([q,n])=>[S(n,[4+q*t/2,1.1],[4+q*t/2,2.9]),S(n+1,[4,1],[4+q*t/2,1.1]),S(n+2,[4,3],[4+q*t/2,2.9])])]; return measure(ws,o||[[2,2],[7,2]]); };
  for(const t of [.09,.2,.4]) at(t).forEach(r=>{ near(r.open,2,'open, wall '+t,.25); near(r.bare,0,'nothing to say, wall '+t); }); at(1.5).forEach(r=>{ near(r.open,0,'a shaft of 1.5 m'); near(r.bare,1.8,'which is said'); }); near(at(.2,[[2,2]])[0].open,0,'no room behind the wall'); });
test('a kitchen island: the two rooms are open to each other',()=>{ const ws=[W('s',[0,0],[10,0]),W('e',[10,0],[10,8]),W('n',[10,8],[0,8]),W('w',[0,8],[0,0]),...box(3.5,3,6.5,5).map((p,i,o)=>S('i'+i,p,o[(i+1)%4]))]; const r=measure(ws,[[1,1],[5,4]]); near(r[1].open,10,'the island'); near(r[1].P,0,'no wall round it'); near(measure(ws,[[5,4]])[0].P,10,'alone it has its edge'); });

test('the import: outside walls that stand on the level below, columns in a wall, a balcony without a wall',()=>{ const low=[W('s',[0,0],[12,0],.4),W('e',[12,0],[12,4],.4),W('n',[12,4],[0,4],.4),W('w',[0,4],[0,0],.4)], mid=W('m',[6,.2],[6,3.8],.2);
  let x=imp([mid],[box(.2,.2,5.9,3.8),box(6.1,.2,11.8,3.8)],low); x.r.forEach(r=>{ near(r.P,2*(5.7+3.6),'the perimeter'); near(r.open,0,'nothing open'); near(r.bare,0,'nothing to say'); });
  x=imp([mid],[box(.2,.2,5.9,3.8),box(6.1,.2,11.8,3.8)]); x.r.forEach(r=>{ near(r.P,2*(5.7+3.6),'without that knowledge too'); near(r.bare,5.7*2+3.6,'but it is said'); });
  // the same tall wall between two rooms
  x=imp(low,[box(.2,.2,5.9,3.8),box(6.1,.2,11.8,3.8)],[mid]); x.r.forEach(r=>{ near(r.P,2*(5.7+3.6),'counted as wall'); near(r.open,0,'not open'); });
  // open plan: nothing changes, also with a tall wall along a part of the line only
  x=imp(low,[box(.2,.2,6,3.8),box(6,.2,11.8,3.8)]); x.r.forEach(r=>{ near(r.P,2*5.8+3.6,'open plan'); near(r.open,3.6,'open'); });
  x=imp(low,[box(.2,.2,6,3.8),box(6,.2,11.8,3.8)],[W('t',[6,.2],[6,1.8],.1)]); x.r.forEach(r=>{ near(r.open,2,'the part without the wall'); near(r.P,2*5.8+3.6+1.6,'the part with it'); assert.equal(x.fit.filter(w=>w.tall).length,1); }); });

// round walls: the outline of the room is cut at other angles than the wall
const arc=(r,a0,a1,deg)=>{ const n=Math.max(1,Math.ceil((a1-a0)*180/Math.PI/deg-1e-9)); return Array.from({length:n+1},(_,i)=>{ const a=a0+(a1-a0)*i/n; return [r*Math.cos(a),r*Math.sin(a)]; }); };
test('a round wall between two rooms counts for both, in any size and however the outline is cut',()=>{ let worst=0; for(const t of [.1,.2,.25]) for(const r of [2,3,4,6,9,12,15]) for(const deg of [4,5,7.5,10,12.9,15]){ const p=arc(r,0,Math.PI,15), sag=r*(1-Math.cos(Math.PI/24)), B=r+3, ws=p.slice(1).map((q,i)=>W('c_'+i,p[i],q,t,{sag})); box(-B,0,B,B).forEach((q,i,o)=>ws.push(W('o'+i,q,o[(i+1)%4])));
    const cut=R=>{ const a=Math.asin(.1/R); return arc(R,a,Math.PI-a,deg); }, hall=cut(r-t/2), office=[[B-.1,.1],[B-.1,B-.1],[.1-B,B-.1],[.1-B,.1],...cut(r+t/2).reverse()], per=o=>o.reduce((s,q,i)=>s+Math.hypot(q[0]-o[(i+1)%o.length][0],q[1]-o[(i+1)%o.length][1]),0);
    const x=imp(ws,[hall,office]); [hall,office].forEach((o,i)=>{ near(x.r[i].open,0,'nothing open'); near(x.r[i].bare,0,'nothing to say'); worst=Math.max(worst,Math.abs(x.r[i].P/per(o)-1)); }); } assert.ok(worst<.006,'the perimeter within 0.6 % of the file: '+worst); });
test('the reader of the file: a round wall has its sag, and a level knows the walls that pass through it',()=>{ const ifc=require('../../tests_mr/y4_ifc.js'), wall=(a,b,h,o)=>Object.assign({a,b,t:.4,h},o||{});
  const m=I.ifcParse(ifc({levels:[{name:'Ground',z:0,walls:[wall([0,0],[12,0],6.4),wall([12,0],[12,4],6.4),wall([12,4],[0,4],3.2),{a:[0,4],m:[-2,2],b:[0,0],t:.2,h:6.4}],rooms:[{name:'A',o:box(.2,.2,11.8,3.8)}]},{name:'First',z:3.2,walls:[],rooms:[{name:'B',o:box(.2,.2,11.8,3.8)}]}]})), [g,f]=m.storeys;
  assert.equal(g.tall.length,0,'nothing below the ground'); const c=g.walls.filter(w=>w.sag>0); assert.ok(c.length>=12,'the pieces of the half circle'); c.forEach(w=>near(w.sag,2*(1-Math.cos(Math.PI/24)),'the height of the arc',.0005)); assert.equal(g.walls.filter(w=>!w.sag).length,3,'straight walls have none');
  assert.equal(f.tall.length,2+c.length,'three of the four go through First'); assert.ok(!f.tall.some(w=>Math.abs(w.a[1]-4)<1e-6&&Math.abs(w.b[1]-4)<1e-6),'not the low one'); });

// a partition that ends on a flat round wall, anywhere between or beside the joints of its pieces: two rooms, each with its own area
test('import: offices behind a round wall stay apart, wherever their partition meets it',()=>{ const ifc=require('../../tests_mr/y4_ifc.js'), h=.1, t=.2; let n=0; const bad=[];
  for(const R of [4,9,14,20,30]) for(const side of [1,-1]) for(const face of [0,h]) for(let q=-.4;q<=.4;q+=R<15?.0411:.0273){ const P=a=>[R*Math.sin(a),R*Math.cos(a)], x=R/2, yb=P(Math.PI/6)[1]-5, yt=R+5, y=(r,v)=>Math.sqrt(r*r-v*v), c=P(q)[0]; if(x-Math.abs(c)<.8) continue;
    const arc=(r,l,k)=>[[l,y(r,l)],{m:[(l+k)/2,y(r,(l+k)/2)]},[k,y(r,k)]], up=(l,k)=>[...arc(R+h,l+h,k-h),[k-h,yt-h],[l+h,yt-h]], dn=(l,k)=>[...arc(R-h,l+h,k-h),[k-h,yb+h],[l+h,yb+h]], f=side>0?up:dn, g=side>0?dn:up;
    const walls=[{a:P(-Math.PI/6),b:P(Math.PI/6),m:P(0),t},{a:[-x,yb],b:[x,yb],t},{a:[-x,yb],b:[-x,yt],t},{a:[x,yb],b:[x,yt],t},{a:[-x,yt],b:[x,yt],t},{a:[c,side>0?yt:yb],b:[c,y(R+side*face,c)],t}];
    const s=I.ifcParse(ifc({old:true,levels:[{name:'G',z:0,walls,rooms:[g(-x,x),f(-x,c),f(c,x)].map((o,i)=>({name:'r'+i,o}))}]})).storeys[0], ws=C.wcFitRooms(s.walls,s.spaces,{tall:s.tall}).walls, F=C.wcFaces(ws), at=s.spaces.map(r=>C.wcRoomAt(ws,C.wcInsidePoint(r.outline),F)); n++;
    if(at.includes(null)||new Set(at).size<3||s.spaces.some((r,i)=>Math.abs(at[i].area/r.area-1)>.05)) bad.push([R,side,face,q.toFixed(3),...at.map((a,i)=>(a?a.area.toFixed(1):'-')+'/'+s.spaces[i].area.toFixed(1))].join(' ')); }
  assert.ok(n>300,n); assert.deepEqual(bad.slice(0,5),[],bad.length+' of '+n); });

// random plans against an independent measure: 5 mm steps along the outline, on a line, with a room 15 mm further on (or up to 20 cm beside the end of a wall that stands there: so much the two can differ)
test('random plans: open metres against a measure in small steps',()=>{ let seed=7; const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff; const segd=(p,a,b)=>{ const x=b[0]-a[0], y=b[1]-a[1], t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y))); return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y); }; let n=0, opens=0;
  for(let it=0;it<400;it++){ const nx=1+Math.floor(rnd()*3), ny=1+Math.floor(rnd()*3), X=[0], Y=[0]; for(let i=0;i<nx;i++) X.push(X[i]+2+Math.round(rnd()*6)/2); for(let i=0;i<ny;i++) Y.push(Y[i]+2+Math.round(rnd()*6)/2); const rot=rnd()<.3?rnd():0, c=Math.cos(rot), s=Math.sin(rot), T=p=>[p[0]*c-p[1]*s,p[0]*s+p[1]*c], ws=[];
    const ad=(a,b)=>{ const r=rnd(); if(r<.1) return; const sep=r<.45; ws.push(sep?S('w'+ws.length,T(a),T(b),r<.15?{tall:1}:{}):W('w'+ws.length,T(a),T(b),[.1,.15,.2,.25][Math.floor(rnd()*4)])); }; for(let j=0;j<=ny;j++) for(let i=0;i<nx;i++) ad([X[i],Y[j]],[X[i+1],Y[j]]); for(let i=0;i<=nx;i++) for(let j=0;j<ny;j++) ad([X[i],Y[j]],[X[i],Y[j+1]]);
    // an island in the first cell, and rooms in some of the cells
    if(rnd()<.3) box(.7,.7,1.3,1.3).forEach((p,i,o)=>ws.push(S('i'+i,T(p),T(o[(i+1)%4])))); const F=C.wcFaces(ws), used=new Set(F.filter(()=>rnd()<.7));
    for(const f of used){ n++; let o=0; const P=f.poly; P.forEach((a,i)=>{ const b=P[(i+1)%P.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]), k=Math.max(1,Math.round(L/.005)), m=[(b[1]-a[1])/L*.015,-(b[0]-a[0])/L*.015]; for(let q=0;q<k;q++){ const t=(q+.5)/k, p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]; if(!ws.some(w=>w.sep&&!w.tall&&segd(p,w.a,w.b)<1e-6)) continue; let g=null; for(const z of [0,.1,-.1,.2,-.2]){ if(!g&&t*L+z>=0&&t*L+z<=L) g=C.wcRoomAt(ws,[p[0]+m[0]+(b[0]-a[0])/L*z,p[1]+m[1]+(b[1]-a[1])/L*z],F); } if(g&&used.has(g)) o+=L/k; } });
      const got=C.wcOpen(f,F,used); if(o>.1) opens++; assert.ok(Math.abs(got-o)<=.21,'plan '+it+': '+got.toFixed(3)+' against '+o.toFixed(3)+' '+JSON.stringify(P)); } } assert.ok(n>500&&opens>150,n+' '+opens); });

// a wall as a whole, for the width and the place of a door or window
test('a round wall is one wall for its doors and windows; a corner and a wall across are not part of it',()=>{ const p=arc(3,0,Math.PI,15), ws=p.slice(1).map((q,i)=>i%2?W('c'+i,p[i],q,.2):W('c'+i,q,p[i],.2)).concat([W('d',p[12],p[0]),W('x',[0,3],[0,5])]), l=6*Math.sin(Math.PI/24);
  const r=C.wcRun(ws,ws[5]); assert.equal(r.bent,true); near(r.L,12*l,'its length',1e-6);
  let q=r.spot([],l/2,1.5); assert.equal(q.wall,'c5'); near(q.s,l/2,'wider than its piece: it stays',1e-6); q=r.spot([],l+.1,1.5); assert.equal(q.wall,'c6','moved on to the next piece'); near(q.s,l-.1,'which runs the other way',1e-6); assert.equal(r.spot([],l/2,12*l+.1),null,'wider than the whole wall');
  q=r.spot([{id:'o',wall:'c5',s:l/2,w:1}],l/2,1); const at=o=>{ const w=ws.find(x=>x.id===o.wall), L=Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]); return [w.a[0]+(w.b[0]-w.a[0])/L*o.s,w.a[1]+(w.b[1]-w.a[1])/L*o.s]; }, a=at(q), b=at({wall:'c5',s:l/2}); assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>.97,'beside the one that stands there');
  const s=[W('a',[0,0],[2,0]),W('b',[5,0],[2,0]),W('e',[5,0],[5,3]),W('thin',[-1,0],[0,0],.1)], z=C.wcRun(s,s[0]); assert.equal(z.bent,false); near(z.L,6,'the straight pieces, however thick',1e-6); assert.deepEqual(z.spot([],3,1),{wall:'b',s:2,off:0}); });

test('a round tower: the wall closes on itself, a window stays in its place and can go both ways',()=>{ const p=Array.from({length:24},(_,i)=>[3*Math.cos(i*Math.PI/12),3*Math.sin(i*Math.PI/12)]), ws=p.map((q,i)=>i%3?W('c'+i,q,p[(i+1)%24]):W('c'+i,p[(i+1)%24],q)), l=6*Math.sin(Math.PI/24);
  for(const k of [0,5,6,23]){ const r=C.wcRun(ws,ws[k]); assert.equal(r.bent,true); near(r.L,24*l,'its length',1e-6); let q=r.spot([],l/2,1.7); assert.deepEqual([q.wall,q.off],['c'+k,0],'wider: in its place'); near(q.s,l/2,'the middle',1e-6);
    const turn=k%3?1:-1; for(const m of [-1,1]){ q=r.spot([],l/2+m*3*l,1.5); assert.deepEqual([q.wall,q.off],['c'+(k+turn*m*3+24)%24,0],'three pieces on, '+m); } assert.equal(r.spot([],l/2,24*l+.1),null,'wider than all of it'); } });

// a wall that is moved onto another one: one wall, as when a room is put down there
test('a wall moved onto a wall on the same line does not lie on top of it: the rooms keep their spaces and the length is counted once',()=>{ const T=ws=>C.wcTotals(ws,C.wcKinds(ws,[])).all, over=ws=>ws.some((a,i)=>ws.some((b,j)=>{ if(j<=i||a.c||b.c) return false; const L=Math.hypot(a.b[0]-a.a[0],a.b[1]-a.a[1]), u=[(a.b[0]-a.a[0])/L,(a.b[1]-a.a[1])/L], s=p=>(p[0]-a.a[0])*u[0]+(p[1]-a.a[1])*u[1], d=p=>Math.abs((p[0]-a.a[0])*u[1]-(p[1]-a.a[1])*u[0]); return d(b.a)<.01&&d(b.b)<.01&&Math.min(L,Math.max(s(b.a),s(b.b)))-Math.max(0,Math.min(s(b.a),s(b.b)))>.01; }));
  const plan=(ta,tb,tall)=>[W('s',[0,0],[6,0]),W('a',[5,0],[5,3],ta),W('b',[6,0],[6,4],tb),W('w',[0,0],[0,4]),W('n',[0,4],[6,4]),W('c',[5,3],[0,3])];
  for(const [ta,tb] of [[.2,.2],[.1,.2],[.25,.1]]){ const r=C.wcMoveWall(plan(ta,tb),'a',1); assert.ok(!over(r),'nothing on top, '+ta+' on '+tb); const f=C.wcFaces(r); assert.equal(f.length,2,'both spaces are there'); near(C.wcRoomAt(r,[1,1],f).area,(6-.1-Math.max(ta,tb)/2)*2.8,'the room to the outside wall',.02); }
  const u=C.wcMoveWall([W('s',[0,0],[9,0]),W('n',[0,9],[9,9]),W('w',[0,0],[0,9]),W('m',[4,0],[4,9],.1),W('a',[3,3],[3,5],.2)],'a',1).concat([]); assert.equal(new Set(u.map(w=>w.id)).size,u.length,'every wall has its own name'); assert.ok(!over(u)); near(T(u),T([W('s',[0,0],[9,0]),W('n',[0,9],[9,9]),W('w',[0,0],[0,9]),W('m1',[4,0],[4,3],.1),W('a',[4,3],[4,5],.2),W('m2',[4,5],[4,9],.1)]),'the thinner wall goes on at both ends');
  // a short wall beside it, joined by a return: the long wall is put on its line
  const p=[W('s',[0,0],[5,0]),W('e',[5,0],[5,3]),W('r',[5,3],[5.5,3]),W('u',[5.5,3],[5.5,2]),W('w',[0,0],[0,4]),W('n',[0,4],[5,4]),W('e2',[5,3],[5,4])], r=C.wcMoveWall(p,'e',.5); assert.ok(!over(r),'nothing on top'); assert.equal(C.wcFaces(r).length,1); assert.ok(T(r)>17,'the walls have their length: '+T(r));
  // a wall it only meets at its end stays as it is
  const q=[W('a',[0,0],[3,0]),W('b',[3,1],[6,1]),W('x',[3,0],[3,1])]; assert.equal(C.wcMoveWall(q,'a',-1).filter(w=>['a','b'].includes(w.id)).length,2); });
