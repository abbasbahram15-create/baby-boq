// The whole server on this computer: PostgreSQL 16, the real sign-in service of Supabase, the real PostgREST and a door in front of them.
// Everything only on 127.0.0.1 (or where "bind" says), everything stopped and removed at the end. How to use it: README.md.
const {spawn,spawnSync,execFileSync}=require('child_process'), fs=require('fs'), os=require('os'), net=require('net'), path=require('path'), crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'), LIVE='ypsxbtwm'+'novpvrgfwmkm';

// no test may reach the project of the ten: every start script hands over what it is about to start (a file, a folder, a text, an address). A folder is read file by file; a path where nothing is stops too: it would be a check of nothing
const PATH=/^(?!\w+:\/\/)[^\s<>{}"'()=]*[\/\\][^<>{}"\n]*$|^[\w-][\w.-]*\.(html?|m?js|css|json|txt|sql|bin|gz|zip|exe|apk|asar|version)$/i;
function safe(...what){ const hold=b=>b.includes(LIVE)||b.includes(Buffer.from(LIVE,'utf16le')), seen=new Set();
  const look=f=>{ if(!fs.existsSync(f)) return; const r=fs.realpathSync(f), s=fs.statSync(r); if(seen.has(r)) return; seen.add(r); if(s.isDirectory()) for(const n of fs.readdirSync(r)) look(path.join(r,n)); else if(s.isFile()&&hold(fs.readFileSync(r))) throw new Error('STOP: the address of the live project is in '+f); };
  for(const x of what.flat().filter(Boolean)){ const w=Buffer.isBuffer(x)?x:String(x); if(hold(Buffer.from(w))) throw new Error('STOP: the address of the live project is in '+String(w).slice(0,120));
    if(typeof w!=='string'||w.length>=4096||w.includes('\n')) continue; if(fs.existsSync(w)) look(w); else if(PATH.test(w)) throw new Error('STOP: nothing is there to be checked: '+w); } }

