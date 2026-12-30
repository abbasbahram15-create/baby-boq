#!/usr/bin/env node
/* From a locked copy of all accounts (<date>.babycopy) back into a database, without the app and without its server.
     BOQ_DB=postgres://… node srv/restore.js all COPY KEYFILE            everything into an empty database: the migrations have run there, and nobody has an account
     BOQ_DB=postgres://… node srv/restore.js one COPY KEYFILE E-MAIL     one person: his account when he has none, all his projects beside those he has now, his prices where he has none
   Everybody who gets an account anew gets a new password, printed at the end: the old ones are in no copy. The owner sets up his authenticator again.
   The same copy for the same person a second time is refused, or each project would stand there twice; with --again it is done all the same.
   Either everything is done or nothing. A damaged part stops it; with --without-damaged the rest is brought back and the missing parts are named.
   The live database needs --live, and its address ends with ?sslmode=verify-full&sslrootcert=FILE. */
const fs=require('fs'), path=require('path'), {spawnSync}=require('child_process'), {vaultOpen,vaultOwn,vaultText}=require('../boq/web_vault.js');
const no=t=>{ console.error('restore: '+t); process.exit(1); };
function pg(){ try{ return require('pg'); }catch(e){} const r=spawnSync(path.join(__dirname,'tools.sh'),{encoding:'utf8',stdio:['ignore','pipe','inherit']}), m=/^MODS=(.+)$/m.exec(r.stdout||''); if(r.status||!m) no('the node package pg is missing: npm install pg'); return require(path.join(m[1],'pg')); }

// where to: read with the same words as the library reads it, so that ?host= cannot say something else than the address
function target(PG,db,live){ let h=''; try{ h=String(new PG.Client({connectionString:db}).host||''); }catch(e){ no('BOQ_DB is not the address of a database, or its certificate file is missing: '+e.message); }
  let ref=''; try{ ref=/https:\/\/([a-z0-9]{12,})\./.exec(fs.readFileSync(path.join(__dirname,'../boq/web_live.txt'),'utf8'))[1]; }catch(e){ no('boq/web_live.txt is missing: without it nobody knows which database is the live one'); }
  let plain=db; try{ plain+=' '+decodeURIComponent(db); }catch(e){} if((plain+' '+h).toLowerCase().includes(ref)&&!live) no('this is the live database; that needs --live');
  if(!/^(127\.0\.0\.1|localhost|::1|\[::1\]|\/.*)$/.test(h)&&!/[?&]sslmode=verify-full(&|$)/.test(db)) no('a database on another machine needs a locked line: ?sslmode=verify-full&sslrootcert=FILE at the end of its address (the file: Supabase, Database, Settings, SSL)'); }

// the space of a company as the server counts it: a deleted project takes none
const space=(c,co)=>c.query("update public.companies c set bytes=(select coalesce(sum(d.size),0) from public.documents d left join public.projects p on p.company=d.company and p.id=d.project where d.company=c.id and p.state is distinct from 'deleted') where $1::uuid is null or c.id=$1",[co]);
// the line of a deleted project in "Deleted in the last 30 days", as project_set writes it. Without it he could not bring the project back
const line=(c,co,id)=>c.query("insert into public.bin (company,step,label,project,by,at,n) select p.company,'project:'||p.id||':'||nextval('private.rev'),left(coalesce((select data->>'name' from public.documents where company=p.company and path='p/'||p.id),''),200),p.id,p.created_by,coalesce(p.deleted_at,now()),(select count(*) from public.documents where company=p.company and project=p.id) from public.projects p where p.company=$1 and p.state='deleted' and ($2::text is null or p.id=$2)",[co,id]);
// the account itself, as admin_back_account makes it (the trigger of the server makes profile, company and membership). Without a password
async function account(c,a){ const em=String(a.email).toLowerCase();
  await c.query("insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change) values ('00000000-0000-0000-0000-000000000000',$1,'authenticated','authenticated',$2,'',now(),'{\"provider\":\"email\",\"providers\":[\"email\"]}',jsonb_build_object('name',$3::text,'phone',$4::text),$5,now(),'','','','')",[a.id,em,a.name,a.phone||'',a.made]);
  await c.query("insert into auth.identities (id,provider_id,user_id,identity_data,provider,last_sign_in_at,created_at,updated_at) values (gen_random_uuid(),$1::uuid::text,$1::uuid,jsonb_build_object('sub',$1::uuid,'email',$2::text,'email_verified',true),'email',now(),now(),now())",[a.id,em]);
  await c.query('update private.accounts set by_word=$2 where id=$1',[a.id,!!a.by_word]); }
