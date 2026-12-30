// The source files as the online edition gets them (build.py, MODE boq-web): the marked parts of the others are left out, its own are in.
//   const {oqMake}=web('oq_core.js')
const fs=require('fs'), os=require('os'), path=require('path'), DIR=path.join(__dirname,'..'), OUT=fs.mkdtempSync(path.join(os.tmpdir(),'websrc-'));
process.on('exit',()=>fs.rmSync(OUT,{recursive:true,force:true}));
const MARK=/^[ \t]*(?:\/\/|\/\*|<!--)[ \t]*@(\{full|\{boq|\{web|\{old|\})[ \t]*(?:\*\/|-->)?[ \t]*$/;
function cut(text){ let inside=null; return text.split('\n').filter(l=>{ const m=MARK.exec(l); if(m){ inside=m[1]==='}'?null:m[1].slice(1); return false; } return inside===null||inside==='boq'||inside==='web'; }).map(l=>l.replace(/\/\*w:(.*?):w\*\//g,'$1').replace(/\/\*o:\*\/(.*?)\/\*:o\*\//g,'')).join('\n'); }
module.exports.cut=cut; module.exports.web=f=>{ const p=path.join(OUT,f); if(!fs.existsSync(p)) fs.writeFileSync(p,cut(fs.readFileSync(path.join(DIR,f),'utf8'))); return require(p); };
