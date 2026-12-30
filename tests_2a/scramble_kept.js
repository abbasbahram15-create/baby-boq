// For the tests only: boq/scramble.js, but what was protected once is kept (in the folder KEPT), because protecting the app takes a minute or more and every test has another server address.
// The address and the version stand in <meta> lines; the rest of the page is the same for every test, so these lines are taken out before and put back after.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os'), cr=require('crypto');
const [inp,out]=process.argv.slice(2), KEPT=process.env.KEPT||path.join(os.tmpdir(),'boq-kept'), BOQ=path.join(__dirname,'..','boq'); fs.mkdirSync(KEPT,{recursive:true});
const metas=[]; const html=fs.readFileSync(inp,'utf8').replace(/<meta (?:http-equiv="Content-Security-Policy"|name="boq-[a-z]+") [^>]*>/g,m=>{ metas.push(m); return '<meta name="kept'+(metas.length-1)+'">'; });
const h=cr.createHash('sha256').update(html); for(const f of ['scramble.js','unpack.js']) h.update(fs.readFileSync(path.join(BOQ,f))); const file=path.join(KEPT,h.digest('hex').slice(0,32)+'.html');
if(!fs.existsSync(file)){ const a=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'kept-')),'in.html'), b=file+'.'+process.pid; fs.writeFileSync(a,html); cp.execFileSync(process.execPath,['--max-old-space-size=6000',path.join(BOQ,'scramble.js'),a,b],{stdio:'inherit'}); fs.rmSync(path.dirname(a),{recursive:true,force:true}); fs.renameSync(b,file); }
let n=0; const res=fs.readFileSync(file,'utf8').replace(/<meta name="kept(\d+)">/g,(m,i)=>{ n++; return metas[+i]; }); if(n!==metas.length) { console.error('scramble_kept: a line of the head is lost'); process.exit(1); }
fs.writeFileSync(out,res);