const password=async(c,id)=>{ const w=(await c.query('select private.random_word(12) w')).rows[0].w; await c.query('select private.set_password($1,$2)',[id,w]); return w; };
/* records of one piece. to = the path in the database for a path in the copy. fill: what stands there already stays. Afterwards each of them is compared with the copy: content, times, people */
async function records(c,co,rows,to,fill){ let part=[], size=0, n=0; const put=async()=>{ if(!part.length) return; const j=JSON.stringify(part); part=[]; size=0;
    const r=await c.query("insert into public.documents (company,path,data,rev,created_at,created_by,updated_at,updated_by,typed) select $1,x->>0,x->1,nextval('private.rev'),(x->>2)::timestamptz,(x->>3)::uuid,(x->>4)::timestamptz,(x->>5)::uuid,(x->>4)::timestamptz from jsonb_array_elements($2::jsonb) x"+(fill?' on conflict do nothing':''),[co,j]); n+=r.rowCount;
    if(!fill){ const g=(await c.query("select count(*)::int n from jsonb_array_elements($2::jsonb) x join public.documents d on d.company=$1 and d.path=x->>0 and d.data=x->1 and d.created_at=(x->>2)::timestamptz and d.updated_at=(x->>4)::timestamptz and d.created_by is not distinct from (x->>3)::uuid and d.updated_by is not distinct from (x->>5)::uuid",[co,j])).rows[0].n; if(g!==r.rowCount) throw new Error('what stands in the database is not what stands in the copy'); } };
  for(const r of rows){ const x=[to?to(r[0]):r[0],...r.slice(1)], s=JSON.stringify(x).length; if(size&&size+s>4e6) await put(); part.push(x); size+=s; } await put(); return n; }

// everything, number for number as it was
async function all(c,o,out){ const L=o.list; if((await c.query('select (select count(*) from auth.users)+(select count(*) from public.companies)+(select count(*) from public.documents) n')).rows[0].n!=='0') no('there is something in this database already. "all" goes only into an empty one; for one person: "one"');
  const ids=new Set(L.accounts.map(a=>a.id)), cos=new Set(L.companies.map(x=>x.id)), pw=[];
  for(const a of L.accounts){ await account(c,a); await c.query('update public.profiles set approved=true where id=$1',[a.id]); }   // approved at once: the server lets only 200 wait
  await c.query('delete from public.companies');   // the ones the trigger has made for them
  await c.query("insert into public.companies (id,name,created_at) select (x->>'id')::uuid,x->>'name',(x->>'created_at')::timestamptz from jsonb_array_elements($1::jsonb) x",[JSON.stringify(L.companies)]);
  await c.query("insert into public.members select (jsonb_populate_record(null::public.members,x)).* from jsonb_array_elements($1::jsonb) x",[JSON.stringify(L.members.filter(m=>ids.has(m.person)&&cos.has(m.company)))]);
  for(const a of L.accounts){ await c.query('update public.profiles set name=$2,phone=$3,blocked=$4,is_admin=$5,home=$6,created_at=$7 where id=$1',[a.id,a.name,a.phone||'',!!a.blocked,!!a.owner,cos.has(a.home)?a.home:null,a.made]); pw.push([a.email,await password(c,a.id)]); }
  // the versions of the page are not in the copy (their files are not either), so nobody is asked for one
  const g=L.config||{}; await c.query('update public.app_config set maintenance=$1,message=$2,phone=$3,open_signup=$4,oldest_form=$5,updated_at=now() where id=1',[!!g.maintenance,g.message||'',g.phone||'',!!g.open_signup,g.oldest_form||0]);
  await c.query("insert into public.projects select (jsonb_populate_record(null::public.projects,x)).* from jsonb_array_elements($1::jsonb) x",[JSON.stringify(o.pieces.filter(p=>p.row&&!p.bad).map(p=>p.row))]);
  let n=0; for(const p of o.pieces) if(!p.bad) n+=await records(c,p.company,await o.rows(p));
  for(const x of L.companies) await line(c,x.id,null); await space(c,null); const got=(await c.query('select (select count(*) from public.profiles)::int a,(select count(*) from public.projects)::int p,(select count(*) from public.documents)::int d')).rows[0], want=o.pieces.reduce((s,p)=>s+(p.bad?0:p.n),0);
  if(got.a!==L.accounts.length||got.d!==want||n!==want) throw new Error('not everything is there: '+JSON.stringify([got,want])); out('brought back: '+got.a+' accounts, '+got.p+' projects, '+got.d+' records'); return pw; }