const wait=(ms,idle)=>new Promise(z=>{ const t=setTimeout(z,ms); if(idle) t.unref(); });
const alive=p=>{ try{ process.kill(p,0); return true; }catch(e){ return e.code==='EPERM'; } };
const free=p=>new Promise(y=>{ const s=net.createServer(); s.once('error',()=>y(false)); s.listen(p,'0.0.0.0',()=>s.close(()=>y(true))); });
async function ports(n){ const L=[]; while(L.length<n){ const p=20000+crypto.randomInt(20000); if(!L.includes(p)&&await free(p)) L.push(p); } return L; }
const b32=t=>{ let b='',o=[]; for(const c of t.replace(/=+$|\s/g,'').toUpperCase()) b+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0'); for(let i=0;i+8<=b.length;i+=8) o.push(parseInt(b.slice(i,i+8),2)); return Buffer.from(o); };
// the six digits an authenticator shows for a text key
function digits(secret,at=Date.now()){ const m=Buffer.alloc(8); m.writeBigUInt64BE(BigInt(Math.floor(at/30000))); const h=crypto.createHmac('sha1',b32(secret)).update(m).digest(), o=h[19]&15; return String((h.readUInt32BE(o)&0x7fffffff)%1e6).padStart(6,'0'); }

function certificate(dir,names){ const alt=names.map(n=>(net.isIP(n)?'IP:':'DNS:')+n).join(','), f=n=>path.join(dir,n), run=a=>execFileSync('openssl',a,{stdio:'pipe'});
  run(['req','-x509','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1','-nodes','-keyout',f('ca.key'),'-out',f('ca.pem'),'-days','3','-subj','/CN=test only '+Date.now()]);
  run(['req','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1','-nodes','-keyout',f('srv.key'),'-out',f('srv.csr'),'-subj','/CN='+names[0]]);
  fs.writeFileSync(f('ext'),'subjectAltName='+alt+'\nextendedKeyUsage=serverAuth\nbasicConstraints=CA:FALSE\n'); run(['x509','-req','-in',f('srv.csr'),'-CA',f('ca.pem'),'-CAkey',f('ca.key'),'-CAcreateserial','-days','3','-extfile',f('ext'),'-out',f('srv.pem')]);
  const cert=fs.readFileSync(f('srv.pem')), spki=crypto.createHash('sha256').update(new crypto.X509Certificate(cert).publicKey.export({type:'spki',format:'der'})).digest('base64');
  return {key:fs.readFileSync(f('srv.key')),cert:Buffer.concat([cert,fs.readFileSync(f('ca.pem'))]),ca:f('ca.pem'),spki}; }

async function start(o={}){
  safe(JSON.stringify(o),process.env.BOQ_URL,o.migrations); const t0=Date.now();
  const T={}; const tl=spawnSync(path.join(__dirname,'tools.sh'),{encoding:'utf8',stdio:['ignore','pipe','inherit']}); if(tl.status) throw new Error('srv/tools.sh failed'); for(const l of tl.stdout.trim().split('\n')){ const i=l.indexOf('='); T[l.slice(0,i)]=l.slice(i+1); }
  const {Pool,types}=require(path.join(T.MODS,'pg')); const root=process.getuid&&process.getuid()===0;
  const tmp=o.tmp||os.tmpdir(); for(const f of fs.readdirSync(tmp)){ const m=/^boq-srv-(\d+)-/.exec(f); if(m&&!alive(+m[1])) fs.rmSync(path.join(tmp,f),{recursive:true,force:true}); }   // folders of tests that were killed
  const dir=fs.mkdtempSync(path.join(tmp,'boq-srv-')+process.pid+'-'); if(root) execFileSync('chown',['postgres:postgres',dir]); fs.chmodSync(dir,0o700);
  // PostgreSQL refuses to run as root: as user postgres, who may still read this folder. Every program gets a signal when this process dies, however it dies (INT = PostgreSQL closes at once)
  const caps=['--inh-caps=+dac_override,+dac_read_search','--ambient-caps=+dac_override,+dac_read_search'], asPg=root?['--reuid=postgres','--regid=postgres','--clear-groups',...caps]:[]; const kids=[], logs={};
  const run=(name,cmd,args,env,pg)=>{ const k=spawn('setpriv',['--pdeathsig',pg?'INT':'KILL',...(pg?asPg:[]),cmd,...args],{cwd:dir,env:{PATH:process.env.PATH,LANG:'C.UTF-8',HOME:dir,...env},stdio:['ignore','pipe','pipe']}); logs[name]=''; const f=d=>{ logs[name]=(logs[name]+d).slice(-20000); if(o.show) process.stderr.write('['+name+'] '+d); }; k.stdout.on('data',f); k.stderr.on('data',f); k.gone=new Promise(y=>k.on('exit',c=>y(c))); kids.push(k); return k; };
  const once=(name,cmd,args,env,pg)=>{ const r=spawnSync(pg&&root?'setpriv':cmd,pg&&root?[...asPg,cmd,...args]:args,{cwd:dir,env:{PATH:process.env.PATH,LANG:'C.UTF-8',HOME:dir,...env},encoding:'utf8',maxBuffer:1e8}); if(r.status) throw new Error(name+' failed:\n'+(r.error||'')+(r.stdout+r.stderr).slice(-3000)); };
  let pool,adm,door,done; const wipe=()=>{ try{ fs.rmSync(dir,{recursive:true,force:true,maxRetries:5}); }catch(e){} };
  const last=()=>{ for(const k of kids) if(k.exitCode===null) try{ process.kill(k.pid,k.pg?'SIGQUIT':'SIGKILL'); }catch(e){} wipe(); }; process.on('exit',last);
  const stop=()=>done=done||(async()=>{ if(door) await door.close().catch(()=>{}); for(const k of kids.slice(1)) k.kill('SIGTERM'); await Promise.all(kids.slice(1).map(k=>Promise.race([k.gone,wait(5000,true).then(()=>k.kill('SIGKILL'))])));
    for(const p of [pool,adm]) if(p) await Promise.race([p.end().catch(()=>{}),wait(3000,true)]); if(kids[0]){ kids[0].kill('SIGQUIT'); await Promise.race([kids[0].gone,wait(8000,true).then(()=>kids[0].kill('SIGKILL'))]); await kids[0].gone; } wipe(); process.off('exit',last); })();

  try{
    const [PP,AP,RP,RA,IP]=await ports(5), pub=o.port||(o.https?(await ports(1))[0]:IP); if(o.port&&!await free(o.port)) throw new Error('port '+o.port+' is taken');
    const secret=crypto.randomBytes(32).toString('hex'), key='sb_publishable_test_'+crypto.randomBytes(9).toString('hex');
    const host=o.host||'127.0.0.1', url=(o.https?'https://':'http://')+host+(pub===(o.https?443:80)?'':':'+pub), inner='http://127.0.0.1:'+(o.https?IP:pub); safe(url);
    // ---------- the database ----------
    once('initdb',T.PG+'/initdb',['-D',dir+'/data','-U','supabase_admin','-A','trust','-E','UTF8','--no-sync'],{},true);
    const pg=run('postgres',T.PG+'/postgres',['-D',dir+'/data','-p',String(PP),'-c','listen_addresses=127.0.0.1','-c','unix_socket_directories=','-c','fsync=off','-c','full_page_writes=off','-c','max_connections=120','-c','log_min_messages=fatal'],{},true); pg.pg=true;
    adm=new Pool({host:'127.0.0.1',port:PP,user:'supabase_admin',database:'postgres',max:1,idleTimeoutMillis:500}); adm.on('error',()=>{});
    for(let i=0;;i++){ try{ await adm.query('select 1'); break; }catch(e){ if(pg.exitCode!==null||i>300) throw new Error('PostgreSQL does not start:\n'+logs.postgres); await wait(100); } }
    await adm.query(fs.readFileSync(path.join(__dirname,'setup.sql'),'utf8')); await adm.query('reset role');
    // the switch "readonly": PostgREST begins its transactions with READ WRITE, whatever the database says; so the refusal of the real database is asked for here (with exactly the setting that Supabase puts on a full project)
    await adm.query(`create schema stand; grant usage on schema stand to anon, authenticated; create function stand.first() returns void language plpgsql as $$ begin if current_setting('default_transaction_read_only')='on' then set transaction read only; end if; end $$`);
    pool=new Pool({host:'127.0.0.1',port:PP,user:'postgres',database:'postgres',max:20,options:'-c default_transaction_read_only=off'}); pool.on('error',()=>{});   // the tests themselves may still write while the database is read-only for the page
    const sql=async(q,a)=>{ const r=await pool.query(q,a||[]); return Array.isArray(r)?r[r.length-1].rows:r.rows; };
    // ---------- the sign-in service ----------
    const A={GOTRUE_JWT_SECRET:secret,GOTRUE_JWT_EXP:String(o.ttl||3600),GOTRUE_JWT_AUD:'authenticated',GOTRUE_JWT_DEFAULT_GROUP_NAME:'authenticated',GOTRUE_JWT_ADMIN_ROLES:'service_role',GOTRUE_DB_DRIVER:'postgres',DB_NAMESPACE:'auth',DATABASE_URL:`postgres://supabase_auth_admin@127.0.0.1:${PP}/postgres?sslmode=disable`,API_EXTERNAL_URL:url,GOTRUE_API_HOST:'127.0.0.1',PORT:String(AP),GOTRUE_SITE_URL:url,
      GOTRUE_MAILER_AUTOCONFIRM:'true',GOTRUE_EXTERNAL_EMAIL_ENABLED:'true',GOTRUE_DISABLE_SIGNUP:'false',GOTRUE_MFA_TOTP_ENROLL_ENABLED:'true',GOTRUE_MFA_TOTP_VERIFY_ENABLED:'true',GOTRUE_PASSWORD_MIN_LENGTH:'8',GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_CURRENT_PASSWORD:'true',GOTRUE_DB_MIGRATIONS_PATH:path.join(path.dirname(T.AUTH),'migrations'),GOTRUE_LOG_LEVEL:'error',...o.auth};
    once('the tables of the sign-in service',T.AUTH,['migrate'],A);
    // ---------- our own rules ----------
    const M=path.join(ROOT,'supabase/migrations'); const list=o.migrations||fs.readdirSync(M).filter(f=>/\.sql$/.test(f)&&!/^20261222000004/.test(f)).sort().map(f=>path.join(M,f));   // 004 belongs to the page of 3.2.2; the rules of step 2A stand on 001 to 003 and run after 004 too (t7)
    for(const f of list){ safe(f); try{ await pool.query(fs.readFileSync(f,'utf8')); }catch(e){ throw Object.assign(new Error('in '+path.basename(f)+': '+e.message+(e.where?'\n'+e.where:'')+(e.position?'\nnear: '+fs.readFileSync(f,'utf8').slice(Math.max(0,e.position-150),+e.position+150):'')),{code:e.code}); } }
    // ---------- PostgREST ----------
    run('auth',T.AUTH,['serve'],A);
    run('rest',T.REST,[],{PGRST_DB_URI:`postgresql://authenticator@127.0.0.1:${PP}/postgres`,PGRST_DB_SCHEMAS:'public',PGRST_DB_ANON_ROLE:'anon',PGRST_DB_PRE_REQUEST:'stand.first',PGRST_DB_EXTRA_SEARCH_PATH:'public,extensions',PGRST_JWT_SECRET:secret,PGRST_JWT_AUD:'',PGRST_DB_MAX_ROWS:'1000',PGRST_DB_POOL:'30',PGRST_SERVER_HOST:'127.0.0.1',PGRST_SERVER_PORT:String(RP),PGRST_ADMIN_SERVER_PORT:String(RA),PGRST_ADMIN_SERVER_HOST:'127.0.0.1',PGRST_LOG_LEVEL:'error',PGRST_OPENAPI_MODE:'disabled'});
    const up=async(name,u)=>{ for(let i=0;;i++){ try{ const r=await fetch(u); if(r.ok) return; }catch(e){} const k=kids[name==='auth'?1:2]; if(k.exitCode!==null||i>600) throw new Error(name+' does not start:\n'+logs[name]); await wait(50); } };
    await Promise.all([up('auth',`http://127.0.0.1:${AP}/health`),up('rest',`http://127.0.0.1:${RA}/ready`)]);
    // ---------- the door ----------
    const storageDir=dir+'/files'; fs.mkdirSync(storageDir); const names=[host,'127.0.0.1','localhost','10.0.2.2',...(o.names||[])].filter((x,i,a)=>a.indexOf(x)===i); const C=o.https?certificate(dir,names):null;
    door=require('./door.js')({auth:AP,rest:RP,key,secret,pool,dir:storageDir,tls:C&&{key:C.key,cert:C.cert},port:pub,inner:o.https?IP:pub,bind:o.bind||'127.0.0.1',
      readonly:async on=>{ await adm.query('alter system set default_transaction_read_only='+(on?'on':'off')); await adm.query('select pg_reload_conf()'); for(let i=0;i<100;i++){ const c=await adm.connect(); let v; try{ v=(await c.query('show default_transaction_read_only')).rows[0].default_transaction_read_only; }finally{ c.release(); } if((v==='on')===on) return; await wait(20); } }}); await door.open();

    // ---------- people ----------
    const web=async(m,p,body,token,h)=>{ const r=await fetch(inner+p,{method:m,headers:{apikey:key,'content-type':'application/json',authorization:'Bearer '+(token||key),...h},body:body===undefined?undefined:JSON.stringify(body)}); const t=await r.text(); let b; try{ b=JSON.parse(t); }catch(e){ b=t; } return {status:r.status,body:b,headers:r.headers}; };
    const good=(r,what)=>{ if(r.status>=300) throw new Error(what+': '+r.status+' '+JSON.stringify(r.body)); return r.body; }; const hold=(p,b)=>Object.assign(p,{token:b.access_token,refresh:b.refresh_token,session:b}); let nr=0;
    async function person(name,q={}){ const w=Object.assign({approved:true,owner:false,word:false},q), email=q.email||String(name).toLowerCase().replace(/[^a-z0-9]+/g,'')+(/[a-z0-9]/i.test(name)?'':'p'+ ++nr)+'@example.com', password=q.password||'secret-'+email;
      const b=good(await web('POST','/auth/v1/signup',{email,password,data:{name,phone:q.phone||'9647501234567'}}),'sign-up of '+name), p=hold({name,email,password,id:b.user.id},b);
      if(w.word){ const W=(await sql("update private.word set is_on=true, word=case when word='' then private.random_word(8) else word end returning word"))[0].word; const r=good(await web('POST','/rest/v1/rpc/invite_use',{p_word:W},p.token),'the word'); if(r!=='in') throw new Error('the word answers '+r); }
      else if(w.owner) await sql('select private.make_owner($1::uuid)',[p.id]); else if(w.approved) await sql('update public.profiles set approved=true where id=$1',[p.id]);
      p.home=(await sql('select home from public.profiles where id=$1',[p.id]))[0].home; return p; }
    // the same person on another device: a sign-in of its own
    const again=async(p,password)=>hold({...p,password:password||p.password,factor:p.factor,secret:p.secret},good(await web('POST','/auth/v1/token?grant_type=password',{email:p.email,password:password||p.password}),'sign-in of '+p.name));
    const renew=async p=>hold(p,good(await web('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:p.refresh}),'renewing the sign-in of '+p.name));
    // the authenticator: made the first time, then this sign-in gets the second lock (p.token). Answers the six digits of now
    async function code(p){ if(!p.factor){ const f=good(await web('POST','/auth/v1/factors',{factor_type:'totp',friendly_name:'test '+crypto.randomBytes(3).toString('hex')},p.token),'authenticator'); p.factor=f.id; p.secret=f.totp.secret; }
      const c=good(await web('POST',`/auth/v1/factors/${p.factor}/challenge`,{},p.token),'challenge'); hold(p,good(await web('POST',`/auth/v1/factors/${p.factor}/verify`,{challenge_id:c.id,code:digits(p.secret)},p.token),'code')); return digits(p.secret); }
    let lib; const one=new Map(); const supa=()=>lib=lib||new Function(fs.readFileSync(path.join(ROOT,'boq/vendor_web/supabase-js-2.119.2.umd.js'),'utf8')+';return supabase;')();
    const as=p=>{ if(!one.has(p)) one.set(p,supa().createClient(inner,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},...(p?{accessToken:async()=>p.token}:{})})); return one.get(p); };

    const n=net.isIP(host)?'':host; const map=C?{ca:C.ca,cert:C.cert.toString(),spki:C.spki,port:pub,electron:['--no-proxy-server',...(n?['--host-resolver-rules=MAP '+n+' 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']),'--ignore-certificate-errors-spki-list='+C.spki],phone:{url:'https://10.0.2.2:'+pub,ca:C.ca}}:null;
    return {url,key,inner,door:door.D,storageDir,map,sql,stop,person,again,renew,code,digits,as,web,secret,pool,adm,logs,pids:kids.map(k=>k.pid),ports:{postgres:PP,auth:AP,rest:RP},dir,took:Date.now()-t0};
  }catch(e){ await stop(); throw e; }
}
module.exports={start,safe,digits,wait};

// from a shell: node srv/stack.js [--https] [--port 8443] [--host name]   keeps running until Ctrl+C
if(require.main===module){ const a=process.argv.slice(2), v=n=>{ const i=a.indexOf('--'+n); return i<0?undefined:a[i+1]; };
  start({https:a.includes('--https'),port:+v('port')||undefined,host:v('host'),bind:v('bind'),show:a.includes('--show')}).then(async s=>{ const p=await s.person('owner',{owner:true}); console.log(JSON.stringify({url:s.url,key:s.key,map:s.map,owner:{email:p.email,password:p.password},postgres:'postgres://postgres@127.0.0.1:'+s.ports.postgres+'/postgres'},null,1)); const end=()=>s.stop().then(()=>process.exit(0)); process.on('SIGINT',end); process.on('SIGTERM',end); },e=>{ console.error(e.message); process.exit(1); }); }
