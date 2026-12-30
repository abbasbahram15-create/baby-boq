// what the program of the owner does with the copy: the list, the pieces (only what changed), and bringing back. const {take,back}=require('./copy.js')(rpc)
const crypto=require('crypto');
module.exports=rpc=>({
 // somebody types into a big project between two parts of it: begin again; the third time the whole project in one part
 async take(t,old){ old=old||{pieces:{}}; const l=await rpc(t,'admin_copy_list'), out={list:l,pieces:{}}, st={calls:1,bytes:JSON.stringify(l).length,fetched:0,kept:0,again:0,slowest:0};
  for(const p of l.pieces){ const k=p.company+'/'+p.project; if(old.pieces[k]&&old.pieces[k].sig===p.sig){ out.pieces[k]=old.pieces[k]; st.kept++; continue; }
   for(let n=0;;n++){ let rows=[],after=null,sig=null,ok=true; do{ const t0=Date.now(), x=await rpc(t,'admin_copy_piece',{p_company:p.company,p_project:p.project,p_after:after,p_bytes:n<2?4000000:40000000}); st.slowest=Math.max(st.slowest,Date.now()-t0); st.calls++; st.bytes+=JSON.stringify(x).length; if(sig&&x.sig!==sig){ ok=false; break; } sig=x.sig; rows=rows.concat(x.rows); after=x.next; }while(after);
    if(ok&&+sig.split('-')[0]===rows.length){ out.pieces[k]={sig,rows}; st.fetched++; break; } st.again++; if(n>20) throw Error('never still'); } }
  return {out,st}; },
 // pid: a project of the copy, or '' = the person's own things. from = his number in the copy, to = his number today, co2 = his company today. Answers {id: the number it has now, n: records}
 async back(t,copy,co,pid,from,to,name,co2){ const step='back-'+crypto.randomUUID(), rows=copy.pieces[co+'/'+pid].rows.filter(r=>pid||r[0]==='u/'+from||r[0].startsWith('u/'+from+'/')); let n=0; for(let i=0;i<rows.length;){ let j=i,b=0; while(j<rows.length&&b<4000000) b+=JSON.stringify(rows[j++]).length; await rpc(t,'admin_back_put',{p_step:step,p_n:n++,p_rows:rows.slice(i,j)}); i=j; }
  return {id:await rpc(t,'admin_back_project',{p_step:step,p_company:co2||co,p_from:pid||'u/'+from,p_name:name||null,p_person:to}),n:rows.length}; }
});
