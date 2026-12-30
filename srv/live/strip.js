// The rules without their comments and empty lines, for sending: node srv/live/strip.js in.sql out.sql. Nothing else changes; the result is tested like the file itself (RULES=out.sql, MIG=out.sql).
const fs=require('fs');
function strip(s){ let o='', i=0;
while(i<s.length){ const c=s[i];
  if(c==="'"){ let j=i+1; for(;;){ if(s[j]==="'"){ if(s[j+1]==="'"){ j+=2; continue; } break; } j++; } o+=s.slice(i,j+1); i=j+1; }                      // a text in quotes stays as it is
  else if(c==='"'){ const j=s.indexOf('"',i+1); o+=s.slice(i,j+1); i=j+1; }
  else if(c==='-'&&s[i+1]==='-'){ const j=s.indexOf('\n',i); i=j<0?s.length:j; }
  else if(c==='/'&&s[i+1]==='*') throw new Error('a comment of the other kind at '+i);
  else { o+=c; i++; } }
return o.split('\n').map(l=>l.replace(/\s+$/,'')).filter(Boolean).join('\n')+'\n'; }
if(require.main===module) fs.writeFileSync(process.argv[3],strip(fs.readFileSync(process.argv[2],'utf8'))); else module.exports=strip;
