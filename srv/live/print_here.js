// the finger print of the rules on this computer, made the way the real project got them: 1, 2, 3 = the first set as it is, then 5 (test time), 6 (day_of), 7 (limits) without their comments
//   node srv/live/print_here.js [work copy]          BOQ_PG=<PostgreSQL 17> for the version of the real server
const path=require('path'), fs=require('fs'), R=path.resolve(process.argv[2]||path.join(__dirname,'../..')), {start}=require(path.join(R,'srv/stack.js')), strip=require('./strip.js'), M=path.join(R,'supabase/migrations/');
(async()=>{ const st=await start({migrations:['20261216000001_boq_web_schema','20261216000002_boq_web_storage','20261216000003_boq_web_admin_private'].map(f=>M+f+'.sql')});
  try{ for(const f of ['20261226000005_boq_test_time','20261228000006_boq_day_of','20261228000007_boq_limits']) await st.sql(strip(fs.readFileSync(M+f+'.sql','utf8'))); console.log(JSON.stringify((await st.sql(fs.readFileSync(path.join(__dirname,'print.sql'),'utf8')))[0].print)); console.log(JSON.stringify((await st.sql('select version()'))[0])); }finally{ await st.stop(); }
  process.exit(0); })().catch(e=>{ console.error('STOP',e.message); process.exit(2); });
