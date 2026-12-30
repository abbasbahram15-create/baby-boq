// Libraries and fonts come from the inner address, nothing is asked from outside, the content rule stands in nobody's way
const {chromium}=require('playwright'), cp=require('child_process'), path=require('path'), os=require('os'), {serve}=require('./serve');
(async()=>{ let bad=0; const ok=(n,x,w)=>{ console.log((x?'PASS ':'FAIL ')+n+(x?'':'  '+JSON.stringify(w))); if(!x) bad++; };
  const f=path.join(os.tmpdir(),'p0-'+process.pid+'.html'); cp.execFileSync('bash',[path.join(__dirname,'page.sh'),'http://127.0.0.1:9','sb_publishable_test',f]);
  const s=await serve(f), b=await chromium.launch(), p=await (await b.newContext()).newPage(), out=[], log=[];
  p.on('request',r=>{ if(!r.url().startsWith(s.url.replace('/boq/','/'))&&!/^(data|blob):/.test(r.url())) out.push(r.url()); }); p.on('console',m=>{ if(/Content Security|integrity/i.test(m.text())) log.push(m.text().slice(0,300)); });
  await p.goto(s.url); await p.waitForSelector('#wgBox h1',{timeout:60000});
  ok('the page starts without a line: the form to sign in stands there',await p.locator('#wgBox input[type=password]').count()===1,await p.textContent('#wgBox'));
  ok('the fonts are its own',await p.evaluate(async()=>{ await Promise.all(['600 16px Archivo','500 16px "IBM Plex Sans"','400 16px "IBM Plex Mono"'].map(x=>document.fonts.load(x))); await document.fonts.load('600 16px "Noto Sans Arabic"','پرۆژە'); return ['600 16px Archivo','500 16px "IBM Plex Sans"','400 16px "IBM Plex Mono"'].every(x=>document.fonts.check(x))&&document.fonts.check('600 16px "Noto Sans Arabic"','پرۆژە'); }));
  ok('Excel',await p.evaluate(async()=>{ await window.__ev('xlsxLib(true)'); const X=window.XLSX, w=X.utils.book_new(); X.utils.book_append_sheet(w,X.utils.aoa_to_sheet([['پرۆژە',1]]),'A'); return X.read(X.write(w,{type:'array',bookType:'xlsx'}),{type:'array'}).Sheets.A.A1.v; })==='پرۆژە');
  ok('3D',await p.evaluate(async()=>{ await window.__ev('pl3dLib()'); return window.THREE&&window.THREE.REVISION; })==='128');
  const read=()=>p.evaluate(async()=>{ const L=await window.__ev('pdfLib()'), t='%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 100]>>endobj\ntrailer<</Root 1 0 R>>', d=await L.getDocument({data:new TextEncoder().encode(t),isEvalSupported:false}).promise; return L.version+'|'+d.numPages; });
  ok('PDF reader',(await read())==='4.10.38|1');
  ok('old PDF reader (old phones)',await p.evaluate(async()=>{ delete window.pdfjsLib; delete window.pdfjsWorker; WebAssembly.Module=function(){ throw new Error('no'); }; const L=await window.__ev('pdfLib()'); return L.version; })==='3.11.174');
  ok('nothing was asked from outside but the server',out.every(u=>u.startsWith('http://127.0.0.1:9/')),out); ok('the content rule refused nothing',!log.length,log);
  await b.close(); await s.stop(); require('fs').rmSync(f); console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0); })().catch(e=>{ console.error(e); process.exit(2); });
