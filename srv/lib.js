// For the tests of the server: the whole server (stack.js) and short names. rpc goes the way of the page (door, PostgREST); as() asks the database directly with the rights of a sign-in.
// MIG=file[,file]: other rules on top of 001 to 003 (to see a test fail first).
const path=require('path'), fs=require('fs'), {start,digits,wait}=require('./stack.js'); const MD=path.join(__dirname,'../supabase/migrations/');
module.exports=async(o={})=>{ if(process.env.MIG&&!o.migrations) o={...o,migrations:[...['20261216000001_boq_web_schema','20261216000002_boq_web_storage','20261216000003_boq_web_admin_private'].map(f=>MD+f+'.sql'),...process.env.MIG.split(',')]};
 const st=await start(o), {sql,pool,web}=st;
 const claims=t=>t?JSON.parse(Buffer.from(t.split('.')[1],'base64url')):{role:'anon'};
 const auth=async(m,p,body,t,h)=>{ const r=await web(m,'/auth/v1'+p,body||undefined,t,h); return {s:r.status,b:r.body,h:r.headers}; };
 async function as(t,q,a){ const c=await pool.connect(), cl=claims(t); try{ await c.query('begin'); await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(cl)]); await c.query('set local role '+(cl.role==='authenticated'?'authenticated':'anon')); const r=await c.query(q,a||[]); await c.query('commit'); return r.rows; }catch(e){ await c.query('rollback'); throw e; } finally{ c.release(); } }
 const err=r=>Object.assign(new Error(r.body&&r.body.message||String(r.body)),{code:r.body&&r.body.code,status:r.status,details:r.body&&r.body.details});
 async function rpc(t,f,args){ const r=await web('POST','/rest/v1/rpc/'+f,args||{},t); if(r.status>=300) throw err(r); return r.body; }
 async function get(t,q,h){ const r=await web('GET','/rest/v1/'+q,undefined,t,h); if(r.status>=300) throw err(r); return r.body; }
 const no=async p=>{ try{ return 'DONE '+JSON.stringify(await p); }catch(e){ return 'NO '+(e.status?e.status+' ':'')+e.code+' '+e.message; } };
 let bad=0,good=0; function is(name,got,want){ const g=typeof got==='string'?got:JSON.stringify(got); const ok=want instanceof RegExp?want.test(g):g===(typeof want==='string'?want:JSON.stringify(want)); ok?good++:bad++; console.log((ok?'PASS ':'FAIL ')+name+(ok?'':'\n     got '+String(g).slice(0,500)+'\n     want '+(want instanceof RegExp?want:JSON.stringify(want)))); }
 const up=(m,n,pw,ph)=>auth('POST','/signup',{email:m,password:pw||'secret-'+m,data:{name:n||m,phone:ph||'0750'}});
 const inn=(m,pw)=>auth('POST','/token?grant_type=password',{email:m,password:pw});
 async function code(t,id,secret){ const c=await auth('POST',`/factors/${id}/challenge`,{},t); return auth('POST',`/factors/${id}/verify`,{challenge_id:c.b.id,code:digits(secret)},t); }
 async function second(t){ const f=await auth('POST','/factors',{factor_type:'totp',friendly_name:'p'+Math.random()},t); if(!f.b.totp) return f; const v=await code(t,f.b.id,f.b.totp.secret); return {t:v.b.access_token,secret:f.b.totp.secret,id:f.b.id,s:v.s,b:v.b}; }
 async function owner(){ const p=await st.person('Owner',{owner:true,password:'owner-password-1'}), t1=p.token; await st.code(p); return {t:p.token,t1,id:p.id,p}; }
 const end=async()=>{ console.log(`\n${good} pass, ${bad} fail`); await st.stop(); process.exit(bad?1:0); };
 return {st,auth,as,rpc,get,no,sql,is,up,inn,wait,second,code,owner,end,claims,pool,web}; };
// a test that stops in the middle is a failure
module.exports.go=(f,o)=>{ let L; (async()=>{ L=await module.exports(o); await f(L); await L.end(); })().catch(async e=>{ console.error('STOP',e); if(L) await L.st.stop(); process.exit(2); }); };
