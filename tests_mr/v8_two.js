// mini.ifc with a second level on top: the same box again (all ids + 1000), named First, 3 m higher
module.exports=(mini,o={})=>{ const add=s=>s.replace(/#(\d+)/g,(m,n)=>+n>=50?'#'+(+n+1000):m), L=mini.split('\n').filter(l=>{ const m=/^#(\d+)=/.exec(l); return m&&+m[1]>=50&&+m[1]!==60&&+m[1]!==61&&(o.rooms!==false||!/IFCSPACE|IFCZONE|IFCRELASSIGNSTOGROUP|#1?063=/.test(l)); }).map(add);
  const s=L.join('\n').replace(/^#1051=.*$/m,`#1051=IFCLOCALPLACEMENT(#41,#2001);\n#2001=IFCAXIS2PLACEMENT3D(#2002,$,$);\n#2002=IFCCARTESIANPOINT((0.,0.,${(o.z||3000).toFixed(1)}));`).replace("'Ground'","'"+(o.name||'First')+"'").replace("'Living'","'"+(o.room||'Bedroom')+"'");
  return mini.replace('ENDSEC;\nEND-ISO',()=>s+'\nENDSEC;\nEND-ISO'); };