// one person. What he has now stays as it is: a project of the copy becomes one more, with a new number
async function one(c,o,out,mail,again){ const em=String(mail||'').toLowerCase(), a=o.list.accounts.find(x=>String(x.email).toLowerCase()===em); if(!a) no('nobody in this copy has the address '+mail);
  const now=(await c.query('select id,email from auth.users where email=$1 or id=$2 order by (email=$1) desc limit 1',[em,a.id])).rows[0], id=now?now.id:a.id, co=(o.list.companies||[]).find(x=>x.id===a.home), pw=[], tag='srv/restore.js, copy of '+o.list.at;
  const did=(await c.query("select at from public.admin_log where act='brought back' and target=$1 and right(reason,length($2))=$2 order by at desc limit 1",[id,tag])).rows[0]; if(did&&!again) no('this copy was already brought back for him ('+did.at.toISOString().slice(0,16).replace('T',' ')+' UTC). Nothing was changed. With --again all of it is brought back once more, beside what he has');
  if(!now) await account(c,a); let home=(await c.query('select home from public.profiles where id=$1',[id])).rows[0].home;
  if(!now){ const made=home; home=a.home; await c.query("insert into public.companies (id,name) values ($1,$2) on conflict (id) do nothing",[home,co&&co.name||a.name||'']); await c.query("insert into public.members (company,person,role) values ($1,$2,'owner') on conflict do nothing",[home,id]);
    await c.query('update public.profiles set name=$2,phone=$3,approved=true,blocked=false,home=$4,created_at=$5 where id=$1',[id,a.name,a.phone||'',home,a.made]); await c.query('delete from public.companies where id=$1',[made]); pw.push([a.email,await password(c,id)]); }
  else out('he has an account'+(now.email===em?'':' under another address now ('+now.email+')')+': it stays as it is, with its password'); if(!home) no('his account belongs to no company');
  await c.query('select 1 from public.companies where id=$1 for update',[home]); let np=0, nr=0, day=String(o.list.at).slice(0,10);
  for(const p of o.pieces.filter(p=>p.company===a.home&&!p.bad)){ const rows=await o.rows(p);
    if(!p.project){ const mine=vaultOwn(rows,a.id), k=await records(c,home,mine,x=>'u/'+id+x.slice(2+a.id.length),!!now); nr+=k; if(k<mine.length) out('prices and templates: '+k+' of '+mine.length+' records; where he has something himself now, his stays'); continue; }
    const made=(await c.query("select string_agg(substr('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',1+get_byte(z,i)%62,1),'') id from (select extensions.gen_random_bytes(20) z) q,generate_series(0,19) i")).rows[0].id, r=p.row||{}, at='p/'+p.project;
    await c.query('insert into public.projects (company,id,created_by,created_at,chosen_at) values ($1,$2,$3,coalesce($4,now()),now())',[home,made,id,r.created_at||null]); if(now) rows.forEach(x=>{ if(x[0]===at) x[1]=Object.assign({},x[1],{name:(p.name+' (copy of '+day+')').slice(0,200)}); });
    nr+=await records(c,home,rows,x=>'p/'+made+x.slice(at.length)); np++;
    if(p.row) await c.query('update public.projects set state=$3,finished_at=$4,deleted_at=$5 where company=$1 and id=$2',[home,made,p.row.state,p.row.finished_at,p.row.deleted_at]); if(p.row&&p.row.state==='deleted') await line(c,home,made); }
  await space(c,home); await c.query("insert into public.admin_log (act,target,reason) values ('brought back',$1,$2)",[id,nr+' records, '+tag]); out('brought back for '+a.email+': '+np+' projects, '+nr+' records'); return pw; }

(async()=>{ const argv=process.argv.slice(2), live=argv.includes('--live'), skip=argv.includes('--without-damaged'), again=argv.includes('--again'), [what,copy,key,mail]=argv.filter(x=>!x.startsWith('--')), db=process.env.BOQ_DB||'';
  if(!/^(all|one)$/.test(what||'')||!copy||!key||what==='one'&&!mail) no('all COPY KEYFILE   or   one COPY KEYFILE E-MAIL   (with BOQ_DB=postgres://…)'); if(!db) no('BOQ_DB is missing: the address of the database');
  const PG=pg(); target(PG,db,live); const read=f=>{ try{ return vaultText(fs.readFileSync(f)); }catch(e){ no('cannot be read: '+f); } };
  const o=await vaultOpen(read(copy),read(key)); if(o.bad) no(o.bad); const bad=o.pieces.filter(p=>p.bad), name=p=>(p.project?'project '+p.project:'prices')+' of company '+p.company; if(bad.length&&!skip) no(bad.length+' parts of this copy are damaged. Take another copy, or --without-damaged for the rest:\n'+bad.map(name).join('\n'));
  const c=new PG.Client({connectionString:db}), said=[]; try{ await c.connect(); }catch(e){ no('the database does not answer: '+e.message); }
  try{ await c.query("begin; set local statement_timeout=0; set local idle_in_transaction_session_timeout=0; set local timezone='UTC'"); const pw=await (what==='all'?all:one)(c,o,t=>said.push(t),mail,again); await c.query('commit');
    console.log('the copy of '+o.list.at); said.forEach(t=>console.log(t)); bad.forEach(p=>console.log('DAMAGED, not brought back: '+name(p))); pw.forEach(([m,w])=>console.log('new password of '+m+': '+w)); if(pw.length) console.log('The passwords stand nowhere else. Each one must be changed at the first sign-in.');
  }catch(e){ await c.query('rollback').catch(()=>{}); no('nothing was changed: '+e.message); }finally{ await c.end().catch(()=>{}); } })();
